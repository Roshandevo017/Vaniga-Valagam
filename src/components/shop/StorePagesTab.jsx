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
  PAGE_SLUG_REGEX,
  parseSafePageBlocks,
  slugifyPageTitle,
  STORE_PAGE_TEMPLATES,
} from "@/lib/shop/pages";

function formatAddress(business) {
  if (!business) return "";
  return [
    business.addressLine1,
    business.city,
    business.state,
    business.postalCode,
    business.country,
  ]
    .filter(Boolean)
    .join(", ");
}

function SafePagePreview({ title, seoDescription, content, shopName }) {
  const blocks = useMemo(() => parseSafePageBlocks(content), [content]);
  return (
    <div className="space-y-4">
      <div className="border-b border-border pb-3">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
          {shopName || "Storefront"} · Page Preview
        </p>
        <h3 className="mt-1 text-xl font-bold text-ink">{title || "Untitled Page"}</h3>
        {seoDescription ? (
          <p className="mt-1 text-xs text-ink-muted">{seoDescription}</p>
        ) : null}
      </div>
      <div className="space-y-3 text-sm leading-relaxed text-ink">
        {blocks.length === 0 ? (
          <p className="text-xs text-ink-muted">No content to preview yet.</p>
        ) : (
          blocks.map((block, idx) => {
            if (block.type === "h1") {
              return (
                <h1 key={idx} className="text-xl font-bold text-ink">
                  {block.text}
                </h1>
              );
            }
            if (block.type === "h2") {
              return (
                <h2 key={idx} className="pt-2 text-base font-semibold text-ink">
                  {block.text}
                </h2>
              );
            }
            if (block.type === "list") {
              return (
                <ul key={idx} className="list-disc space-y-1 pl-5 text-sm text-ink-muted">
                  {block.items.map((item, itemIdx) => (
                    <li key={itemIdx}>{item}</li>
                  ))}
                </ul>
              );
            }
            return (
              <p key={idx} className="text-sm text-ink-muted">
                {block.text}
              </p>
            );
          })
        )}
      </div>
    </div>
  );
}

