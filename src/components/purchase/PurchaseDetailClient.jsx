"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { useSyncedFlash } from "@/components/providers/FlashNotificationProvider";

export function PurchaseDetailClient({ purchaseId }) {
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [busy, setBusy] = useState(false);
  useSyncedFlash(error, feedback);

  const [receiveOpen, setReceiveOpen] = useState(false);
  const [receiveQtyMap, setReceiveQtyMap] = useState({});
  const [receiveNotes, setReceiveNotes] = useState("");

  const [payOpen, setPayOpen] = useState(false);
  const [payForm, setPayForm] = useState({
    amount: "",
    paymentMethod: "BANK_TRANSFER",
    referenceNumber: "",
    notes: "",
  });

  const loadDetail = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/v1/purchases/${purchaseId}`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json?.error?.message || "Unable to load purchase order.");
        setDetail(null);
        return;
      }
      setDetail(json.data);
    } catch {
      setError("Network error while loading purchase order.");
    } finally {
      setLoading(false);
    }
  }, [purchaseId]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  async function handleWorkflow(action) {
    setBusy(true);
    setError("");
    setFeedback("");
    try {
      const res = await fetch(`/api/v1/purchases/${purchaseId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json?.error?.message || "Unable to update purchase order.");
        return;
      }
      setDetail(json.data);
      setFeedback(`Purchase order updated (${json.data.order.status}).`);
    } catch {
      setError("Network error while updating purchase order.");
    } finally {
      setBusy(false);
    }
  }

  function openReceiveModal() {
    const map = {};
    for (const item of detail?.items || []) {
      const rem = item.quantityOrdered - item.quantityReceived;
      if (rem > 0) map[item.id] = rem;
    }
    setReceiveQtyMap(map);
    setReceiveNotes("");
    setReceiveOpen(true);
  }

  async function handleReceiveSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setFeedback("");
    try {
      const items = Object.entries(receiveQtyMap)
        .filter(([, qty]) => Number(qty) > 0)
        .map(([purchaseItemId, qty]) => ({
          purchaseItemId,
          quantityReceived: Number(qty),
        }));

      const res = await fetch(`/api/v1/purchases/${purchaseId}/receive`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idempotencyKey: `rcv-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          notes: receiveNotes,
          items,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json?.error?.message || "Unable to receive stock.");
        return;
      }
      setDetail(json.data);
      setReceiveOpen(false);
      setFeedback("Stock received and inventory updated.");
    } catch {
      setError("Network error while receiving stock.");
    } finally {
      setBusy(false);
    }
  }

  async function handlePaymentSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setFeedback("");
    try {
      const res = await fetch(`/api/v1/purchases/${purchaseId}/payments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...payForm,
          amount: Number(payForm.amount),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json?.error?.message || "Unable to record payment.");
        return;
      }
      setDetail(json.data);
      setPayOpen(false);
      setFeedback("Supplier payment recorded and verified.");
    } catch {
      setError("Network error while recording payment.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return <div className="h-64 animate-pulse rounded-2xl border border-border bg-surface" />;
  }
  if (!detail) {
    return (
      <div className="rounded-2xl border border-border bg-surface p-8 text-center">
        <p className="text-sm text-danger-700">{error || "Purchase order not found."}</p>
        <Link href="/dashboard/purchases" className="mt-4 inline-block text-sm font-semibold text-brand-700">
          &larr; Back to Purchases
        </Link>
      </div>
    );
  }

  const { order, items, receipts, payments, permissions } = detail;
  const remainingBalance = Math.max(
    0,
    Number(order.totalAmount || 0) - Number(order.paidAmount || 0)
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-2xl border border-border bg-surface p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-bold text-ink">{order.purchaseNumber}</span>
            <Badge tone="brand">{order.status}</Badge>
            <Badge tone={order.paymentStatus === "PAID" ? "success" : "aqua"}>
              {order.paymentStatus}
            </Badge>
          </div>
          <h2 className="mt-2 text-xl font-bold text-ink">
            {order.supplier?.companyName} &middot; {order.branch?.code}
          </h2>
          <p className="mt-1 text-xs text-ink-muted">
            Ref: {order.referenceNumber || "—"} &middot; Created:{" "}
            {order.createdAt ? new Date(order.createdAt).toLocaleString() : "—"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/dashboard/purchases"
            className="rounded-xl border border-border px-3.5 py-2 text-xs font-semibold text-ink"
          >
            &larr; All Purchases
          </Link>
          {order.status === "DRAFT" && permissions?.canSubmit ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => handleWorkflow("SUBMIT")}
              className="rounded-xl bg-brand-600 px-3.5 py-2 text-xs font-semibold text-white"
            >
              Submit
            </button>
          ) : null}
          {["DRAFT", "SUBMITTED"].includes(order.status) && permissions?.canApprove ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => handleWorkflow("APPROVE")}
              className="rounded-xl bg-success-600 px-3.5 py-2 text-xs font-semibold text-white"
            >
              Approve
            </button>
          ) : null}
          {["APPROVED", "PARTIALLY_RECEIVED"].includes(order.status) && permissions?.canReceive ? (
            <button
              type="button"
              disabled={busy}
              onClick={openReceiveModal}
              className="rounded-xl bg-brand-600 px-3.5 py-2 text-xs font-semibold text-white"
            >
              Receive Stock
            </button>
          ) : null}
          {!["DRAFT", "CANCELLED"].includes(order.status) &&
          remainingBalance > 0 &&
          permissions?.canPay ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setPayForm({
                  amount: String(remainingBalance.toFixed(2)),
                  paymentMethod: "BANK_TRANSFER",
                  referenceNumber: "",
                  notes: "",
                });
                setPayOpen(true);
              }}
              className="rounded-xl border border-border bg-surface px-3.5 py-2 text-xs font-semibold text-brand-700"
            >
              Record Payment
            </button>
          ) : null}
          {["DRAFT", "SUBMITTED"].includes(order.status) ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => handleWorkflow("CANCEL")}
              className="rounded-xl border border-border px-3.5 py-2 text-xs font-semibold text-danger-700"
            >
              Cancel
            </button>
          ) : null}
        </div>
      </div>

      {/* Totals */}
      <div className="grid gap-4 sm:grid-cols-4">
        <div className="rounded-2xl border border-border bg-surface p-4 shadow-xs">
          <p className="text-xs font-semibold text-ink-muted">Subtotal</p>
          <p className="mt-1 text-xl font-bold text-ink">
            {Number(order.subtotalAmount || 0).toFixed(2)}
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-surface p-4 shadow-xs">
          <p className="text-xs font-semibold text-ink-muted">Tax / Discount</p>
          <p className="mt-1 text-sm font-bold text-ink">
            +{Number(order.taxAmount || 0).toFixed(2)} / -{Number(order.discountAmount || 0).toFixed(2)}
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-surface p-4 shadow-xs">
          <p className="text-xs font-semibold text-ink-muted">Total Amount</p>
          <p className="mt-1 text-xl font-bold text-ink">
            {Number(order.totalAmount || 0).toFixed(2)}
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-surface p-4 shadow-xs">
          <p className="text-xs font-semibold text-ink-muted">Paid / Balance</p>
          <p className="mt-1 text-sm font-bold text-ink">
            {Number(order.paidAmount || 0).toFixed(2)} / {remainingBalance.toFixed(2)}
          </p>
        </div>
      </div>

      {/* Line Items */}
      <div className="overflow-hidden rounded-2xl border border-border bg-surface shadow-xs">
        <div className="border-b border-border px-5 py-3 text-sm font-bold text-ink">
          Order Items
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-border text-left text-sm">
            <thead className="bg-surface-muted/60 text-xs font-semibold uppercase text-ink-muted">
              <tr>
                <th className="px-5 py-3">Product</th>
                <th className="px-5 py-3">Ordered</th>
                <th className="px-5 py-3">Received</th>
                <th className="px-5 py-3">Unit Cost</th>
                <th className="px-5 py-3">Tax</th>
                <th className="px-5 py-3 text-right">Line Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {items.map((item) => (
                <tr key={item.id}>
                  <td className="px-5 py-3">
                    <div className="font-semibold text-ink">{item.product?.name}</div>
                    <div className="font-mono text-xs text-ink-muted">{item.product?.sku}</div>
                  </td>
                  <td className="px-5 py-3">{item.quantityOrdered}</td>
                  <td className="px-5 py-3 font-semibold">{item.quantityReceived}</td>
                  <td className="px-5 py-3">{Number(item.unitCost).toFixed(2)}</td>
                  <td className="px-5 py-3 text-xs">
                    {Number(item.taxAmount).toFixed(2)} ({item.taxRate}%)
                  </td>
                  <td className="px-5 py-3 text-right font-bold">
                    {Number(item.lineTotal).toFixed(2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Receipts & Payments */}
      <div className="grid gap-5 md:grid-cols-2">
        <div className="rounded-2xl border border-border bg-surface p-5 shadow-xs">
          <h3 className="text-sm font-bold text-ink">Receiving History</h3>
          {receipts.length === 0 ? (
            <p className="mt-2 text-xs text-ink-muted">No stock received yet.</p>
          ) : (
            <ul className="mt-3 space-y-2 text-xs">
              {receipts.map((r) => (
                <li key={r.id} className="rounded-lg border border-border p-2.5">
                  <div className="font-semibold text-ink">
                    Received by {r.receivedBy?.fullName || "Staff"} &middot;{" "}
                    {new Date(r.receivedAt).toLocaleString()}
                  </div>
                  <div className="text-ink-muted">
                    {r.items.map((i) => `${i.productName}: +${i.quantityReceived}`).join(", ")}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-2xl border border-border bg-surface p-5 shadow-xs">
          <h3 className="text-sm font-bold text-ink">Supplier Payments</h3>
          {payments.length === 0 ? (
            <p className="mt-2 text-xs text-ink-muted">No payments recorded yet.</p>
          ) : (
            <ul className="mt-3 space-y-2 text-xs">
              {payments.map((p) => (
                <li key={p.id} className="rounded-lg border border-border p-2.5">
                  <div className="font-semibold text-ink">
                    {Number(p.amount).toFixed(2)} via {p.paymentMethod}
                  </div>
                  <div className="text-ink-muted">
                    {p.referenceNumber ? `Ref: ${p.referenceNumber} · ` : ""}
                    {new Date(p.paidAt).toLocaleString()}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Receive Modal */}
      {receiveOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-border bg-surface p-6 shadow-xl">
            <h2 className="text-lg font-bold text-ink">Receive Purchased Stock</h2>
            <form onSubmit={handleReceiveSubmit} className="mt-4 space-y-3">
              {items
                .filter((i) => i.quantityOrdered - i.quantityReceived > 0)
                .map((i) => {
                  const max = i.quantityOrdered - i.quantityReceived;
                  return (
                    <div key={i.id} className="flex items-center justify-between gap-3">
                      <div className="text-xs">
                        <div className="font-semibold text-ink">{i.product?.name}</div>
                        <div className="text-ink-muted">Remaining: {max}</div>
                      </div>
                      <input
                        type="number"
                        min={0}
                        max={max}
                        value={receiveQtyMap[i.id] ?? 0}
                        onChange={(e) =>
                          setReceiveQtyMap({
                            ...receiveQtyMap,
                            [i.id]: Number(e.target.value) || 0,
                          })
                        }
                        className="w-24 rounded-lg border border-border px-2.5 py-1.5 text-sm"
                      />
                    </div>
                  );
                })}
              <input
                type="text"
                value={receiveNotes}
                onChange={(e) => setReceiveNotes(e.target.value)}
                placeholder="Receiving notes (optional)"
                className="w-full rounded-xl border border-border px-3.5 py-2 text-sm"
              />
              <div className="flex justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setReceiveOpen(false)}
                  className="rounded-xl border border-border px-4 py-2 text-sm font-semibold text-ink-muted"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-xl bg-brand-600 px-5 py-2 text-sm font-semibold text-white"
                >
                  Confirm Receipt
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* Payment Modal */}
      {payOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-6 shadow-xl">
            <h2 className="text-lg font-bold text-ink">Record Supplier Payment</h2>
            <form onSubmit={handlePaymentSubmit} className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-semibold text-ink">Amount</label>
                <input
                  type="number"
                  min="0.01"
                  max={remainingBalance}
                  step="0.01"
                  required
                  value={payForm.amount}
                  onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-border px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink">Method</label>
                <select
                  value={payForm.paymentMethod}
                  onChange={(e) =>
                    setPayForm({ ...payForm, paymentMethod: e.target.value })
                  }
                  className="mt-1 w-full rounded-xl border border-border px-3.5 py-2 text-sm"
                >
                  <option value="BANK_TRANSFER">Bank Transfer</option>
                  <option value="UPI">UPI</option>
                  <option value="CASH">Cash</option>
                  <option value="CHEQUE">Cheque</option>
                  <option value="CARD">Card</option>
                </select>
              </div>
              <input
                type="text"
                value={payForm.referenceNumber}
                onChange={(e) =>
                  setPayForm({ ...payForm, referenceNumber: e.target.value })
                }
                placeholder="Transaction / Cheque Ref #"
                className="w-full rounded-xl border border-border px-3.5 py-2 text-sm"
              />
              <div className="flex justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setPayOpen(false)}
                  className="rounded-xl border border-border px-4 py-2 text-sm font-semibold text-ink-muted"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-xl bg-brand-600 px-5 py-2 text-sm font-semibold text-white"
                >
                  Record Payment
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
