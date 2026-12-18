"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useFlash } from "@/components/providers/FlashNotificationProvider";
import { useTranslation } from "@/components/providers/LanguageProvider";
import { Badge } from "@/components/ui/Badge";
import { getInvalidFieldClass, InlineFieldError } from "@/components/ui/InlineFieldError";
import {
  BODY_SIZE_OPTIONS,
  BUTTON_STYLE_OPTIONS,
  CARD_RADIUS_OPTIONS,
  CARD_STYLE_OPTIONS,
  DEFAULT_STORE_DESIGN,
  FONT_FAMILY_OPTIONS,
  HEADER_STYLE_OPTIONS,
  HEADING_SCALE_OPTIONS,
  IMAGE_RATIO_OPTIONS,
  mergeStoreDesign,
  RADIUS_OPTIONS,
  resolveCanonicalThemeId,
  STORE_THEME_PRESETS,
} from "@/lib/business-theme/config";
import {
  getStorefrontComponentClasses,
  resolveStorefrontCssVars,
} from "@/lib/business-theme/resolve";
import { getStoreTypeTemplate } from "@/lib/shop/store-types";

const VIEWPORT_OPTIONS = [
  { id: "desktop", label: "Desktop", widthClass: "w-full" },
  { id: "tablet", label: "Tablet", widthClass: "mx-auto w-full max-w-[680px]" },
  { id: "mobile", label: "Mobile", widthClass: "mx-auto w-full max-w-[360px]" },
];

const DESIGN_SECTIONS = [
  { id: "theme", label: "Storefront Design" },
  { id: "typography", label: "Typography" },
  { id: "headerFooter", label: "Header & Footer" },
  { id: "sections", label: "Homepage Sections" },
  { id: "cardsButtons", label: "Cards & Buttons" },
  { id: "branding", label: "Logo & Favicon" },
];

