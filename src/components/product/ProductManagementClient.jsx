"use client";

import { useTranslation } from "@/components/providers/LanguageProvider";
import { ModalDialog } from "@/components/ui/ModalDialog";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { useSyncedFlash } from "@/components/providers/FlashNotificationProvider";
import { TableSkeleton } from "@/components/ui/LoadingState";
import { fetchJsonWithTimeout, isAbortError, useLatestRequest } from "@/lib/utils/asyncRequest";
import { LayoutGrid, List, Package, QrCode } from "lucide-react";
import {
  emptyProductForm,
  ProductFormFields,
  productToForm,
} from "./ProductFormFields";
import { ProductQrTab } from "./ProductQrTab";

export function ProductManagementClient() {
  const { formatDecimal, t: ui } = useTranslation();
  const [activeTab, setActiveTab] = useState("products"); // "products" | "categories"
  const [viewMode, setViewMode] = useState("grid"); // "grid" | "list"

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

  const hasMountedRef = useRef(false);
  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      loadProducts(search, categoryFilter, typeFilter, statusFilter, page);
      return;
    }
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
      <div className="vv-metrics">
        <div className="rounded-[var(--radius-xl)] border border-border bg-surface p-4 shadow-[var(--shadow-card)]">
          <p className="text-xs font-semibold text-ink-muted">Total Products</p>
          <p className="mt-1 text-2xl font-bold text-ink">{summary.totalProducts}</p>
        </div>
        <div className="rounded-[var(--radius-xl)] border border-border bg-surface p-4 shadow-[var(--shadow-card)]">
          <p className="text-xs font-semibold text-ink-muted">Active Products</p>
          <p className="mt-1 text-2xl font-bold text-success-700">{summary.activeProducts}</p>
        </div>
        <div className="rounded-[var(--radius-xl)] border border-border bg-surface p-4 shadow-[var(--shadow-card)]">
          <p className="text-xs font-semibold text-ink-muted">Variant Products</p>
          <p className="mt-1 text-2xl font-bold text-brand-700">{summary.variantProducts}</p>
        </div>
        <div className="rounded-[var(--radius-xl)] border border-border bg-surface p-4 shadow-[var(--shadow-card)]">
          <p className="text-xs font-semibold text-ink-muted">{ui("operations.categories")}</p>
          <p className="mt-1 text-2xl font-bold text-ink">{summary.totalCategories}</p>
        </div>
      </div>

      {/* Tabs & Primary Action */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex flex-wrap rounded-xl border border-border bg-surface p-1">
          <button aria-pressed={activeTab === "products"}
            type="button"
            onClick={() => setActiveTab("products")}
            className={`rounded-lg px-4 py-2 text-xs font-semibold transition ${
              activeTab === "products"
                ? "bg-brand-600 text-white"
                : "text-ink-muted hover:text-ink"
            }`}
          >
            {ui("navigation.items.products")}
          </button>
          <button aria-pressed={activeTab === "categories"}
            type="button"
            onClick={() => setActiveTab("categories")}
            className={`rounded-lg px-4 py-2 text-xs font-semibold transition ${
              activeTab === "categories"
                ? "bg-brand-600 text-white"
                : "text-ink-muted hover:text-ink"
            }`}
          >
            {ui("operations.categories")} ({categories.length})
          </button>
          <button aria-pressed={activeTab === "qr"}
            type="button"
            onClick={() => setActiveTab("qr")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition ${
              activeTab === "qr"
                ? "bg-brand-600 text-white"
                : "text-ink-muted hover:text-ink"
            }`}
          >
            <QrCode className="h-3.5 w-3.5" />
            QR Codes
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
              className="whitespace-nowrap rounded-xl border border-border bg-surface px-4 py-2 text-sm font-semibold text-ink hover:bg-surface-muted"
            >
              + {ui("operations.addCategory")}
            </button>
            <button
              type="button"
              onClick={openCreateProduct}
              className="whitespace-nowrap rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-brand-700"
            >
              + {ui("operations.addProduct")}
            </button>
          </div>
        ) : null}
      </div>

      {activeTab === "qr" ? (
        <ProductQrTab />
      ) : activeTab === "products" ? (
        <>
          {/* Search & Filters */}
          <div className="vv-filters rounded-card border border-border bg-surface p-4 shadow-card">
            <input aria-label="Search name, SKU, barcode, brand..."
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search name, SKU, barcode, brand..."
              className="rounded-xl border border-border bg-surface px-3.5 py-2 text-sm text-ink placeholder:text-ink-subtle focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
            />
            <select aria-label={ui("operations.allCategories")}
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-ink focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
            >
              <option value="all">{ui("operations.allCategories")}</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <select aria-label={ui("operations.allTypes")}
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-ink focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
            >
              <option value="ALL">{ui("operations.allTypes")}</option>
              <option value="SIMPLE">Simple</option>
              <option value="VARIANT">Variant</option>
            </select>
            <div className="flex flex-wrap items-center gap-1.5">
              {["all", "active", "inactive"].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => {
                    setStatusFilter(s);
                    setPage(1);
                  }}
                  className={`flex-1 whitespace-nowrap rounded-xl px-3 py-2 text-xs font-semibold capitalize transition ${
                    statusFilter === s
                      ? "bg-brand-600 text-white"
                      : "border border-border bg-surface text-ink-muted hover:bg-surface-muted"
                  }`}
                >
                  {s}
                </button>
              ))}
              <div className="inline-flex rounded-xl border border-border bg-porcelain p-1">
                <button
                  type="button"
                  aria-label="Grid view"
                  aria-pressed={viewMode === "grid"}
                  onClick={() => setViewMode("grid")}
                  className={`grid size-8 place-items-center rounded-lg transition ${
                    viewMode === "grid" ? "bg-[#0C2922] text-[#CBE88B]" : "text-ink-muted hover:text-ink"
                  }`}
                >
                  <LayoutGrid className="size-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="List view"
                  aria-pressed={viewMode === "list"}
                  onClick={() => setViewMode("list")}
                  className={`grid size-8 place-items-center rounded-lg transition ${
                    viewMode === "list" ? "bg-[#0C2922] text-[#CBE88B]" : "text-ink-muted hover:text-ink"
                  }`}
                >
                  <List className="size-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>

          {loading && products.length === 0 ? (
            <TableSkeleton rows={6} columns={5} />
          ) : products.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-surface p-10 text-center">
              <h3 className="text-base font-bold text-ink">{ui("operations.noProductsFound")}</h3>
              <p className="mt-1 text-sm text-ink-muted">
                Create your first product or adjust your search and filter settings.
              </p>
            </div>
          ) : viewMode === "grid" ? (
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {products.map((p) => (
                  <article
                    key={p.id}
                    className="group flex flex-col overflow-hidden rounded-card border border-border bg-surface shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-border-strong hover:shadow-elevated"
                  >
                    <Link
                      href={`/dashboard/products/${p.id}`}
                      className="relative aspect-[4/3] overflow-hidden bg-porcelain"
                    >
                      {p.imageUrl ? (
                        <img
                          src={p.imageUrl}
                          alt={p.name}
                          loading="lazy"
                          decoding="async"
                          className="size-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                      ) : (
                        <div className="grid size-full place-items-center text-ink-subtle">
                          <Package className="size-8" aria-hidden="true" />
                        </div>
                      )}
                      <div className="absolute top-3 right-3">
                        <Badge tone={p.isActive ? "success" : "neutral"}>
                          {p.isActive ? ui("statuses.ACTIVE") : ui("statuses.INACTIVE")}
                        </Badge>
                      </div>
                    </Link>

                    <div className="flex flex-1 flex-col justify-between p-4">
                      <div>
                        <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-ink-muted">
                          <span className="truncate">{p.category?.name || "Uncategorized"}</span>
                          <span className="font-mono">{p.sku}</span>
                        </div>
                        <Link
                          href={`/dashboard/products/${p.id}`}
                          className="font-display mt-1.5 line-clamp-2 text-sm font-bold text-ink hover:text-primary"
                        >
                          {p.name}
                        </Link>
                      </div>

                      <div className="mt-4 flex items-center justify-between gap-2 border-t border-border pt-3">
                        <div>
                          <div className="font-display text-base font-extrabold text-primary tabular-nums">
                            {formatDecimal(Number(p.sellingPrice))}
                          </div>
                          <div className="text-[11px] text-ink-muted">
                            Cost: {formatDecimal(Number(p.costPrice))}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <Link
                            href={`/dashboard/products/${p.id}`}
                            className="rounded-lg border border-border px-2.5 py-1.5 text-xs font-semibold text-ink hover:bg-surface-muted"
                          >
                            {ui("operations.details")}
                          </Link>
                          {permissions.canWrite ? (
                            <button
                              type="button"
                              onClick={() => openEditProduct(p)}
                              className="rounded-lg border border-border px-2.5 py-1.5 text-xs font-semibold text-primary hover:bg-brand-50"
                            >
                              {ui("common.edit")}
                            </button>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
              <div className="flex flex-col gap-3 rounded-card border border-border bg-surface px-4 py-3 text-xs text-ink-muted shadow-card sm:flex-row sm:items-center sm:justify-between sm:px-5">
                <span>
                  {ui("common.pageOf", { page: pagination.page, total: pagination.totalPages })} ({pagination.totalCount} {ui("operations.total")})
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={pagination.page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="rounded-lg border border-border px-3 py-1.5 font-semibold text-ink disabled:opacity-40"
                  >
                    {ui("common.previous")}
                  </button>
                  <button
                    type="button"
                    disabled={pagination.page >= pagination.totalPages}
                    onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                    className="rounded-lg border border-border px-3 py-1.5 font-semibold text-ink disabled:opacity-40"
                  >
                    {ui("common.next")}
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="overflow-hidden rounded-[var(--radius-xl)] border border-border bg-surface shadow-[var(--shadow-card)]">
              <div tabIndex={0} className="overflow-x-auto">
                <table className="min-w-full divide-y divide-border text-left text-sm">
                  <thead className="bg-surface-muted/60 text-xs font-semibold uppercase tracking-wide text-ink-muted">
                    <tr>
                      <th scope="col" className="px-5 py-3.5">{ui("operations.product")}</th>
                      <th scope="col" className="px-5 py-3.5">SKU &amp; Barcode</th>
                      <th scope="col" className="px-5 py-3.5">{ui("operations.category")}</th>
                      <th scope="col" className="px-5 py-3.5">{ui("landing.nav.pricing")}</th>
                      <th scope="col" className="px-5 py-3.5">{ui("operations.status")}</th>
                      <th scope="col" className="px-5 py-3.5 text-right">{ui("common.actions")}</th>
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
                            Sell: {formatDecimal(Number(p.sellingPrice))}
                          </div>
                          <div className="text-ink-muted">
                            Cost: {formatDecimal(Number(p.costPrice))}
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
                            {p.isActive ? ui("statuses.ACTIVE") : ui("statuses.INACTIVE")}
                          </Badge>
                        </td>
                        <td className="px-5 py-4 text-right">
                          <div className="inline-flex flex-wrap items-center justify-end gap-2">
                            <Link
                              href={`/dashboard/products/${p.id}`}
                              className="whitespace-nowrap rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-ink hover:bg-surface-muted"
                            >
                              {ui("operations.details")}
                            </Link>
                            {permissions.canWrite ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => openEditProduct(p)}
                                  className="whitespace-nowrap rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-brand-700 hover:bg-brand-50"
                                >
                                  {ui("common.edit")}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleToggleProductStatus(p)}
                                  className="whitespace-nowrap rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-ink-muted hover:bg-surface-muted"
                                >
                                  {p.isActive ? ui("announcements.deactivate") : "Activate"}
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

              <div className="flex flex-col gap-3 border-t border-border px-4 py-3 text-xs text-ink-muted sm:flex-row sm:items-center sm:justify-between sm:px-5">
                <span>
                  {ui("common.pageOf", { page: pagination.page, total: pagination.totalPages })} ({pagination.totalCount} {ui("operations.total")})
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={pagination.page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="rounded-lg border border-border px-3 py-1.5 font-semibold text-ink disabled:opacity-40"
                  >
                    {ui("common.previous")}
                  </button>
                  <button
                    type="button"
                    disabled={pagination.page >= pagination.totalPages}
                    onClick={() =>
                      setPage((p) => Math.min(pagination.totalPages, p + 1))
                    }
                    className="rounded-lg border border-border px-3 py-1.5 font-semibold text-ink disabled:opacity-40"
                  >
                    {ui("common.next")}
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
      ) : (
        /* Categories Tab */
        <div className="space-y-4">
          <div className="flex flex-col gap-3 rounded-[var(--radius-xl)] border border-border bg-surface p-4 shadow-[var(--shadow-card)] sm:flex-row sm:items-center">
            <input aria-label="Search categories..."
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
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {filteredCategories.map((c) => (
                <div
                  key={c.id}
                  className="flex flex-col justify-between rounded-[var(--radius-xl)] border border-border bg-surface p-5 shadow-[var(--shadow-card)]"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-base font-bold text-ink">{c.name}</h3>
                      <Badge tone={c.isActive ? "success" : "neutral"}>
                        {c.isActive ? ui("statuses.ACTIVE") : ui("statuses.INACTIVE")}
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
                        {ui("operations.editCategory")}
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
        <ModalDialog labelledBy="ProductManagementClient-title-1" onDismiss={() => setProductModalMode(null)} className="vv-dialog max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-[var(--radius-xl)] border border-border bg-surface p-5 shadow-[var(--shadow-elevated)] sm:p-6">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <h2 className="text-lg font-bold text-ink" id="ProductManagementClient-title-1">
              {productModalMode === "create"
                ? "Create Product"
                : `Edit Product · ${editingProduct?.sku}`}
            </h2>
            <button aria-label={ui("common.close")}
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
                {ui("common.cancel")}
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-xl bg-brand-600 px-5 py-2 text-sm font-semibold text-white shadow-xs hover:bg-brand-700 disabled:opacity-60"
              >
                {submitting ? ui("common.saving") : "Save Product"}
              </button>
            </div>
          </form>
        </ModalDialog>
      ) : null}

      {/* Category Modal */}
      {catModalMode ? (
        <ModalDialog labelledBy="ProductManagementClient-title-2" onDismiss={() => setCatModalMode(null)} className="vv-dialog max-h-[92vh] w-full max-w-md overflow-y-auto rounded-[var(--radius-xl)] border border-border bg-surface p-5 shadow-[var(--shadow-elevated)] sm:p-6">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <h2 className="text-lg font-bold text-ink" id="ProductManagementClient-title-2">
              {catModalMode === "create" ? "Create Category" : ui("operations.editCategory")}
            </h2>
            <button aria-label={ui("common.close")}
              type="button"
              onClick={() => setCatModalMode(null)}
              className="rounded-lg px-2.5 py-1 text-sm font-semibold text-ink-muted hover:bg-surface-muted"
            >
              ✕
            </button>
          </div>
          <form onSubmit={handleCategorySubmit} className="mt-4 space-y-4">
            <div>
              <label className="block min-w-0">
                <span className="block text-xs font-semibold text-ink">
                  {ui("operations.categoryName")} <span className="text-danger-600">*</span>
                </span>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={100}
                  value={catForm.name}
                  onChange={(e) => setCatForm({ ...catForm, name: e.target.value })}
                  className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-ink focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
                />
              </label>
            </div>
            <div>
              <label className="block min-w-0">
                <span className="block text-xs font-semibold text-ink">{ui("operations.description")}</span>
                <textarea
                  rows={2}
                  maxLength={300}
                  value={catForm.description}
                  onChange={(e) =>
                    setCatForm({ ...catForm, description: e.target.value })
                  }
                  className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-ink focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
                />
              </label>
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
                {ui("common.cancel")}
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-xl bg-brand-600 px-5 py-2 text-sm font-semibold text-white"
              >
                {submitting ? ui("common.saving") : "Save Category"}
              </button>
            </div>
          </form>
        </ModalDialog>
      ) : null}
    </div>
  );
}
