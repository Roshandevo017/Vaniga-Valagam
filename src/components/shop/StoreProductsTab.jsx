"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useFlash } from "@/components/providers/FlashNotificationProvider";
import { useTranslation } from "@/components/providers/LanguageProvider";
import { Badge } from "@/components/ui/Badge";
import {
  focusFirstInvalidField,
  getInvalidFieldClass,
  InlineFieldError,
} from "@/components/ui/InlineFieldError";
import {
  AVAILABILITY_MODES,
  isValidSafeProductImageUrl,
  ONLINE_VISIBILITY_OPTIONS,
} from "@/lib/shop/products";

export default function StoreProductsTab({
  products = [],
  categories = [],
  permissions,
  onTogglePublish,
  onShopUpdated,
}) {
  const flash = useFlash();
  const { t: ui, formatCurrency } = useTranslation();
  const formRef = useRef(null);
  const canManage = Boolean(permissions?.canManageCatalog);

  const [search, setSearch] = useState("");
  const [publishFilter, setPublishFilter] = useState("ALL");
  const [activeFilter, setActiveFilter] = useState("ALL");
  const [tagFilter, setTagFilter] = useState("ALL");

  const [editingProduct, setEditingProduct] = useState(null);
  const [saving, setSaving] = useState(false);
  const [uploadingField, setUploadingField] = useState("");
  const [galleryUrlInput, setGalleryUrlInput] = useState("");
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [invStatus, setInvStatus] = useState(null);
  const [syncingStock, setSyncingStock] = useState(false);

  const loadInventoryStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/v1/shop/inventory", { cache: "no-store" });
      const json = await res.json();
      if (res.ok && json.success) {
        setInvStatus(json.data);
      }
    } catch {
      // Non-blocking summary
    }
  }, []);

  useEffect(() => {
    loadInventoryStatus();
  }, [loadInventoryStatus]);

  const handleSyncReservations = async () => {
    setSyncingStock(true);
    try {
      const res = await fetch("/api/v1/shop/inventory", { method: "POST" });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || "Failed to synchronize reservations.");
      }
      flash.success(
        `Inventory synced (${json.data.activeReservations} active reservations, ${json.data.updatedItems} item(s) reconciled).`
      );
      await loadInventoryStatus();
      if (onShopUpdated) await onShopUpdated();
    } catch (err) {
      flash.error(err.message || "Unable to synchronize inventory.");
    } finally {
      setSyncingStock(false);
    }
  };

  const [form, setForm] = useState({
    isPublished: false,
    categoryId: "",
    imageUrl: "",
    galleryImages: [],
    onlineDescription: "",
    onlineSellingPrice: "",
    onlineVisibility: "VISIBLE",
    isFeatured: false,
    isBestseller: false,
    seoTitle: "",
    seoDescription: "",
    seoKeywords: "",
    availabilityMode: "TRACK_INVENTORY",
    maxOrderQuantity: "",
  });

  const openEditor = (product) => {
    setError("");
    setFieldErrors({});
    setGalleryUrlInput("");
    setEditingProduct(product);
    setForm({
      isPublished: Boolean(product.isPublished),
      categoryId: product.categoryId || "",
      imageUrl: product.imageUrl || "",
      galleryImages: Array.isArray(product.galleryImages) ? product.galleryImages : [],
      onlineDescription: product.onlineDescription || "",
      onlineSellingPrice:
        product.onlineSellingPrice !== null && product.onlineSellingPrice !== undefined
          ? String(product.onlineSellingPrice)
          : "",
      onlineVisibility: product.onlineVisibility || "VISIBLE",
      isFeatured: Boolean(product.isFeatured),
      isBestseller: Boolean(product.isBestseller),
      seoTitle: product.seoTitle || "",
      seoDescription: product.seoDescription || "",
      seoKeywords: product.seoKeywords || "",
      availabilityMode: product.availabilityMode || "TRACK_INVENTORY",
      maxOrderQuantity:
        product.maxOrderQuantity !== null && product.maxOrderQuantity !== undefined
          ? String(product.maxOrderQuantity)
          : "",
    });
  };

  const handleImageUpload = async (target, file) => {
    if (!file) return;
    setUploadingField(target);
    setError("");
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/v1/shop/banners/upload", {
        method: "POST",
        body: fd,
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || "Failed to upload product image.");
      }
      if (target === "primary") {
        setForm((prev) => ({ ...prev, imageUrl: json.data.imageUrl }));
      } else {
        setForm((prev) => ({
          ...prev,
          galleryImages: [...prev.galleryImages, json.data.imageUrl].slice(0, 8),
        }));
      }
      flash.success("Product image uploaded.");
    } catch (err) {
      const msg = err.message || "Unable to upload image.";
      setError(msg);
      flash.error(msg);
    } finally {
      setUploadingField("");
    }
  };

  const handleAddGalleryUrl = () => {
    const trimmed = galleryUrlInput.trim();
    if (!trimmed) return;
    if (!isValidSafeProductImageUrl(trimmed)) {
      setFieldErrors((prev) => ({
        ...prev,
        galleryImages: "Gallery image URL must start with http://, https://, or /.",
      }));
      return;
    }
    setFieldErrors((prev) => ({ ...prev, galleryImages: undefined }));
    setForm((prev) => ({
      ...prev,
      galleryImages: prev.galleryImages.includes(trimmed)
        ? prev.galleryImages
        : [...prev.galleryImages, trimmed].slice(0, 8),
    }));
    setGalleryUrlInput("");
  };

  const validateClient = useCallback((candidate) => {
    const errs = {};
    if (candidate.imageUrl && !isValidSafeProductImageUrl(candidate.imageUrl)) {
      errs.imageUrl = "Primary image URL must start with http://, https://, or /.";
    }
    if (
      candidate.onlineSellingPrice !== "" &&
      (!Number.isFinite(Number(candidate.onlineSellingPrice)) ||
        Number(candidate.onlineSellingPrice) < 0)
    ) {
      errs.onlineSellingPrice = "Online selling price must be 0 or greater.";
    }
    if (candidate.maxOrderQuantity !== "") {
      const qty = Number(candidate.maxOrderQuantity);
      if (!Number.isInteger(qty) || qty < 1 || qty > 9999) {
        errs.maxOrderQuantity = "Max order quantity must be an integer between 1 and 9999.";
      }
    }
    return errs;
  }, []);

  const handleSaveProduct = async (e) => {
    e.preventDefault();
    if (!editingProduct) return;
    const errs = validateClient(form);
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      setError(Object.values(errs)[0]);
      requestAnimationFrame(() => focusFirstInvalidField(formRef.current));
      return;
    }

    setSaving(true);
    setError("");
    setFieldErrors({});
    try {
      const res = await fetch(`/api/v1/shop/products/${editingProduct.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          categoryId: form.categoryId || null,
          onlineSellingPrice:
            form.onlineSellingPrice !== "" ? Number(form.onlineSellingPrice) : null,
          maxOrderQuantity:
            form.maxOrderQuantity !== "" ? Number(form.maxOrderQuantity) : null,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        const srvErrs = json?.error?.details?.fieldErrors || {};
        if (Object.keys(srvErrs).length > 0) {
          setFieldErrors(srvErrs);
          requestAnimationFrame(() => focusFirstInvalidField(formRef.current));
        }
        throw new Error(json?.error?.message || "Failed to update storefront product.");
      }

      flash.success(`Storefront settings saved for "${editingProduct.name}".`);
      setEditingProduct(null);
      if (onShopUpdated) await onShopUpdated();
    } catch (err) {
      const msg = err.message || "Unable to update storefront product.";
      setError(msg);
      flash.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      if (publishFilter === "PUBLISHED" && !p.isPublished) return false;
      if (publishFilter === "UNPUBLISHED" && p.isPublished) return false;
      if (activeFilter === "ACTIVE" && !p.isActive) return false;
      if (activeFilter === "INACTIVE" && p.isActive) return false;
      if (tagFilter === "FEATURED" && !p.isFeatured) return false;
      if (tagFilter === "BESTSELLER" && !p.isBestseller) return false;
      if (tagFilter === "IN_STOCK" && Number(p.availableStock || 0) <= 0) return false;
      if (tagFilter === "OUT_OF_STOCK" && Number(p.availableStock || 0) > 0) return false;

      if (!search.trim()) return true;
      const q = search.trim().toLowerCase();
      return (
        p.name?.toLowerCase().includes(q) ||
        p.sku?.toLowerCase().includes(q) ||
        p.categoryName?.toLowerCase().includes(q)
      );
    });
  }, [products, publishFilter, activeFilter, tagFilter, search]);

  return (
    <div className="space-y-5">
      {/* Filters */}
      <div className="flex flex-col gap-3 rounded-[var(--radius-xl)] border border-border bg-surface p-4 shadow-[var(--shadow-card)] lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <input
            aria-label="Search products by name, SKU, or category..."
            type="search"
            placeholder="Search products by name, SKU, or category..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full max-w-xs rounded-xl border border-border bg-background px-3 py-2 text-xs text-ink"
          />
          <select
            aria-label="Filter by publication status"
            value={publishFilter}
            onChange={(e) => setPublishFilter(e.target.value)}
            className="rounded-xl border border-border bg-background px-3 py-2 text-xs text-ink"
          >
            <option value="ALL">All Online Statuses</option>
            <option value="PUBLISHED">Published Online</option>
            <option value="UNPUBLISHED">Unpublished</option>
          </select>
          <select
            aria-label="Filter by system activation"
            value={activeFilter}
            onChange={(e) => setActiveFilter(e.target.value)}
            className="rounded-xl border border-border bg-background px-3 py-2 text-xs text-ink"
          >
            <option value="ALL">All System States</option>
            <option value="ACTIVE">Active in Catalog</option>
            <option value="INACTIVE">Inactive in Catalog</option>
          </select>
          <select
            aria-label="Filter by designation or stock"
            value={tagFilter}
            onChange={(e) => setTagFilter(e.target.value)}
            className="rounded-xl border border-border bg-background px-3 py-2 text-xs text-ink"
          >
            <option value="ALL">All Highlights & Stock</option>
            <option value="FEATURED">Featured Only</option>
            <option value="BESTSELLER">Bestsellers Only</option>
            <option value="IN_STOCK">In Stock</option>
            <option value="OUT_OF_STOCK">Out of Stock</option>
          </select>
        </div>

        <Link
          href="/dashboard/products"
          className="text-xs font-semibold text-brand-600 hover:underline"
        >
          Manage Base Products, SKUs & Variants →
        </Link>
      </div>

      {error ? (
        <div role="alert" className="rounded-xl border border-danger-200 bg-danger-50 px-4 py-3 text-xs text-danger dark:bg-danger-50/40">
          {error}
        </div>
      ) : null}

      {/* Storefront Product Editor */}
      {editingProduct ? (
        <form
          ref={formRef}
          onSubmit={handleSaveProduct}
          noValidate
          className="space-y-5 rounded-[var(--radius-xl)] border border-border bg-surface p-5 shadow-[var(--shadow-card)]"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
            <div>
              <h3 className="text-sm font-semibold text-ink">
                Storefront Settings: {editingProduct.name}
              </h3>
              <p className="text-[11px] text-ink-muted">
                SKU: {editingProduct.sku || "—"} · Base POS Price: {formatCurrency(editingProduct.sellingPrice)} · System Status:{" "}
                {editingProduct.isActive ? "Active" : "Inactive"}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Link
                href={`/dashboard/products/${editingProduct.id}`}
                className="rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-semibold text-brand-600 hover:bg-surface-muted"
              >
                Edit Base SKU / Variants
              </Link>
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="rounded-xl border border-border px-3 py-1.5 text-xs font-semibold text-ink-muted hover:bg-surface-muted"
              >
                Cancel
              </button>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {/* Publication & Visibility */}
            <div className="space-y-3 rounded-xl border border-border bg-background p-4">
              <p className="text-xs font-semibold text-ink">Online Publication & Visibility</p>
              <label className="flex cursor-pointer items-center gap-2 text-xs text-ink">
                <input
                  type="checkbox"
                  checked={form.isPublished}
                  onChange={(e) => setForm((p) => ({ ...p, isPublished: e.target.checked }))}
                  className="h-4 w-4 accent-brand-600"
                />
                <span>Published to Online Storefront</span>
              </label>
              <label className="block">
                <span className="block text-[11px] font-semibold text-ink-muted">Online Visibility</span>
                <select
                  value={form.onlineVisibility}
                  onChange={(e) => setForm((p) => ({ ...p, onlineVisibility: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-ink"
                >
                  {ONLINE_VISIBILITY_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>
              {!editingProduct.isActive ? (
                <p className="text-[11px] text-warning">
                  Note: This product is currently Inactive in Product Management and will not appear online until activated.
                </p>
              ) : null}
            </div>

            {/* Category & Online Pricing */}
            <div className="space-y-3 rounded-xl border border-border bg-background p-4">
              <label className="block">
                <span className="block text-xs font-semibold text-ink-muted">Category Assignment</span>
                <select
                  aria-invalid={Boolean(fieldErrors.categoryId)}
                  value={form.categoryId}
                  onChange={(e) => setForm((p) => ({ ...p, categoryId: e.target.value }))}
                  className={`mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-ink ${getInvalidFieldClass(Boolean(fieldErrors.categoryId))}`}
                >
                  <option value="">Uncategorized</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <InlineFieldError id="err-prod-cat" error={fieldErrors.categoryId} />
              </label>

              <label className="block">
                <span className="block text-xs font-semibold text-ink-muted">
                  Online Selling Price (₹, optional — POS base: {formatCurrency(editingProduct.sellingPrice)})
                </span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder={String(editingProduct.sellingPrice)}
                  aria-invalid={Boolean(fieldErrors.onlineSellingPrice)}
                  value={form.onlineSellingPrice}
                  onChange={(e) => {
                    setForm((p) => ({ ...p, onlineSellingPrice: e.target.value }));
                    setFieldErrors((prev) => ({ ...prev, onlineSellingPrice: undefined }));
                  }}
                  className={`mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-ink ${getInvalidFieldClass(Boolean(fieldErrors.onlineSellingPrice))}`}
                />
                <InlineFieldError id="err-prod-price" error={fieldErrors.onlineSellingPrice} />
              </label>
            </div>

            {/* Online Description */}
            <div className="sm:col-span-2">
              <label className="block">
                <span className="block text-xs font-semibold text-ink-muted">
                  Online Product Description (optional — defaults to base product description)
                </span>
                <textarea
                  rows={3}
                  maxLength={2000}
                  placeholder={editingProduct.description || "Write a customer-friendly online product description..."}
                  value={form.onlineDescription}
                  onChange={(e) => setForm((p) => ({ ...p, onlineDescription: e.target.value }))}
                  className="mt-1.5 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-ink"
                />
              </label>
            </div>

            {/* Primary Image & Gallery */}
            <div className="space-y-2 rounded-xl border border-border bg-background p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-ink-muted">Primary Product Image</span>
                <label className="cursor-pointer rounded-lg border border-border bg-surface px-2.5 py-1 text-[11px] font-semibold text-ink hover:bg-surface-muted">
                  {uploadingField === "primary" ? "Uploading..." : "Upload Image"}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    disabled={Boolean(uploadingField)}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = "";
                      handleImageUpload("primary", f);
                    }}
                    className="hidden"
                  />
                </label>
              </div>
              <input
                type="text"
                aria-invalid={Boolean(fieldErrors.imageUrl)}
                placeholder="https://... or upload image"
                value={form.imageUrl}
                onChange={(e) => {
                  setForm((p) => ({ ...p, imageUrl: e.target.value }));
                  setFieldErrors((prev) => ({ ...prev, imageUrl: undefined }));
                }}
                className={`w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-ink ${getInvalidFieldClass(Boolean(fieldErrors.imageUrl))}`}
              />
              <InlineFieldError id="err-prod-img" error={fieldErrors.imageUrl} />
              {form.imageUrl && isValidSafeProductImageUrl(form.imageUrl) ? (
                <img
                  src={form.imageUrl}
                  alt={editingProduct.name}
                  className="h-20 w-20 rounded-lg border border-border object-cover"
                />
              ) : null}
            </div>

            {/* Gallery Images */}
            <div className="space-y-2 rounded-xl border border-border bg-background p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-ink-muted">
                  Product Gallery ({form.galleryImages.length}/8)
                </span>
                <label className="cursor-pointer rounded-lg border border-border bg-surface px-2.5 py-1 text-[11px] font-semibold text-ink hover:bg-surface-muted">
                  {uploadingField === "gallery" ? "Uploading..." : "+ Upload"}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    disabled={Boolean(uploadingField) || form.galleryImages.length >= 8}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = "";
                      handleImageUpload("gallery", f);
                    }}
                    className="hidden"
                  />
                </label>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Paste image URL and click Add"
                  value={galleryUrlInput}
                  onChange={(e) => setGalleryUrlInput(e.target.value)}
                  className="w-full rounded-xl border border-border bg-surface px-3 py-1.5 text-xs text-ink"
                />
                <button
                  type="button"
                  onClick={handleAddGalleryUrl}
                  className="shrink-0 rounded-xl border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-ink hover:bg-surface-muted"
                >
                  Add
                </button>
              </div>
              <InlineFieldError id="err-prod-gallery" error={fieldErrors.galleryImages} />
              {form.galleryImages.length > 0 ? (
                <div className="flex flex-wrap gap-2 pt-1">
                  {form.galleryImages.map((url) => (
                    <div key={url} className="relative">
                      <img
                        src={url}
                        alt="Gallery item"
                        className="h-14 w-14 rounded-lg border border-border object-cover"
                      />
                      <button
                        type="button"
                        aria-label="Remove gallery image"
                        onClick={() =>
                          setForm((prev) => ({
                            ...prev,
                            galleryImages: prev.galleryImages.filter((u) => u !== url),
                          }))
                        }
                        className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-danger-600 text-[10px] font-bold text-white"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>

            {/* Availability & Highlights */}
            <div className="space-y-3 rounded-xl border border-border bg-background p-4">
              <p className="text-xs font-semibold text-ink">Availability & Highlights</p>
              <label className="block">
                <span className="block text-[11px] font-semibold text-ink-muted">
                  Availability Mode (Branch stock: {Number(editingProduct.availableStock || 0)})
                </span>
                <select
                  value={form.availabilityMode}
                  onChange={(e) => setForm((p) => ({ ...p, availabilityMode: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-ink"
                >
                  {AVAILABILITY_MODES.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="block text-[11px] font-semibold text-ink-muted">
                  Max Order Quantity (optional)
                </span>
                <input
                  type="number"
                  min="1"
                  max="9999"
                  placeholder="Unlimited"
                  aria-invalid={Boolean(fieldErrors.maxOrderQuantity)}
                  value={form.maxOrderQuantity}
                  onChange={(e) => {
                    setForm((p) => ({ ...p, maxOrderQuantity: e.target.value }));
                    setFieldErrors((prev) => ({ ...prev, maxOrderQuantity: undefined }));
                  }}
                  className={`mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-ink ${getInvalidFieldClass(Boolean(fieldErrors.maxOrderQuantity))}`}
                />
                <InlineFieldError id="err-prod-maxqty" error={fieldErrors.maxOrderQuantity} />
              </label>

              <div className="flex flex-wrap gap-4 pt-1">
                <label className="inline-flex items-center gap-2 text-xs text-ink">
                  <input
                    type="checkbox"
                    checked={form.isFeatured}
                    onChange={(e) => setForm((p) => ({ ...p, isFeatured: e.target.checked }))}
                    className="h-4 w-4 accent-brand-600"
                  />
                  <span>Featured Product</span>
                </label>
                <label className="inline-flex items-center gap-2 text-xs text-ink">
                  <input
                    type="checkbox"
                    checked={form.isBestseller}
                    onChange={(e) => setForm((p) => ({ ...p, isBestseller: e.target.checked }))}
                    className="h-4 w-4 accent-brand-600"
                  />
                  <span>Bestseller</span>
                </label>
              </div>
            </div>

            {/* SEO & Variants */}
            <div className="space-y-3 rounded-xl border border-border bg-background p-4">
              <p className="text-xs font-semibold text-ink">SEO Metadata & Variants</p>
              <label className="block">
                <span className="block text-[11px] font-semibold text-ink-muted">SEO Title (max 120)</span>
                <input
                  type="text"
                  maxLength={120}
                  placeholder={editingProduct.name}
                  value={form.seoTitle}
                  onChange={(e) => setForm((p) => ({ ...p, seoTitle: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-ink"
                />
              </label>
              <label className="block">
                <span className="block text-[11px] font-semibold text-ink-muted">SEO Description (max 160)</span>
                <input
                  type="text"
                  maxLength={160}
                  value={form.seoDescription}
                  onChange={(e) => setForm((p) => ({ ...p, seoDescription: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-ink"
                />
              </label>
              <label className="block">
                <span className="block text-[11px] font-semibold text-ink-muted">SEO Keywords</span>
                <input
                  type="text"
                  maxLength={200}
                  placeholder="organic, fresh, grocery"
                  value={form.seoKeywords}
                  onChange={(e) => setForm((p) => ({ ...p, seoKeywords: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-ink"
                />
              </label>
              {editingProduct.variants?.length > 0 ? (
                <div className="rounded-lg border border-border bg-surface p-2 text-[11px] text-ink-muted">
                  Variants ({editingProduct.variants.length}):{" "}
                  {editingProduct.variants
                    .map((v) => v.name || v.label || v.sku || "Variant")
                    .join(", ")}
                </div>
              ) : null}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="submit"
              disabled={saving || Boolean(uploadingField)}
              className="rounded-xl bg-brand-600 px-5 py-2 text-xs font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save Storefront Product"}
            </button>
          </div>
        </form>
      ) : null}

      {/* Catalog Table */}
      <div
        tabIndex={0}
        className="overflow-x-auto rounded-[var(--radius-xl)] border border-border bg-surface shadow-[var(--shadow-card)]"
      >
        <table className="min-w-full divide-y divide-border text-left text-xs">
          <thead className="bg-surface-muted text-ink-muted">
            <tr>
              <th scope="col" className="px-4 py-3 font-semibold">{ui("operations.product")}</th>
              <th scope="col" className="px-4 py-3 font-semibold">Category & SKU</th>
              <th scope="col" className="px-4 py-3 font-semibold">POS / Online Price</th>
              <th scope="col" className="px-4 py-3 font-semibold">{ui("operations.availableStock")}</th>
              <th scope="col" className="px-4 py-3 font-semibold">System vs. Online</th>
              <th scope="col" className="px-4 py-3 font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {filteredProducts.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-ink-muted">
                  No products match the selected filters.
                </td>
              </tr>
            ) : (
              filteredProducts.map((product) => (
                <tr key={product.id}>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      {product.imageUrl ? (
                        <img
                          src={product.imageUrl}
                          alt={product.name}
                          className="h-10 w-10 shrink-0 rounded-lg border border-border object-cover"
                        />
                      ) : (
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border bg-background text-xs font-bold text-ink-muted">
                          {product.name?.slice(0, 1).toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-semibold text-ink">{product.name}</span>
                          {product.isFeatured ? <Badge tone="brand">Featured</Badge> : null}
                          {product.isBestseller ? <Badge tone="success">Bestseller</Badge> : null}
                        </div>
                        {product.variants?.length > 0 ? (
                          <div className="text-[11px] text-ink-muted">
                            {product.variants.length} variant(s)
                          </div>
                        ) : null}
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-ink-muted">
                    <div className="text-ink">{product.categoryName || "Uncategorized"}</div>
                    <div className="font-mono text-[11px]">{product.sku || "—"}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-ink">
                      {formatCurrency(product.effectiveOnlinePrice ?? product.sellingPrice)}
                    </div>
                    {product.onlineSellingPrice !== null &&
                    product.onlineSellingPrice !== undefined &&
                    product.onlineSellingPrice !== product.sellingPrice ? (
                      <div className="text-[11px] text-ink-muted">
                        POS: {formatCurrency(product.sellingPrice)}
                      </div>
                    ) : null}
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-ink">{Number(product.availableStock || 0)}</div>
                    {product.availabilityMode && product.availabilityMode !== "TRACK_INVENTORY" ? (
                      <div className="text-[11px] text-ink-muted">
                        {product.availabilityMode === "ALLOW_BACKORDER" ? "Backorder" : "Unavailable"}
                      </div>
                    ) : null}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge tone={product.isActive ? "success" : "neutral"}>
                        {product.isActive ? "Catalog Active" : "Catalog Inactive"}
                      </Badge>
                      <button
                        type="button"
                        disabled={!canManage}
                        onClick={() => onTogglePublish && onTogglePublish(product)}
                        className={`whitespace-nowrap rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                          product.isPublished
                            ? "bg-success-50 text-success dark:bg-success-50/50 dark:text-success"
                            : "bg-surface-muted text-ink-muted"
                        }`}
                      >
                        {product.isPublished ? ui("statuses.PUBLISHED") : "Unpublished"}
                      </button>
                      {product.onlineVisibility === "HIDDEN" ? (
                        <Badge tone="warning">Hidden</Badge>
                      ) : null}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right">
                    {canManage ? (
                      <button
                        type="button"
                        onClick={() => openEditor(product)}
                        className="whitespace-nowrap rounded-lg border border-border px-2.5 py-1 text-[11px] font-semibold text-ink hover:bg-surface-muted"
                      >
                        Configure
                      </button>
                    ) : null}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Live Inventory & Reservations Sync Panel */}
      {invStatus ? (
        <div className="space-y-4 rounded-[var(--radius-xl)] border border-border bg-surface p-5 shadow-[var(--shadow-card)]">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-sm font-semibold text-ink">
                Live Storefront Inventory &amp; Reservations
              </h3>
              <p className="text-xs text-ink-muted">
                Connected directly to Inventory Management ({invStatus.summary?.trackedProducts || 0} published SKUs ·{" "}
                {invStatus.summary?.totalReservedUnits || 0} reserved units ·{" "}
                {invStatus.summary?.lowStockCount || 0} low stock ·{" "}
                {invStatus.summary?.outOfStockCount || 0} out of stock)
              </p>
            </div>
            {canManage ? (
              <button
                type="button"
                disabled={syncingStock}
                onClick={handleSyncReservations}
                className="whitespace-nowrap rounded-xl border border-border bg-background px-3.5 py-2 text-xs font-semibold text-ink hover:bg-surface-muted disabled:opacity-50"
              >
                {syncingStock ? "Syncing..." : "Sync Stock & Reservations"}
              </button>
            ) : null}
          </div>

          {invStatus.recentMovements?.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-border text-left text-xs">
                <thead className="text-ink-muted">
                  <tr>
                    <th scope="col" className="py-2 pr-3 font-semibold">Transaction</th>
                    <th scope="col" className="py-2 px-3 font-semibold">Product</th>
                    <th scope="col" className="py-2 px-3 font-semibold">Branch</th>
                    <th scope="col" className="py-2 px-3 font-semibold text-right">Qty</th>
                    <th scope="col" className="py-2 pl-3 font-semibold">Reason</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {invStatus.recentMovements.slice(0, 8).map((m) => (
                    <tr key={m.id}>
                      <td className="py-2 pr-3 font-mono text-[11px] text-ink">
                        {m.movementType}
                      </td>
                      <td className="py-2 px-3 font-medium text-ink">{m.productName}</td>
                      <td className="py-2 px-3 text-ink-muted">{m.branchName}</td>
                      <td className="py-2 px-3 text-right font-mono text-ink">
                        {m.quantityChange > 0 ? `+${m.quantityChange}` : m.quantityChange}
                      </td>
                      <td className="py-2 pl-3 text-ink-muted">{m.reason || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-xs text-ink-muted">
              No online inventory transactions recorded yet.
            </p>
          )}
        </div>
      ) : null}
    </div>
  );
}
