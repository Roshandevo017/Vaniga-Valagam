"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useFlash } from "@/components/providers/FlashNotificationProvider";
import { useTranslation } from "@/components/providers/LanguageProvider";
import { Badge } from "@/components/ui/Badge";
import {
  focusFirstInvalidField,
  getInvalidFieldClass,
  InlineFieldError,
} from "@/components/ui/InlineFieldError";
import { ModalDialog } from "@/components/ui/ModalDialog";
import { COUPON_DISCOUNT_TYPES } from "@/lib/shop/coupons";

function getCouponStatusBadge(coupon) {
  if (!coupon.isActive) return { label: "Inactive", tone: "neutral" };
  const today = new Date().toISOString().slice(0, 10);
  if (coupon.validFrom && today < coupon.validFrom) return { label: "Scheduled", tone: "brand" };
  if (coupon.validUntil && today > coupon.validUntil) return { label: "Expired", tone: "danger" };
  if (coupon.usageLimit !== null && coupon.usedCount >= coupon.usageLimit) {
    return { label: "Limit Reached", tone: "warning" };
  }
  return { label: "Active", tone: "success" };
}

export default function StoreCouponsTab({ permissions, onNavigateTab }) {
  const flash = useFlash();
  const { formatCurrency } = useTranslation();
  const formRef = useRef(null);
  const canManage = Boolean(permissions?.canManageSettings);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});

  const [hasStore, setHasStore] = useState(true);
  const [coupons, setCoupons] = useState([]);
  const [redemptions, setRedemptions] = useState([]);
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [editingCoupon, setEditingCoupon] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const [form, setForm] = useState({
    code: "",
    title: "",
    description: "",
    discountType: "PERCENTAGE",
    discountValue: "10",
    minOrderAmount: "0",
    maxDiscountAmount: "",
    validFrom: "",
    validUntil: "",
    usageLimit: "",
    perCustomerLimit: "",
    applicableProductIds: [],
    applicableCategoryIds: [],
    isActive: true,
  });

  const loadCoupons = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/v1/shop/coupons", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || "Failed to load coupons.");
      }
      setHasStore(Boolean(json.data?.hasStore));
      setCoupons(json.data?.coupons || []);
      setRedemptions(json.data?.redemptions || []);
      setProducts(json.data?.products || []);
      setCategories(json.data?.categories || []);
    } catch (err) {
      setError(err.message || "Unable to load storefront coupons.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCoupons();
  }, [loadCoupons]);

  const startNewCoupon = () => {
    setError("");
    setFieldErrors({});
    setEditingCoupon({ isNew: true });
    setForm({
      code: "",
      title: "",
      description: "",
      discountType: "PERCENTAGE",
      discountValue: "10",
      minOrderAmount: "0",
      maxDiscountAmount: "",
      validFrom: "",
      validUntil: "",
      usageLimit: "",
      perCustomerLimit: "",
      applicableProductIds: [],
      applicableCategoryIds: [],
      isActive: true,
    });
  };

  const startEditCoupon = (c) => {
    setError("");
    setFieldErrors({});
    setEditingCoupon(c);
    setForm({
      code: c.code || "",
      title: c.title || "",
      description: c.description || "",
      discountType: c.discountType || "PERCENTAGE",
      discountValue: String(c.discountValue ?? 0),
      minOrderAmount: String(c.minOrderAmount ?? 0),
      maxDiscountAmount: c.maxDiscountAmount != null ? String(c.maxDiscountAmount) : "",
      validFrom: c.validFrom || "",
      validUntil: c.validUntil || "",
      usageLimit: c.usageLimit != null ? String(c.usageLimit) : "",
      perCustomerLimit: c.perCustomerLimit != null ? String(c.perCustomerLimit) : "",
      applicableProductIds: c.applicableProductIds || [],
      applicableCategoryIds: c.applicableCategoryIds || [],
      isActive: c.isActive !== false,
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    setFieldErrors({});
    try {
      const isNew = !editingCoupon || editingCoupon.isNew;
      const endpoint = isNew
        ? "/api/v1/shop/coupons"
        : `/api/v1/shop/coupons/${editingCoupon.id}`;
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
        throw new Error(json?.error?.message || "Failed to save coupon.");
      }

      setCoupons(json.data?.coupons || []);
      setRedemptions(json.data?.redemptions || []);
      setEditingCoupon(null);
      flash.success(isNew ? "Coupon created." : "Coupon updated.");
    } catch (err) {
      const msg = err.message || "Unable to save coupon.";
      setError(msg);
      flash.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (c) => {
    try {
      const res = await fetch(`/api/v1/shop/coupons/${c.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...c, isActive: !c.isActive }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || "Failed to update coupon.");
      }
      setCoupons(json.data?.coupons || []);
      flash.success(`Coupon "${c.code}" ${!c.isActive ? "activated" : "deactivated"}.`);
    } catch (err) {
      flash.error(err.message || "Unable to update coupon.");
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/v1/shop/coupons/${deleteTarget.id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || "Failed to delete coupon.");
      }
      setCoupons(json.data?.coupons || []);
      setDeleteTarget(null);
      flash.success(`Deleted coupon "${deleteTarget.code}".`);
    } catch (err) {
      flash.error(err.message || "Unable to delete coupon.");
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
          Configure your online store before creating promotional coupons.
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
          <h2 className="text-base font-semibold text-ink">Storefront Coupon Management</h2>
          <p className="text-xs text-ink-muted">
            Create percentage or fixed-amount coupons with validity dates, usage limits, product/category restrictions, and server-side validation.
          </p>
        </div>
        {canManage ? (
          <button
            type="button"
            onClick={startNewCoupon}
            className="shrink-0 rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700"
          >
            + New Coupon
          </button>
        ) : null}
      </div>

      {error ? (
        <div role="alert" className="rounded-xl border border-danger-200 bg-danger-50 px-4 py-3 text-xs text-danger dark:bg-danger-50/40">
          {error}
        </div>
      ) : null}

      {editingCoupon ? (
        <form
          ref={formRef}
          onSubmit={handleSave}
          noValidate
          className="space-y-4 rounded-[var(--radius-xl)] border border-border bg-surface p-5 shadow-[var(--shadow-card)]"
        >
          <div className="flex items-center justify-between border-b border-border pb-3">
            <h3 className="text-sm font-semibold text-ink">
              {editingCoupon.isNew ? "Create Coupon" : `Edit Coupon: ${editingCoupon.code}`}
            </h3>
            <button
              type="button"
              onClick={() => setEditingCoupon(null)}
              className="rounded-xl border border-border px-3 py-1.5 text-xs font-semibold text-ink-muted hover:bg-surface-muted"
            >
              Cancel
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <label className="block">
              <span className="block text-xs font-semibold text-ink-muted">Coupon Code *</span>
              <input
                type="text"
                required
                placeholder="SAVE20"
                aria-invalid={Boolean(fieldErrors.code)}
                value={form.code}
                onChange={(e) => {
                  setForm((p) => ({
                    ...p,
                    code: e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ""),
                  }));
                  setFieldErrors((prev) => ({ ...prev, code: undefined }));
                }}
                className={`mt-1.5 w-full rounded-xl border border-border bg-background px-3 py-2 font-mono text-xs uppercase text-ink ${getInvalidFieldClass(Boolean(fieldErrors.code))}`}
              />
              <InlineFieldError id="err-coupon-code" error={fieldErrors.code} />
            </label>

            <label className="block">
              <span className="block text-xs font-semibold text-ink-muted">Title</span>
              <input
                type="text"
                maxLength={100}
                placeholder="Weekend 20% Off"
                value={form.title}
                onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                className="mt-1.5 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-ink"
              />
            </label>

            <label className="block">
              <span className="block text-xs font-semibold text-ink-muted">Discount Type</span>
              <select
                value={form.discountType}
                onChange={(e) => setForm((p) => ({ ...p, discountType: e.target.value }))}
                className="mt-1.5 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-ink"
              >
                {COUPON_DISCOUNT_TYPES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </label>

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
              <InlineFieldError id="err-coupon-val" error={fieldErrors.discountValue} />
            </label>

            <label className="block">
              <span className="block text-xs font-semibold text-ink-muted">Min Order Value (₹)</span>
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
                Max Discount Cap (₹, optional)
              </span>
              <input
                type="number"
                min="0"
                step="0.01"
                placeholder="No cap"
                value={form.maxDiscountAmount}
                onChange={(e) => setForm((p) => ({ ...p, maxDiscountAmount: e.target.value }))}
                className="mt-1.5 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-ink"
              />
            </label>

            <label className="block">
              <span className="block text-xs font-semibold text-ink-muted">Valid From (optional)</span>
              <input
                type="date"
                value={form.validFrom}
                onChange={(e) => setForm((p) => ({ ...p, validFrom: e.target.value }))}
                className="mt-1.5 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-ink"
              />
            </label>

            <label className="block">
              <span className="block text-xs font-semibold text-ink-muted">Valid Until (optional)</span>
              <input
                type="date"
                aria-invalid={Boolean(fieldErrors.validUntil)}
                value={form.validUntil}
                onChange={(e) => {
                  setForm((p) => ({ ...p, validUntil: e.target.value }));
                  setFieldErrors((prev) => ({ ...prev, validUntil: undefined }));
                }}
                className={`mt-1.5 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-ink ${getInvalidFieldClass(Boolean(fieldErrors.validUntil))}`}
              />
              <InlineFieldError id="err-coupon-until" error={fieldErrors.validUntil} />
            </label>

            <div className="grid grid-cols-2 gap-2">
              <label className="block">
                <span className="block text-xs font-semibold text-ink-muted">Total Limit</span>
                <input
                  type="number"
                  min="1"
                  placeholder="Unlimited"
                  value={form.usageLimit}
                  onChange={(e) => setForm((p) => ({ ...p, usageLimit: e.target.value }))}
                  className="mt-1.5 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-ink"
                />
              </label>
              <label className="block">
                <span className="block text-xs font-semibold text-ink-muted">Per Customer</span>
                <input
                  type="number"
                  min="1"
                  placeholder="Unlimited"
                  value={form.perCustomerLimit}
                  onChange={(e) => setForm((p) => ({ ...p, perCustomerLimit: e.target.value }))}
                  className="mt-1.5 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-ink"
                />
              </label>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-border bg-background p-3">
              <p className="mb-2 text-xs font-semibold text-ink">
                Category Restrictions ({form.applicableCategoryIds.length || "All"})
              </p>
              <div className="max-h-32 space-y-1 overflow-y-auto text-xs">
                {categories.map((cat) => (
                  <label key={cat.id} className="flex cursor-pointer items-center gap-2">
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

            <div className="rounded-xl border border-border bg-background p-3">
              <p className="mb-2 text-xs font-semibold text-ink">
                Product Restrictions ({form.applicableProductIds.length || "All"})
              </p>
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
          </div>

          <div className="flex items-center justify-between pt-2">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-ink">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => setForm((p) => ({ ...p, isActive: e.target.checked }))}
                className="h-4 w-4 accent-brand-600"
              />
              <span>Coupon Active</span>
            </label>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-brand-600 px-5 py-2 text-xs font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
            >
              {saving ? "Saving..." : editingCoupon.isNew ? "Create Coupon" : "Save Coupon"}
            </button>
          </div>
        </form>
      ) : null}

      {/* Coupons Table */}
      <div className="overflow-x-auto rounded-[var(--radius-xl)] border border-border bg-surface shadow-[var(--shadow-card)]">
        <table className="min-w-full divide-y divide-border text-left text-xs">
          <thead className="bg-surface-muted text-ink-muted">
            <tr>
              <th scope="col" className="px-4 py-3 font-semibold">Code &amp; Title</th>
              <th scope="col" className="px-4 py-3 font-semibold">Discount</th>
              <th scope="col" className="px-4 py-3 font-semibold">Validity</th>
              <th scope="col" className="px-4 py-3 font-semibold">Usage</th>
              <th scope="col" className="px-4 py-3 font-semibold">Status</th>
              <th scope="col" className="px-4 py-3 font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {coupons.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-ink-muted">
                  No coupons created yet. Click &quot;+ New Coupon&quot; to create one.
                </td>
              </tr>
            ) : (
              coupons.map((c) => {
                const badge = getCouponStatusBadge(c);
                return (
                  <tr key={c.id}>
                    <td className="px-4 py-3">
                      <div className="font-mono font-bold text-ink">{c.code}</div>
                      <div className="text-[11px] text-ink-muted">{c.title}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-ink">
                        {c.discountType === "PERCENTAGE"
                          ? `${c.discountValue}% off`
                          : `${formatCurrency(c.discountValue)} off`}
                      </div>
                      <div className="text-[11px] text-ink-muted">
                        Min {formatCurrency(c.minOrderAmount)}
                        {c.maxDiscountAmount ? ` · Cap ${formatCurrency(c.maxDiscountAmount)}` : ""}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-ink-muted">
                      {c.validFrom || c.validUntil
                        ? `${c.validFrom || "Now"} → ${c.validUntil || "No expiry"}`
                        : "Always valid"}
                    </td>
                    <td className="px-4 py-3 text-ink">
                      {c.usedCount} / {c.usageLimit ?? "∞"}
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={badge.tone}>{badge.label}</Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {canManage ? (
                        <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => startEditCoupon(c)}
                            className="rounded-lg border border-border px-2.5 py-1 text-[11px] font-semibold text-ink hover:bg-surface-muted"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleActive(c)}
                            className="rounded-lg border border-border px-2.5 py-1 text-[11px] font-semibold text-brand-600 hover:bg-surface-muted"
                          >
                            {c.isActive ? "Deactivate" : "Activate"}
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(c)}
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

      {/* Redemption History */}
      <section className="space-y-3 rounded-[var(--radius-xl)] border border-border bg-surface p-5 shadow-[var(--shadow-card)]">
        <h3 className="text-sm font-semibold text-ink">Coupon Redemption History</h3>
        {redemptions.length === 0 ? (
          <p className="text-xs text-ink-muted">No coupon redemptions recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-border text-left text-xs">
              <thead className="text-ink-muted">
                <tr>
                  <th scope="col" className="py-2 pr-3 font-semibold">Coupon</th>
                  <th scope="col" className="py-2 px-3 font-semibold">Order #</th>
                  <th scope="col" className="py-2 px-3 font-semibold">Customer</th>
                  <th scope="col" className="py-2 pl-3 font-semibold text-right">Discount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {redemptions.slice(0, 20).map((r) => (
                  <tr key={r.id}>
                    <td className="py-2 pr-3 font-mono font-semibold text-ink">{r.couponCode}</td>
                    <td className="py-2 px-3 text-ink">{r.orderNumber}</td>
                    <td className="py-2 px-3 text-ink-muted">{r.customerName}</td>
                    <td className="py-2 pl-3 text-right font-semibold text-success">
                      -{formatCurrency(r.discountAmount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {deleteTarget ? (
        <ModalDialog
          label="Delete Coupon"
          onDismiss={() => setDeleteTarget(null)}
          className="m-auto w-full max-w-md rounded-2xl border border-border bg-surface p-6 text-ink shadow-xl backdrop:bg-black/50"
        >
          <h3 className="text-base font-semibold text-ink">Delete &quot;{deleteTarget.code}&quot;?</h3>
          <p className="mt-2 text-xs text-ink-muted">
            This coupon will no longer be valid for storefront checkout.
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
              {saving ? "Deleting..." : "Delete Coupon"}
            </button>
          </div>
        </ModalDialog>
      ) : null}
    </div>
  );
}
