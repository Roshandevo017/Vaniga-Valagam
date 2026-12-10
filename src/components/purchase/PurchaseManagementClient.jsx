"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { useSyncedFlash } from "@/components/providers/FlashNotificationProvider";
import { TableSkeleton } from "@/components/ui/LoadingState";
import { fetchJsonWithTimeout, isAbortError, useLatestRequest } from "@/lib/utils/asyncRequest";

const INPUT_CLASS =
  "mt-1 w-full rounded-xl border border-border bg-surface px-3.5 py-2 text-sm text-ink placeholder:text-ink-subtle focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20";

export function PurchaseManagementClient() {
  const [orders, setOrders] = useState([]);
  const [branches, setBranches] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [products, setProducts] = useState([]);
  const [summary, setSummary] = useState({
    totalOrders: 0,
    pendingApproval: 0,
    awaitingReceiving: 0,
    totalOutstanding: 0,
  });
  const [permissions, setPermissions] = useState({ canCreate: false });

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [paymentFilter, setPaymentFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  const [createOpen, setCreateOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  useSyncedFlash(error || formError, feedback);
  const [form, setForm] = useState({
    supplierId: "",
    branchId: "",
    referenceNumber: "",
    orderDiscount: 0,
    notes: "",
    submitImmediately: false,
    items: [],
  });
  const { beginRequest, isCurrent } = useLatestRequest();

  const loadPurchases = useCallback(async (qVal, stVal, payVal) => {
    const { requestId, signal } = beginRequest();
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      if (qVal.trim()) params.set("q", qVal.trim());
      if (stVal && stVal !== "ALL") params.set("status", stVal);
      if (payVal && payVal !== "ALL") params.set("paymentStatus", payVal);

      const { res, json } = await fetchJsonWithTimeout(
        `/api/v1/purchases?${params.toString()}`,
        { signal }
      );
      if (!isCurrent(requestId)) return;
      if (!res.ok || !json?.success) {
        setError(json?.error?.message || "Unable to load purchases.");
        return;
      }
      setOrders(json.data.orders || []);
      setBranches(json.data.branches || []);
      setSuppliers(json.data.suppliers || []);
      setProducts(json.data.products || []);
      if (json.data.summary) setSummary(json.data.summary);
      if (json.data.permissions) setPermissions(json.data.permissions);
    } catch (err) {
      if (isAbortError(err) || !isCurrent(requestId)) return;
      setError(err.message || "Network error while loading purchases.");
    } finally {
      if (isCurrent(requestId)) {
        setLoading(false);
      }
    }
  }, [beginRequest, isCurrent]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadPurchases(search, statusFilter, paymentFilter);
    }, 200);
    return () => clearTimeout(timer);
  }, [search, statusFilter, paymentFilter, loadPurchases]);

  function openCreateModal() {
    const firstProd = products[0];
    setForm({
      supplierId: suppliers[0]?.id || "",
      branchId: branches[0]?.id || "",
      referenceNumber: "",
      orderDiscount: 0,
      notes: "",
      submitImmediately: false,
      items: firstProd
        ? [
            {
              productId: firstProd.id,
              quantityOrdered: 1,
              unitCost: Number(firstProd.costPrice || 0),
              discountAmount: 0,
              taxRate:
                firstProd.taxRate !== null && firstProd.taxRate !== undefined
                  ? String(firstProd.taxRate)
                  : "",
            },
          ]
        : [],
    });
    setFormError("");
    setCreateOpen(true);
  }

  function addLineItem() {
    const firstProd = products[0];
    if (!firstProd) return;
    setForm((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        {
          productId: firstProd.id,
          quantityOrdered: 1,
          unitCost: Number(firstProd.costPrice || 0),
          discountAmount: 0,
          taxRate:
            firstProd.taxRate !== null && firstProd.taxRate !== undefined
              ? String(firstProd.taxRate)
              : "",
        },
      ],
    }));
  }

  function updateLineItem(idx, key, val) {
    setForm((prev) => ({
      ...prev,
      items: prev.items.map((item, i) => {
        if (i !== idx) return item;
        if (key === "productId") {
          const p = products.find((prod) => prod.id === val);
          return {
            ...item,
            productId: val,
            unitCost: p ? Number(p.costPrice || 0) : item.unitCost,
            taxRate:
              p && p.taxRate !== null && p.taxRate !== undefined
                ? String(p.taxRate)
                : "",
          };
        }
        return { ...item, [key]: val };
      }),
    }));
  }

  function removeLineItem(idx) {
    setForm((prev) => ({
      ...prev,
      items: prev.items.filter((_, i) => i !== idx),
    }));
  }

  const previewTotals = form.items.reduce(
    (acc, item) => {
      const gross = Number(item.quantityOrdered || 0) * Number(item.unitCost || 0);
      const disc = Number(item.discountAmount || 0);
      const taxable = Math.max(0, gross - disc);
      const tax = taxable * ((Number(item.taxRate || 0) || 0) / 100);
      return {
        subtotal: acc.subtotal + gross,
        discount: acc.discount + disc,
        tax: acc.tax + tax,
      };
    },
    { subtotal: 0, discount: Number(form.orderDiscount || 0), tax: 0 }
  );
  const previewGrandTotal = Math.max(
    0,
    previewTotals.subtotal - previewTotals.discount + previewTotals.tax
  );

  async function handleCreateSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setFormError("");
    setFeedback("");

    try {
      const res = await fetch("/api/v1/purchases", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          orderDiscount: Number(form.orderDiscount || 0),
          items: form.items.map((i) => ({
            productId: i.productId,
            quantityOrdered: Number(i.quantityOrdered),
            unitCost: Number(i.unitCost),
            discountAmount: Number(i.discountAmount || 0),
            taxRate: i.taxRate === "" ? null : Number(i.taxRate),
          })),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setFormError(json?.error?.message || "Unable to create purchase order.");
        return;
      }

      setFeedback(`Purchase order ${json.data.order.purchaseNumber} created.`);
      setCreateOpen(false);
      await loadPurchases(search, statusFilter, paymentFilter);
    } catch {
      setFormError("Network error while creating purchase order.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-border bg-surface p-4 shadow-xs">
          <p className="text-xs font-semibold text-ink-muted">Total Purchases</p>
          <p className="mt-1 text-2xl font-bold text-ink">{summary.totalOrders}</p>
        </div>
        <div className="rounded-2xl border border-border bg-surface p-4 shadow-xs">
          <p className="text-xs font-semibold text-ink-muted">Pending Approval</p>
          <p className="mt-1 text-2xl font-bold text-brand-700">{summary.pendingApproval}</p>
        </div>
        <div className="rounded-2xl border border-border bg-surface p-4 shadow-xs">
          <p className="text-xs font-semibold text-ink-muted">Awaiting Receiving</p>
          <p className="mt-1 text-2xl font-bold text-ink">{summary.awaitingReceiving}</p>
        </div>
        <div className="rounded-2xl border border-border bg-surface p-4 shadow-xs">
          <p className="text-xs font-semibold text-ink-muted">Outstanding Payable</p>
          <p className="mt-1 text-2xl font-bold text-danger-700">
            {Number(summary.totalOutstanding || 0).toFixed(2)}
          </p>
        </div>
      </div>

      {/* Filters & Create */}
      <div className="grid gap-3 rounded-2xl border border-border bg-surface p-4 shadow-xs md:grid-cols-4">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search PO #, ref #, supplier..."
          className="rounded-xl border border-border bg-surface px-3.5 py-2 text-sm text-ink"
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-border bg-surface px-3.5 py-2 text-sm text-ink"
        >
          <option value="ALL">All Statuses</option>
          <option value="DRAFT">Draft</option>
          <option value="SUBMITTED">Submitted</option>
          <option value="APPROVED">Approved</option>
          <option value="PARTIALLY_RECEIVED">Partially Received</option>
          <option value="RECEIVED">Received</option>
          <option value="CANCELLED">Cancelled</option>
        </select>
        <select
          value={paymentFilter}
          onChange={(e) => setPaymentFilter(e.target.value)}
          className="rounded-xl border border-border bg-surface px-3.5 py-2 text-sm text-ink"
        >
          <option value="ALL">All Payment Statuses</option>
          <option value="UNPAID">Unpaid</option>
          <option value="PARTIAL">Partial</option>
          <option value="PAID">Paid</option>
        </select>
        {permissions.canCreate ? (
          <button
            type="button"
            onClick={openCreateModal}
            className="rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-brand-700"
          >
            + New Purchase Order
          </button>
        ) : null}
      </div>

      {/* Purchase Orders Table */}
      {loading && orders.length === 0 ? (
        <TableSkeleton rows={5} columns={6} />
      ) : orders.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-surface p-10 text-center">
          <h3 className="text-base font-bold text-ink">No purchase orders found</h3>
          <p className="mt-1 text-sm text-ink-muted">
            Create your first purchase order to procure stock from a supplier.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border bg-surface shadow-xs">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-border text-left text-sm">
              <thead className="bg-surface-muted/60 text-xs font-semibold uppercase tracking-wide text-ink-muted">
                <tr>
                  <th className="px-5 py-3.5">PO Number</th>
                  <th className="px-5 py-3.5">Supplier &amp; Branch</th>
                  <th className="px-5 py-3.5">Date</th>
                  <th className="px-5 py-3.5">Total / Paid</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {orders.map((o) => (
                  <tr key={o.id} className="hover:bg-surface-muted/30">
                    <td className="px-5 py-4">
                      <Link
                        href={`/dashboard/purchases/${o.id}`}
                        className="font-mono text-xs font-bold text-brand-700 hover:underline"
                      >
                        {o.purchaseNumber}
                      </Link>
                      {o.referenceNumber ? (
                        <div className="text-xs text-ink-muted">Ref: {o.referenceNumber}</div>
                      ) : null}
                    </td>
                    <td className="px-5 py-4">
                      <div className="font-semibold text-ink">
                        {o.supplier?.companyName || "—"}
                      </div>
                      <div className="text-xs text-ink-muted">
                        {o.branch?.code} · {o.branch?.name}
                      </div>
                    </td>
                    <td className="px-5 py-4 text-xs text-ink-muted">
                      {o.purchaseDate ? new Date(o.purchaseDate).toLocaleDateString() : "—"}
                    </td>
                    <td className="px-5 py-4 text-xs">
                      <div className="font-bold text-ink">
                        {Number(o.totalAmount || 0).toFixed(2)}
                      </div>
                      <div className="text-ink-muted">
                        Paid: {Number(o.paidAmount || 0).toFixed(2)}
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex flex-wrap gap-1.5">
                        <Badge
                          tone={
                            o.status === "RECEIVED"
                              ? "success"
                              : o.status === "CANCELLED"
                                ? "neutral"
                                : "brand"
                          }
                        >
                          {o.status}
                        </Badge>
                        <Badge
                          tone={
                            o.paymentStatus === "PAID"
                              ? "success"
                              : o.paymentStatus === "PARTIAL"
                                ? "aqua"
                                : "neutral"
                          }
                        >
                          {o.paymentStatus}
                        </Badge>
                      </div>
                    </td>
                    <td className="px-5 py-4 text-right">
                      <Link
                        href={`/dashboard/purchases/${o.id}`}
                        className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-ink hover:bg-surface-muted"
                      >
                        Manage
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create Purchase Order Modal */}
      {createOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-border bg-surface p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h2 className="text-lg font-bold text-ink">Create Purchase Order</h2>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="rounded-lg px-2.5 py-1 text-sm font-semibold text-ink-muted"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleCreateSubmit} className="mt-4 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-ink">Supplier</label>
                  <select
                    required
                    value={form.supplierId}
                    onChange={(e) => setForm({ ...form, supplierId: e.target.value })}
                    className={INPUT_CLASS}
                  >
                    {suppliers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.companyName}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink">Branch</label>
                  <select
                    required
                    value={form.branchId}
                    onChange={(e) => setForm({ ...form, branchId: e.target.value })}
                    className={INPUT_CLASS}
                  >
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.code} · {b.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink">
                    Supplier Reference #
                  </label>
                  <input
                    type="text"
                    maxLength={80}
                    value={form.referenceNumber}
                    onChange={(e) =>
                      setForm({ ...form, referenceNumber: e.target.value })
                    }
                    placeholder="e.g., INV-2026-009"
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink">
                    Order Discount
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={form.orderDiscount}
                    onChange={(e) =>
                      setForm({ ...form, orderDiscount: Number(e.target.value) || 0 })
                    }
                    className={INPUT_CLASS}
                  />
                </div>
              </div>

              {/* Line Items */}
              <div className="space-y-2 rounded-xl border border-border bg-surface-muted/40 p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase text-ink">Line Items</span>
                  <button
                    type="button"
                    onClick={addLineItem}
                    className="rounded-lg border border-border bg-surface px-3 py-1 text-xs font-semibold text-brand-700"
                  >
                    + Add Product
                  </button>
                </div>
                {form.items.map((item, idx) => (
                  <div
                    key={idx}
                    className="grid gap-2 rounded-lg border border-border bg-surface p-2.5 sm:grid-cols-6"
                  >
                    <select
                      value={item.productId}
                      onChange={(e) => updateLineItem(idx, "productId", e.target.value)}
                      className="rounded-lg border border-border px-2 py-1.5 text-xs sm:col-span-2"
                    >
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.sku} · {p.name}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min={1}
                      step={1}
                      required
                      value={item.quantityOrdered}
                      onChange={(e) =>
                        updateLineItem(idx, "quantityOrdered", Number(e.target.value) || 1)
                      }
                      placeholder="Qty"
                      className="rounded-lg border border-border px-2 py-1.5 text-xs"
                    />
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      required
                      value={item.unitCost}
                      onChange={(e) =>
                        updateLineItem(idx, "unitCost", Number(e.target.value) || 0)
                      }
                      placeholder="Unit Cost"
                      className="rounded-lg border border-border px-2 py-1.5 text-xs"
                    />
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step="0.01"
                      value={item.taxRate}
                      onChange={(e) => updateLineItem(idx, "taxRate", e.target.value)}
                      placeholder="Tax %"
                      className="rounded-lg border border-border px-2 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => removeLineItem(idx)}
                      className="rounded-lg border border-border px-2 py-1.5 text-xs font-semibold text-danger-700"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface-muted/30 px-4 py-3 text-xs">
                <span>Subtotal: {previewTotals.subtotal.toFixed(2)}</span>
                <span>Discount: {previewTotals.discount.toFixed(2)}</span>
                <span>Tax: {previewTotals.tax.toFixed(2)}</span>
                <span className="text-sm font-bold text-ink">
                  Total: {previewGrandTotal.toFixed(2)}
                </span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink">Notes</label>
                <textarea
                  rows={2}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  className={INPUT_CLASS}
                />
              </div>

              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-ink">
                <input
                  type="checkbox"
                  checked={Boolean(form.submitImmediately)}
                  onChange={(e) =>
                    setForm({ ...form, submitImmediately: e.target.checked })
                  }
                  className="h-4 w-4 rounded border-border"
                />
                Submit for approval immediately
              </label>

              <div className="flex justify-end gap-3 border-t border-border pt-4">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="rounded-xl border border-border px-4 py-2 text-sm font-semibold text-ink-muted"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting || form.items.length === 0}
                  className="rounded-xl bg-brand-600 px-5 py-2 text-sm font-semibold text-white"
                >
                  {submitting ? "Creating..." : "Create Purchase Order"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
