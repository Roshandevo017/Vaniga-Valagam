"use client";

import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { EmptyState, ErrorState } from "@/components/ui/EmptyState";
import { ModalDialog } from "@/components/ui/ModalDialog";
import { TableSkeleton } from "@/components/ui/LoadingState";
import { useFlash } from "@/components/providers/FlashNotificationProvider";
import { fetchJsonWithTimeout, isAbortError, useLatestRequest } from "@/lib/utils/asyncRequest";
import {
  Cpu,
  Edit3,
  Gem,
  Hammer,
  Pill,
  Plus,
  Power,
  RefreshCw,
  Search,
  Shirt,
  ShoppingBag,
  Sofa,
  Sparkles,
  Store,
  Tags,
  Trash2,
  Utensils,
} from "lucide-react";

const ICON_OPTIONS = [
  { key: "Store", label: "General Store", Icon: Store },
  { key: "ShoppingBag", label: "Retail / Grocery", Icon: ShoppingBag },
  { key: "Pill", label: "Pharmacy", Icon: Pill },
  { key: "Cpu", label: "Electronics", Icon: Cpu },
  { key: "Shirt", label: "Fashion", Icon: Shirt },
  { key: "Utensils", label: "Food & Beverage", Icon: Utensils },
  { key: "Hammer", label: "Hardware", Icon: Hammer },
  { key: "Gem", label: "Jewellery", Icon: Gem },
  { key: "Sofa", label: "Furniture", Icon: Sofa },
  { key: "Sparkles", label: "Beauty", Icon: Sparkles },
];

const ICON_MAP = Object.fromEntries(ICON_OPTIONS.map((o) => [o.key, o.Icon]));