export default function StoreDesignTab({
  shop,
  business,
  products = [],
  permissions,
  onShopUpdated,
  onNavigateTab,
}) {
  const flash = useFlash();
  const { formatCurrency } = useTranslation();
  const [activeSection, setActiveSection] = useState("theme");
  const [viewport, setViewport] = useState("desktop");
  const [savingAction, setSavingAction] = useState("");
  const [uploadingBrandField, setUploadingBrandField] = useState("");
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});

  const initialDesign = useMemo(
    () =>
      mergeStoreDesign(DEFAULT_STORE_DESIGN, shop?.designConfig?.draft || shop?.designConfig?.published || {
        branding: {
          logoUrl: shop?.logoUrl || business?.logoUrl || "",
        },
      }),
    [shop, business]
  );

  const [design, setDesign] = useState(initialDesign);

  useEffect(() => {
    setDesign(initialDesign);
    setFieldErrors({});
  }, [initialDesign]);

  const canManage = Boolean(permissions?.canManageSettings);
  const hasStore = Boolean(shop?.id);
  const hasUnpublishedChanges = Boolean(shop?.designConfig?.hasUnpublishedChanges);
  const lastPublishedAt = shop?.designConfig?.lastPublishedAt;
  const publishedThemeId = shop?.designConfig?.published?.themeId || (shop?.hasPublishedDesign ? shop?.design?.themeId : null);

  const previewVars = useMemo(() => resolveStorefrontCssVars(design), [design]);
  const previewClasses = useMemo(() => getStorefrontComponentClasses(design), [design]);

  const previewProducts = useMemo(() => {
    const published = products.filter((p) => p.isPublished && p.isActive !== false);
    const list = published.length > 0 ? published : products;
    if (list.length > 0) {
      return list.slice(0, viewport === "mobile" ? 2 : 4);
    }
    return [
      { id: "sample-1", name: "Organic Cold-Pressed Oil", categoryName: "Groceries", sellingPrice: 280, availableStock: 24 },
      { id: "sample-2", name: "Artisan Filter Coffee", categoryName: "Beverages", sellingPrice: 340, availableStock: 12 },
      { id: "sample-3", name: "Handloom Cotton Towel", categoryName: "Home", sellingPrice: 450, availableStock: 8 },
    ].slice(0, viewport === "mobile" ? 2 : 3);
  }, [products, viewport]);

  const applyPreset = (presetId) => {
    const preset = STORE_THEME_PRESETS[presetId];
    if (!preset) return;
    setDesign((prev) => ({
      ...prev,
      themeId: preset.id,
      primaryColor: preset.primaryColor,
      secondaryColor: preset.secondaryColor,
      typography: {
        ...prev.typography,
        fontFamily: preset.fontFamily,
      },
      header: {
        ...prev.header,
        style: preset.headerStyle || prev.header.style,
      },
      productCard: {
        ...prev.productCard,
        cardStyle: preset.cardStyle,
        imageRatio: preset.imageRatio || prev.productCard.imageRatio,
      },
      components: {
        ...prev.components,
        buttonStyle: preset.buttonStyle,
        buttonRadius: preset.buttonRadius,
        cardRadius: preset.cardRadius,
      },
    }));
    setFieldErrors({});
  };

  const handleBrandImageUpload = useCallback(
    async (fieldKey, file) => {
      if (!file || !canManage) return;
      const allowed = new Set(["image/png", "image/jpeg", "image/webp", "image/gif"]);
      const errKey = `branding.${fieldKey}`;
      setFieldErrors((prev) => ({ ...prev, [errKey]: undefined }));

      if (!allowed.has(file.type)) {
        const msg = "Only PNG, JPG, WEBP, or GIF images are allowed.";
        setFieldErrors((prev) => ({ ...prev, [errKey]: msg }));
        flash.error(msg);
        return;
      }
      if (file.size <= 0 || file.size > 2 * 1024 * 1024) {
        const msg = "Image must be 2 MB or smaller.";
        setFieldErrors((prev) => ({ ...prev, [errKey]: msg }));
        flash.error(msg);
        return;
      }

      setUploadingBrandField(fieldKey);
      try {
        const fd = new FormData();
        fd.append("file", file);
        const res = await fetch("/api/v1/shop/banners/upload", {
          method: "POST",
          body: fd,
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          throw new Error(json?.error?.message || "Failed to upload image.");
        }
        setDesign((p) => ({
          ...p,
          branding: { ...p.branding, [fieldKey]: json.data.imageUrl },
        }));
        flash.success(
          fieldKey === "logoUrl"
            ? "Logo uploaded. Click Save Draft or Publish Design to persist."
            : "Favicon uploaded. Click Save Draft or Publish Design to persist."
        );
      } catch (err) {
        const msg = err.message || "Unable to upload image.";
        setFieldErrors((prev) => ({ ...prev, [errKey]: msg }));
        flash.error(msg);
      } finally {
        setUploadingBrandField("");
      }
    },
    [canManage, flash]
  );

  const handlePersist = useCallback(
    async (action) => {
      if (!hasStore) {
        setError("Create your online store in Store Configuration before saving a theme.");
        return;
      }
      setSavingAction(action);
      setError("");
      setFieldErrors({});
      try {
        const res = await fetch("/api/v1/shop/design", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action,
            design,
          }),
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          const errs = json?.error?.details?.fieldErrors || {};
          if (Object.keys(errs).length > 0) {
            setFieldErrors(errs);
          }
          const msg =
            typeof json?.error === "string"
              ? json.error
              : json?.error?.message || "Failed to save store design.";
          throw new Error(msg);
        }
        const msg =
          action === "PUBLISH"
            ? "Storefront design published to your live store."
            : action === "RESET"
              ? "Storefront design reset to default preset."
              : "Storefront design saved as draft.";
        flash.success(msg);
        if (onShopUpdated) {
          await onShopUpdated();
        }
      } catch (err) {
        const msg = err.message || "Unable to update store design.";
        setError(msg);
        flash.error(msg);
      } finally {
        setSavingAction("");
      }
    },
    [design, flash, hasStore, onShopUpdated]
  );

  const buttonPreviewStyle = useMemo(() => {
    if (design.components.buttonStyle === "outline") {
      return {
        border: `1.5px solid ${design.primaryColor}`,
        color: design.primaryColor,
        backgroundColor: "transparent",
      };
    }
    if (design.components.buttonStyle === "soft") {
      return {
        backgroundColor: `${design.primaryColor}1a`,
        color: design.primaryColor,
        border: "1px solid transparent",
      };
    }
    return {
      backgroundColor: design.primaryColor,
      color: "#ffffff",
      border: "1px solid transparent",
    };
  }, [design.components.buttonStyle, design.primaryColor]);

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-col gap-3 rounded-[var(--radius-xl)] border border-border bg-surface p-4 shadow-[var(--shadow-card)] sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-semibold text-ink">Store Design & Customization</h2>
            <Badge tone={hasUnpublishedChanges ? "warning" : "success"}>
              {hasUnpublishedChanges ? "Draft Changes Pending" : "Design Synced"}
            </Badge>
          </div>
          <p className="text-xs text-ink-muted">
            {lastPublishedAt
              ? `Last published ${new Date(lastPublishedAt).toLocaleString()}`
              : "Customize your storefront appearance, preview across devices, and publish when ready."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!hasStore && onNavigateTab ? (
            <button
              type="button"
              onClick={() => onNavigateTab("settings")}
              className="rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700"
            >
              Create Store First
            </button>
          ) : null}
          {shop?.slug && shop?.isEnabled && shop?.isPublished ? (
            <Link
              href={`/shop/${shop.slug}`}
              target="_blank"
              className="rounded-xl border border-border bg-background px-3.5 py-2 text-xs font-semibold text-ink hover:bg-surface-muted"
            >
              Open Live Storefront
            </Link>
          ) : null}
          {canManage ? (
            <>
              <button
                type="button"
                disabled={!hasStore || Boolean(savingAction)}
                onClick={() => handlePersist("RESET")}
                className="rounded-xl border border-border bg-background px-3.5 py-2 text-xs font-semibold text-ink hover:bg-surface-muted disabled:opacity-50"
              >
                {savingAction === "RESET" ? "Resetting..." : "Reset"}
              </button>
              <button
                type="button"
                disabled={!hasStore || Boolean(savingAction)}
                onClick={() => handlePersist("SAVE_DRAFT")}
                className="rounded-xl border border-border bg-surface px-4 py-2 text-xs font-semibold text-ink hover:bg-surface-muted disabled:opacity-50"
              >
                {savingAction === "SAVE_DRAFT" ? "Saving..." : "Save Draft"}
              </button>
              <button
                type="button"
                disabled={!hasStore || Boolean(savingAction)}
                onClick={() => handlePersist("PUBLISH")}
                className="rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
              >
                {savingAction === "PUBLISH" ? "Publishing..." : "Publish Design"}
              </button>
            </>
          ) : null}
        </div>
      </div>

      {error ? (
        <div role="alert" className="rounded-xl border border-danger-200 bg-danger-50 px-4 py-3 text-xs text-danger dark:bg-danger-50/40">
          {error}
        </div>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-12">
        {/* Left Controls Column */}
        <div className="space-y-4 xl:col-span-5">
          <div className="flex flex-wrap gap-1.5 rounded-[var(--radius-xl)] border border-border bg-surface p-2 shadow-[var(--shadow-card)]">
            {DESIGN_SECTIONS.map((sec) => (
              <button
                key={sec.id}
                type="button"
                onClick={() => setActiveSection(sec.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  activeSection === sec.id
                    ? "bg-brand-600 text-white"
                    : "text-ink-muted hover:bg-surface-muted"
                }`}
              >
                {sec.label}
              </button>
            ))}
          </div>

          <div className="rounded-[var(--radius-xl)] border border-border bg-surface p-5 shadow-[var(--shadow-card)]">
            {activeSection === "theme" ? (
              <div className="space-y-5">
                {(() => {
                  const storeTpl = getStoreTypeTemplate(business?.businessType);
                  return (
                    <div className="rounded-xl border border-border bg-surface-muted/70 p-3.5 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-semibold uppercase tracking-wider text-ink-muted">
                            Active Industry Storefront
                          </span>
                          <div className="mt-0.5 flex items-center gap-2">
                            <strong className="text-sm text-ink">{storeTpl.label}</strong>
                            <Badge tone="neutral">All Branches</Badge>
                          </div>
                        </div>
                        {canManage && design.themeId !== storeTpl.defaultThemeId ? (
                          <button
                            type="button"
                            onClick={() => applyPreset(storeTpl.defaultThemeId)}
                            className="rounded-lg border border-border-strong bg-surface px-2.5 py-1 text-[11px] font-semibold text-ink hover:border-brand-600 hover:text-brand-600"
                          >
                            Apply Recommended Theme
                          </button>
                        ) : null}
                      </div>
                      <p className="mt-1.5 text-ink-muted">
                        {storeTpl.description} Configured at business level under{" "}
                        <Link href="/dashboard/business" className="font-semibold text-brand-600 hover:underline">
                          Business Profile
                        </Link>
                        —shared consistently across every branch.
                      </p>
                    </div>
                  );
                })()}
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-ink">Storefront Theme Gallery</h3>
                      <p className="text-xs text-ink-muted">
                        Choose from five distinct retail architectures isolated to this business storefront.
                      </p>
                    </div>
                  </div>
                  <div className="mt-3 grid gap-3">
                    {Object.values(STORE_THEME_PRESETS)
                      .filter((preset) => {
                        const allowed = shop?.specs?.themes?.allowedThemes;
                        return !Array.isArray(allowed) || allowed.includes(preset.id);
                      })
                      .map((preset) => {
                      const isSelected = design.themeId === preset.id;
                      const isPublished = publishedThemeId === preset.id;
                      const canvas = preset.canvasColor || "#faf9f6";
                      const alt = preset.surfaceAltColor || "#e4ede3";
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          disabled={!canManage}
                          onClick={() => applyPreset(preset.id)}
                          aria-pressed={isSelected}
                          className={`group flex flex-col gap-3 rounded-2xl border p-3.5 text-left transition duration-200 sm:flex-row sm:items-center ${
                            isSelected
                              ? "border-primary bg-brand-50/45 ring-2 ring-primary/20 shadow-card"
                              : "border-border bg-background hover:border-border-strong hover:bg-surface-muted/70"
                          }`}
                        >
                          {/* Miniature Theme Architecture Wireframe */}
                          <div
                            aria-hidden="true"
                            className="h-20 w-full shrink-0 overflow-hidden rounded-xl border p-2 transition-transform duration-200 group-hover:scale-[1.02] sm:w-28"
                            style={{
                              backgroundColor: canvas,
                              borderColor: "rgba(12, 41, 34, 0.12)",
                            }}
                          >
                            <div className="flex items-center justify-between border-b pb-1" style={{ borderColor: alt }}>
                              <span
                                className="h-1.5 w-7 rounded-full"
                                style={{ backgroundColor: preset.primaryColor }}
                              />
                              <span
                                className="h-1.5 w-3 rounded-full"
                                style={{ backgroundColor: preset.secondaryColor }}
                              />
                            </div>
                            <div
                              className="mt-1.5 h-5 w-full rounded"
                              style={{
                                background: `linear-gradient(135deg, ${preset.primaryColor}24, ${alt})`,
                                borderRadius: preset.cardRadius === "sharp" ? "2px" : preset.cardRadius === "soft" ? "8px" : "4px",
                              }}
                            />
                            <div className="mt-1.5 grid grid-cols-3 gap-1">
                              {[0, 1, 2].map((idx) => (
                                <div
                                  key={idx}
                                  className="h-4 border"
                                  style={{
                                    backgroundColor: idx === 1 ? alt : "#ffffff",
                                    borderColor: "rgba(0,0,0,0.08)",
                                    borderRadius: preset.cardRadius === "sharp" ? "2px" : preset.cardRadius === "soft" ? "6px" : "3px",
                                  }}
                                />
                              ))}
                            </div>
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-xs font-bold text-ink">{preset.name}</span>
                                {isPublished ? (
                                  <Badge tone="success">Published</Badge>
                                ) : null}
                                {isSelected ? (
                                  <Badge tone="brand">Selected</Badge>
                                ) : null}
                              </div>
                              <span className="flex items-center gap-1">
                                <span
                                  title="Canvas"
                                  className="h-3.5 w-3.5 rounded-full border border-black/15"
                                  style={{ backgroundColor: canvas }}
                                />
                                <span
                                  title="Primary accent"
                                  className="h-3.5 w-3.5 rounded-full border border-black/15"
                                  style={{ backgroundColor: preset.primaryColor }}
                                />
                                <span
                                  title="Secondary accent"
                                  className="h-3.5 w-3.5 rounded-full border border-black/15"
                                  style={{ backgroundColor: preset.secondaryColor }}
                                />
                              </span>
                            </div>
                            {preset.tagline ? (
                              <p className="mt-0.5 text-[11px] font-semibold text-primary">
                                {preset.tagline}
                              </p>
                            ) : null}
                            <p className="mt-0.5 text-[11px] leading-relaxed text-ink-muted">
                              {preset.description}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="rounded-xl border border-border bg-surface-muted/50 p-3.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-semibold text-ink">Consistent 2027 Storefront Design System</span>
                      <p className="mt-0.5 text-ink-muted">
                        Storefronts follow your chosen industry architecture and curated palette tokens automatically for accessible contrast—no manual color pickers needed.
                      </p>
                    </div>
                    {onNavigateTab ? (
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => onNavigateTab("banners")}
                          className="rounded-lg border border-border-strong bg-surface px-2.5 py-1 text-[11px] font-semibold text-ink hover:border-brand-600 hover:text-brand-600"
                        >
                          Manage Banners →
                        </button>
                        <button
                          type="button"
                          onClick={() => onNavigateTab("categories")}
                          className="rounded-lg border border-border-strong bg-surface px-2.5 py-1 text-[11px] font-semibold text-ink hover:border-brand-600 hover:text-brand-600"
                        >
                          Category Visibility →
                        </button>
                        <button
                          type="button"
                          onClick={() => onNavigateTab("settings")}
                          className="rounded-lg border border-border-strong bg-surface px-2.5 py-1 text-[11px] font-semibold text-ink hover:border-brand-600 hover:text-brand-600"
                        >
                          Store Info →
                        </button>
                      </div>
                    ) : null}
                  </div>
                </div>
              </div>
            ) : null}

            {activeSection === "typography" ? (
              <div className="space-y-4">
                <h3 className="text-sm font-semibold text-ink">Typography Settings</h3>
                <label className="block">
                  <span className="block text-xs font-semibold text-ink-muted">Font Family</span>
                  <select
                    disabled={!canManage}
                    value={design.typography.fontFamily}
                    onChange={(e) =>
                      setDesign((p) => ({
                        ...p,
                        typography: { ...p.typography, fontFamily: e.target.value },
                      }))
                    }
                    className="mt-1.5 w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-ink"
                  >
                    {FONT_FAMILY_OPTIONS.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.label}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block">
                    <span className="block text-xs font-semibold text-ink-muted">Heading Scale</span>
                    <select
                      disabled={!canManage}
                      value={design.typography.headingScale}
                      onChange={(e) =>
                        setDesign((p) => ({
                          ...p,
                          typography: { ...p.typography, headingScale: e.target.value },
                        }))
                      }
                      className="mt-1.5 w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm capitalize text-ink"
                    >
                      {HEADING_SCALE_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block">
                    <span className="block text-xs font-semibold text-ink-muted">Body Text Size</span>
                    <select
                      disabled={!canManage}
                      value={design.typography.bodySize}
                      onChange={(e) =>
                        setDesign((p) => ({
                          ...p,
                          typography: { ...p.typography, bodySize: e.target.value },
                        }))
                      }
                      className="mt-1.5 w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm uppercase text-ink"
                    >
                      {BODY_SIZE_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              </div>
            ) : null}

            {activeSection === "headerFooter" ? (
              <div className="space-y-5">
                <div className="space-y-3">
                  <h3 className="text-sm font-semibold text-ink">Header Customization</h3>
                  <label className="block">
                    <span className="block text-xs font-semibold text-ink-muted">Header Layout</span>
                    <select
                      disabled={!canManage}
                      value={design.header.style}
                      onChange={(e) =>
                        setDesign((p) => ({
                          ...p,
                          header: { ...p.header, style: e.target.value },
                        }))
                      }
                      className="mt-1.5 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm capitalize text-ink"
                    >
                      {HEADER_STYLE_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </label>

                  <div className="flex flex-wrap gap-4">
                    <label className="inline-flex items-center gap-2 text-xs text-ink">
                      <input
                        type="checkbox"
                        disabled={!canManage}
                        checked={design.header.showSearch}
                        onChange={(e) =>
                          setDesign((p) => ({
                            ...p,
                            header: { ...p.header, showSearch: e.target.checked },
                          }))
                        }
                        className="h-4 w-4 accent-brand-600"
                      />
                      <span>Show Search Bar</span>
                    </label>
                    <label className="inline-flex items-center gap-2 text-xs text-ink">
                      <input
                        type="checkbox"
                        disabled={!canManage}
                        checked={design.header.stickyHeader}
                        onChange={(e) =>
                          setDesign((p) => ({
                            ...p,
                            header: { ...p.header, stickyHeader: e.target.checked },
                          }))
                        }
                        className="h-4 w-4 accent-brand-600"
                      />
                      <span>Sticky Header</span>
                    </label>
                    <label className="inline-flex items-center gap-2 text-xs text-ink">
                      <input
                        type="checkbox"
                        disabled={!canManage}
                        checked={design.header.showAnnouncementBar}
                        onChange={(e) =>
                          setDesign((p) => ({
                            ...p,
                            header: { ...p.header, showAnnouncementBar: e.target.checked },
                          }))
                        }
                        className="h-4 w-4 accent-brand-600"
                      />
                      <span>Announcement Bar</span>
                    </label>
                  </div>

                  {design.header.showAnnouncementBar ? (
                    <label className="block">
                      <span className="block text-xs font-semibold text-ink-muted">Announcement Text</span>
                      <input
                        type="text"
                        maxLength={140}
                        placeholder="Free delivery on orders above ₹499!"
                        disabled={!canManage}
                        value={design.header.announcementText}
                        onChange={(e) =>
                          setDesign((p) => ({
                            ...p,
                            header: { ...p.header, announcementText: e.target.value },
                          }))
                        }
                        className="mt-1.5 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-ink"
                      />
                    </label>
                  ) : null}
                </div>

                <div className="space-y-3 border-t border-border pt-4">
                  <h3 className="text-sm font-semibold text-ink">Footer Customization</h3>
                  <div className="flex flex-wrap gap-4">
                    <label className="inline-flex items-center gap-2 text-xs text-ink">
                      <input
                        type="checkbox"
                        disabled={!canManage}
                        checked={design.footer.showFooter}
                        onChange={(e) =>
                          setDesign((p) => ({
                            ...p,
                            footer: { ...p.footer, showFooter: e.target.checked },
                          }))
                        }
                        className="h-4 w-4 accent-brand-600"
                      />
                      <span>Show Footer</span>
                    </label>
                    <label className="inline-flex items-center gap-2 text-xs text-ink">
                      <input
                        type="checkbox"
                        disabled={!canManage}
                        checked={design.footer.showContactInfo}
                        onChange={(e) =>
                          setDesign((p) => ({
                            ...p,
                            footer: { ...p.footer, showContactInfo: e.target.checked },
                          }))
                        }
                        className="h-4 w-4 accent-brand-600"
                      />
                      <span>Show Contact Info</span>
                    </label>
                    <label className="inline-flex items-center gap-2 text-xs text-ink">
                      <input
                        type="checkbox"
                        disabled={!canManage}
                        checked={design.footer.showOperatingHours}
                        onChange={(e) =>
                          setDesign((p) => ({
                            ...p,
                            footer: { ...p.footer, showOperatingHours: e.target.checked },
                          }))
                        }
                        className="h-4 w-4 accent-brand-600"
                      />
                      <span>Show Operating Hours</span>
                    </label>
                  </div>

                  <label className="block">
                    <span className="block text-xs font-semibold text-ink-muted">Footer Note</span>
                    <textarea
                      rows={2}
                      maxLength={240}
                      placeholder="Thank you for shopping with us."
                      disabled={!canManage}
                      value={design.footer.footerText}
                      onChange={(e) =>
                        setDesign((p) => ({
                          ...p,
                          footer: { ...p.footer, footerText: e.target.value },
                        }))
                      }
                      className="mt-1.5 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-ink"
                    />
                  </label>
                </div>
              </div>
            ) : null}

            {activeSection === "sections" ? (
              <div className="space-y-4">
                <h3 className="text-sm font-semibold text-ink">Homepage Section Configuration</h3>

                <div className="space-y-3 rounded-xl border border-border bg-background p-3.5">
                  <label className="flex items-center justify-between text-xs font-semibold text-ink">
                    <span>Hero Banner</span>
                    <input
                      type="checkbox"
                      disabled={!canManage}
                      checked={design.homepageSections.heroBanner.enabled}
                      onChange={(e) =>
                        setDesign((p) => ({
                          ...p,
                          homepageSections: {
                            ...p.homepageSections,
                            heroBanner: { ...p.homepageSections.heroBanner, enabled: e.target.checked },
                          },
                        }))
                      }
                      className="h-4 w-4 accent-brand-600"
                    />
                  </label>
                  {design.homepageSections.heroBanner.enabled ? (
                    <div className="space-y-2.5 pt-1">
                      <input
                        type="text"
                        maxLength={120}
                        placeholder="Hero headline (defaults to Store Name)"
                        disabled={!canManage}
                        value={design.homepageSections.heroBanner.title}
                        onChange={(e) =>
                          setDesign((p) => ({
                            ...p,
                            homepageSections: {
                              ...p.homepageSections,
                              heroBanner: { ...p.homepageSections.heroBanner, title: e.target.value },
                            },
                          }))
                        }
                        className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-ink"
                      />
                      <input
                        type="text"
                        maxLength={240}
                        placeholder="Hero subtitle (defaults to Tagline)"
                        disabled={!canManage}
                        value={design.homepageSections.heroBanner.subtitle}
                        onChange={(e) =>
                          setDesign((p) => ({
                            ...p,
                            homepageSections: {
                              ...p.homepageSections,
                              heroBanner: { ...p.homepageSections.heroBanner, subtitle: e.target.value },
                            },
                          }))
                        }
                        className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-ink"
                      />
                      <input
                        type="text"
                        maxLength={40}
                        placeholder="CTA button label"
                        disabled={!canManage}
                        value={design.homepageSections.heroBanner.ctaLabel}
                        onChange={(e) =>
                          setDesign((p) => ({
                            ...p,
                            homepageSections: {
                              ...p.homepageSections,
                              heroBanner: { ...p.homepageSections.heroBanner, ctaLabel: e.target.value },
                            },
                          }))
                        }
                        className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-ink"
                      />
                    </div>
                  ) : null}
                </div>

                <div className="space-y-2 rounded-xl border border-border bg-background p-3.5">
                  <label className="flex items-center justify-between text-xs font-semibold text-ink">
                    <span>Featured Categories</span>
                    <input
                      type="checkbox"
                      disabled={!canManage}
                      checked={design.homepageSections.featuredCategories.enabled}
                      onChange={(e) =>
                        setDesign((p) => ({
                          ...p,
                          homepageSections: {
                            ...p.homepageSections,
                            featuredCategories: {
                              ...p.homepageSections.featuredCategories,
                              enabled: e.target.checked,
                            },
                          },
                        }))
                      }
                      className="h-4 w-4 accent-brand-600"
                    />
                  </label>
                  {design.homepageSections.featuredCategories.enabled ? (
                    <input
                      type="text"
                      maxLength={80}
                      disabled={!canManage}
                      value={design.homepageSections.featuredCategories.title}
                      onChange={(e) =>
                        setDesign((p) => ({
                          ...p,
                          homepageSections: {
                            ...p.homepageSections,
                            featuredCategories: {
                              ...p.homepageSections.featuredCategories,
                              title: e.target.value,
                            },
                          },
                        }))
                      }
                      className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-ink"
                    />
                  ) : null}
                </div>

                <div className="space-y-2 rounded-xl border border-border bg-background p-3.5">
                  <label className="flex items-center justify-between text-xs font-semibold text-ink">
                    <span>Featured Products Grid</span>
                    <input
                      type="checkbox"
                      disabled={!canManage}
                      checked={design.homepageSections.featuredProducts.enabled}
                      onChange={(e) =>
                        setDesign((p) => ({
                          ...p,
                          homepageSections: {
                            ...p.homepageSections,
                            featuredProducts: {
                              ...p.homepageSections.featuredProducts,
                              enabled: e.target.checked,
                            },
                          },
                        }))
                      }
                      className="h-4 w-4 accent-brand-600"
                    />
                  </label>
                  {design.homepageSections.featuredProducts.enabled ? (
                    <div className="grid gap-2 sm:grid-cols-3">
                      <input
                        type="text"
                        maxLength={80}
                        disabled={!canManage}
                        value={design.homepageSections.featuredProducts.title}
                        onChange={(e) =>
                          setDesign((p) => ({
                            ...p,
                            homepageSections: {
                              ...p.homepageSections,
                              featuredProducts: {
                                ...p.homepageSections.featuredProducts,
                                title: e.target.value,
                              },
                            },
                          }))
                        }
                        className="rounded-xl border border-border bg-surface px-3 py-2 text-xs text-ink sm:col-span-2"
                      />
                      <input
                        type="number"
                        min={4}
                        max={48}
                        disabled={!canManage}
                        value={design.homepageSections.featuredProducts.maxItems}
                        onChange={(e) =>
                          setDesign((p) => ({
                            ...p,
                            homepageSections: {
                              ...p.homepageSections,
                              featuredProducts: {
                                ...p.homepageSections.featuredProducts,
                                maxItems: Number(e.target.value || 12),
                              },
                            },
                          }))
                        }
                        className="rounded-xl border border-border bg-surface px-3 py-2 text-xs text-ink"
                      />
                    </div>
                  ) : null}
                </div>

                <div className="flex flex-wrap gap-4 pt-1">
                  <label className="inline-flex items-center gap-2 text-xs text-ink">
                    <input
                      type="checkbox"
                      disabled={!canManage}
                      checked={design.homepageSections.storeHighlights.enabled}
                      onChange={(e) =>
                        setDesign((p) => ({
                          ...p,
                          homepageSections: {
                            ...p.homepageSections,
                            storeHighlights: { enabled: e.target.checked },
                          },
                        }))
                      }
                      className="h-4 w-4 accent-brand-600"
                    />
                    <span>Delivery & Trust Highlights</span>
                  </label>
                  <label className="inline-flex items-center gap-2 text-xs text-ink">
                    <input
                      type="checkbox"
                      disabled={!canManage}
                      checked={design.homepageSections.aboutStore.enabled}
                      onChange={(e) =>
                        setDesign((p) => ({
                          ...p,
                          homepageSections: {
                            ...p.homepageSections,
                            aboutStore: { enabled: e.target.checked },
                          },
                        }))
                      }
                      className="h-4 w-4 accent-brand-600"
                    />
                    <span>About Store Section</span>
                  </label>
                </div>
              </div>
            ) : null}

            {activeSection === "cardsButtons" ? (
              <div className="space-y-5">
                <div className="space-y-3">
                  <h3 className="text-sm font-semibold text-ink">Product Card Layout</h3>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <label className="block"><span className="block text-xs font-semibold text-ink-muted">Shopping layout</span><select className="mt-1 w-full rounded-lg border border-border bg-surface p-2" disabled={!canManage} value={design.productCard.layout || "grid"} onChange={e => setDesign(p => ({ ...p, productCard: { ...p.productCard, layout: e.target.value } }))}><option value="grid">Visual grid</option><option value="list">Quick-order list</option></select></label>
                      <label className="block">
                      <span className="block text-xs font-semibold text-ink-muted">Desktop Columns</span>
                      <select
                        disabled={!canManage}
                        value={design.productCard.columnsDesktop}
                        onChange={(e) =>
                          setDesign((p) => ({
                            ...p,
                            productCard: { ...p.productCard, columnsDesktop: Number(e.target.value) },
                          }))
                        }
                        className="mt-1.5 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-ink"
                      >
                        <option value={3}>3 Columns</option>
                        <option value={4}>4 Columns</option>
                      </select>
                    </label>
                    <label className="block">
                      <span className="block text-xs font-semibold text-ink-muted">Image Ratio</span>
                      <select
                        disabled={!canManage}
                        value={design.productCard.imageRatio}
                        onChange={(e) =>
                          setDesign((p) => ({
                            ...p,
                            productCard: { ...p.productCard, imageRatio: e.target.value },
                          }))
                        }
                        className="mt-1.5 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs capitalize text-ink"
                      >
                        {IMAGE_RATIO_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block">
                      <span className="block text-xs font-semibold text-ink-muted">Card Surface</span>
                      <select
                        disabled={!canManage}
                        value={design.productCard.cardStyle}
                        onChange={(e) =>
                          setDesign((p) => ({
                            ...p,
                            productCard: { ...p.productCard, cardStyle: e.target.value },
                          }))
                        }
                        className="mt-1.5 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs capitalize text-ink"
                      >
                        {CARD_STYLE_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <div className="flex flex-wrap gap-4">
                    <label className="inline-flex items-center gap-2 text-xs text-ink">
                      <input
                        type="checkbox"
                        disabled={!canManage}
                        checked={design.productCard.showCategory}
                        onChange={(e) =>
                          setDesign((p) => ({
                            ...p,
                            productCard: { ...p.productCard, showCategory: e.target.checked },
                          }))
                        }
                        className="h-4 w-4 accent-brand-600"
                      />
                      <span>Show Category</span>
                    </label>
                    <label className="inline-flex items-center gap-2 text-xs text-ink">
                      <input
                        type="checkbox"
                        disabled={!canManage}
                        checked={design.productCard.showStockBadge}
                        onChange={(e) =>
                          setDesign((p) => ({
                            ...p,
                            productCard: { ...p.productCard, showStockBadge: e.target.checked },
                          }))
                        }
                        className="h-4 w-4 accent-brand-600"
                      />
                      <span>Show Stock Badge</span>
                    </label>
                    <label className="inline-flex items-center gap-2 text-xs text-ink">
                      <input
                        type="checkbox"
                        disabled={!canManage}
                        checked={design.productCard.showDescription}
                        onChange={(e) =>
                          setDesign((p) => ({
                            ...p,
                            productCard: { ...p.productCard, showDescription: e.target.checked },
                          }))
                        }
                        className="h-4 w-4 accent-brand-600"
                      />
                      <span>Show Short Description</span>
                    </label>
                  </div>
                </div>

                <div className="space-y-3 border-t border-border pt-4">
                  <h3 className="text-sm font-semibold text-ink">Button & Component Styling</h3>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <label className="block">
                      <span className="block text-xs font-semibold text-ink-muted">Button Style</span>
                      <select
                        disabled={!canManage}
                        value={design.components.buttonStyle}
                        onChange={(e) =>
                          setDesign((p) => ({
                            ...p,
                            components: { ...p.components, buttonStyle: e.target.value },
                          }))
                        }
                        className="mt-1.5 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs capitalize text-ink"
                      >
                        {BUTTON_STYLE_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block">
                      <span className="block text-xs font-semibold text-ink-muted">Button Radius</span>
                      <select
                        disabled={!canManage}
                        value={design.components.buttonRadius}
                        onChange={(e) =>
                          setDesign((p) => ({
                            ...p,
                            components: { ...p.components, buttonRadius: e.target.value },
                          }))
                        }
                        className="mt-1.5 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs capitalize text-ink"
                      >
                        {RADIUS_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block">
                      <span className="block text-xs font-semibold text-ink-muted">Card Radius</span>
                      <select
                        disabled={!canManage}
                        value={design.components.cardRadius}
                        onChange={(e) =>
                          setDesign((p) => ({
                            ...p,
                            components: { ...p.components, cardRadius: e.target.value },
                          }))
                        }
                        className="mt-1.5 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs capitalize text-ink"
                      >
                        {CARD_RADIUS_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                </div>
              </div>
            ) : null}

            {activeSection === "branding" ? (
              <div className="space-y-5">
                <div>
                  <h3 className="text-sm font-semibold text-ink">Logo &amp; Favicon Configuration</h3>
                  <p className="mt-0.5 text-xs text-ink-muted">
                    Configure your storefront header emblem and browser tab icon with clean preview surfaces.
                  </p>
                </div>

                <div className="space-y-2.5 rounded-xl border border-border bg-background p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-ink">Storefront Logo</span>
                    <div className="flex items-center gap-2">
                      {canManage ? (
                        <label className="cursor-pointer rounded-lg border border-border-strong bg-surface px-2.5 py-1 text-[11px] font-semibold text-ink transition hover:bg-surface-muted">
                          {uploadingBrandField === "logoUrl" ? "Uploading..." : design.branding.logoUrl ? "Replace" : "Upload Image"}
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp,image/gif"
                            disabled={Boolean(uploadingBrandField)}
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              e.target.value = "";
                              handleBrandImageUpload("logoUrl", f);
                            }}
                            className="hidden"
                          />
                        </label>
                      ) : null}
                      {design.branding.logoUrl && canManage ? (
                        <button
                          type="button"
                          onClick={() =>
                            setDesign((p) => ({
                              ...p,
                              branding: { ...p.branding, logoUrl: "" },
                            }))
                          }
                          className="text-[11px] font-semibold text-danger hover:underline"
                        >
                          Remove
                        </button>
                      ) : null}
                    </div>
                  </div>
                  <input
                    type="text"
                    aria-label="Storefront Logo URL"
                    placeholder="https://example.com/logo.png"
                    disabled={!canManage}
                    value={design.branding.logoUrl}
                    onChange={(e) =>
                      setDesign((p) => ({
                        ...p,
                        branding: { ...p.branding, logoUrl: e.target.value },
                      }))
                    }
                    className={`w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-ink ${getInvalidFieldClass(Boolean(fieldErrors["branding.logoUrl"]))}`}
                  />
                  <InlineFieldError id="err-branding-logo" error={fieldErrors["branding.logoUrl"]} />
                  <div className="flex items-center gap-3 rounded-xl border border-dashed border-border-strong bg-surface p-3">
                    {design.branding.logoUrl ? (
                      <img
                        src={design.branding.logoUrl}
                        alt="Logo preview"
                        className="h-12 w-12 shrink-0 rounded-xl border border-border bg-porcelain object-contain p-1"
                      />
                    ) : (
                      <div
                        className="grid h-12 w-12 shrink-0 place-items-center rounded-xl text-sm font-bold text-white"
                        style={{ backgroundColor: design.primaryColor }}
                      >
                        {(shop?.shopName || business?.name || "S").slice(0, 1).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-ink">Header Brand Preview</p>
                      <p className="text-[11px] text-ink-muted">
                        Recommended: square PNG or SVG (minimum 128×128 px).
                      </p>
                    </div>
                  </div>
                </div>

                <div className="space-y-2.5 rounded-xl border border-border bg-background p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-ink">Favicon</span>
                    <div className="flex items-center gap-2">
                      {canManage ? (
                        <label className="cursor-pointer rounded-lg border border-border-strong bg-surface px-2.5 py-1 text-[11px] font-semibold text-ink transition hover:bg-surface-muted">
                          {uploadingBrandField === "faviconUrl" ? "Uploading..." : design.branding.faviconUrl ? "Replace" : "Upload Image"}
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp,image/gif"
                            disabled={Boolean(uploadingBrandField)}
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              e.target.value = "";
                              handleBrandImageUpload("faviconUrl", f);
                            }}
                            className="hidden"
                          />
                        </label>
                      ) : null}
                      {design.branding.faviconUrl && canManage ? (
                        <button
                          type="button"
                          onClick={() =>
                            setDesign((p) => ({
                              ...p,
                              branding: { ...p.branding, faviconUrl: "" },
                            }))
                          }
                          className="text-[11px] font-semibold text-danger hover:underline"
                        >
                          Remove
                        </button>
                      ) : null}
                    </div>
                  </div>
                  <input
                    type="text"
                    aria-label="Favicon URL"
                    placeholder="https://example.com/favicon.ico"
                    disabled={!canManage}
                    value={design.branding.faviconUrl}
                    onChange={(e) =>
                      setDesign((p) => ({
                        ...p,
                        branding: { ...p.branding, faviconUrl: e.target.value },
                      }))
                    }
                    className={`w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-ink ${getInvalidFieldClass(Boolean(fieldErrors["branding.faviconUrl"]))}`}
                  />
                  <InlineFieldError id="err-branding-favicon" error={fieldErrors["branding.faviconUrl"]} />
                  <div className="flex items-center gap-3 rounded-xl border border-dashed border-border-strong bg-surface p-3">
                    {design.branding.faviconUrl ? (
                      <img
                        src={design.branding.faviconUrl}
                        alt="Favicon preview"
                        className="h-8 w-8 shrink-0 rounded-lg border border-border bg-porcelain object-contain p-1"
                      />
                    ) : (
                      <div className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-border bg-surface-muted text-[10px] font-bold text-ink-muted">
                        ICO
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-ink">Browser Tab Preview</p>
                      <p className="text-[11px] text-ink-muted">
                        Displayed in browser tabs and bookmarks (16×16 or 32×32 px).
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        </div>

        {/* Right Live Preview Column */}
        <div className="space-y-3 xl:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-xl)] border border-border bg-surface px-4 py-3 shadow-[var(--shadow-card)]">
            <span className="text-xs font-semibold text-ink">Live Storefront Preview</span>
            <div className="flex items-center gap-1.5">
              {VIEWPORT_OPTIONS.map((vp) => (
                <button
                  key={vp.id}
                  type="button"
                  onClick={() => setViewport(vp.id)}
                  className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
                    viewport === vp.id
                      ? "bg-brand-600 text-white"
                      : "border border-border bg-background text-ink-muted hover:bg-surface-muted"
                  }`}
                >
                  {vp.label}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto rounded-[var(--radius-xl)] border border-border bg-surface-muted/50 p-4">
            <div
              data-theme={resolveCanonicalThemeId(design.themeId, "nexora")}
              style={{
                ...previewVars,
                backgroundColor: previewVars["--vv-store-bg"],
                color: previewVars["--vv-store-ink"],
              }}
              className={`${VIEWPORT_OPTIONS.find((v) => v.id === viewport)?.widthClass || "w-full"} overflow-hidden rounded-2xl border border-border shadow-md transition-all`}
            >
              {/* Announcement Bar */}
              {design.header.showAnnouncementBar ? (
                <div
                  className="px-3 py-1.5 text-center text-[11px] font-semibold text-white"
                  style={{ backgroundColor: design.secondaryColor }}
                >
                  {design.header.announcementText || "Free delivery on eligible orders!"}
                </div>
              ) : null}

              {/* Header */}
              <div
                className={`flex items-center gap-3 border-b border-border bg-surface px-4 py-3 ${
                  design.header.style === "centered" ? "flex-col text-center" : "justify-between"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  {design.branding.logoUrl ? (
                    <img
                      src={design.branding.logoUrl}
                      alt={shop?.shopName || "Store"}
                      className="h-8 w-8 rounded-lg border border-border object-cover"
                    />
                  ) : (
                    <div
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-xs font-bold text-white"
                      style={{ backgroundColor: design.primaryColor }}
                    >
                      {(shop?.shopName || business?.name || "S").slice(0, 1).toUpperCase()}
                    </div>
                  )}
                  <span className="text-sm font-bold text-ink">
                    {shop?.shopName || business?.name || "Your Store Name"}
                  </span>
                </div>

                {design.header.showSearch && design.header.style !== "minimal" ? (
                  <div className="hidden max-w-[180px] flex-1 rounded-lg border border-border bg-background px-2.5 py-1 text-[11px] text-ink-muted sm:block">
                    Search products...
                  </div>
                ) : null}

                <span
                  className={`px-3 py-1 text-[11px] font-semibold ${previewClasses.buttonRadiusClass}`}
                  style={buttonPreviewStyle}
                >
                  Cart (0)
                </span>
              </div>

              {/* Hero Section */}
              {design.homepageSections.heroBanner.enabled ? (
                <div
                  className="px-5 py-6"
                  style={{
                    background: `linear-gradient(135deg, ${design.primaryColor}15, ${design.secondaryColor}12)`,
                  }}
                >
                  <h4
                    className={`font-bold text-ink ${
                      design.typography.headingScale === "bold"
                        ? "text-2xl"
                        : design.typography.headingScale === "compact"
                          ? "text-base"
                          : "text-xl"
                    }`}
                  >
                    {design.homepageSections.heroBanner.title ||
                      shop?.shopName ||
                      business?.name ||
                      "Welcome to Our Store"}
                  </h4>
                  <p className="mt-1 text-xs text-ink-muted">
                    {design.homepageSections.heroBanner.subtitle ||
                      shop?.tagline ||
                      "Quality products delivered right to your doorstep."}
                  </p>
                  <button
                    type="button"
                    className={`mt-3 px-4 py-1.5 text-xs font-semibold ${previewClasses.buttonRadiusClass}`}
                    style={buttonPreviewStyle}
                  >
                    {design.homepageSections.heroBanner.ctaLabel || "Shop Now"}
                  </button>
                </div>
              ) : null}

              {/* Featured Categories */}
              {design.homepageSections.featuredCategories.enabled ? (
                <div className="px-4 pt-4">
                  <p className="text-xs font-semibold text-ink">
                    {design.homepageSections.featuredCategories.title || "Shop by Category"}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {["All", "Groceries", "Beverages", "Essentials"].map((cat, idx) => (
                      <span
                        key={cat}
                        className={`px-2.5 py-1 text-[10px] font-semibold ${previewClasses.buttonRadiusClass}`}
                        style={
                          idx === 0
                            ? { backgroundColor: design.primaryColor, color: "#fff" }
                            : { border: "1px solid var(--color-border)", color: "var(--color-ink)" }
                        }
                      >
                        {cat}
                      </span>
                    ))}
                  </div>
                </div>
              ) : null}

              {/* Featured Products */}
              {design.homepageSections.featuredProducts.enabled ? (
                <div className="p-4">
                  <p className="mb-2.5 text-xs font-semibold text-ink">
                    {design.homepageSections.featuredProducts.title || "Featured Products"}
                  </p>
                  <div
                    className={`grid gap-3 ${
                      viewport === "mobile"
                        ? "grid-cols-2"
                        : design.productCard.columnsDesktop === 4 && viewport === "desktop"
                          ? "grid-cols-4"
                          : "grid-cols-3"
                    }`}
                  >
                    {previewProducts.map((p) => (
                      <div
                        key={p.id}
                        className={`flex flex-col overflow-hidden p-2.5 ${previewClasses.cardRadiusClass} ${previewClasses.cardSurfaceClass}`}
                      >
                        <div
                          className={`mb-2 w-full overflow-hidden rounded-lg bg-surface-muted ${previewClasses.imageAspectClass}`}
                        >
                          {p.imageUrl ? (
                            <img src={p.imageUrl} alt={p.name} className="h-full w-full object-cover" />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-[10px] text-ink-muted">
                              Image
                            </div>
                          )}
                        </div>
                        {design.productCard.showCategory ? (
                          <span className="text-[10px] font-semibold" style={{ color: design.primaryColor }}>
                            {p.categoryName || "General"}
                          </span>
                        ) : null}
                        <p className="truncate text-xs font-semibold text-ink">{p.name}</p>
                        {design.productCard.showStockBadge ? (
                          <span className="text-[10px] text-ink-muted">
                            {Number(p.availableStock || 0) > 0 ? "In stock" : "Out of stock"}
                          </span>
                        ) : null}
                        <div className="mt-2 flex items-center justify-between gap-1">
                          <span className="text-xs font-bold text-ink">
                            {formatCurrency(p.sellingPrice || 0)}
                          </span>
                          <span
                            className={`px-2 py-0.5 text-[10px] font-semibold ${previewClasses.buttonRadiusClass}`}
                            style={buttonPreviewStyle}
                          >
                            Add
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}

              {/* Footer */}
              {design.footer.showFooter ? (
                <div
                  className="border-t border-border px-4 py-3 text-[11px] text-white/90"
                  style={{ backgroundColor: design.secondaryColor }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold">
                      {shop?.shopName || business?.name || "Storefront"}
                    </span>
                    {design.footer.showOperatingHours && business?.operatingHours ? (
                      <span className="text-[10px] opacity-80">{business.operatingHours}</span>
                    ) : null}
                  </div>
                  {design.footer.footerText ? (
                    <p className="mt-1 text-[10px] opacity-80">{design.footer.footerText}</p>
                  ) : null}
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
