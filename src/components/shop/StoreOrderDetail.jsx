"use client";
import { useEffect, useState } from "react";
export default function StoreOrderDetail({ saleId, branches, onClose, onUpdated }) {
  const [data, setData] = useState(null);
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [branchId, setBranchId] = useState("");
  async function load(body) {
    setBusy(true); setError("");
    try {
      const res = await fetch(`/api/v1/shop/orders/${saleId}`, body ? { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : { cache: "no-store" });
      const json = await res.json(); if (!res.ok || !json.success) throw new Error(json.error?.message || "Unable to load order.");
      if (!body) { setData(json.data); setNotes(json.data.sale.notes || ""); } else { await onUpdated(); await load(); }
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  }
  useEffect(() => { setData(null); load(); }, [saleId]);
  return (
    <section className="space-y-4 rounded-[var(--radius-xl)] border border-border bg-surface p-5 text-ink shadow-[var(--shadow-card)]">
      <div className="flex items-center justify-between border-b border-border pb-3">
        <h2 className="font-display text-base font-bold text-ink">Order {data?.sale?.invoiceNumber}</h2>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg border border-border px-3 py-1 text-xs font-semibold text-ink-muted hover:bg-surface-muted hover:text-ink"
        >
          Close
        </button>
      </div>
      {error && <p role="alert" className="rounded-xl border border-danger-200 bg-danger-50 px-3 py-2 text-xs text-danger">{error}</p>}
      {data && (() => {
        let shipping = null;
        try {
          shipping = data.sale.shippingAddressJson ? JSON.parse(data.sale.shippingAddressJson) : null;
        } catch {
          shipping = null;
        }
        return (
        <div className="space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-porcelain p-3">
            <p className="font-semibold text-ink">
              {data.sale.customerName} · {data.sale.paymentStatus} · {data.sale.fulfillmentStatus}
            </p>
            <a
              className="font-semibold text-primary hover:underline"
              href={`/api/v1/sales/${saleId}/invoice`}
              target="_blank"
              rel="noreferrer"
            >
              Open existing invoice →
            </a>
          </div>
          {shipping ? (
            <div className="grid gap-3 rounded-xl border border-border bg-surface-muted/40 p-3.5 sm:grid-cols-2">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                  Order Delivery Snapshot
                </p>
                <p className="mt-1 font-medium text-ink">
                  {[shipping.line1, shipping.line2, shipping.city, shipping.state, shipping.pincode]
                    .filter(Boolean)
                    .join(", ")}
                </p>
                {shipping.instructions ? (
                  <p className="mt-1 text-ink-muted">Note: {shipping.instructions}</p>
                ) : null}
              </div>
              {shipping.isGift && shipping.gift ? (
                <div className="rounded-lg border border-brand-200 bg-brand-50/50 p-3">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-brand-700">
                    Gift Delivery
                  </p>
                  <p className="mt-1 font-semibold text-ink">
                    To: {shipping.gift.recipientName} ({shipping.gift.recipientPhone})
                  </p>
                  {shipping.gift.senderName ? (
                    <p className="text-ink-muted">From: {shipping.gift.senderName}</p>
                  ) : null}
                  {shipping.gift.message ? (
                    <p className="mt-1 italic text-ink">&ldquo;{shipping.gift.message}&rdquo;</p>
                  ) : null}
                  {shipping.gift.packaging ? (
                    <p className="mt-1 font-semibold text-brand-700">Gift packaging requested</p>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : null}
          <form className="flex flex-wrap items-center gap-2" onSubmit={e => { e.preventDefault(); load({ branchId }); }}>
            <select
              aria-label="Assign branch"
              className="rounded-control border border-border bg-background px-3 py-2 text-xs text-ink"
              required
              value={branchId}
              onChange={e => setBranchId(e.target.value)}
            >
              <option value="">Assign fulfillment branch</option>
              {branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
            <button
              className="rounded-control bg-primary px-4 py-2 text-xs font-semibold text-on-primary hover:bg-primary-hover disabled:opacity-50"
              disabled={busy}
            >
              Assign branch
            </button>
          </form>
          <ul className="divide-y divide-border rounded-xl border border-border">
            {data.items?.map(i => (
              <li key={i.id} className="flex items-center justify-between px-3.5 py-2.5">
                <span className="font-medium text-ink">{i.product?.name} × {i.quantity}</span>
                <span className="font-bold tabular-nums text-ink">{i.lineTotal}</span>
              </li>
            ))}
          </ul>
          <form className="space-y-2" onSubmit={e => { e.preventDefault(); load({ notes }); }}>
            <textarea
              className="w-full rounded-xl border border-border bg-background p-3 text-xs text-ink"
              aria-label="Order notes"
              value={notes}
              maxLength={255}
              onChange={e => setNotes(e.target.value)}
            />
            <button
              className="rounded-control border border-border bg-surface px-4 py-1.5 text-xs font-semibold text-ink hover:bg-surface-muted disabled:opacity-50"
              disabled={busy}
            >
              Save notes
            </button>
          </form>
          <div className="space-y-1.5 border-t border-border pt-3">
            <h3 className="font-semibold text-ink">Order history</h3>
            {data.history.map(h => (
              <p key={h.id} className="text-ink-muted">
                {new Date(h.createdAt).toLocaleString()} · {h.summary}
              </p>
            ))}
          </div>
        </div>
        );
      })()}
    </section>
  );
}
