"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useFlash } from "@/components/providers/FlashNotificationProvider";
import { Badge } from "@/components/ui/Badge";
import { ImageUploadField } from "@/components/ui/ImageUploadField";
import {
  focusFirstInvalidField,
  getInvalidFieldClass,
  InlineFieldError,
} from "@/components/ui/InlineFieldError";
import {
  buildCanonicalUrl,
  DEFAULT_STORE_SEO,
  isValidSafeHttpOrRelativeUrl,
} from "@/lib/shop/seo";

export default function StoreSeoTab({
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

  const [categories, setCategories] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});

  const [form, setForm] = useState({
    slug: "",
    ...DEFAULT_STORE_SEO,
  });

  useEffect(() => {
    const seo = shop?.seoConfig || DEFAULT_STORE_SEO;
    setForm({
      slug: shop?.slug || "",
      metaTitle: seo.metaTitle || "",
      metaDescription: seo.metaDescription || "",
      metaKeywords: seo.metaKeywords || "",
      canonicalBaseUrl: seo.canonicalBaseUrl || "",
      ogTitle: seo.ogTitle || "",
      ogDescription: seo.ogDescription || "",
      ogImageUrl: seo.ogImageUrl || "",
      allowIndexing: seo.allowIndexing !== false,
      includeProductsInSitemap: seo.includeProductsInSitemap !== false,
      includePagesInSitemap: seo.includePagesInSitemap !== false,
      includeCategoriesInSitemap: seo.includeCategoriesInSitemap !== false,
    });
    setFieldErrors({});
  }, [shop]);

  useEffect(() => {
    let active = true;
    fetch("/api/v1/shop/categories", { cache: "no-store" })
      .then((r) => r.json())
      .then((json) => {
        if (active && json?.success) {
          setCategories(json.data?.categories || []);
        }
      })
      .catch(() => null);
    return () => {
      active = false;
    };
  }, [shop?.id]);

  const resolvedCanonical = useMemo(
    () =>
      buildCanonicalUrl(
        form.canonicalBaseUrl,
        form.slug ? `/shop/${form.slug}` : "/shop/your-store-slug"
      ),
    [form.canonicalBaseUrl, form.slug]
  );

  const previewTitle = form.metaTitle || `${shop?.shopName || "Your Store"} | Online Shop`;
  const previewDescription =
    form.metaDescription ||
    shop?.tagline ||
    shop?.description ||
    "Browse products and order online from our storefront.";

  const validateClient = useCallback((candidate) => {
    const errs = {};
    const slug = String(candidate.slug || "").trim().toLowerCase();
    if (slug.length < 3 || slug.length > 80 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
      errs.slug = "Store URL slug must be 3-80 lowercase letters, numbers, or hyphens.";
    }
    if (candidate.canonicalBaseUrl) {
      try {
        const u = new URL(candidate.canonicalBaseUrl.trim());
        if (u.protocol !== "https:" && u.protocol !== "http:") {
          errs.canonicalBaseUrl = "Canonical base URL must start with http:// or https://.";
        }
      } catch {
        errs.canonicalBaseUrl = "Enter a valid canonical base URL (e.g. https://shop.example.com).";
      }
    }
    if (candidate.ogImageUrl && !isValidSafeHttpOrRelativeUrl(candidate.ogImageUrl)) {
      errs.ogImageUrl = "Open Graph image URL must start with http://, https://, or /.";
    }
    return errs;
  }, []);

  const handleSaveSeo = async (e) => {
    e.preventDefault();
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
      const res = await fetch("/api/v1/shop/seo", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug: form.slug,
          seoConfig: {
            metaTitle: form.metaTitle,
            metaDescription: form.metaDescription,
            metaKeywords: form.metaKeywords,
            canonicalBaseUrl: form.canonicalBaseUrl,
            ogTitle: form.ogTitle,
            ogDescription: form.ogDescription,
            ogImageUrl: form.ogImageUrl,
            allowIndexing: form.allowIndexing,
            includeProductsInSitemap: form.includeProductsInSitemap,
            includePagesInSitemap: form.includePagesInSitemap,
            includeCategoriesInSitemap: form.includeCategoriesInSitemap,
          },
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        const srvErrs = json?.error?.details?.fieldErrors || {};
        if (Object.keys(srvErrs).length > 0) {
          setFieldErrors(srvErrs);
          requestAnimationFrame(() => focusFirstInvalidField(formRef.current));
        }
        throw new Error(json?.error?.message || "Failed to save SEO settings.");
      }

      flash.success("Storefront SEO & URL settings saved.");
      if (onShopUpdated) await onShopUpdated();
    } catch (err) {
      const msg = err.message || "Unable to save SEO settings.";
      setError(msg);
      flash.error(msg);
    } finally {
      setSaving(false);
    }
  };

  if (!hasStore) {
    return (
      <div className="rounded-[var(--radius-xl)] border border-border bg-surface p-6 text-center shadow-[var(--shadow-card)]">
        <h2 className="text-base font-semibold text-ink">Create Your Online Store First</h2>
        <p className="mt-1 text-xs text-ink-muted">
          Storefront SEO, canonical URLs, and sitemap indexing apply once your online store is created.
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

  const publishedProducts = products.filter((p) => p.isPublished && p.isActive !== false);
  const storePages = shop?.pages || [];

  return (
    <div className="space-y-6">
      {/* Header & Indexing Links */}
      <div className="flex flex-col gap-3 rounded-[var(--radius-xl)] border border-border bg-surface p-5 shadow-[var(--shadow-card)] sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-semibold text-ink">Storefront SEO &amp; Indexing</h2>
            <Badge tone={form.allowIndexing && shop.isPublished ? "success" : "warning"}>
              {!shop.isPublished
                ? "Unpublished (Excluded from Index)"
                : form.allowIndexing
                  ? "Search Indexing Enabled"
                  : "NoIndex Enabled"}
            </Badge>
          </div>
          <p className="mt-1 text-xs text-ink-muted">
            Manage store meta tags, Open Graph sharing, canonical URLs, sitemap inclusion, and structured product schema.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/sitemap.xml"
            target="_blank"
            className="rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-semibold text-ink hover:bg-surface-muted"
          >
            View sitemap.xml
          </Link>
          <Link
            href="/robots.txt"
            target="_blank"
            className="rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-semibold text-ink hover:bg-surface-muted"
          >
            View robots.txt
          </Link>
        </div>
      </div>

      {error ? (
        <div role="alert" className="rounded-xl border border-danger-200 bg-danger-50 px-4 py-3 text-xs text-danger dark:bg-danger-50/40">
          {error}
        </div>
      ) : null}

      <form ref={formRef} onSubmit={handleSaveSeo} noValidate className="space-y-6">
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left Form */}
          <div className="space-y-5 lg:col-span-7">
            <section className="space-y-4 rounded-[var(--radius-xl)] border border-border bg-surface p-5 shadow-[var(--shadow-card)]">
              <h3 className="text-sm font-semibold text-ink">Store Meta Tags &amp; Canonical URL</h3>

              <label className="block">
                <span className="flex items-center justify-between text-xs font-semibold text-ink-muted">
                  <span>Store Meta Title</span>
                  <span className="font-mono text-[11px]">{form.metaTitle.length}/120</span>
                </span>
                <input
                  type="text"
                  maxLength={120}
                  disabled={!canManage}
                  placeholder={`${shop.shopName} | Online Shop`}
                  value={form.metaTitle}
                  onChange={(e) => setForm((p) => ({ ...p, metaTitle: e.target.value }))}
                  className="mt-1.5 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-ink"
                />
              </label>

              <label className="block">
                <span className="flex items-center justify-between text-xs font-semibold text-ink-muted">
                  <span>Meta Description</span>
                  <span className="font-mono text-[11px]">{form.metaDescription.length}/160</span>
                </span>
                <textarea
                  rows={2}
                  maxLength={160}
                  disabled={!canManage}
                  placeholder={shop.tagline || shop.description || "Describe your store for search engines..."}
                  value={form.metaDescription}
                  onChange={(e) => setForm((p) => ({ ...p, metaDescription: e.target.value }))}
                  className="mt-1.5 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-ink"
                />
              </label>

              <label className="block">
                <span className="block text-xs font-semibold text-ink-muted">Meta Keywords</span>
                <input
                  type="text"
                  maxLength={200}
                  disabled={!canManage}
                  placeholder="fresh groceries, local delivery, electronics"
                  value={form.metaKeywords}
                  onChange={(e) => setForm((p) => ({ ...p, metaKeywords: e.target.value }))}
                  className="mt-1.5 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-ink"
                />
              </label>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className="block text-xs font-semibold text-ink-muted">Store URL Slug *</span>
                  <input
                    type="text"
                    required
                    aria-invalid={Boolean(fieldErrors.slug)}
                    disabled={!canManage}
                    value={form.slug}
                    onChange={(e) => {
                      setForm((p) => ({
                        ...p,
                        slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"),
                      }));
                      setFieldErrors((prev) => ({ ...prev, slug: undefined }));
                    }}
                    className={`mt-1.5 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-ink ${getInvalidFieldClass(Boolean(fieldErrors.slug))}`}
                  />
                  <InlineFieldError id="err-seo-slug" error={fieldErrors.slug} />
                </label>

                <label className="block">
                  <span className="block text-xs font-semibold text-ink-muted">
                    Canonical Base URL (optional)
                  </span>
                  <input
                    type="text"
                    aria-invalid={Boolean(fieldErrors.canonicalBaseUrl)}
                    disabled={!canManage}
                    placeholder="https://store.yourdomain.com"
                    value={form.canonicalBaseUrl}
                    onChange={(e) => {
                      setForm((p) => ({ ...p, canonicalBaseUrl: e.target.value }));
                      setFieldErrors((prev) => ({ ...prev, canonicalBaseUrl: undefined }));
                    }}
                    className={`mt-1.5 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-ink ${getInvalidFieldClass(Boolean(fieldErrors.canonicalBaseUrl))}`}
                  />
                  <InlineFieldError id="err-seo-canonical" error={fieldErrors.canonicalBaseUrl} />
                </label>
              </div>
            </section>

            <section className="space-y-4 rounded-[var(--radius-xl)] border border-border bg-surface p-5 shadow-[var(--shadow-card)]">
              <h3 className="text-sm font-semibold text-ink">Open Graph &amp; Search Indexing</h3>

              <label className="block">
                <span className="block text-xs font-semibold text-ink-muted">Open Graph Title</span>
                <input
                  type="text"
                  maxLength={120}
                  disabled={!canManage}
                  placeholder={previewTitle}
                  value={form.ogTitle}
                  onChange={(e) => setForm((p) => ({ ...p, ogTitle: e.target.value }))}
                  className="mt-1.5 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-ink"
                />
              </label>

              <label className="block">
                <span className="block text-xs font-semibold text-ink-muted">Open Graph Description</span>
                <input
                  type="text"
                  maxLength={200}
                  disabled={!canManage}
                  placeholder={previewDescription}
                  value={form.ogDescription}
                  onChange={(e) => setForm((p) => ({ ...p, ogDescription: e.target.value }))}
                  className="mt-1.5 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-ink"
                />
              </label>

              <div>
                <ImageUploadField
                  label="Open Graph Share Image"
                  value={form.ogImageUrl}
                  onChange={(val) => {
                    setForm((p) => ({ ...p, ogImageUrl: val }));
                    setFieldErrors((prev) => ({ ...prev, ogImageUrl: undefined }));
                  }}
                  placeholder={shop.bannerUrl || shop.logoUrl || "https://example.com/og-image.jpg or upload image"}
                  disabled={!canManage}
                  invalid={Boolean(fieldErrors.ogImageUrl)}
                  previewAlt="Open Graph share image"
                  labelClassName="block text-xs font-semibold text-ink-muted"
                  inputClassName={`mt-1.5 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-ink ${getInvalidFieldClass(Boolean(fieldErrors.ogImageUrl))}`}
                />
                <InlineFieldError id="err-seo-ogimg" error={fieldErrors.ogImageUrl} />
              </div>

              <div className="space-y-2 border-t border-border pt-3">
                <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-ink">
                  <input
                    type="checkbox"
                    disabled={!canManage}
                    checked={form.allowIndexing}
                    onChange={(e) => setForm((p) => ({ ...p, allowIndexing: e.target.checked }))}
                    className="h-4 w-4 accent-brand-600"
                  />
                  <span>Allow search engines to index this storefront (robots &amp; sitemap)</span>
                </label>
                <div className="flex flex-wrap gap-4 pl-6">
                  <label className="inline-flex items-center gap-2 text-xs text-ink-muted">
                    <input
                      type="checkbox"
                      disabled={!canManage || !form.allowIndexing}
                      checked={form.includeProductsInSitemap}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, includeProductsInSitemap: e.target.checked }))
                      }
                      className="h-3.5 w-3.5 accent-brand-600"
                    />
                    <span>Include Published Products</span>
                  </label>
                  <label className="inline-flex items-center gap-2 text-xs text-ink-muted">
                    <input
                      type="checkbox"
                      disabled={!canManage || !form.allowIndexing}
                      checked={form.includePagesInSitemap}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, includePagesInSitemap: e.target.checked }))
                      }
                      className="h-3.5 w-3.5 accent-brand-600"
                    />
                    <span>Include Published Pages</span>
                  </label>
                  <label className="inline-flex items-center gap-2 text-xs text-ink-muted">
                    <input
                      type="checkbox"
                      disabled={!canManage || !form.allowIndexing}
                      checked={form.includeCategoriesInSitemap}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, includeCategoriesInSitemap: e.target.checked }))
                      }
                      className="h-3.5 w-3.5 accent-brand-600"
                    />
                    <span>Include Published Categories</span>
                  </label>
                </div>
              </div>
            </section>

            {canManage ? (
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-brand-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
                >
                  {saving ? "Saving..." : "Save SEO Settings"}
                </button>
              </div>
            ) : null}
          </div>

          {/* Right Live Search & OG Preview */}
          <div className="space-y-5 lg:col-span-5">
            <div className="rounded-[var(--radius-xl)] border border-border bg-surface p-5 shadow-[var(--shadow-card)]">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                Search Engine Preview
              </p>
              <div className="mt-3 rounded-xl border border-border bg-background p-4">
                <p className="truncate font-mono text-[11px] text-ink-muted">{resolvedCanonical}</p>
                <p className="mt-1 truncate text-base font-semibold text-brand-600">
                  {previewTitle}
                </p>
                <p className="mt-1 line-clamp-2 text-xs text-ink-muted">{previewDescription}</p>
              </div>

              <p className="mt-5 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                Structured Data &amp; Robots Protection
              </p>
              <ul className="mt-2 space-y-1.5 text-xs text-ink-muted">
                <li>• Canonical tag prevents duplicate URL indexing across query params.</li>
                <li>• Cart, checkout, dashboard, and admin routes are blocked in <code className="font-mono">robots.txt</code>.</li>
                <li>• Unpublished stores, draft pages, and hidden products are excluded from <code className="font-mono">sitemap.xml</code>.</li>
                <li>• Schema.org <code className="font-mono">Product</code> JSON-LD is automatically emitted on product detail pages.</li>
              </ul>
            </div>
          </div>
        </div>
      </form>

      {/* Page, Category & Product SEO Audit Summaries */}
      <div className="grid gap-6 lg:grid-cols-3">
        <section className="rounded-[var(--radius-xl)] border border-border bg-surface p-4 shadow-[var(--shadow-card)]">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-ink">Page-Specific SEO ({storePages.length})</h3>
            {onNavigateTab ? (
              <button
                type="button"
                onClick={() => onNavigateTab("pages")}
                className="text-xs font-semibold text-brand-600 hover:underline"
              >
                Manage →
              </button>
            ) : null}
          </div>
          {storePages.length === 0 ? (
            <p className="text-xs text-ink-muted">No custom pages created yet.</p>
          ) : (
            <ul className="space-y-2 text-xs">
              {storePages.slice(0, 5).map((pg) => (
                <li key={pg.id} className="flex items-center justify-between gap-2 border-b border-border pb-1.5 last:border-none">
                  <div className="min-w-0">
                    <div className="truncate font-medium text-ink">{pg.title}</div>
                    <div className="truncate font-mono text-[10px] text-ink-muted">/{pg.slug}</div>
                  </div>
                  <Badge tone={pg.status === "PUBLISHED" ? "success" : "neutral"}>
                    {pg.status === "PUBLISHED" ? "Indexed" : "Draft"}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-[var(--radius-xl)] border border-border bg-surface p-4 shadow-[var(--shadow-card)]">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-ink">Category SEO ({categories.length})</h3>
            {onNavigateTab ? (
              <button
                type="button"
                onClick={() => onNavigateTab("categories")}
                className="text-xs font-semibold text-brand-600 hover:underline"
              >
                Manage →
              </button>
            ) : null}
          </div>
          {categories.length === 0 ? (
            <p className="text-xs text-ink-muted">No categories configured yet.</p>
          ) : (
            <ul className="space-y-2 text-xs">
              {categories.slice(0, 5).map((cat) => (
                <li key={cat.id} className="flex items-center justify-between gap-2 border-b border-border pb-1.5 last:border-none">
                  <div className="min-w-0">
                    <div className="truncate font-medium text-ink">{cat.name}</div>
                    <div className="truncate font-mono text-[10px] text-ink-muted">/{cat.slug}</div>
                  </div>
                  <Badge tone={cat.seoTitle || cat.seoDescription ? "success" : "neutral"}>
                    {cat.seoTitle || cat.seoDescription ? "Custom SEO" : "Auto"}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-[var(--radius-xl)] border border-border bg-surface p-4 shadow-[var(--shadow-card)]">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-ink">Product SEO ({publishedProducts.length})</h3>
            {onNavigateTab ? (
              <button
                type="button"
                onClick={() => onNavigateTab("catalog")}
                className="text-xs font-semibold text-brand-600 hover:underline"
              >
                Manage →
              </button>
            ) : null}
          </div>
          {publishedProducts.length === 0 ? (
            <p className="text-xs text-ink-muted">No published products yet.</p>
          ) : (
            <ul className="space-y-2 text-xs">
              {publishedProducts.slice(0, 5).map((prod) => (
                <li key={prod.id} className="flex items-center justify-between gap-2 border-b border-border pb-1.5 last:border-none">
                  <div className="min-w-0">
                    <div className="truncate font-medium text-ink">{prod.name}</div>
                    <div className="truncate font-mono text-[10px] text-ink-muted">{prod.sku || prod.id}</div>
                  </div>
                  <Badge tone={prod.seoTitle || prod.seoDescription ? "success" : "neutral"}>
                    {prod.seoTitle || prod.seoDescription ? "Custom SEO" : "JSON-LD"}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
