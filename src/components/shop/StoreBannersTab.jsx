"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { useFlash } from "@/components/providers/FlashNotificationProvider";
import { Badge } from "@/components/ui/Badge";
import {
  focusFirstInvalidField,
  getInvalidFieldClass,
  InlineFieldError,
} from "@/components/ui/InlineFieldError";
import { ModalDialog } from "@/components/ui/ModalDialog";
import {
  BANNER_PLACEMENTS,
  DEFAULT_CAROUSEL_SETTINGS,
  isValidSafeBannerUrl,
  normalizeCarouselSettings,
} from "@/lib/shop/banners";

const ALLOWED_IMAGE_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
]);
const MAX_BANNER_IMAGE_BYTES = 2 * 1024 * 1024;

function getBannerScheduleBadge(banner) {
  if (!banner.isActive) {
    return { label: "Inactive", tone: "neutral" };
  }
  const today = new Date().toISOString().slice(0, 10);
  if (banner.startDate && today < banner.startDate) {
    return { label: "Scheduled", tone: "brand" };
  }
  if (banner.expiryDate && today > banner.expiryDate) {
    return { label: "Expired", tone: "danger" };
  }
  return { label: "Live", tone: "success" };
}

function getPlacementLabel(placementId) {
  return BANNER_PLACEMENTS.find((p) => p.id === placementId)?.label || placementId;
}

