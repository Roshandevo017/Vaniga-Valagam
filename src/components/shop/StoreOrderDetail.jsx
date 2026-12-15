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
  return <section className="space-y-3 rounded-xl border border-border bg-surface p-5 text-ink"><div className="flex justify-between"><h2 className="font-semibold">Order {data?.sale?.invoiceNumber}</h2><button onClick={onClose}>Close</button></div>{error && <p role="alert">{error}</p>}{data && <><p>{data.sale.customerName} · {data.sale.paymentStatus} · {data.sale.fulfillmentStatus}</p><a className="underline" href={`/api/v1/sales/${saleId}/invoice`} target="_blank" rel="noreferrer">Open existing invoice</a><form onSubmit={e => { e.preventDefault(); load({ branchId }); }}><select aria-label="Assign branch" className="rounded border border-border bg-surface p-2" required value={branchId} onChange={e => setBranchId(e.target.value)}><option value="">Assign fulfillment branch</option>{branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</select><button disabled={busy}>Assign branch</button></form><ul>{data.items?.map(i => <li key={i.id}>{i.product?.name} × {i.quantity} · {i.lineTotal}</li>)}</ul><form onSubmit={e => { e.preventDefault(); load({ notes }); }}><textarea className="w-full rounded-xl border border-border bg-surface p-3" aria-label="Order notes" value={notes} maxLength={255} onChange={e => setNotes(e.target.value)} /><button disabled={busy}>Save notes</button></form><h3>Order history</h3>{data.history.map(h => <p key={h.id}>{new Date(h.createdAt).toLocaleString()} · {h.summary}</p>)}</>}</section>;
}