export default function StorePagesTab({
  shop,
  business,
  permissions,
  onShopUpdated,
  onNavigateTab,
}) {
  const flash = useFlash();
  const formRef = useRef(null);
  const canManage = Boolean(permissions?.canManageSettings);
  const hasStore = Boolean(shop?.id);
  const pages = useMemo(() => shop?.pages || [], [shop?.pages]);

  const [editingPage, setEditingPage] = useState(null);
  const [slugTouched, setSlugTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [reordering, setReordering] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [previewPage, setPreviewPage] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const [form, setForm] = useState({
    title: "",
    slug: "",
    content: "",
    seoDescription: "",
    status: "DRAFT",
    templateId: "custom",
    showInNav: true,
    sortOrder: 0,
  });

  const templateContext = useMemo(
    () => ({
      shopName: shop?.shopName || business?.name || "Our Store",
      description: shop?.description || business?.description || "",
      email: shop?.contactEmail || business?.email || "",
      phone: shop?.contactPhone || business?.phone || "",
      address: formatAddress(business),
      operatingHours: business?.operatingHours || "",
    }),
    [shop, business]
  );

  const startNewPage = (template = null) => {
    setError("");
    setFieldErrors({});
    setSlugTouched(false);
    setEditingPage({ isNew: true });
    if (template) {
      setForm({
        title: template.defaultTitle,
        slug: template.defaultSlug,
        content: template.buildContent(templateContext),
        seoDescription: template.seoDescription || "",
        status: "DRAFT",
        templateId: template.id,
        showInNav: true,
        sortOrder: pages.length,
      });
    } else {
      setForm({
        title: "",
        slug: "",
        content: "",
        seoDescription: "",
        status: "DRAFT",
        templateId: "custom",
        showInNav: true,
        sortOrder: pages.length,
      });
    }
  };

  const startEditPage = (page) => {
    setError("");
    setFieldErrors({});
    setSlugTouched(true);
    setEditingPage(page);
    setForm({
      title: page.title || "",
      slug: page.slug || "",
      content: page.content || "",
      seoDescription: page.seoDescription || "",
      status: page.status || "DRAFT",
      templateId: page.templateId || "custom",
      showInNav: Boolean(page.showInNav),
      sortOrder: Number(page.sortOrder ?? 0),
    });
  };

  const validateClient = useCallback(
    (candidate) => {
      const next = {};
      const title = String(candidate.title || "").trim();
      const slug = String(candidate.slug || "").trim().toLowerCase();
      const content = String(candidate.content || "").trim();
      const editingId = editingPage && !editingPage.isNew ? editingPage.id : null;

      if (title.length < 2 || title.length > 120) {
        next.title = "Page title must be between 2 and 120 characters.";
      }
      if (slug.length < 2 || slug.length > 80 || !PAGE_SLUG_REGEX.test(slug)) {
        next.slug = "Page slug must be 2-80 lowercase letters, numbers, or hyphens.";
      } else if (pages.some((p) => p.slug === slug && p.id !== editingId)) {
        next.slug = `Another page in this store already uses "${slug}".`;
      }
      if (content.length < 1) {
        next.content = "Page content cannot be empty.";
      }
      return next;
    },
    [editingPage, pages]
  );

  const handleSavePage = async (e, overrideStatus = null) => {
    if (e) e.preventDefault();
    const payload = overrideStatus ? { ...form, status: overrideStatus } : form;
    const clientErrors = validateClient(payload);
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
      const isNew = !editingPage || editingPage.isNew;
      const endpoint = isNew
        ? "/api/v1/shop/pages"
        : `/api/v1/shop/pages/${editingPage.id}`;
      const res = await fetch(endpoint, {
        method: isNew ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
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
            : json?.error?.message || "Failed to save store page.";
        throw new Error(msg);
      }

      flash.success(
        payload.status === "PUBLISHED"
          ? `Page "${payload.title}" published.`
          : `Page "${payload.title}" saved as draft.`
      );
      setEditingPage(null);
      if (onShopUpdated) await onShopUpdated();
    } catch (err) {
      const msg = err.message || "Unable to save store page.";
      setError(msg);
      flash.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleMovePage = async (index, direction) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= pages.length) return;
    const reordered = [...pages];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIndex, 0, moved);

    setReordering(true);
    setError("");
    try {
      const res = await fetch("/api/v1/shop/pages", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderedIds: reordered.map((p) => p.id) }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || "Failed to reorder pages.");
      }
      flash.info("Page order updated.");
      if (onShopUpdated) await onShopUpdated();
    } catch (err) {
      setError(err.message || "Unable to reorder pages.");
    } finally {
      setReordering(false);
    }
  };

  const handleQuickToggle = async (page, patch) => {
    setError("");
    try {
      const res = await fetch(`/api/v1/shop/pages/${page.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: page.title,
          slug: page.slug,
          content: page.content,
          seoDescription: page.seoDescription,
          status: page.status,
          templateId: page.templateId,
          showInNav: page.showInNav,
          sortOrder: page.sortOrder,
          ...patch,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || "Failed to update page.");
      }
      flash.success("Page updated.");
      if (onShopUpdated) await onShopUpdated();
    } catch (err) {
      setError(err.message || "Unable to update page.");
    }
  };

  const handleDeletePage = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    setError("");
    try {
      const res = await fetch(`/api/v1/shop/pages/${deleteTarget.id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || "Failed to delete page.");
      }
      flash.success(`Deleted page "${deleteTarget.title}".`);
      setDeleteTarget(null);
      if (editingPage?.id === deleteTarget.id) setEditingPage(null);
      if (onShopUpdated) await onShopUpdated();
    } catch (err) {
      setError(err.message || "Unable to delete page.");
    } finally {
      setSaving(false);
    }
  };

  if (!hasStore) {
    return (
      <div className="rounded-[var(--radius-xl)] border border-border bg-surface p-6 text-center shadow-[var(--shadow-card)]">
        <h2 className="text-base font-semibold text-ink">Create Your Online Store First</h2>
        <p className="mt-1 text-xs text-ink-muted">
          Store pages are scoped to your online store URL. Configure your store in Store Configuration to start creating pages.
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
      {/* Header & Templates */}
      <div className="rounded-[var(--radius-xl)] border border-border bg-surface p-5 shadow-[var(--shadow-card)]">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-ink">Store Pages Management</h2>
            <p className="text-xs text-ink-muted">
              Create custom storefront pages, use standard policy/info templates, control navigation visibility, and preview before publishing.
            </p>
          </div>
          {canManage ? (
            <button
              type="button"
              onClick={() => startNewPage(null)}
              className="shrink-0 rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700"
            >
              + New Custom Page
            </button>
          ) : null}
        </div>

        {canManage ? (
          <div className="mt-4 border-t border-border pt-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
              Quick-Start Templates
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {STORE_PAGE_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => startNewPage(tpl)}
                  className="rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-medium text-ink hover:bg-surface-muted"
                >
                  + {tpl.label}
                </button>
              ))}
            </div>
          </div>
        ) : null}
      </div>

      {error ? (
        <div role="alert" className="rounded-xl border border-danger-200 bg-danger-50 px-4 py-3 text-xs text-danger dark:bg-danger-50/40">
          {error}
        </div>
      ) : null}

      {/* Page Editor */}
      {editingPage ? (
        <form
          ref={formRef}
          onSubmit={(e) => handleSavePage(e, null)}
          noValidate
          className="space-y-4 rounded-[var(--radius-xl)] border border-border bg-surface p-5 shadow-[var(--shadow-card)]"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
            <h3 className="text-sm font-semibold text-ink">
              {editingPage.isNew ? "Create Storefront Page" : `Edit Page: ${editingPage.title}`}
            </h3>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setPreviewPage({
                    title: form.title,
                    seoDescription: form.seoDescription,
                    content: form.content,
                  })
                }
                className="rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-semibold text-ink hover:bg-surface-muted"
              >
                Preview Page
              </button>
              <button
                type="button"
                onClick={() => setEditingPage(null)}
                className="rounded-xl border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-ink-muted hover:bg-surface-muted"
              >
                Cancel
              </button>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block min-w-0">
                <span className="block text-xs font-semibold text-ink-muted">Page Title *</span>
                <input
                  type="text"
                  required
                  aria-invalid={Boolean(fieldErrors.title)}
                  value={form.title}
                  onChange={(e) => {
                    const nextTitle = e.target.value;
                    setForm((p) => ({
                      ...p,
                      title: nextTitle,
                      slug: slugTouched ? p.slug : slugifyPageTitle(nextTitle),
                    }));
                    setFieldErrors((prev) => ({ ...prev, title: undefined }));
                  }}
                  className={`mt-1.5 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-ink ${getInvalidFieldClass(Boolean(fieldErrors.title))}`}
                />
                <InlineFieldError id="err-page-title" error={fieldErrors.title} />
              </label>
            </div>

            <div>
              <label className="block min-w-0">
                <span className="block text-xs font-semibold text-ink-muted">Page Slug & URL *</span>
                <div className="mt-1.5 flex items-center rounded-xl border border-border bg-background">
                  <span className="shrink-0 border-r border-border px-2.5 py-2 text-[11px] text-ink-muted">
                    /shop/{shop.slug}/pages/
                  </span>
                  <input
                    type="text"
                    required
                    aria-invalid={Boolean(fieldErrors.slug)}
                    value={form.slug}
                    onChange={(e) => {
                      setSlugTouched(true);
                      setForm((p) => ({
                        ...p,
                        slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"),
                      }));
                      setFieldErrors((prev) => ({ ...prev, slug: undefined }));
                    }}
                    className="w-full bg-transparent px-2.5 py-2 text-xs text-ink focus:outline-none"
                  />
                </div>
                <InlineFieldError id="err-page-slug" error={fieldErrors.slug} />
              </label>
            </div>

            <div>
              <label className="block min-w-0">
                <span className="block text-xs font-semibold text-ink-muted">Status</span>
                <select
                  value={form.status}
                  onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
                  className="mt-1.5 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-ink"
                >
                  <option value="DRAFT">Draft (Hidden from storefront)</option>
                  <option value="PUBLISHED">Published (Live on storefront)</option>
                </select>
              </label>
            </div>

            <div className="flex items-end pb-2">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-ink">
                <input
                  type="checkbox"
                  checked={form.showInNav}
                  onChange={(e) => setForm((p) => ({ ...p, showInNav: e.target.checked }))}
                  className="h-4 w-4 accent-brand-600"
                />
                <span>Show link in storefront navigation</span>
              </label>
            </div>

            <div className="sm:col-span-2">
              <label className="block min-w-0">
                <span className="block text-xs font-semibold text-ink-muted">
                  SEO Summary (optional, max 160 chars)
                </span>
                <input
                  type="text"
                  maxLength={160}
                  value={form.seoDescription}
                  onChange={(e) => setForm((p) => ({ ...p, seoDescription: e.target.value }))}
                  className="mt-1.5 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-ink"
                />
              </label>
            </div>

            <div className="sm:col-span-2">
              <label className="block min-w-0">
                <span className="flex items-center justify-between text-xs font-semibold text-ink-muted">
                  <span>Page Content *</span>
                  <span className="font-normal text-[11px]">
                    Supports # Heading, ## Subheading, and - Bullet lists (HTML tags are stripped for safety)
                  </span>
                </span>
                <textarea
                  rows={10}
                  aria-invalid={Boolean(fieldErrors.content)}
                  value={form.content}
                  onChange={(e) => {
                    setForm((p) => ({ ...p, content: e.target.value }));
                    setFieldErrors((prev) => ({ ...prev, content: undefined }));
                  }}
                  className={`mt-1.5 w-full rounded-xl border border-border bg-background px-3 py-2.5 font-mono text-xs text-ink ${getInvalidFieldClass(Boolean(fieldErrors.content))}`}
                />
                <InlineFieldError id="err-page-content" error={fieldErrors.content} />
              </label>
            </div>
          </div>

          <div className="flex flex-wrap justify-end gap-2 pt-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => handleSavePage(null, "DRAFT")}
              className="rounded-xl border border-border bg-background px-4 py-2 text-xs font-semibold text-ink hover:bg-surface-muted disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save as Draft"}
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => handleSavePage(null, "PUBLISHED")}
              className="rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
            >
              {saving ? "Publishing..." : "Save & Publish"}
            </button>
          </div>
        </form>
      ) : null}

      {/* Pages Table */}
      <div className="overflow-x-auto rounded-[var(--radius-xl)] border border-border bg-surface shadow-[var(--shadow-card)]">
        <table className="min-w-full divide-y divide-border text-left text-xs">
          <thead className="bg-surface-muted text-ink-muted">
            <tr>
              <th scope="col" className="px-4 py-3 font-semibold">Order</th>
              <th scope="col" className="px-4 py-3 font-semibold">Page Title & URL</th>
              <th scope="col" className="px-4 py-3 font-semibold">Status</th>
              <th scope="col" className="px-4 py-3 font-semibold">Navigation</th>
              <th scope="col" className="px-4 py-3 font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {pages.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-ink-muted">
                  No custom store pages yet. Create a blank page or start from a template above.
                </td>
              </tr>
            ) : (
              pages.map((page, index) => (
                <tr key={page.id}>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-label={`Move ${page.title} up`}
                        disabled={!canManage || reordering || index === 0}
                        onClick={() => handleMovePage(index, -1)}
                        className="rounded border border-border px-1.5 py-0.5 text-[11px] text-ink hover:bg-surface-muted disabled:opacity-40"
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        aria-label={`Move ${page.title} down`}
                        disabled={!canManage || reordering || index === pages.length - 1}
                        onClick={() => handleMovePage(index, 1)}
                        className="rounded border border-border px-1.5 py-0.5 text-[11px] text-ink hover:bg-surface-muted disabled:opacity-40"
                      >
                        ↓
                      </button>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-ink">{page.title}</div>
                    <div className="font-mono text-[11px] text-ink-muted">
                      {page.url || `/shop/${shop.slug}/pages/${page.slug}`}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <Badge tone={page.status === "PUBLISHED" ? "success" : "neutral"}>
                      {page.status === "PUBLISHED" ? "Published" : "Draft"}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      disabled={!canManage}
                      onClick={() => handleQuickToggle(page, { showInNav: !page.showInNav })}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                        page.showInNav
                          ? "bg-brand-50 text-brand-700 dark:bg-brand-950/40 dark:text-brand-300"
                          : "bg-surface-muted text-ink-muted"
                      }`}
                    >
                      {page.showInNav ? "Visible in Nav" : "Hidden from Nav"}
                    </button>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => setPreviewPage(page)}
                        className="rounded-lg border border-border px-2.5 py-1 text-[11px] font-semibold text-ink hover:bg-surface-muted"
                      >
                        Preview
                      </button>
                      {canManage ? (
                        <>
                          <button
                            type="button"
                            onClick={() => startEditPage(page)}
                            className="rounded-lg border border-border px-2.5 py-1 text-[11px] font-semibold text-ink hover:bg-surface-muted"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleQuickToggle(page, {
                                status: page.status === "PUBLISHED" ? "DRAFT" : "PUBLISHED",
                              })
                            }
                            className="rounded-lg border border-border px-2.5 py-1 text-[11px] font-semibold text-brand-600 hover:bg-surface-muted"
                          >
                            {page.status === "PUBLISHED" ? "Unpublish" : "Publish"}
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(page)}
                            className="rounded-lg border border-danger-200 px-2.5 py-1 text-[11px] font-semibold text-danger hover:bg-danger-50"
                          >
                            Delete
                          </button>
                        </>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Preview Modal */}
      {previewPage ? (
        <ModalDialog
          label="Page Preview"
          onDismiss={() => setPreviewPage(null)}
          className="m-auto w-full max-w-2xl rounded-2xl border border-border bg-surface p-6 text-ink shadow-xl backdrop:bg-black/50"
        >
          <SafePagePreview
            title={previewPage.title}
            seoDescription={previewPage.seoDescription}
            content={previewPage.content}
            shopName={shop?.shopName || business?.name}
          />
          <div className="mt-6 flex justify-end">
            <button
              type="button"
              onClick={() => setPreviewPage(null)}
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
          label="Delete Store Page"
          onDismiss={() => setDeleteTarget(null)}
          className="m-auto w-full max-w-md rounded-2xl border border-border bg-surface p-6 text-ink shadow-xl backdrop:bg-black/50"
        >
          <h3 className="text-base font-semibold text-ink">Delete &quot;{deleteTarget.title}&quot;?</h3>
          <p className="mt-2 text-xs text-ink-muted">
            This will permanently remove the page from your store. Any links to{" "}
            <code className="font-mono">/shop/{shop.slug}/pages/{deleteTarget.slug}</code> will no longer work.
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
              onClick={handleDeletePage}
              className="rounded-xl bg-danger-600 px-4 py-2 text-xs font-semibold text-white hover:bg-danger-700 disabled:opacity-50"
            >
              {saving ? "Deleting..." : "Delete Page"}
            </button>
          </div>
        </ModalDialog>
      ) : null}
    </div>
  );
}