export default function StoreBannersTab({
  shop,
  products = [],
  permissions,
  onShopUpdated,
  onNavigateTab,
}) {
  const flash = useFlash();
  const formRef = useRef(null);
  const canManage = Boolean(permissions?.canManageSettings);
  const hasStore = Boolean(shop?.id);
  const banners = useMemo(() => shop?.banners || [], [shop?.banners]);

  const [editingBanner, setEditingBanner] = useState(null);
  const [saving, setSaving] = useState(false);
  const [uploadingField, setUploadingField] = useState("");
  const [reordering, setReordering] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [previewBanner, setPreviewBanner] = useState(null);
  const [previewViewport, setPreviewViewport] = useState("desktop");
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [carouselSettings, setCarouselSettings] = useState(() =>
    normalizeCarouselSettings(shop?.carouselSettings || DEFAULT_CAROUSEL_SETTINGS)
  );
  const [savingCarousel, setSavingCarousel] = useState(false);

  const saveCarouselSettings = async (nextSettings) => {
    setSavingCarousel(true);
    setError("");
    try {
      const res = await fetch("/api/v1/shop/banners", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ carouselSettings: nextSettings }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || "Failed to save carousel settings.");
      }
      setCarouselSettings(normalizeCarouselSettings(json.data?.carouselSettings || nextSettings));
      flash.success("Homepage carousel settings saved.");
      if (onShopUpdated) await onShopUpdated();
    } catch (err) {
      setError(err.message || "Unable to save carousel settings.");
    } finally {
      setSavingCarousel(false);
    }
  };

  const [form, setForm] = useState({
    title: "",
    subtitle: "",
    description: "",
    desktopImageUrl: "",
    mobileImageUrl: "",
    ctaText: "Shop Now",
    destinationUrl: "",
    associatedProductIds: [],
    placement: "HERO_CAROUSEL",
    isActive: true,
    startDate: "",
    expiryDate: "",
    sortOrder: 0,
  });
  const [productSearch, setProductSearch] = useState("");

  const publishableProducts = useMemo(
    () =>
      (Array.isArray(products) ? products : []).filter(
        (p) => p && p.isActive !== false && p.isPublished !== false
      ),
    [products]
  );

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return publishableProducts.slice(0, 24);
    return publishableProducts
      .filter((p) =>
        [p.name, p.sku, p.category, p.brand]
          .filter(Boolean)
          .some((v) => String(v).toLowerCase().includes(q))
      )
      .slice(0, 24);
  }, [publishableProducts, productSearch]);

  const startNewBanner = () => {
    setError("");
    setFieldErrors({});
    setEditingBanner({ isNew: true });
    setForm({
      title: "",
      subtitle: "",
      description: "",
      desktopImageUrl: "",
      mobileImageUrl: "",
      ctaText: "Shop Now",
      destinationUrl: "",
      associatedProductIds: [],
      placement: "HERO_CAROUSEL",
      isActive: true,
      startDate: "",
      expiryDate: "",
      sortOrder: banners.length,
    });
    setProductSearch("");
  };

  const startEditBanner = (banner) => {
    setError("");
    setFieldErrors({});
    setEditingBanner(banner);
    setForm({
      title: banner.title || "",
      subtitle: banner.subtitle || "",
      description: banner.description || "",
      desktopImageUrl: banner.desktopImageUrl || "",
      mobileImageUrl: banner.mobileImageUrl || "",
      ctaText: banner.ctaText || "",
      destinationUrl: banner.destinationUrl || "",
      associatedProductIds: Array.isArray(banner.associatedProductIds)
        ? banner.associatedProductIds
        : [],
      placement: banner.placement || "HERO_CAROUSEL",
      isActive: banner.isActive !== false,
      startDate: banner.startDate || "",
      expiryDate: banner.expiryDate || "",
      sortOrder: Number(banner.sortOrder ?? 0),
    });
    setProductSearch("");
  };

  const handleImageUpload = async (fieldKey, file) => {
    if (!file) return;
    setError("");
    setFieldErrors((prev) => ({ ...prev, [fieldKey]: undefined }));

    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      const msg = "Only PNG, JPG, WEBP, or GIF images are allowed.";
      setFieldErrors((prev) => ({ ...prev, [fieldKey]: msg }));
      flash.error(msg);
      return;
    }
    if (file.size <= 0 || file.size > MAX_BANNER_IMAGE_BYTES) {
      const msg = "Banner image must be 2 MB or smaller.";
      setFieldErrors((prev) => ({ ...prev, [fieldKey]: msg }));
      flash.error(msg);
      return;
    }

    setUploadingField(fieldKey);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/v1/shop/banners/upload", {
        method: "POST",
        body: fd,
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        const msg =
          typeof json?.error === "string"
            ? json.error
            : json?.error?.message || "Failed to upload banner image.";
        throw new Error(msg);
      }
      setForm((prev) => ({ ...prev, [fieldKey]: json.data.imageUrl }));
      flash.success("Banner image uploaded.");
    } catch (err) {
      const msg = err.message || "Unable to upload image.";
      setFieldErrors((prev) => ({ ...prev, [fieldKey]: msg }));
      flash.error(msg);
    } finally {
      setUploadingField("");
    }
  };

  const validateClient = useCallback((candidate) => {
    const next = {};
    const title = String(candidate.title || "").trim();
    if (title.length < 2 || title.length > 120) {
      next.title = "Banner title must be between 2 and 120 characters.";
    }
    if (!String(candidate.desktopImageUrl || "").trim()) {
      next.desktopImageUrl = "Desktop banner image is required.";
    } else if (!isValidSafeBannerUrl(candidate.desktopImageUrl)) {
      next.desktopImageUrl = "Desktop image URL must start with http://, https://, or /.";
    }
    if (candidate.mobileImageUrl && !isValidSafeBannerUrl(candidate.mobileImageUrl)) {
      next.mobileImageUrl = "Mobile image URL must start with http://, https://, or /.";
    }
    if (candidate.destinationUrl && !isValidSafeBannerUrl(candidate.destinationUrl)) {
      next.destinationUrl = "Destination URL must start with http://, https://, or /.";
    }
    if (
      candidate.startDate &&
      candidate.expiryDate &&
      candidate.expiryDate < candidate.startDate
    ) {
      next.expiryDate = "Expiry date must be on or after the start date.";
    }
    return next;
  }, []);

  const handleSaveBanner = async (e) => {
    e.preventDefault();
    const clientErrors = validateClient(form);
    if (Object.keys(clientErrors).length > 0) {
      setFieldErrors(clientErrors);
      setError(Object.values(clientErrors)[0]);
      requestAnimationFrame(() => focusFirstInvalidField(formRef.current));
      return;
    }

    setSaving(true);
    setError("");
    setFieldErrors({});
    try {
      const isNew = !editingBanner || editingBanner.isNew;
      const endpoint = isNew
        ? "/api/v1/shop/banners"
        : `/api/v1/shop/banners/${editingBanner.id}`;
      const res = await fetch(endpoint, {
        method: isNew ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        const errs = json?.error?.details?.fieldErrors || {};
        if (Object.keys(errs).length > 0) {
          setFieldErrors(errs);
          requestAnimationFrame(() => focusFirstInvalidField(formRef.current));
        }
        const msg =
          typeof json?.error === "string"
            ? json.error
            : json?.error?.message || "Failed to save banner.";
        throw new Error(msg);
      }

      flash.success(isNew ? "Promotional banner created." : "Promotional banner updated.");
      setEditingBanner(null);
      if (onShopUpdated) await onShopUpdated();
    } catch (err) {
      const msg = err.message || "Unable to save banner.";
      setError(msg);
      flash.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleQuickToggleActive = async (banner) => {
    setError("");
    try {
      const res = await fetch(`/api/v1/shop/banners/${banner.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...banner,
          isActive: !banner.isActive,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || "Failed to update banner status.");
      }
      flash.success(`Banner ${!banner.isActive ? "activated" : "deactivated"}.`);
      if (onShopUpdated) await onShopUpdated();
    } catch (err) {
      setError(err.message || "Unable to update banner status.");
    }
  };

  const handleMoveBanner = async (index, direction) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= banners.length) return;
    const reordered = [...banners];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIndex, 0, moved);

    setReordering(true);
    setError("");
    try {
      const res = await fetch("/api/v1/shop/banners", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderedIds: reordered.map((b) => b.id) }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || "Failed to reorder banners.");
      }
      flash.info("Banner order updated.");
      if (onShopUpdated) await onShopUpdated();
    } catch (err) {
      setError(err.message || "Unable to reorder banners.");
    } finally {
      setReordering(false);
    }
  };

  const handleDeleteBanner = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    setError("");
    try {
      const res = await fetch(`/api/v1/shop/banners/${deleteTarget.id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || "Failed to delete banner.");
      }
      flash.success(`Deleted banner "${deleteTarget.title}".`);
      setDeleteTarget(null);
      if (editingBanner?.id === deleteTarget.id) setEditingBanner(null);
      if (onShopUpdated) await onShopUpdated();
    } catch (err) {
      setError(err.message || "Unable to delete banner.");
    } finally {
      setSaving(false);
    }
  };

  if (!hasStore) {
    return (
      <div className="rounded-[var(--radius-xl)] border border-border bg-surface p-6 text-center shadow-[var(--shadow-card)]">
        <h2 className="text-base font-semibold text-ink">Create Your Online Store First</h2>
        <p className="mt-1 text-xs text-ink-muted">
          Promotional banners belong to your online storefront. Configure your store in Store Configuration to start adding banners.
        </p>
        {onNavigateTab ? (
          <button
            type="button"
            onClick={() => onNavigateTab("settings")}
            className="mt-4 rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700"
          >
            Go to Store Configuration
          </button>
        ) : null}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 rounded-[var(--radius-xl)] border border-border bg-surface p-5 shadow-[var(--shadow-card)] sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-semibold text-ink">Storefront Banner Management</h2>
          <p className="text-xs text-ink-muted">
            Create scheduled promotional banners with desktop and mobile artwork, homepage placement, ordering, and preview before publishing.
          </p>
        </div>
        {canManage ? (
          <button
            type="button"
            onClick={startNewBanner}
            className="shrink-0 rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700"
          >
            + New Banner
          </button>
        ) : null}
      </div>

      {/* Automatic Carousel Settings */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-[var(--radius-xl)] border border-border bg-surface p-4 shadow-[var(--shadow-card)] text-xs">
        <div>
          <h3 className="text-sm font-semibold text-ink">Automatic Hero Carousel</h3>
          <p className="text-ink-muted">
            Configure slide timing and transition style for multi-banner hero placements.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-border bg-porcelain px-3 py-1.5 font-medium text-ink">
            <input
              type="checkbox"
              disabled={!canManage || savingCarousel}
              checked={Boolean(carouselSettings.autoplay)}
              onChange={(e) => {
                const next = { ...carouselSettings, autoplay: e.target.checked };
                setCarouselSettings(next);
                saveCarouselSettings(next);
              }}
              className="h-4 w-4 accent-brand-600"
            />
            <span>Auto-advance</span>
          </label>
          <label className="inline-flex items-center gap-2 font-medium text-ink">
            <span className="text-ink-muted">Interval:</span>
            <select
              disabled={!canManage || savingCarousel || !carouselSettings.autoplay}
              value={carouselSettings.intervalMs}
              onChange={(e) => {
                const next = { ...carouselSettings, intervalMs: Number(e.target.value) };
                setCarouselSettings(next);
                saveCarouselSettings(next);
              }}
              className="rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs font-semibold text-ink"
            >
              <option value={2000}>2 seconds</option>
              <option value={3000}>3 seconds</option>
              <option value={4000}>4 seconds (Default)</option>
              <option value={6000}>6 seconds</option>
              <option value={8000}>8 seconds</option>
              <option value={10000}>10 seconds</option>
              <option value={15000}>15 seconds</option>
            </select>
          </label>
          <label className="inline-flex items-center gap-2 font-medium text-ink">
            <span className="text-ink-muted">Transition:</span>
            <select
              disabled={!canManage || savingCarousel}
              value={carouselSettings.transitionStyle}
              onChange={(e) => {
                const next = { ...carouselSettings, transitionStyle: e.target.value };
                setCarouselSettings(next);
                saveCarouselSettings(next);
              }}
              className="rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs font-semibold text-ink"
            >
              <option value="slide">Slide</option>
              <option value="fade">Fade</option>
            </select>
          </label>
        </div>
      </div>

      {error ? (
        <div role="alert" className="rounded-xl border border-danger-200 bg-danger-50 px-4 py-3 text-xs text-danger dark:bg-danger-50/40">
          {error}
        </div>
      ) : null}

      {/* Banner Editor */}
      {editingBanner ? (
        <form
          ref={formRef}
          onSubmit={handleSaveBanner}
          noValidate
          className="space-y-4 rounded-[var(--radius-xl)] border border-border bg-surface p-5 shadow-[var(--shadow-card)]"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
            <h3 className="text-sm font-semibold text-ink">
              {editingBanner.isNew ? "Create Promotional Banner" : `Edit Banner: ${editingBanner.title}`}
            </h3>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setPreviewViewport("desktop");
                  setPreviewBanner(form);
                }}
                className="rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-semibold text-ink hover:bg-surface-muted"
              >
                Preview Banner
              </button>
              <button
                type="button"
                onClick={() => setEditingBanner(null)}
                className="rounded-xl border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-ink-muted hover:bg-surface-muted"
              >
                Cancel
              </button>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block min-w-0">
                <span className="block text-xs font-semibold text-ink-muted">Banner Title *</span>
                <input
                  type="text"
                  required
                  maxLength={120}
                  aria-invalid={Boolean(fieldErrors.title)}
                  value={form.title}
                  onChange={(e) => {
                    setForm((p) => ({ ...p, title: e.target.value }));
                    setFieldErrors((prev) => ({ ...prev, title: undefined }));
                  }}
                  className={`mt-1.5 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-ink ${getInvalidFieldClass(Boolean(fieldErrors.title))}`}
                />
                <InlineFieldError id="err-banner-title" error={fieldErrors.title} />
              </label>
            </div>

            <div>
              <label className="block min-w-0">
                <span className="block text-xs font-semibold text-ink-muted">Subtitle</span>
                <input
                  type="text"
                  maxLength={160}
                  placeholder="Up to 30% off weekend essentials"
                  value={form.subtitle}
                  onChange={(e) => setForm((p) => ({ ...p, subtitle: e.target.value }))}
                  className="mt-1.5 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-ink"
                />
              </label>
            </div>

            <div className="sm:col-span-2">
              <label className="block min-w-0">
                <span className="block text-xs font-semibold text-ink-muted">Description</span>
                <textarea
                  rows={2}
                  maxLength={300}
                  placeholder="Short promotional copy displayed on the banner..."
                  value={form.description}
                  onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                  className="mt-1.5 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-ink"
                />
              </label>
            </div>

            {/* Banner Artwork Workspace: Desktop & Mobile */}
            <div className="space-y-3 rounded-xl border border-border bg-background/70 p-4 sm:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2.5">
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-ink">
                    Banner Artwork Workspace
                  </h4>
                  <p className="text-[11px] text-ink-muted">
                    Upload or link responsive artwork for desktop widescreen and mobile portrait viewports.
                  </p>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                {/* Desktop Banner Image */}
                <div className="space-y-2.5 rounded-xl border border-border bg-surface p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <span className="block text-xs font-semibold text-ink">Desktop Banner Image *</span>
                      <span className="text-[10px] text-ink-muted">Recommended 21:9 · max 2 MB</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {form.desktopImageUrl ? (
                        <button
                          type="button"
                          onClick={() => setForm((p) => ({ ...p, desktopImageUrl: "" }))}
                          className="rounded-lg border border-border px-2 py-1 text-[11px] font-semibold text-danger hover:bg-danger-50"
                        >
                          Remove
                        </button>
                      ) : null}
                      <label className="cursor-pointer rounded-lg border border-border-strong bg-background px-2.5 py-1 text-[11px] font-semibold text-ink transition hover:bg-surface-muted">
                        {uploadingField === "desktopImageUrl" ? "Uploading..." : "Upload Image"}
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/gif"
                          disabled={Boolean(uploadingField)}
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            e.target.value = "";
                            handleImageUpload("desktopImageUrl", f);
                          }}
                          className="hidden"
                        />
                      </label>
                    </div>
                  </div>
                  <input
                    type="text"
                    aria-invalid={Boolean(fieldErrors.desktopImageUrl)}
                    placeholder="https://... or upload an image (max 2 MB)"
                    value={form.desktopImageUrl}
                    onChange={(e) => {
                      setForm((p) => ({ ...p, desktopImageUrl: e.target.value }));
                      setFieldErrors((prev) => ({ ...prev, desktopImageUrl: undefined }));
                    }}
                    className={`w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-ink ${getInvalidFieldClass(Boolean(fieldErrors.desktopImageUrl))}`}
                  />
                  <InlineFieldError id="err-banner-desktop" error={fieldErrors.desktopImageUrl} />
                  {form.desktopImageUrl && isValidSafeBannerUrl(form.desktopImageUrl) ? (
                    <div className="overflow-hidden rounded-xl border border-border bg-porcelain">
                      <img
                        src={form.desktopImageUrl}
                        alt="Desktop banner preview"
                        className="h-28 w-full object-cover"
                      />
                    </div>
                  ) : (
                    <div className="grid h-24 place-items-center rounded-xl border border-dashed border-border-strong bg-background/60 text-[11px] text-ink-muted">
                      Desktop artwork preview
                    </div>
                  )}
                </div>

                {/* Mobile Banner Image */}
                <div className="space-y-2.5 rounded-xl border border-border bg-surface p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <span className="block text-xs font-semibold text-ink">Mobile Banner Image (optional)</span>
                      <span className="text-[10px] text-ink-muted">Recommended 4:3 · defaults to desktop</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {form.mobileImageUrl ? (
                        <button
                          type="button"
                          onClick={() => setForm((p) => ({ ...p, mobileImageUrl: "" }))}
                          className="rounded-lg border border-border px-2 py-1 text-[11px] font-semibold text-danger hover:bg-danger-50"
                        >
                          Remove
                        </button>
                      ) : null}
                      <label className="cursor-pointer rounded-lg border border-border-strong bg-background px-2.5 py-1 text-[11px] font-semibold text-ink transition hover:bg-surface-muted">
                        {uploadingField === "mobileImageUrl" ? "Uploading..." : "Upload Image"}
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/gif"
                          disabled={Boolean(uploadingField)}
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            e.target.value = "";
                            handleImageUpload("mobileImageUrl", f);
                          }}
                          className="hidden"
                        />
                      </label>
                    </div>
                  </div>
                  <input
                    type="text"
                    aria-invalid={Boolean(fieldErrors.mobileImageUrl)}
                    placeholder="Defaults to desktop image if left blank"
                    value={form.mobileImageUrl}
                    onChange={(e) => {
                      setForm((p) => ({ ...p, mobileImageUrl: e.target.value }));
                      setFieldErrors((prev) => ({ ...prev, mobileImageUrl: undefined }));
                    }}
                    className={`w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-ink ${getInvalidFieldClass(Boolean(fieldErrors.mobileImageUrl))}`}
                  />
                  <InlineFieldError id="err-banner-mobile" error={fieldErrors.mobileImageUrl} />
                  {form.mobileImageUrl && isValidSafeBannerUrl(form.mobileImageUrl) ? (
                    <div className="w-40 overflow-hidden rounded-xl border border-border bg-porcelain">
                      <img
                        src={form.mobileImageUrl}
                        alt="Mobile banner preview"
                        className="h-28 w-full object-cover"
                      />
                    </div>
                  ) : (
                    <div className="grid h-24 place-items-center rounded-xl border border-dashed border-border-strong bg-background/60 text-[11px] text-ink-muted">
                      Mobile artwork preview
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div>
              <label className="block min-w-0">
                <span className="block text-xs font-semibold text-ink-muted">Call-to-Action Text</span>
                <input
                  type="text"
                  maxLength={40}
                  placeholder="Shop Now"
                  value={form.ctaText}
                  onChange={(e) => setForm((p) => ({ ...p, ctaText: e.target.value }))}
                  className="mt-1.5 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-ink"
                />
              </label>
            </div>

            <div>
              <label className="block min-w-0">
                <span className="block text-xs font-semibold text-ink-muted">Destination URL</span>
                <input
                  type="text"
                  aria-invalid={Boolean(fieldErrors.destinationUrl)}
                  placeholder={`/shop/${shop.slug}`}
                  value={form.destinationUrl}
                  onChange={(e) => {
                    setForm((p) => ({ ...p, destinationUrl: e.target.value }));
                    setFieldErrors((prev) => ({ ...prev, destinationUrl: undefined }));
                  }}
                  className={`mt-1.5 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-ink ${getInvalidFieldClass(Boolean(fieldErrors.destinationUrl))}`}
                />
                <InlineFieldError id="err-banner-dest" error={fieldErrors.destinationUrl} />
              </label>
            </div>

            <div>
              <label className="block min-w-0">
                <span className="block text-xs font-semibold text-ink-muted">Homepage Placement</span>
                <select
                  value={form.placement}
                  onChange={(e) => setForm((p) => ({ ...p, placement: e.target.value }))}
                  className="mt-1.5 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-ink"
                >
                  {BANNER_PLACEMENTS.map((pl) => (
                    <option key={pl.id} value={pl.id}>
                      {pl.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="flex items-end pb-2">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-ink">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) => setForm((p) => ({ ...p, isActive: e.target.checked }))}
                  className="h-4 w-4 accent-brand-600"
                />
                <span>Banner Active (eligible for storefront display)</span>
              </label>
            </div>

            <div>
              <label className="block min-w-0">
                <span className="block text-xs font-semibold text-ink-muted">Display Priority / Order</span>
                <input
                  type="number"
                  min={0}
                  max={999}
                  value={form.sortOrder}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, sortOrder: Math.max(0, Number(e.target.value || 0)) }))
                  }
                  className="mt-1.5 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-ink"
                />
              </label>
            </div>

            {/* Associated Products Picker */}
            <div className="space-y-2.5 rounded-xl border border-border bg-background/70 p-4 sm:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-ink">
                    Associated Products (optional · up to 6)
                  </h4>
                  <p className="text-[11px] text-ink-muted">
                    Highlight specific store products directly inside this hero banner or link CTA to a product.
                  </p>
                </div>
                {form.associatedProductIds.length > 0 && shop?.slug ? (
                  <button
                    type="button"
                    onClick={() =>
                      setForm((p) => ({
                        ...p,
                        destinationUrl: `/shop/${shop.slug}/product/${p.associatedProductIds[0]}`,
                      }))
                    }
                    className="rounded-lg border border-border bg-surface px-2.5 py-1 text-[11px] font-semibold text-brand-600 hover:bg-surface-muted"
                  >
                    Link CTA to first selected product
                  </button>
                ) : null}
              </div>

              {form.associatedProductIds.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {form.associatedProductIds.map((pid) => {
                    const prod = publishableProducts.find((item) => item.id === pid);
                    return (
                      <span
                        key={pid}
                        className="inline-flex items-center gap-1.5 rounded-full border border-brand-200 bg-brand-50 px-2.5 py-1 text-[11px] font-semibold text-brand-800"
                      >
                        <span>{prod?.name || pid}</span>
                        <button
                          type="button"
                          aria-label={`Remove ${prod?.name || pid}`}
                          onClick={() =>
                            setForm((p) => ({
                              ...p,
                              associatedProductIds: p.associatedProductIds.filter((id) => id !== pid),
                            }))
                          }
                          className="text-brand-700 hover:text-danger"
                        >
                          ×
                        </button>
                      </span>
                    );
                  })}
                </div>
              ) : null}

              <input
                type="search"
                value={productSearch}
                onChange={(e) => setProductSearch(e.target.value)}
                placeholder="Search published products by name, SKU, or brand..."
                className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-ink"
              />

              {filteredProducts.length > 0 ? (
                <div className="grid max-h-44 gap-1.5 overflow-y-auto sm:grid-cols-2">
                  {filteredProducts.map((prod) => {
                    const selected = form.associatedProductIds.includes(prod.id);
                    const disabled = !selected && form.associatedProductIds.length >= 6;
                    return (
                      <label
                        key={prod.id}
                        className={`flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs transition ${
                          selected
                            ? "border-brand-600 bg-brand-50/60 font-semibold text-ink"
                            : "border-border bg-surface text-ink-muted hover:bg-surface-muted"
                        } ${disabled ? "opacity-50" : ""}`}
                      >
                        <input
                          type="checkbox"
                          checked={selected}
                          disabled={disabled}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            setForm((p) => ({
                              ...p,
                              associatedProductIds: checked
                                ? [...p.associatedProductIds, prod.id].slice(0, 6)
                                : p.associatedProductIds.filter((id) => id !== prod.id),
                            }));
                          }}
                          className="h-3.5 w-3.5 accent-brand-600"
                        />
                        <span className="min-w-0 flex-1 truncate">{prod.name}</span>
                        <span className="shrink-0 font-mono text-[10px]">
                          ₹{Number(prod.sellingPrice || 0)}
                        </span>
                      </label>
                    );
                  })}
                </div>
              ) : (
                <p className="text-[11px] text-ink-muted">
                  No matching published products found.
                </p>
              )}
            </div>

            <div>
              <label className="block min-w-0">
                <span className="block text-xs font-semibold text-ink-muted">Start Date (optional)</span>
                <input
                  type="date"
                  aria-invalid={Boolean(fieldErrors.startDate)}
                  value={form.startDate}
                  onChange={(e) => {
                    setForm((p) => ({ ...p, startDate: e.target.value }));
                    setFieldErrors((prev) => ({ ...prev, startDate: undefined }));
                  }}
                  className="mt-1.5 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-ink"
                />
                <InlineFieldError id="err-banner-start" error={fieldErrors.startDate} />
              </label>
            </div>

            <div>
              <label className="block min-w-0">
                <span className="block text-xs font-semibold text-ink-muted">Expiry Date (optional)</span>
                <input
                  type="date"
                  aria-invalid={Boolean(fieldErrors.expiryDate)}
                  value={form.expiryDate}
                  onChange={(e) => {
                    setForm((p) => ({ ...p, expiryDate: e.target.value }));
                    setFieldErrors((prev) => ({ ...prev, expiryDate: undefined }));
                  }}
                  className={`mt-1.5 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-ink ${getInvalidFieldClass(Boolean(fieldErrors.expiryDate))}`}
                />
                <InlineFieldError id="err-banner-expiry" error={fieldErrors.expiryDate} />
              </label>
            </div>
          </div>

          <div className="flex flex-wrap justify-end gap-2 pt-2">
            <button
              type="submit"
              disabled={saving || Boolean(uploadingField)}
              className="rounded-xl bg-brand-600 px-5 py-2 text-xs font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
            >
              {saving ? "Saving..." : editingBanner.isNew ? "Create Banner" : "Save Banner"}
            </button>
          </div>
        </form>
      ) : null}

      {/* Banners Table */}
      <div className="overflow-x-auto rounded-[var(--radius-xl)] border border-border bg-surface shadow-[var(--shadow-card)]">
        <table className="min-w-full divide-y divide-border text-left text-xs">
          <thead className="bg-surface-muted text-ink-muted">
            <tr>
              <th scope="col" className="px-4 py-3 font-semibold">Order</th>
              <th scope="col" className="px-4 py-3 font-semibold">Banner</th>
              <th scope="col" className="px-4 py-3 font-semibold">Placement</th>
              <th scope="col" className="px-4 py-3 font-semibold">Schedule & Status</th>
              <th scope="col" className="px-4 py-3 font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {banners.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-ink-muted">
                  No promotional banners yet. Click &quot;+ New Banner&quot; to create one.
                </td>
              </tr>
            ) : (
              banners.map((banner, index) => {
                const badge = getBannerScheduleBadge(banner);
                return (
                  <tr key={banner.id}>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          aria-label={`Move ${banner.title} up`}
                          disabled={!canManage || reordering || index === 0}
                          onClick={() => handleMoveBanner(index, -1)}
                          className="rounded border border-border px-1.5 py-0.5 text-[11px] text-ink hover:bg-surface-muted disabled:opacity-40"
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          aria-label={`Move ${banner.title} down`}
                          disabled={!canManage || reordering || index === banners.length - 1}
                          onClick={() => handleMoveBanner(index, 1)}
                          className="rounded border border-border px-1.5 py-0.5 text-[11px] text-ink hover:bg-surface-muted disabled:opacity-40"
                        >
                          ↓
                        </button>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <img
                          src={banner.desktopImageUrl}
                          alt={banner.title}
                          className="h-12 w-20 shrink-0 rounded-lg border border-border object-cover"
                        />
                        <div className="min-w-0">
                          <div className="truncate font-semibold text-ink">{banner.title}</div>
                          {banner.subtitle ? (
                            <div className="truncate text-[11px] text-ink-muted">{banner.subtitle}</div>
                          ) : null}
                          {banner.ctaText ? (
                            <div className="text-[11px] text-brand-600">
                              CTA: {banner.ctaText}
                            </div>
                          ) : null}
                          {Array.isArray(banner.associatedProductIds) && banner.associatedProductIds.length > 0 ? (
                            <div className="text-[11px] text-ink-muted">
                              {banner.associatedProductIds.length} linked{" "}
                              {banner.associatedProductIds.length === 1 ? "product" : "products"}
                            </div>
                          ) : null}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-ink-muted">
                      {getPlacementLabel(banner.placement)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="space-y-1">
                        <Badge tone={badge.tone}>{badge.label}</Badge>
                        {banner.startDate || banner.expiryDate ? (
                          <div className="text-[11px] text-ink-muted">
                            {banner.startDate || "Now"} → {banner.expiryDate || "No expiry"}
                          </div>
                        ) : null}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setPreviewViewport("desktop");
                            setPreviewBanner(banner);
                          }}
                          className="rounded-lg border border-border px-2.5 py-1 text-[11px] font-semibold text-ink hover:bg-surface-muted"
                        >
                          Preview
                        </button>
                        {canManage ? (
                          <>
                            <button
                              type="button"
                              onClick={() => startEditBanner(banner)}
                              className="rounded-lg border border-border px-2.5 py-1 text-[11px] font-semibold text-ink hover:bg-surface-muted"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => handleQuickToggleActive(banner)}
                              className="rounded-lg border border-border px-2.5 py-1 text-[11px] font-semibold text-brand-600 hover:bg-surface-muted"
                            >
                              {banner.isActive ? "Deactivate" : "Activate"}
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(banner)}
                              className="rounded-lg border border-danger-200 px-2.5 py-1 text-[11px] font-semibold text-danger hover:bg-danger-50"
                            >
                              Delete
                            </button>
                          </>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Banner Preview Modal */}
      {previewBanner ? (
        <ModalDialog
          label="Banner Preview"
          onDismiss={() => setPreviewBanner(null)}
          className="m-auto w-full max-w-3xl rounded-2xl border border-border bg-surface p-6 text-ink shadow-xl backdrop:bg-black/50"
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-semibold text-ink">Banner Preview</h3>
              <p className="text-xs text-ink-muted">
                Placement: {getPlacementLabel(previewBanner.placement)}
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPreviewViewport("desktop")}
                className={`rounded-lg px-3 py-1 text-xs font-semibold ${
                  previewViewport === "desktop"
                    ? "bg-brand-600 text-white"
                    : "border border-border bg-background text-ink-muted"
                }`}
              >
                Desktop
              </button>
              <button
                type="button"
                onClick={() => setPreviewViewport("mobile")}
                className={`rounded-lg px-3 py-1 text-xs font-semibold ${
                  previewViewport === "mobile"
                    ? "bg-brand-600 text-white"
                    : "border border-border bg-background text-ink-muted"
                }`}
              >
                Mobile
              </button>
            </div>
          </div>

          <div
            className={`relative overflow-hidden rounded-2xl border border-border bg-surface-muted ${
              previewViewport === "mobile" ? "mx-auto max-w-[360px]" : "w-full"
            }`}
          >
            <img
              src={
                previewViewport === "mobile"
                  ? previewBanner.mobileImageUrl || previewBanner.desktopImageUrl
                  : previewBanner.desktopImageUrl
              }
              alt={previewBanner.title || "Banner preview"}
              className={`w-full object-cover ${
                previewViewport === "mobile" ? "h-56" : "h-64"
              }`}
            />
            <div className="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-black/75 via-black/30 to-transparent p-6 text-white">
              <h4 className="text-xl font-bold">{previewBanner.title || "Promotional Banner"}</h4>
              {previewBanner.subtitle ? (
                <p className="mt-1 text-sm text-white/90">{previewBanner.subtitle}</p>
              ) : null}
              {previewBanner.description ? (
                <p className="mt-1 text-xs text-white/80">{previewBanner.description}</p>
              ) : null}
              {previewBanner.ctaText ? (
                <div className="mt-3">
                  <span className="inline-block rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white">
                    {previewBanner.ctaText}
                  </span>
                </div>
              ) : null}
            </div>
          </div>

          <div className="mt-5 flex justify-end">
            <button
              type="button"
              onClick={() => setPreviewBanner(null)}
              className="rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700"
            >
              Close Preview
            </button>
          </div>
        </ModalDialog>
      ) : null}

      {/* Delete Confirmation Modal */}
      {deleteTarget ? (
        <ModalDialog
          label="Delete Banner"
          onDismiss={() => setDeleteTarget(null)}
          className="m-auto w-full max-w-md rounded-2xl border border-border bg-surface p-6 text-ink shadow-xl backdrop:bg-black/50"
        >
          <h3 className="text-base font-semibold text-ink">Delete &quot;{deleteTarget.title}&quot;?</h3>
          <p className="mt-2 text-xs text-ink-muted">
            This promotional banner will be removed from your storefront configuration.
          </p>
          <div className="mt-5 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setDeleteTarget(null)}
              className="rounded-xl border border-border bg-surface px-4 py-2 text-xs font-semibold text-ink hover:bg-surface-muted"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={handleDeleteBanner}
              className="rounded-xl bg-danger-600 px-4 py-2 text-xs font-semibold text-white hover:bg-danger-700 disabled:opacity-50"
            >
              {saving ? "Deleting..." : "Delete Banner"}
            </button>
          </div>
        </ModalDialog>
      ) : null}
    </div>
  );
}