export function AdminCategoriesClient() {
  const flash = useFlash();
  const { beginRequest, isCurrent } = useLatestRequest();

  const [categories, setCategories] = useState([]);
  const [counts, setCounts] = useState({ total: 0, active: 0, inactive: 0, inUse: 0 });
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Create / Edit Modal
  const [modal, setModal] = useState(null); // { mode: "CREATE" | "EDIT", category? }
  const [form, setForm] = useState({
    name: "",
    description: "",
    icon: "Store",
    isActive: true,
    supportsPos: true,
    supportsOnlineShop: true,
    defaultTaxInclusive: false,
  });
  const [saving, setSaving] = useState(false);

  // Delete Confirm Modal
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadCategories = useCallback(async () => {
    const { requestId, signal } = beginRequest();
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ status: statusFilter });
      if (search.trim()) params.set("q", search.trim());
      const { res, json } = await fetchJsonWithTimeout(
        `/api/v1/admin/categories?${params.toString()}`,
        { signal }
      );
      if (!isCurrent(requestId)) return;
      if (!res.ok || !json?.success) {
        throw new Error(json?.error?.message || "Failed to load business categories.");
      }
      setCategories(json.data.categories || []);
      setCounts(json.data.counts || { total: 0, active: 0, inactive: 0, inUse: 0 });
    } catch (err) {
      if (isAbortError(err) || !isCurrent(requestId)) return;
      setError(err.message || "Failed to load business categories.");
    } finally {
      if (isCurrent(requestId)) setLoading(false);
    }
  }, [beginRequest, isCurrent, search, statusFilter]);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  const openCreate = () => {
    setForm({
      name: "",
      description: "",
      icon: "Store",
      isActive: true,
      supportsPos: true,
      supportsOnlineShop: true,
      defaultTaxInclusive: false,
    });
    setModal({ mode: "CREATE" });
  };

  const openEdit = (cat) => {
    const cfg = cat.config || {};
    setForm({
      name: cat.name || "",
      description: cat.description || "",
      icon: cat.icon || "Store",
      isActive: Boolean(cat.isActive),
      supportsPos: cfg.supportsPos !== false,
      supportsOnlineShop: cfg.supportsOnlineShop !== false,
      defaultTaxInclusive: Boolean(cfg.defaultTaxInclusive),
    });
    setModal({ mode: "EDIT", category: cat });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) {
      flash.error("Category name is required.");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        description: form.description.trim() || null,
        icon: form.icon,
        isActive: form.isActive,
        config: {
          supportsPos: form.supportsPos,
          supportsOnlineShop: form.supportsOnlineShop,
          defaultTaxInclusive: form.defaultTaxInclusive,
        },
      };
      const isEdit = modal?.mode === "EDIT";
      const url = isEdit
        ? `/api/v1/admin/categories/${modal.category.id}`
        : "/api/v1/admin/categories";
      const { res, json } = await fetchJsonWithTimeout(url, {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok || !json?.success) {
        throw new Error(json?.error?.message || "Failed to save category.");
      }
      flash.success(isEdit ? "Category updated." : "Category created.");
      setModal(null);
      loadCategories();
    } catch (err) {
      flash.error(err.message || "Failed to save category.");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (cat) => {
    try {
      const { res, json } = await fetchJsonWithTimeout(`/api/v1/admin/categories/${cat.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !cat.isActive }),
      });
      if (!res.ok || !json?.success) {
        throw new Error(json?.error?.message || "Failed to update category status.");
      }
      flash.success(`Category "${cat.name}" ${!cat.isActive ? "activated" : "deactivated"}.`);
      loadCategories();
    } catch (err) {
      flash.error(err.message || "Unable to update category status.");
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const { res, json } = await fetchJsonWithTimeout(
        `/api/v1/admin/categories/${deleteTarget.id}`,
        { method: "DELETE" }
      );
      if (!res.ok || !json?.success) {
        throw new Error(json?.error?.message || "Unable to delete category.");
      }
      flash.success(`Deleted category "${deleteTarget.name}".`);
      setDeleteTarget(null);
      loadCategories();
    } catch (err) {
      flash.error(err.message || "Unable to delete category.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="min-w-0 max-w-full space-y-6">
      {/* KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-card border border-border bg-surface p-4 shadow-card">
          <span className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Total Categories</span>
          <p className="font-display mt-2 text-2xl font-bold text-ink">{counts.total}</p>
        </div>
        <div className="rounded-card border border-border bg-surface p-4 shadow-card">
          <span className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Active</span>
          <p className="font-display mt-2 text-2xl font-bold text-success">{counts.active}</p>
        </div>
        <div className="rounded-card border border-border bg-surface p-4 shadow-card">
          <span className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Inactive</span>
          <p className="font-display mt-2 text-2xl font-bold text-ink-muted">{counts.inactive}</p>
        </div>
        <div className="rounded-card border border-border bg-surface p-4 shadow-card">
          <span className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Assigned to Businesses</span>
          <p className="font-display mt-2 text-2xl font-bold text-primary">{counts.inUse}</p>
        </div>
      </div>

      {/* Toolbar */}
      <div className="flex flex-col gap-3 rounded-card border border-border bg-surface p-4 shadow-card sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          {["ALL", "ACTIVE", "INACTIVE"].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-control px-3 py-1.5 text-xs font-semibold transition ${
                statusFilter === st
                  ? "bg-primary text-on-primary"
                  : "bg-surface-muted text-ink-muted hover:text-ink"
              }`}
            >
              {st === "ALL" ? "All" : st === "ACTIVE" ? "Active" : "Inactive"}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-muted" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search categories..."
              className="w-full rounded-control border border-border bg-porcelain py-2 pl-9 pr-3 text-xs text-ink outline-none focus:border-primary"
            />
          </div>
          <button
            type="button"
            onClick={loadCategories}
            className="inline-flex items-center gap-1.5 rounded-control border border-border bg-surface-muted px-3 py-2 text-xs font-semibold text-ink hover:bg-border/40"
          >
            <RefreshCw className="size-3.5" />
            Refresh
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 rounded-control bg-primary px-3.5 py-2 text-xs font-semibold text-on-primary hover:bg-primary-hover"
          >
            <Plus className="size-3.5" />
            New Category
          </button>
        </div>
      </div>

      {/* Table */}
      {loading && categories.length === 0 ? (
        <TableSkeleton rows={6} columns={5} />
      ) : error ? (
        <ErrorState title="Unable to load categories" message={error} onRetry={loadCategories} />
      ) : categories.length === 0 ? (
        <EmptyState
          icon={Tags}
          title="No categories found"
          description="Create a business category or adjust your search filter."
        />
      ) : (
        <div className="overflow-hidden rounded-card border border-border bg-surface shadow-card">
          <div className="w-full overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-surface-muted/70 text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
                <tr>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Description</th>
                  <th className="px-4 py-3">Configurations</th>
                  <th className="px-4 py-3">Businesses</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {categories.map((cat) => {
                  const IconComp = ICON_MAP[cat.icon] || Store;
                  const cfg = cat.config || {};
                  const inUse = Number(cat.businessCount || 0) > 0;
                  return (
                    <tr key={cat.id} className="hover:bg-surface-muted/30">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <div className="grid size-8 place-items-center rounded-lg bg-brand-50 text-primary">
                            <IconComp className="size-4" />
                          </div>
                          <div>
                            <div className="font-semibold text-ink">{cat.name}</div>
                            <div className="font-mono text-[11px] text-ink-muted">{cat.slug}</div>
                          </div>
                        </div>
                      </td>
                      <td className="max-w-xs px-4 py-3 text-ink-muted">
                        {cat.description || "-"}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1">
                          {cfg.supportsPos !== false ? <Badge tone="aqua">POS</Badge> : null}
                          {cfg.supportsOnlineShop !== false ? <Badge tone="brand">Online Shop</Badge> : null}
                          {cfg.defaultTaxInclusive ? <Badge tone="amber">Tax Inclusive</Badge> : null}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={inUse ? "emerald" : "neutral"}>
                          {cat.businessCount} business{cat.businessCount === 1 ? "" : "es"}
                        </Badge>
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={cat.isActive ? "success" : "neutral"}>
                          {cat.isActive ? "ACTIVE" : "INACTIVE"}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEdit(cat)}
                            className="inline-flex items-center gap-1 rounded-control border border-border px-2.5 py-1 text-xs font-semibold text-ink hover:border-primary hover:text-primary"
                          >
                            <Edit3 className="size-3.5" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleActive(cat)}
                            className="inline-flex items-center gap-1 rounded-control border border-border px-2.5 py-1 text-xs font-semibold text-ink hover:bg-surface-muted"
                          >
                            <Power className="size-3.5" />
                            {cat.isActive ? "Deactivate" : "Activate"}
                          </button>
                          <button
                            type="button"
                            disabled={inUse}
                            title={
                              inUse
                                ? "Cannot delete a category assigned to existing businesses"
                                : "Delete unused category"
                            }
                            onClick={() => setDeleteTarget(cat)}
                            className="inline-flex items-center gap-1 rounded-control border border-danger/30 px-2.5 py-1 text-xs font-semibold text-danger hover:bg-danger-50 disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create / Edit Modal */}
      {modal ? (
        <ModalDialog
          label={modal.mode === "EDIT" ? "Edit Business Category" : "Create Business Category"}
          onDismiss={() => setModal(null)}
          className="m-auto w-full max-w-lg rounded-card border border-border bg-surface p-6 text-ink shadow-xl backdrop:bg-black/50"
        >
          <h2 className="font-display text-base font-bold text-ink">
            {modal.mode === "EDIT" ? "Edit Business Category" : "New Business Category"}
          </h2>
          <form onSubmit={handleSave} className="mt-4 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-ink-muted">Category Name</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="e.g. Organic Grocery"
                className="mt-1 w-full rounded-control border border-border bg-porcelain px-3 py-2 text-xs text-ink outline-none focus:border-primary"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink-muted">Description</label>
              <textarea
                rows={2}
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                placeholder="Short description of this business category..."
                className="mt-1 w-full rounded-control border border-border bg-porcelain px-3 py-2 text-xs text-ink outline-none focus:border-primary"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink-muted">Icon</label>
              <div className="mt-1.5 grid grid-cols-5 gap-2">
                {ICON_OPTIONS.map(({ key, label, Icon }) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setForm((f) => ({ ...f, icon: key }))}
                    title={label}
                    className={`flex flex-col items-center gap-1 rounded-control border p-2 text-[10px] font-semibold transition ${
                      form.icon === key
                        ? "border-primary bg-brand-50 text-primary"
                        : "border-border bg-porcelain text-ink-muted hover:text-ink"
                    }`}
                  >
                    <Icon className="size-4" />
                    <span className="truncate max-w-full">{key}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2 rounded-control border border-border bg-porcelain p-3 text-xs">
              <div className="font-semibold text-ink">Applicable Configurations</div>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={form.supportsPos}
                  onChange={(e) => setForm((f) => ({ ...f, supportsPos: e.target.checked }))}
                />
                <span>Supports POS Billing</span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={form.supportsOnlineShop}
                  onChange={(e) => setForm((f) => ({ ...f, supportsOnlineShop: e.target.checked }))}
                />
                <span>Supports Online Storefront</span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={form.defaultTaxInclusive}
                  onChange={(e) => setForm((f) => ({ ...f, defaultTaxInclusive: e.target.checked }))}
                />
                <span>Default Tax-Inclusive Pricing</span>
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModal(null)}
                className="rounded-control border border-border px-4 py-2 text-xs font-semibold text-ink-muted"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-control bg-primary px-4 py-2 text-xs font-semibold text-on-primary disabled:opacity-50"
              >
                {saving ? "Saving..." : modal.mode === "EDIT" ? "Save Changes" : "Create Category"}
              </button>
            </div>
          </form>
        </ModalDialog>
      ) : null}

      {/* Delete Confirm Modal */}
      {deleteTarget ? (
        <ModalDialog
          label="Delete Business Category"
          onDismiss={() => setDeleteTarget(null)}
          className="m-auto w-full max-w-md rounded-card border border-border bg-surface p-6 text-ink shadow-xl backdrop:bg-black/50"
        >
          <h2 className="font-display text-base font-bold text-ink">Delete Category</h2>
          <p className="mt-2 text-xs text-ink-muted">
            Are you sure you want to permanently delete{" "}
            <strong className="text-ink">{deleteTarget.name}</strong>? This action is audited.
          </p>
          <div className="mt-5 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setDeleteTarget(null)}
              className="rounded-control border border-border px-4 py-2 text-xs font-semibold text-ink-muted"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={deleting}
              onClick={handleDelete}
              className="rounded-control bg-danger px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
            >
              {deleting ? "Deleting..." : "Delete"}
            </button>
          </div>
        </ModalDialog>
      ) : null}
    </div>
  );
}
