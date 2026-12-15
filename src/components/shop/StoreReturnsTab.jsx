"use client";
import { useEffect, useState } from "react";
const control = "rounded-xl border border-border bg-surface p-2 text-ink";
export default function StoreReturnsTab() {
  const [data, setData] = useState({ orders: [], returns: [] });
  const [saleId, setSaleId] = useState("");
  const [quantities, setQuantities] = useState({});
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [key, setKey] = useState("");
  async function load(body) {
    setBusy(true); setError("");
    try {
      const res = await fetch("/api/v1/shop/management/returns", body ? { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : { cache: "no-store" });
      const json = await res.json(); if (!res.ok || !json.success) throw new Error(json.error?.message || "Unable to load returns.");
      setData(json.data); if (body) { setKey(crypto.randomUUID()); setQuantities({}); }
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  }
  useEffect(() => { setKey(crypto.randomUUID()); load(); }, []);
  const selected = data.orders.find(o => o.id === saleId);
  return <section className="space-y-4 rounded-xl border border-border bg-surface p-5 text-ink"><h2 className="text-lg font-semibold">Returns & mock refunds</h2>{error && <p role="alert" className="text-red-600">{error}</p>}
    <form className="space-y-3" onSubmit={e => { e.preventDefault(); load({ action: "request", saleId, reason, idempotencyKey: key, items: Object.entries(quantities).filter(([,qty]) => qty > 0).map(([id, quantity]) => ({id, quantity})) }); }}>
      <select className={control} required value={saleId} onChange={e => { setSaleId(e.target.value); setQuantities({}); setKey(crypto.randomUUID()); }}><option value="">Select delivered order</option>{data.orders.map(o => <option key={o.id} value={o.id}>{o.invoiceNumber}</option>)}</select>
      {selected?.items.map(i => <label key={i.id} className="flex items-center justify-between gap-2">{i.product?.name} ({i.quantity - i.quantityReturned} returnable)<input className={control} type="number" min="0" max={i.quantity - i.quantityReturned} value={quantities[i.id] || 0} onChange={e => setQuantities({ ...quantities, [i.id]: Number(e.target.value) })} /></label>)}
      <input className={`${control} w-full`} placeholder="Return / decision reason" aria-label="Return reason" required maxLength={255} value={reason} onChange={e => setReason(e.target.value)} /><button className={control} disabled={busy}>Submit return request</button>
    </form>
    {data.returns.map(r => <article className="space-y-2 rounded-xl border border-border p-4" key={r.id}><h3>{r.saleOrder.invoiceNumber} · {r.refundStatus} · {r.refundAmount}</h3><p>{r.reason}</p><p className="text-sm text-ink-muted">{new Date(r.returnedAt).toLocaleString()}</p>{r.refundStatus === "REQUESTED" && <div className="flex gap-2">{["approve", "reject"].map(action => <button className={control} key={action} disabled={busy || !reason.trim()} onClick={() => load({ action, id: r.id, saleId: r.saleOrderId, reason })}>{action === "approve" ? "Approve, refund & restock" : "Reject"}</button>)}</div>}</article>)}
    {!busy && !data.returns.length && <p>No return requests.</p>}
  </section>;
}
