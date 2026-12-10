"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { useSyncedFlash } from "@/components/providers/FlashNotificationProvider";
import { TableSkeleton } from "@/components/ui/LoadingState";
import { fetchJsonWithTimeout, isAbortError, useLatestRequest } from "@/lib/utils/asyncRequest";
import {
  emptyProductForm,
  ProductFormFields,
  productToForm,
} from "./ProductFormFields";

export function ProductManagementClient() {
  const [activeTab, setActiveTab] = useState("products"); // "products" | "categories"

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [branches, setBranches] = useState([]);
  const [summary, setSummary] = useState({
    totalProducts: 0,
    activeProducts: 0,
    variantProducts: 0,
    totalCategories: 0,
  });
  const [pagination, setPagination] = useState({
    page: 1,
    pageSize: 10,
    totalCount: 0,
    totalPages: 1,
  });
  const [permissions, setPermissions] = useState({
    canRead: true,
    canWrite: false,
    isBusinessWide: true,
  });

  // Filters
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);

  const [catSearch, setCatSearch] = useState("");
  const [catStatusFilter, setCatStatusFilter] = useState("all");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  // Product Modal
  const [productModalMode, setProductModalMode] = useState(null);
  const [editingProduct, setEditingProduct] = useState(null);
  const [productForm, setProductForm] = useState(emptyProductForm());
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  useSyncedFlash(error || formError, feedback);

  // Category Modal
  const [catModalMode, setCatModalMode] = useState(null);
  const [editingCategory, setEditingCategory] = useState(null);
  const [catForm, setCatForm] = useState({ name: "", description: "", isActive: true });
  const { beginRequest, isCurrent } = useLatestRequest();

  const loadProducts = useCallback(async (qVal, catVal, typVal, stVal, pageVal) => {
    const { requestId, signal } = beginRequest();
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      if (qVal.trim()) params.set("q", qVal.trim());
      if (catVal && catVal !== "all") params.set("categoryId", catVal);
      if (typVal && typVal !== "ALL") params.set("productType", typVal);
      if (stVal && stVal !== "all") params.set("status", stVal);
      params.set("page", String(pageVal));
      params.set("pageSize", "10");

      const { res, json } = await fetchJsonWithTimeout(
        `/api/v1/products?${params.toString()}`,
        { signal }
      );
      if (!isCurrent(requestId)) return;
      if (!res.ok || !json?.success) {
        setError(json?.error?.message || "Unable to load products.");
        setProducts([]);
        return;
      }
      setProducts(json.data.products || []);
      setCategories(json.data.categories || []);
      setBranches(json.data.branches || []);
      if (json.data.summary) setSummary(json.data.summary);
      if (json.data.pagination) setPagination(json.data.pagination);
      if (json.data.permissions) setPermissions(json.data.permissions);
    } catch (err) {
      if (isAbortError(err) || !isCurrent(requestId)) return;
      setError(err.message || "Network error while loading products.");
    } finally {
      if (isCurrent(requestId)) {
        setLoading(false);
      }
    }
  }, [beginRequest, isCurrent]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadProducts(search, categoryFilter, typeFilter, statusFilter, page);
    }, 200);
    return () => clearTimeout(timer);
  }, [search, categoryFilter, typeFilter, statusFilter, page, loadProducts]);

  function openCreateProduct() {
    const defaultBranch = branches.find((b) => b.isActive)?.id || branches[0]?.id || "";
    setProductModalMode("create");
    setEditingProduct(null);
    setProductForm(emptyProductForm(permissions.isBusinessWide ? "" : defaultBranch));
    setFormError("");
    setFeedback("");
  }

  function openEditProduct(p) {
    setProductModalMode("edit");
    setEditingProduct(p);
    setProductForm(productToForm(p));
    setFormError("");
    setFeedback("");
  }

  async function handleProductSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setFormError("");
    setFeedback("");

    try {
      const isCreate = productModalMode === "create";
      const url = isCreate
        ? "/api/v1/products"
        : `/api/v1/products/${editingProduct.id}`;
      const method = isCreate ? "POST" : "PATCH";

      const parsedCost = productForm.costPrice === "" ? NaN : Number(productForm.costPrice);
      const parsedSelling = productForm.sellingPrice === "" ? NaN : Number(productForm.sellingPrice);
      if (!Number.isFinite(parsedCost) || parsedCost < 0) {
        setFormError("Cost price must be a non-negative number.");
        setSubmitting(false);
        return;
      }
      if (!Number.isFinite(parsedSelling) || parsedSelling < 0) {
        setFormError("Selling price must be a non-negative number.");
        setSubmitting(false);
        return;
      }

      const payload = {
        ...productForm,
        costPrice: parsedCost,
        sellingPrice: parsedSelling,
        variants: Array.isArray(productForm.variants)
          ? productForm.variants.map((v) => ({
              ...v,
              costPrice: v.costPrice === "" ? 0 : Number(v.costPrice ?? 0),
              sellingPrice: v.sellingPrice === "" ? 0 : Number(v.sellingPrice ?? 0),
            }))
          : [],
        categoryId: productForm.categoryId || null,
        branchId: productForm.branchId || null,
        barcode: productForm.barcode || null,
        description: productForm.description || null,
        brand: productForm.brand || null,
        imageUrl: productForm.imageUrl || null,
        hsnCode: productForm.hsnCode || null,
        taxClassification: productForm.taxClassification || "TAXABLE",
        taxInclusive:
          (productForm.taxClassification || "TAXABLE") === "TAXABLE"
            ? Boolean(productForm.taxInclusive)
            : false,
        taxRate:
          (productForm.taxClassification || "TAXABLE") !== "TAXABLE"
            ? 0
            : productForm.taxRate === ""
              ? null
              : Number(productForm.taxRate),
      };

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setFormError(json?.error?.message || "Unable to save product.");
        return;
      }

      setFeedback(
        isCreate
          ? `Product "${json.data.product.name}" (${json.data.product.sku}) created.`
          : `Product "${json.data.product.name}" updated.`
      );
      setProductModalMode(null);
      await loadProducts(search, categoryFilter, typeFilter, statusFilter, page);
    } catch {
      setFormError("Network error while saving product.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleProductStatus(p) {
    setError("");
    setFeedback("");
    try {
      const res = await fetch(`/api/v1/products/${p.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !p.isActive }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json?.error?.message || "Unable to update product status.");
        return;
      }
      setFeedback(
        `Product "${p.name}" is now ${json.data.product.isActive ? "Active" : "Inactive"}.`
      );
      await loadProducts(search, categoryFilter, typeFilter, statusFilter, page);
    } catch {
      setError("Network error while updating product status.");
    }
  }

  async function handleCategorySubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setFormError("");
    setFeedback("");

    try {
      const isCreate = catModalMode === "create";
      const url = isCreate
        ? "/api/v1/products/categories"
        : `/api/v1/products/categories/${editingCategory.id}`;
      const method = isCreate ? "POST" : "PATCH";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(catForm),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setFormError(json?.error?.message || "Unable to save category.");
        return;
      }

      setFeedback(
        isCreate
          ? `Category "${json.data.category.name}" created.`
          : `Category "${json.data.category.name}" updated.`
      );
      setCatModalMode(null);
      await loadProducts(search, categoryFilter, typeFilter, statusFilter, page);
    } catch {
      setFormError("Network error while saving category.");
    } finally {
      setSubmitting(false);
    }
  }

  const filteredCategories = categories.filter((c) => {
    const q = catSearch.trim().toLowerCase();
    const matchQ =
      !q ||
      c.name.toLowerCase().includes(q) ||
      (c.description || "").toLowerCase().includes(q);
    const matchStatus =
      catStatusFilter === "all" ||
      (catStatusFilter === "active" && c.isActive) ||
      (catStatusFilter === "inactive" && !c.isActive);
    return matchQ && matchStatus;
  });

  return (
    <div className="space-y-6">
      {/* Summary KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-border bg-surface p-4 shadow-xs">
          <p className="text-xs font-semibold text-ink-muted">Total Products</p>
          <p className="mt-1 text-2xl font-bold text-ink">{summary.totalProducts}</p>
        </div>
        <div className="rounded-2xl border border-border bg-surface p-4 shadow-xs">
          <p className="text-xs font-semibold text-ink-muted">Active Products</p>
          <p className="mt-1 text-2xl font-bold text-success-700">{summary.activeProducts}</p>
        </div>
        <div className="rounded-2xl border border-border bg-surface p-4 shadow-xs">
          <p className="text-xs font-semibold text-ink-muted">Variant Products</p>
          <p className="mt-1 text-2xl font-bold text-brand-700">{summary.variantProducts}</p>
        </div>
        <div className="rounded-2xl border border-border bg-surface p-4 shadow-xs">
          <p className="text-xs font-semibold text-ink-muted">Categories</p>
          <p className="mt-1 text-2xl font-bold text-ink">{summary.totalCategories}</p>
        </div>
      </div>

      {/* Tabs & Primary Action */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex rounded-xl border border-border bg-surface p-1">
          <button
            type="button"
            onClick={() => setActiveTab("products")}
            className={`rounded-lg px-4 py-2 text-xs font-semibold transition ${
              activeTab === "products"
                ? "bg-brand-600 text-white"
                : "text-ink-muted hover:text-ink"
            }`}
          >
            Products
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("categories")}
            className={`rounded-lg px-4 py-2 text-xs font-semibold transition ${
              activeTab === "categories"
                ? "bg-brand-600 text-white"
                : "text-ink-muted hover:text-ink"
            }`}
          >
            Categories ({categories.length})
          </button>
        </div>

        {permissions.canWrite ? (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setCatModalMode("create");
                setEditingCategory(null);
                setCatForm({ name: "", description: "", isActive: true });
                setFormError("");
              }}
              className="rounded-xl border border-border bg-surface px-4 py-2 text-sm font-semibold text-ink hover:bg-surface-muted"
            >
              + Add Category
            </button>
            <button
              type="button"
              onClick={openCreateProduct}
              className="rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-brand-700"
            >
              + Add Product
            </button>
          </div>
        ) : null}
      </div>

      {activeTab === "products" ? (
        <>
          {/* Search & Filters */}
          <div className="grid gap-3 rounded-2xl border border-border bg-surface p-4 shadow-xs md:grid-cols-4">
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search name, SKU, barcode, brand..."
              className="rounded-xl border border-border bg-surface px-3.5 py-2 text-sm text-ink placeholder:text-ink-subtle focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
            />
            <select
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-xl border border-border bg-surface px-3.5 py-2 text-sm text-ink"
            >
              <option value="all">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-xl border border-border bg-surface px-3.5 py-2 text-sm text-ink"
            >
              <option value="ALL">All Types</option>
              <option value="SIMPLE">Simple</option>
              <option value="VARIANT">Variant</option>
            </select>
            <div className="flex items-center gap-1.5">
              {["all", "active", "inactive"].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => {
                    setStatusFilter(s);
                    setPage(1);
                  }}
                  className={`flex-1 rounded-xl px-3 py-2 text-xs font-semibold capitalize transition ${
                    statusFilter === s
                      ? "bg-brand-600 text-white"
                      : "border border-border bg-surface text-ink-muted hover:bg-surface-muted"
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          {loading && products.length === 0 ? (
            <TableSkeleton rows={6} columns={5} />
          ) : products.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-surface p-10 text-center">
              <h3 className="text-base font-bold text-ink">No products found</h3>
              <p className="mt-1 text-sm text-ink-muted">
                Create your first product or adjust your search and filter settings.
              </p>
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-border bg-surface shadow-xs">
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-border text-left text-sm">
                  <thead className="bg-surface-muted/60 text-xs font-semibold uppercase tracking-wide text-ink-muted">
                    <tr>
                      <th className="px-5 py-3.5">Product</th>
                      <th className="px-5 py-3.5">SKU &amp; Barcode</th>
                      <th className="px-5 py-3.5">Category</th>
                      <th className="px-5 py-3.5">Pricing</th>
                      <th className="px-5 py-3.5">Status</th>
                      <th className="px-5 py-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {products.map((p) => (
                      <tr key={p.id} className="hover:bg-surface-muted/30">
                        <td className="px-5 py-4">
                          <Link
                            href={`/dashboard/products/${p.id}`}
                            className="font-semibold text-ink hover:text-brand-700 hover:underline"
                          >
                            {p.name}
                          </Link>
                          <div className="text-xs text-ink-muted">
                            {p.brand ? `${p.brand} · ` : ""}
                            {p.unit} &middot; {p.productType}
                          </div>
                        </td>
                        <td className="px-5 py-4 font-mono text-xs text-ink">
                          <div>{p.sku}</div>
                          {p.barcode ? (
                            <div className="text-ink-muted">{p.barcode}</div>
                          ) : null}
                        </td>
                        <td className="px-5 py-4 text-xs text-ink">
                          {p.category?.name || "Uncategorized"}
                        </td>
                        <td className="px-5 py-4 text-xs">
                          <div className="font-semibold text-ink">
                            Sell: {Number(p.sellingPrice).toFixed(2)}
                          </div>
                          <div className="text-ink-muted">
                            Cost: {Number(p.costPrice).toFixed(2)}
                            {p.taxClassification && p.taxClassification !== "TAXABLE"
                              ? ` · ${p.taxClassification.replace("_", "-")}`
                              : p.taxRate !== null && p.taxRate !== undefined
                                ? ` · GST ${p.taxRate}% (${p.taxInclusive ? "Incl." : "Excl."})`
                                : ""}
                          </div>
                          {p.hsnCode ? (
                            <div className="font-mono text-[11px] text-ink-subtle">
                              HSN: {p.hsnCode}
                            </div>
                          ) : null}
                        </td>
                        <td className="px-5 py-4">
                          <Badge tone={p.isActive ? "success" : "neutral"}>
                            {p.isActive ? "Active" : "Inactive"}
                          </Badge>
                        </td>
                        <td className="px-5 py-4 text-right">
                          <div className="inline-flex items-center gap-2">
                            <Link
                              href={`/dashboard/products/${p.id}`}
                              className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-ink hover:bg-surface-muted"
                            >
                              Details
                            </Link>
                            {permissions.canWrite ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => openEditProduct(p)}
                                  className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-brand-700 hover:bg-brand-50"
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleToggleProductStatus(p)}
                                  className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-ink-muted hover:bg-surface-muted"
                                >
                                  {p.isActive ? "Deactivate" : "Activate"}
                                </button>
                              </>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex items-center justify-between border-t border-border px-5 py-3 text-xs text-ink-muted">
                <span>
                  Page {pagination.page} of {pagination.totalPages} ({pagination.totalCount} total)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={pagination.page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="rounded-lg border border-border px-3 py-1.5 font-semibold text-ink disabled:opacity-40"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={pagination.page >= pagination.totalPages}
                    onClick={() =>
                      setPage((p) => Math.min(pagination.totalPages, p + 1))
                    }
                    className="rounded-lg border border-border px-3 py-1.5 font-semibold text-ink disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
      ) : (
        /* Categories Tab */
        <div className="space-y-4">
          <div className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4 shadow-xs sm:flex-row sm:items-center">
            <input
              type="search"
              value={catSearch}
              onChange={(e) => setCatSearch(e.target.value)}
              placeholder="Search categories..."
              className="flex-1 rounded-xl border border-border bg-surface px-3.5 py-2 text-sm text-ink"
            />
            <div className="flex items-center gap-1.5">
              {["all", "active", "inactive"].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setCatStatusFilter(s)}
                  className={`rounded-xl px-3.5 py-2 text-xs font-semibold capitalize ${
                    catStatusFilter === s
                      ? "bg-brand-600 text-white"
                      : "border border-border bg-surface text-ink-muted"
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          {filteredCategories.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-surface p-8 text-center text-sm text-ink-muted">
              No categories found.
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredCategories.map((c) => (
                <div
                  key={c.id}
                  className="flex flex-col justify-between rounded-2xl border border-border bg-surface p-5 shadow-xs"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-base font-bold text-ink">{c.name}</h3>
                      <Badge tone={c.isActive ? "success" : "neutral"}>
                        {c.isActive ? "Active" : "Inactive"}
                      </Badge>
                    </div>
                    <p className="mt-1.5 text-xs text-ink-muted">
                      {c.description || "No description."}
                    </p>
                  </div>
                  {permissions.canWrite ? (
                    <div className="mt-4 border-t border-border pt-3">
                      <button
                        type="button"
                        onClick={() => {
                          setCatModalMode("edit");
                          setEditingCategory(c);
                          setCatForm({
                            name: c.name,
                            description: c.description || "",
                            isActive: c.isActive,
                          });
                          setFormError("");
                        }}
                        className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-brand-700 hover:bg-brand-50"
                      >
                        Edit Category
                      </button>
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Product Modal */}
      {productModalMode ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-border bg-surface p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h2 className="text-lg font-bold text-ink">
                {productModalMode === "create"
                  ? "Create Product"
                  : `Edit Product · ${editingProduct?.sku}`}
              </h2>
              <button
                type="button"
                onClick={() => setProductModalMode(null)}
                className="rounded-lg px-2.5 py-1 text-sm font-semibold text-ink-muted hover:bg-surface-muted"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleProductSubmit} className="mt-5 space-y-5">
              <ProductFormFields
                form={productForm}
                onChange={setProductForm}
                categories={categories}
                branches={branches}
                isBusinessWide={permissions.isBusinessWide}
                disabled={submitting}
              />
              <div className="flex items-center justify-end gap-3 border-t border-border pt-4">
                <button
                  type="button"
                  onClick={() => setProductModalMode(null)}
                  className="rounded-xl border border-border px-4 py-2 text-sm font-semibold text-ink-muted"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-xl bg-brand-600 px-5 py-2 text-sm font-semibold text-white shadow-xs hover:bg-brand-700 disabled:opacity-60"
                >
                  {submitting ? "Saving..." : "Save Product"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* Category Modal */}
      {catModalMode ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h2 className="text-lg font-bold text-ink">
                {catModalMode === "create" ? "Create Category" : "Edit Category"}
              </h2>
              <button
                type="button"
                onClick={() => setCatModalMode(null)}
                className="rounded-lg px-2.5 py-1 text-sm font-semibold text-ink-muted hover:bg-surface-muted"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleCategorySubmit} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-ink">
                  Category Name <span className="text-danger-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={100}
                  value={catForm.name}
                  onChange={(e) => setCatForm({ ...catForm, name: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-border bg-surface px-3.5 py-2 text-sm text-ink"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink">Description</label>
                <textarea
                  rows={2}
                  maxLength={300}
                  value={catForm.description}
                  onChange={(e) =>
                    setCatForm({ ...catForm, description: e.target.value })
                  }
                  className="mt-1 w-full rounded-xl border border-border bg-surface px-3.5 py-2 text-sm text-ink"
                />
              </div>
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-ink">
                <input
                  type="checkbox"
                  checked={Boolean(catForm.isActive)}
                  onChange={(e) =>
                    setCatForm({ ...catForm, isActive: e.target.checked })
                  }
                  className="h-4 w-4 rounded border-border"
                />
                Category Active
              </label>
              <div className="flex items-center justify-end gap-3 border-t border-border pt-4">
                <button
                  type="button"
                  onClick={() => setCatModalMode(null)}
                  className="rounded-xl border border-border px-4 py-2 text-sm font-semibold text-ink-muted"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-xl bg-brand-600 px-5 py-2 text-sm font-semibold text-white"
                >
                  {submitting ? "Saving..." : "Save Category"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
