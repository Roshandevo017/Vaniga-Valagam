"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useFlash } from "@/components/providers/FlashNotificationProvider";
import { Badge } from "@/components/ui/Badge";
import {
  focusFirstInvalidField,
  getInvalidFieldClass,
  InlineFieldError,
} from "@/components/ui/InlineFieldError";
import { ModalDialog } from "@/components/ui/ModalDialog";
import { isValidSafeCategoryUrl } from "@/lib/shop/categories";

export default function StoreCategoriesTab({ permissions, onShopUpdated }) {
  const flash = useFlash();
  const formRef = useRef(null);
  const canManage = Boolean(permissions?.canManageCatalog || permissions?.canManageSettings);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [reordering, setReordering] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});

  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [search, setSearch] = useState("");
  const [productSearch, setProductSearch] = useState("");
  const [editingCategory, setEditingCategory] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const [form, setForm] = useState({
    name: "",
    description: "",
    parentCategoryId: "",
    imageUrl: "",
    sortOrder: 0,
    isFeatured: false,
    isVisibleOnStorefront: true,
    publicationStatus: "PUBLISHED",
    isActive: true,
    assignedProductIds: [],
  });

  const loadCategories = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/v1/shop/categories", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json.success) {
        const msg =
          typeof json?.error === "string"
            ? json.error
            : json?.error?.message || "Failed to load categories.";
        throw new Error(msg);
      }
      setCategories(json.data?.categories || []);
      setProducts(json.data?.products || []);
    } catch (err) {
      setError(err.message || "Unable to load storefront categories.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  const startNewCategory = () => {
    setError("");
    setFieldErrors({});
    setProductSearch("");
    setEditingCategory({ isNew: true });
    setForm({
      name: "",
      description: "",
      parentCategoryId: "",
      imageUrl: "",
      sortOrder: categories.length,
      isFeatured: false,
      isVisibleOnStorefront: true,
      publicationStatus: "PUBLISHED",
      isActive: true,
      assignedProductIds: [],
    });
  };

  const startEditCategory = (cat) => {
    setError("");
    setFieldErrors({});
    setProductSearch("");
    setEditingCategory(cat);
    const linkedIds = products.filter((p) => p.categoryId === cat.id).map((p) => p.id);
    setForm({
      name: cat.name || "",
      description: cat.description || "",
      parentCategoryId: cat.parentCategoryId || "",
      imageUrl: cat.imageUrl || "",
      sortOrder: Number(cat.sortOrder ?? 0),
      isFeatured: Boolean(cat.isFeatured),
      isVisibleOnStorefront: Boolean(cat.isVisibleOnStorefront),
      publicationStatus: cat.publicationStatus || "PUBLISHED",
      isActive: cat.isActive !== false,
      assignedProductIds: linkedIds,
    });
  };

  const handleUploadImage = async (file) => {
    if (!file) return;
    setUploading(true);
    setFieldErrors((prev) => ({ ...prev, imageUrl: undefined }));
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/v1/shop/banners/upload", {
        method: "POST",
        body: fd,
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || "Failed to upload category image.");
      }
      setForm((prev) => ({ ...prev, imageUrl: json.data.imageUrl }));
      flash.success("Category image uploaded.");
    } catch (err) {
      const msg = err.message || "Unable to upload category image.";
      setFieldErrors((prev) => ({ ...prev, imageUrl: msg }));
      flash.error(msg);
    } finally {
      setUploading(false);
    }
  };

  const availableParents = useMemo(() => {
    if (!editingCategory || editingCategory.isNew) return categories;
    const excluded = new Set([editingCategory.id]);
    let added = true;
    while (added) {
      added = false;
      for (const c of categories) {
        if (!excluded.has(c.id) && c.parentCategoryId && excluded.has(c.parentCategoryId)) {
          excluded.add(c.id);
          added = true;
        }
      }
    }
    return categories.filter((c) => !excluded.has(c.id));
  }, [categories, editingCategory]);

  const filteredCategories = useMemo(() => {
    if (!search.trim()) return categories;
    const q = search.trim().toLowerCase();
    return categories.filter(
      (c) =>
        c.name?.toLowerCase().includes(q) ||
        c.description?.toLowerCase().includes(q) ||
        c.parentName?.toLowerCase().includes(q)
    );
  }, [categories, search]);

  const filteredAssignableProducts = useMemo(() => {
    if (!productSearch.trim()) return products;
    const q = productSearch.trim().toLowerCase();
    return products.filter(
      (p) => p.name?.toLowerCase().includes(q) || p.sku?.toLowerCase().includes(q)
    );
  }, [products, productSearch]);

  const handleSaveCategory = async (e) => {
    e.preventDefault();
    const errs = {};
    const name = String(form.name || "").trim();
    if (name.length < 2 || name.length > 100) {
      errs.name = "Category name must be between 2 and 100 characters.";
    }
    if (form.imageUrl && !isValidSafeCategoryUrl(form.imageUrl)) {
      errs.imageUrl = "Category image URL must start with http://, https://, or /.";
    }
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
      const isNew = !editingCategory || editingCategory.isNew;
      const endpoint = isNew
        ? "/api/v1/shop/categories"
        : `/api/v1/shop/categories/${editingCategory.id}`;
      const res = await fetch(endpoint, {
        method: isNew ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          parentCategoryId: form.parentCategoryId || null,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        const srvErrs = json?.error?.details?.fieldErrors || {};
        if (Object.keys(srvErrs).length > 0) {
          setFieldErrors(srvErrs);
          requestAnimationFrame(() => focusFirstInvalidField(formRef.current));
        }
        throw new Error(json?.error?.message || "Failed to save category.");
      }

      setCategories(json.data?.categories || []);
      setProducts(json.data?.products || []);
      setEditingCategory(null);
      flash.success(isNew ? "Category created." : "Category updated.");
      if (onShopUpdated) await onShopUpdated();
    } catch (err) {
      const msg = err.message || "Unable to save category.";
      setError(msg);
      flash.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleQuickPatch = async (cat, patch, successMsg) => {
    setError("");
    try {
      const res = await fetch(`/api/v1/shop/categories/${cat.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: cat.name,
          description: cat.description,
          parentCategoryId: cat.parentCategoryId || null,
          imageUrl: cat.imageUrl || "",
          sortOrder: cat.sortOrder,
          isFeatured: cat.isFeatured,
          isVisibleOnStorefront: cat.isVisibleOnStorefront,
          publicationStatus: cat.publicationStatus,
          isActive: cat.isActive,
          ...patch,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || "Failed to update category.");
      }
      setCategories(json.data?.categories || []);
      setProducts(json.data?.products || []);
      flash.success(successMsg);
      if (onShopUpdated) await onShopUpdated();
    } catch (err) {
      const msg = err.message || "Unable to update category.";
      setError(msg);
      flash.error(msg);
    }
  };

  const handleMoveCategory = async (index, direction) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= filteredCategories.length) return;
    const reordered = [...filteredCategories];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIndex, 0, moved);

    setReordering(true);
    setError("");
    try {
      const res = await fetch("/api/v1/shop/categories", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderedIds: reordered.map((c) => c.id) }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || "Failed to reorder categories.");
      }
      setCategories(json.data?.categories || []);
      flash.info("Category display order updated.");
    } catch (err) {
      setError(err.message || "Unable to reorder categories.");
    } finally {
      setReordering(false);
    }
  };

  const handleDeleteCategory = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    setError("");
    try {
      const res = await fetch(`/api/v1/shop/categories/${deleteTarget.id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || "Failed to delete category.");
      }
      setCategories(json.data?.categories || []);
      setProducts(json.data?.products || []);
      flash.success(`Deleted category "${deleteTarget.name}".`);
      setDeleteTarget(null);
      if (editingCategory?.id === deleteTarget.id) setEditingCategory(null);
      if (onShopUpdated) await onShopUpdated();
    } catch (err) {
      const msg = err.message || "Unable to delete category.";
      setError(msg);
      flash.error(msg);
      setDeleteTarget(null);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-16 animate-pulse rounded-[var(--radius-xl)] border border-border bg-surface" />
        <div className="h-64 animate-pulse rounded-[var(--radius-xl)] border border-border bg-surface" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 rounded-[var(--radius-xl)] border border-border bg-surface p-5 shadow-[var(--shadow-card)] sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-semibold text-ink">Storefront Category Management</h2>
          <p className="text-xs text-ink-muted">
            Organize Product Management categories into parent/child hierarchies, assign products, and control storefront visibility and publication.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            aria-label="Search categories..."
            placeholder="Search categories..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="rounded-xl border border-border bg-background px-3 py-2 text-xs text-ink"
          />
          {canManage ? (
            <button
              type="button"
              onClick={startNewCategory}
              className="rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700"
            >
              + New Category
            </button>
          ) : null}
        </div>
      </div>

      {error ? (
        <div role="alert" className="rounded-xl border border-danger-200 bg-danger-50 px-4 py-3 text-xs text-danger dark:bg-danger-50/40">
          {error}
        </div>
      ) : null}

      {/* Create / Edit Form */}
      {editingCategory ? (
        <form
          ref={formRef}
          onSubmit={handleSaveCategory}
          noValidate
          className="space-y-4 rounded-[var(--radius-xl)] border border-border bg-surface p-5 shadow-[var(--shadow-card)]"
        >
          <div className="flex items-center justify-between border-b border-border pb-3">
            <h3 className="text-sm font-semibold text-ink">
              {editingCategory.isNew ? "Create Storefront Category" : `Edit Category: ${editingCategory.name}`}
            </h3>
            <button
              type="button"
              onClick={() => setEditingCategory(null)}
              className="rounded-xl border border-border px-3 py-1.5 text-xs font-semibold text-ink-muted hover:bg-surface-muted"
            >
              Cancel
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block min-w-0">
                <span className="block text-xs font-semibold text-ink-muted">Category Name *</span>
                <input
                  type="text"
                  required
                  maxLength={100}
                  aria-invalid={Boolean(fieldErrors.name)}
                  value={form.name}
                  onChange={(e) => {
                    setForm((p) => ({ ...p, name: e.target.value }));
                    setFieldErrors((prev) => ({ ...prev, name: undefined }));
                  }}
                  className={`mt-1.5 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-ink ${getInvalidFieldClass(Boolean(fieldErrors.name))}`}
                />
                <InlineFieldError id="err-cat-name" error={fieldErrors.name} />
              </label>
            </div>

            <div>
              <label className="block min-w-0">
                <span className="block text-xs font-semibold text-ink-muted">Parent Category (optional)</span>
                <select
                  aria-invalid={Boolean(fieldErrors.parentCategoryId)}
                  value={form.parentCategoryId}
                  onChange={(e) => {
                    setForm((p) => ({ ...p, parentCategoryId: e.target.value }));
                    setFieldErrors((prev) => ({ ...prev, parentCategoryId: undefined }));
                  }}
                  className={`mt-1.5 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-ink ${getInvalidFieldClass(Boolean(fieldErrors.parentCategoryId))}`}
                >
                  <option value="">None (Top-level category)</option>
                  {availableParents.map((pCat) => (
                    <option key={pCat.id} value={pCat.id}>
                      {pCat.parentName ? `${pCat.parentName} → ${pCat.name}` : pCat.name}
                    </option>
                  ))}
                </select>
                <InlineFieldError id="err-cat-parent" error={fieldErrors.parentCategoryId} />
              </label>
            </div>

            <div className="sm:col-span-2">
              <label className="block min-w-0">
                <span className="block text-xs font-semibold text-ink-muted">Description</span>
                <textarea
                  rows={2}
                  maxLength={300}
                  placeholder="Short description shown on category cards and headers..."
                  value={form.description}
                  onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                  className="mt-1.5 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-ink"
                />
              </label>
            </div>

            <div className="space-y-2 rounded-xl border border-border bg-background p-3.5 sm:col-span-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-ink-muted">Category Image (optional)</span>
                <label className="cursor-pointer rounded-lg border border-border bg-surface px-2.5 py-1 text-[11px] font-semibold text-ink hover:bg-surface-muted">
                  {uploading ? "Uploading..." : "Upload Image"}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    disabled={uploading}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = "";
                      handleUploadImage(f);
                    }}
                    className="hidden"
                  />
                </label>
              </div>
              <input
                type="text"
                aria-invalid={Boolean(fieldErrors.imageUrl)}
                placeholder="https://... or upload an image (max 2 MB)"
                value={form.imageUrl}
                onChange={(e) => {
                  setForm((p) => ({ ...p, imageUrl: e.target.value }));
                  setFieldErrors((prev) => ({ ...prev, imageUrl: undefined }));
                }}
                className={`w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-ink ${getInvalidFieldClass(Boolean(fieldErrors.imageUrl))}`}
              />
              <InlineFieldError id="err-cat-img" error={fieldErrors.imageUrl} />
              {form.imageUrl && isValidSafeCategoryUrl(form.imageUrl) ? (
                <img
                  src={form.imageUrl}
                  alt="Category preview"
                  className="h-16 w-16 rounded-lg border border-border object-cover"
                />
              ) : null}
            </div>

            <div>
              <label className="block min-w-0">
                <span className="block text-xs font-semibold text-ink-muted">Publication Status</span>
                <select
                  value={form.publicationStatus}
                  onChange={(e) => setForm((p) => ({ ...p, publicationStatus: e.target.value }))}
                  className="mt-1.5 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-ink"
                >
                  <option value="PUBLISHED">Published (Visible when active)</option>
                  <option value="DRAFT">Draft (Hidden from storefront)</option>
                </select>
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-5">
              <label className="inline-flex items-center gap-2 text-xs text-ink">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) => setForm((p) => ({ ...p, isActive: e.target.checked }))}
                  className="h-4 w-4 accent-brand-600"
                />
                <span>Active</span>
              </label>
              <label className="inline-flex items-center gap-2 text-xs text-ink">
                <input
                  type="checkbox"
                  checked={form.isVisibleOnStorefront}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, isVisibleOnStorefront: e.target.checked }))
                  }
                  className="h-4 w-4 accent-brand-600"
                />
                <span>Show on Storefront</span>
              </label>
              <label className="inline-flex items-center gap-2 text-xs text-ink">
                <input
                  type="checkbox"
                  checked={form.isFeatured}
                  onChange={(e) => setForm((p) => ({ ...p, isFeatured: e.target.checked }))}
                  className="h-4 w-4 accent-brand-600"
                />
                <span>Featured Category</span>
              </label>
            </div>

            {/* Category-to-Product Assignment */}
            <div className="space-y-2 rounded-xl border border-border bg-background p-3.5 sm:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-ink">
                  Assigned Products ({form.assignedProductIds.length} selected)
                </span>
                <input
                  type="search"
                  placeholder="Filter products..."
                  value={productSearch}
                  onChange={(e) => setProductSearch(e.target.value)}
                  className="rounded-lg border border-border bg-surface px-2.5 py-1 text-xs text-ink"
                />
              </div>
              <div className="max-h-44 space-y-1 overflow-y-auto pr-1">
                {filteredAssignableProducts.length === 0 ? (
                  <p className="py-2 text-xs text-ink-muted">No products found.</p>
                ) : (
                  filteredAssignableProducts.map((p) => {
                    const checked = form.assignedProductIds.includes(p.id);
                    return (
                      <label
                        key={p.id}
                        className="flex cursor-pointer items-center justify-between rounded-lg px-2 py-1.5 text-xs hover:bg-surface-muted"
                      >
                        <span className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                              const next = e.target.checked
                                ? [...form.assignedProductIds, p.id]
                                : form.assignedProductIds.filter((id) => id !== p.id);
                              setForm((prev) => ({ ...prev, assignedProductIds: next }));
                            }}
                            className="h-3.5 w-3.5 accent-brand-600"
                          />
                          <span className="font-medium text-ink">{p.name}</span>
                        </span>
                        <span className="text-[11px] text-ink-muted">{p.sku || "—"}</span>
                      </label>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="submit"
              disabled={saving || uploading}
              className="rounded-xl bg-brand-600 px-5 py-2 text-xs font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
            >
              {saving ? "Saving..." : editingCategory.isNew ? "Create Category" : "Save Category"}
            </button>
          </div>
        </form>
      ) : null}

      {/* Categories Table */}
      <div className="overflow-x-auto rounded-[var(--radius-xl)] border border-border bg-surface shadow-[var(--shadow-card)]">
        <table className="min-w-full divide-y divide-border text-left text-xs">
          <thead className="bg-surface-muted text-ink-muted">
            <tr>
              <th scope="col" className="px-4 py-3 font-semibold">Order</th>
              <th scope="col" className="px-4 py-3 font-semibold">Category</th>
              <th scope="col" className="px-4 py-3 font-semibold">Products</th>
              <th scope="col" className="px-4 py-3 font-semibold">Storefront</th>
              <th scope="col" className="px-4 py-3 font-semibold">Status</th>
              <th scope="col" className="px-4 py-3 font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {filteredCategories.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-ink-muted">
                  No categories found. Click &quot;+ New Category&quot; to create one.
                </td>
              </tr>
            ) : (
              filteredCategories.map((cat, index) => (
                <tr key={cat.id}>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-label={`Move ${cat.name} up`}
                        disabled={!canManage || reordering || index === 0 || Boolean(search.trim())}
                        onClick={() => handleMoveCategory(index, -1)}
                        className="rounded border border-border px-1.5 py-0.5 text-[11px] text-ink hover:bg-surface-muted disabled:opacity-40"
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        aria-label={`Move ${cat.name} down`}
                        disabled={
                          !canManage ||
                          reordering ||
                          index === filteredCategories.length - 1 ||
                          Boolean(search.trim())
                        }
                        onClick={() => handleMoveCategory(index, 1)}
                        className="rounded border border-border px-1.5 py-0.5 text-[11px] text-ink hover:bg-surface-muted disabled:opacity-40"
                      >
                        ↓
                      </button>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      {cat.imageUrl ? (
                        <img
                          src={cat.imageUrl}
                          alt={cat.name}
                          className="h-10 w-10 shrink-0 rounded-lg border border-border object-cover"
                        />
                      ) : (
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border bg-background text-xs font-bold text-ink-muted">
                          {cat.name.slice(0, 1).toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {cat.parentName ? (
                            <span className="text-[11px] text-ink-muted">↳ {cat.parentName} /</span>
                          ) : null}
                          <span className="font-semibold text-ink">{cat.name}</span>
                          {cat.isFeatured ? <Badge tone="brand">Featured</Badge> : null}
                        </div>
                        {cat.description ? (
                          <div className="truncate text-[11px] text-ink-muted">{cat.description}</div>
                        ) : null}
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-ink-muted">
                    <div className="font-medium text-ink">{cat.activeProductCount} active</div>
                    <div className="text-[11px]">{cat.publishedProductCount} published</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        disabled={!canManage}
                        onClick={() =>
                          handleQuickPatch(
                            cat,
                            { isVisibleOnStorefront: !cat.isVisibleOnStorefront },
                            `Storefront visibility ${!cat.isVisibleOnStorefront ? "enabled" : "hidden"}.`
                          )
                        }
                        className={`rounded-lg px-2 py-1 text-[11px] font-semibold ${
                          cat.isVisibleOnStorefront
                            ? "bg-brand-50 text-brand-700 dark:bg-brand-950/40 dark:text-brand-300"
                            : "bg-surface-muted text-ink-muted"
                        }`}
                      >
                        {cat.isVisibleOnStorefront ? "Visible" : "Hidden"}
                      </button>
                      <button
                        type="button"
                        disabled={!canManage}
                        onClick={() =>
                          handleQuickPatch(
                            cat,
                            { isFeatured: !cat.isFeatured },
                            `Category ${!cat.isFeatured ? "featured" : "unfeatured"}.`
                          )
                        }
                        className="rounded-lg border border-border px-2 py-1 text-[11px] font-semibold text-ink hover:bg-surface-muted"
                      >
                        {cat.isFeatured ? "★ Featured" : "☆ Feature"}
                      </button>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge tone={cat.isActive ? "success" : "neutral"}>
                        {cat.isActive ? "Active" : "Inactive"}
                      </Badge>
                      <Badge tone={cat.publicationStatus === "PUBLISHED" ? "brand" : "warning"}>
                        {cat.publicationStatus === "PUBLISHED" ? "Published" : "Draft"}
                      </Badge>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                      {canManage ? (
                        <>
                          <button
                            type="button"
                            onClick={() => startEditCategory(cat)}
                            className="rounded-lg border border-border px-2.5 py-1 text-[11px] font-semibold text-ink hover:bg-surface-muted"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleQuickPatch(
                                cat,
                                { isActive: !cat.isActive },
                                `Category ${!cat.isActive ? "activated" : "deactivated"}.`
                              )
                            }
                            className="rounded-lg border border-border px-2.5 py-1 text-[11px] font-semibold text-ink hover:bg-surface-muted"
                          >
                            {cat.isActive ? "Deactivate" : "Activate"}
                          </button>
                          <button
                            type="button"
                            disabled={!cat.canDelete}
                            title={
                              cat.hasActiveDependencies
                                ? "Cannot delete category with active products or child categories"
                                : cat.totalProductCount > 0
                                  ? "Cannot delete category referenced by archived products"
                                  : "Delete category"
                            }
                            onClick={() => setDeleteTarget(cat)}
                            className="rounded-lg border border-danger-200 px-2.5 py-1 text-[11px] font-semibold text-danger hover:bg-danger-50 disabled:cursor-not-allowed disabled:opacity-40"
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

      {/* Delete Confirmation Modal */}
      {deleteTarget ? (
        <ModalDialog
          label="Delete Category"
          onDismiss={() => setDeleteTarget(null)}
          className="m-auto w-full max-w-md rounded-2xl border border-border bg-surface p-6 text-ink shadow-xl backdrop:bg-black/50"
        >
          <h3 className="text-base font-semibold text-ink">Delete &quot;{deleteTarget.name}&quot;?</h3>
          <p className="mt-2 text-xs text-ink-muted">
            This will permanently delete the category from Product Management and your storefront.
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
              onClick={handleDeleteCategory}
              className="rounded-xl bg-danger-600 px-4 py-2 text-xs font-semibold text-white hover:bg-danger-700 disabled:opacity-50"
            >
              {saving ? "Deleting..." : "Delete Category"}
            </button>
          </div>
        </ModalDialog>
      ) : null}
    </div>
  );
}
