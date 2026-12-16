"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useFlash } from "@/components/providers/FlashNotificationProvider";
import { useTranslation } from "@/components/providers/LanguageProvider";
import { Badge } from "@/components/ui/Badge";
import {
  focusFirstInvalidField,
  getInvalidFieldClass,
  InlineFieldError,
} from "@/components/ui/InlineFieldError";
import { ModalDialog } from "@/components/ui/ModalDialog";
import { OFFER_DISCOUNT_TYPES, OFFER_SCOPES } from "@/lib/shop/offers";

function getOfferStatusBadge(offer) {
  if (!offer.isActive) return { label: "Inactive", tone: "neutral" };
  const today = new Date().toISOString().slice(0, 10);
  if (offer.startDate && today < offer.startDate) return { label: "Scheduled", tone: "brand" };
  if (offer.expiryDate && today > offer.expiryDate) return { label: "Expired", tone: "danger" };
  return { label: "Active", tone: "success" };
}

export default function StoreOffersTab({ permissions, onNavigateTab }) {
  const flash = useFlash();
  const { formatCurrency } = useTranslation();
  const formRef = useRef(null);
  const canManage = Boolean(permissions?.canManageSettings);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});

  const [hasStore, setHasStore] = useState(true);
  const [offers, setOffers] = useState([]);
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [editingOffer, setEditingOffer] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const [form, setForm] = useState({
    title: "",
    description: "",
    scope: "BUSINESS_WIDE",
    discountType: "PERCENTAGE",
    discountValue: "10",
    buyQty: "2",
    getQty: "1",
    minOrderAmount: "0",
    maxDiscountAmount: "",
    priority: "10",
    startDate: "",
    expiryDate: "",
    applicableProductIds: [],
    applicableCategoryIds: [],
    stackableWithCoupons: false,
    isActive: true,
  });

  const loadOffers = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/v1/shop/offers", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || "Failed to load offers.");
      }
      setHasStore(Boolean(json.data?.hasStore));
      setOffers(json.data?.offers || []);
      setProducts(json.data?.products || []);
      setCategories(json.data?.categories || []);
    } catch (err) {
      setError(err.message || "Unable to load storefront offers.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOffers();
  }, [loadOffers]);

  const startNewOffer = () => {
    setError("");
    setFieldErrors({});
    setEditingOffer({ isNew: true });
    setForm({
      title: "",
      description: "",
      scope: "BUSINESS_WIDE",
      discountType: "PERCENTAGE",
      discountValue: "10",
      buyQty: "2",
      getQty: "1",
      minOrderAmount: "0",
      maxDiscountAmount: "",
      priority: "10",
      startDate: "",
      expiryDate: "",
      applicableProductIds: [],
      applicableCategoryIds: [],
      stackableWithCoupons: false,
      isActive: true,
    });
  };

  const startEditOffer = (o) => {
    setError("");
    setFieldErrors({});
    setEditingOffer(o);
    setForm({
      title: o.title || "",
      description: o.description || "",
      scope: o.scope || "BUSINESS_WIDE",
      discountType: o.discountType || "PERCENTAGE",
      discountValue: String(o.discountValue ?? 10),
      buyQty: String(o.buyQty ?? 2),
      getQty: String(o.getQty ?? 1),
      minOrderAmount: String(o.minOrderAmount ?? 0),
      maxDiscountAmount: o.maxDiscountAmount != null ? String(o.maxDiscountAmount) : "",
      priority: String(o.priority ?? 10),
      startDate: o.startDate || "",
      expiryDate: o.expiryDate || "",
      applicableProductIds: o.applicableProductIds || [],
      applicableCategoryIds: o.applicableCategoryIds || [],
      stackableWithCoupons: Boolean(o.stackableWithCoupons),
      isActive: o.isActive !== false,
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    setFieldErrors({});
    try {
      const isNew = !editingOffer || editingOffer.isNew;
      const endpoint = isNew
        ? "/api/v1/shop/offers"
        : `/api/v1/shop/offers/${editingOffer.id}`;
      const res = await fetch(endpoint, {
        method: isNew ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        const srvErrs = json?.error?.details?.fieldErrors || {};
        if (Object.keys(srvErrs).length > 0) {
          setFieldErrors(srvErrs);
          requestAnimationFrame(() => focusFirstInvalidField(formRef.current));
        }
        throw new Error(json?.error?.message || "Failed to save offer.");
      }
      setOffers(json.data?.offers || []);
      setEditingOffer(null);
      flash.success(isNew ? "Offer created." : "Offer updated.");
    } catch (err) {
      const msg = err.message || "Unable to save offer.";
      setError(msg);
      flash.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (o) => {
    try {
      const res = await fetch(`/api/v1/shop/offers/${o.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...o, isActive: !o.isActive }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || "Failed to update offer.");
      }
      setOffers(json.data?.offers || []);
      flash.success(`Offer "${o.title}" ${!o.isActive ? "activated" : "deactivated"}.`);
    } catch (err) {
      flash.error(err.message || "Unable to update offer.");
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/v1/shop/offers/${deleteTarget.id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || "Failed to delete offer.");
      }
      setOffers(json.data?.offers || []);
      setDeleteTarget(null);
      flash.success(`Deleted offer "${deleteTarget.title}".`);
    } catch (err) {
      flash.error(err.message || "Unable to delete offer.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="h-48 animate-pulse rounded-[var(--radius-xl)] border border-border bg-surface" />;
  }

  if (!hasStore) {
    return (
      <div className="rounded-[var(--radius-xl)] border border-border bg-surface p-6 text-center shadow-[var(--shadow-card)]">
        <h2 className="text-base font-semibold text-ink">Create Your Online Store First</h2>
        <p className="mt-1 text-xs text-ink-muted">
          Configure your online store before creating promotional offers.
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
      <div className="flex flex-col gap-3 rounded-[var(--radius-xl)] border border-border bg-surface p-5 shadow-[var(--shadow-card)] sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-semibold text-ink">Storefront Offer Management</h2>
          <p className="text-xs text-ink-muted">
            Configure product, category, business-wide, festival, and Buy X Get Y offers with priority ordering and conflict protection.
          </p>
        </div>
        {canManage ? (
          <button
            type="button"
            onClick={startNewOffer}
            className="shrink-0 rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700"
          >
            + New Offer
          </button>
        ) : null}
      </div>

      {error ? (
        <div role="alert" className="rounded-xl border border-danger-200 bg-danger-50 px-4 py-3 text-xs text-danger dark:bg-danger-50/40">
          {error}
        </div>
      ) : null}

      {editingOffer ? (
        <form
          ref={formRef}
          onSubmit={handleSave}
          noValidate
          className="space-y-4 rounded-[var(--radius-xl)] border border-border bg-surface p-5 shadow-[var(--shadow-card)]"
        >
          <div className="flex items-center justify-between border-b border-border pb-3">
            <h3 className="text-sm font-semibold text-ink">
              {editingOffer.isNew ? "Create Offer" : `Edit Offer: ${editingOffer.title}`}
            </h3>
            <button
              type="button"
              onClick={() => setEditingOffer(null)}
              className="rounded-xl border border-border px-3 py-1.5 text-xs font-semibold text-ink-muted hover:bg-surface-muted"
            >
              Cancel
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <label className="block">
              <span className="block text-xs font-semibold text-ink-muted">Offer Title *</span>
              <input
                type="text"
                required
                aria-invalid={Boolean(fieldErrors.title)}
                placeholder="Pongal Festival 15% Off"
                value={form.title}
                onChange={(e) => {
                  setForm((p) => ({ ...p, title: e.target.value }));
                  setFieldErrors((prev) => ({ ...prev, title: undefined }));
                }}
                className={`mt-1.5 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-ink ${getInvalidFieldClass(Boolean(fieldErrors.title))}`}
              />
              <InlineFieldError id="err-offer-title" error={fieldErrors.title} />
            </label>

            <label className="block">
              <span className="block text-xs font-semibold text-ink-muted">Offer Scope</span>
              <select
                value={form.scope}
                onChange={(e) => setForm((p) => ({ ...p, scope: e.target.value }))}
                className="mt-1.5 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-ink"
              >
                {OFFER_SCOPES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="block text-xs font-semibold text-ink-muted">Discount Type</span>
              <select
                value={form.discountType}
                onChange={(e) => setForm((p) => ({ ...p, discountType: e.target.value }))}
                className="mt-1.5 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-ink"
              >
                {OFFER_DISCOUNT_TYPES.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.label}
                  </option>
                ))}
              </select>
            </label>

            {form.discountType === "BUY_X_GET_Y" ? (
              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="block text-xs font-semibold text-ink-muted">Buy Qty</span>
                  <input
                    type="number"
                    min="1"
                    value={form.buyQty}
                    onChange={(e) => setForm((p) => ({ ...p, buyQty: e.target.value }))}
                    className="mt-1.5 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-ink"
                  />
                </label>
                <label className="block">
                  <span className="block text-xs font-semibold text-ink-muted">Get Free</span>
                  <input
                    type="number"
                    min="1"
                    value={form.getQty}
                    onChange={(e) => setForm((p) => ({ ...p, getQty: e.target.value }))}
                    className="mt-1.5 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-ink"
                  />
                </label>
              </div>
            ) : (
              <label className="block">
                <span className="block text-xs font-semibold text-ink-muted">
                  Discount Value ({form.discountType === "PERCENTAGE" ? "%" : "₹"}) *
                </span>
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  aria-invalid={Boolean(fieldErrors.discountValue)}
                  value={form.discountValue}
                  onChange={(e) => {
                    setForm((p) => ({ ...p, discountValue: e.target.value }));
                    setFieldErrors((prev) => ({ ...prev, discountValue: undefined }));
                  }}
                  className={`mt-1.5 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-ink ${getInvalidFieldClass(Boolean(fieldErrors.discountValue))}`}
                />
                <InlineFieldError id="err-offer-val" error={fieldErrors.discountValue} />
              </label>
            )}

            <label className="block">
              <span className="block text-xs font-semibold text-ink-muted">Min Order (₹)</span>
              <input
                type="number"
                min="0"
                step="0.01"
                value={form.minOrderAmount}
                onChange={(e) => setForm((p) => ({ ...p, minOrderAmount: e.target.value }))}
                className="mt-1.5 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-ink"
              />
            </label>

            <label className="block">
              <span className="block text-xs font-semibold text-ink-muted">
                Priority (1 = highest)
              </span>
              <input
                type="number"
                min="1"
                max="100"
                value={form.priority}
                onChange={(e) => setForm((p) => ({ ...p, priority: e.target.value }))}
                className="mt-1.5 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-ink"
              />
            </label>

            <label className="block">
              <span className="block text-xs font-semibold text-ink-muted">Start Date</span>
              <input
                type="date"
                value={form.startDate}
                onChange={(e) => setForm((p) => ({ ...p, startDate: e.target.value }))}
                className="mt-1.5 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-ink"
              />
            </label>

            <label className="block">
              <span className="block text-xs font-semibold text-ink-muted">Expiry Date</span>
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
              <InlineFieldError id="err-offer-exp" error={fieldErrors.expiryDate} />
            </label>
          </div>

          {form.scope === "CATEGORY" ? (
            <div className="rounded-xl border border-border bg-background p-3">
              <p className="mb-2 text-xs font-semibold text-ink">Eligible Categories</p>
              <div className="flex flex-wrap gap-3 text-xs">
                {categories.map((cat) => (
                  <label key={cat.id} className="inline-flex cursor-pointer items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={form.applicableCategoryIds.includes(cat.id)}
                      onChange={(e) => {
                        const next = e.target.checked
                          ? [...form.applicableCategoryIds, cat.id]
                          : form.applicableCategoryIds.filter((id) => id !== cat.id);
                        setForm((p) => ({ ...p, applicableCategoryIds: next }));
                      }}
                      className="h-3.5 w-3.5 accent-brand-600"
                    />
                    <span>{cat.name}</span>
                  </label>
                ))}
              </div>
            </div>
          ) : null}

          {form.scope === "PRODUCT" ? (
            <div className="rounded-xl border border-border bg-background p-3">
              <p className="mb-2 text-xs font-semibold text-ink">Eligible Products</p>
              <div className="max-h-32 space-y-1 overflow-y-auto text-xs">
                {products.map((prod) => (
                  <label key={prod.id} className="flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={form.applicableProductIds.includes(prod.id)}
                      onChange={(e) => {
                        const next = e.target.checked
                          ? [...form.applicableProductIds, prod.id]
                          : form.applicableProductIds.filter((id) => id !== prod.id);
                        setForm((p) => ({ ...p, applicableProductIds: next }));
                      }}
                      className="h-3.5 w-3.5 accent-brand-600"
                    />
                    <span>{prod.name}</span>
                  </label>
                ))}
              </div>
            </div>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <div className="flex flex-wrap gap-4">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-ink">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) => setForm((p) => ({ ...p, isActive: e.target.checked }))}
                  className="h-4 w-4 accent-brand-600"
                />
                <span>Offer Active</span>
              </label>
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-ink-muted">
                <input
                  type="checkbox"
                  checked={form.stackableWithCoupons}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, stackableWithCoupons: e.target.checked }))
                  }
                  className="h-4 w-4 accent-brand-600"
                />
                <span>Allow stacking with coupons</span>
              </label>
            </div>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-brand-600 px-5 py-2 text-xs font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
            >
              {saving ? "Saving..." : editingOffer.isNew ? "Create Offer" : "Save Offer"}
            </button>
          </div>
        </form>
      ) : null}

      <div className="overflow-x-auto rounded-[var(--radius-xl)] border border-border bg-surface shadow-[var(--shadow-card)]">
        <table className="min-w-full divide-y divide-border text-left text-xs">
          <thead className="bg-surface-muted text-ink-muted">
            <tr>
              <th scope="col" className="px-4 py-3 font-semibold">Priority</th>
              <th scope="col" className="px-4 py-3 font-semibold">Offer &amp; Scope</th>
              <th scope="col" className="px-4 py-3 font-semibold">Discount</th>
              <th scope="col" className="px-4 py-3 font-semibold">Schedule</th>
              <th scope="col" className="px-4 py-3 font-semibold">Performance</th>
              <th scope="col" className="px-4 py-3 font-semibold">Status</th>
              <th scope="col" className="px-4 py-3 font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {offers.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-ink-muted">
                  No storefront offers created yet. Click &quot;+ New Offer&quot; to create one.
                </td>
              </tr>
            ) : (
              offers.map((o) => {
                const badge = getOfferStatusBadge(o);
                return (
                  <tr key={o.id}>
                    <td className="px-4 py-3 font-mono font-bold text-ink">#{o.priority}</td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-ink">{o.title}</div>
                      <div className="text-[11px] text-ink-muted">
                        {OFFER_SCOPES.find((s) => s.id === o.scope)?.label || o.scope}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-semibold text-ink">
                      {o.discountType === "BUY_X_GET_Y"
                        ? `Buy ${o.buyQty} Get ${o.getQty} Free`
                        : o.discountType === "PERCENTAGE"
                          ? `${o.discountValue}% off`
                          : `${formatCurrency(o.discountValue)} off`}
                    </td>
                    <td className="px-4 py-3 text-ink-muted">
                      {o.startDate || o.expiryDate
                        ? `${o.startDate || "Now"} → ${o.expiryDate || "No expiry"}`
                        : "Always active"}
                    </td>
                    <td className="px-4 py-3 text-ink-muted">
                      <div>{o.redemptionCount} uses</div>
                      <div className="text-[11px]">{formatCurrency(o.totalDiscountGiven)} saved</div>
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={badge.tone}>{badge.label}</Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {canManage ? (
                        <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => startEditOffer(o)}
                            className="rounded-lg border border-border px-2.5 py-1 text-[11px] font-semibold text-ink hover:bg-surface-muted"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleActive(o)}
                            className="rounded-lg border border-border px-2.5 py-1 text-[11px] font-semibold text-brand-600 hover:bg-surface-muted"
                          >
                            {o.isActive ? "Deactivate" : "Activate"}
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(o)}
                            className="rounded-lg border border-danger-200 px-2.5 py-1 text-[11px] font-semibold text-danger hover:bg-danger-50"
                          >
                            Delete
                          </button>
                        </div>
                      ) : null}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {deleteTarget ? (
        <ModalDialog
          label="Delete Offer"
          onDismiss={() => setDeleteTarget(null)}
          className="m-auto w-full max-w-md rounded-2xl border border-border bg-surface p-6 text-ink shadow-xl backdrop:bg-black/50"
        >
          <h3 className="text-base font-semibold text-ink">Delete &quot;{deleteTarget.title}&quot;?</h3>
          <p className="mt-2 text-xs text-ink-muted">
            This offer will be removed from your storefront promotions.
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
              onClick={handleDelete}
              className="rounded-xl bg-danger-600 px-4 py-2 text-xs font-semibold text-white hover:bg-danger-700 disabled:opacity-50"
            >
              {saving ? "Deleting..." : "Delete Offer"}
            </button>
          </div>
        </ModalDialog>
      ) : null}
    </div>
  );
}
