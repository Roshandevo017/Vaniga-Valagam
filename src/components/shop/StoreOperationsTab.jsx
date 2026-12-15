"use client";
import { useCallback, useEffect, useState } from "react";

const input = "rounded-xl border border-border bg-surface px-3 py-2 text-ink";
export default function StoreOperationsTab({ section }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [hostname, setHostname] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [search, setSearch] = useState("");
  const [edits, setEdits] = useState({});
  const load = useCallback(async (body) => {
    setBusy(true); setError("");
    try {
      const res = await fetch(`/api/v1/shop/management/${section}?${new URLSearchParams({ from, to })}`, body ? { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error?.message || "Unable to load data.");
      setData(json.data);
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  }, [section, from, to]);
  useEffect(() => { setData(null); load(); }, [load]);
  return <section className="space-y-4 rounded-2xl border border-border bg-surface p-5 text-ink">
    <h2 className="text-lg font-semibold">{{reviews: "Product reviews", wishlist: "Wishlist analytics", domains: "Store domains", settings: "Advanced storefront settings"}[section]}</h2>
    {error && <p role="alert" className="text-red-600">{error}</p>}
    {busy && <p role="status">Loading…</p>}
    {section === "settings" && data && <form className="space-y-4" onSubmit={e => { e.preventDefault(); load({ settings: data.settings }); }}>
      <p>Currency: {data.currency}. Tax and billing use your existing business configuration.</p>
      {Object.entries(data.settings).map(([key, value]) => <label key={key} className="flex items-center justify-between gap-4">
        <span>{key.replace(/([A-Z])/g, " $1")}</span>
        {typeof value === "boolean" ? <input type="checkbox" checked={value} onChange={e => setData({ ...data, settings: { ...data.settings, [key]: e.target.checked } })} /> : key === "cancellationBefore" ? <select className={input} value={value} onChange={e => setData({ ...data, settings: { ...data.settings, [key]: e.target.value } })}>{["CONFIRMED", "PACKED", "SHIPPED", "NEVER"].map(v => <option key={v}>{v}</option>)}</select> : <input className={input} type="number" value={value} onChange={e => setData({ ...data, settings: { ...data.settings, [key]: Number(e.target.value) } })} />}
      </label>)}
      <button className={input} disabled={busy || !data.shopId}>Save settings</button>
    </form>}
    {section === "domains" && <>
      <p>Business subdomain: {data?.subdomain}</p>
      <form className="flex gap-2" onSubmit={e => { e.preventDefault(); load({ hostname }); }}><input className={input} aria-label="Custom domain" placeholder="store.example.com" value={hostname} onChange={e => setHostname(e.target.value)} required /><button className={input} disabled={busy}>Add domain</button></form>
      {data?.domains?.map(d => <article key={d.id} className="space-y-2 rounded-xl border border-border p-4"><h3>{d.hostname}{d.isPrimary ? " (Primary)" : ""}</h3><p>Verification: {d.verificationStatus} · SSL: {d.sslStatus} · {d.isActive ? "Active" : "Inactive"}</p><p className="break-words text-sm text-ink-muted">{d.dnsInstructions}</p><div className="flex flex-wrap gap-2"><button className={input} disabled={busy} onClick={() => load({ id: d.id, isActive: false })}>{d.isActive ? "Deactivate" : "Check DNS and SSL"}</button><button className={input} disabled={busy} onClick={() => load({ id: d.id, isActive: true, isPrimary: false })}>Activate</button><button className={input} disabled={busy || !d.isActive} onClick={() => load({ id: d.id, isActive: true, isPrimary: true })}>Make primary</button></div></article>)}
    </>}
    {section === "reviews" && <>
      <input className={input} aria-label="Search reviews" placeholder="Search product or feedback" value={search} onChange={e => setSearch(e.target.value)} />
      {data?.summaries?.map(r => <p key={r.product}>{r.product}: {r.rating.toFixed(1)} / 5 ({r.count} approved reviews)</p>)}
      {data?.reviews?.filter(r => `${r.product?.name} ${r.content} ${r.status}`.toLowerCase().includes(search.toLowerCase())).map(r => { const edit = edits[r.id] || { status: r.status, businessReply: r.businessReply || "", reason: "" }; return <form key={r.id} className="space-y-3 rounded-xl border border-border p-4" onSubmit={e => { e.preventDefault(); load({ id: r.id, ...edit }); }}><h3>{r.product?.name} · {r.rating}/5 · Reports: {r.reportCount}</h3><blockquote className="whitespace-pre-wrap">{r.content}</blockquote><details><summary>Moderation history</summary>{r.history?.map(h => <p key={h.id}>{new Date(h.createdAt).toLocaleString()} ? {h.summary}</p>)}</details><select aria-label="Moderation status" className={input} value={edit.status} onChange={e => setEdits({ ...edits, [r.id]: { ...edit, status: e.target.value } })}>{["PENDING", "APPROVED", "REJECTED", "HIDDEN"].map(s => <option key={s}>{s}</option>)}</select><textarea className={`${input} w-full`} aria-label="Business reply" placeholder="Business reply" maxLength={2000} value={edit.businessReply} onChange={e => setEdits({ ...edits, [r.id]: { ...edit, businessReply: e.target.value } })} /><input className={input} aria-label="Moderation reason" placeholder="Reason (recorded in audit history)" required value={edit.reason} onChange={e => setEdits({ ...edits, [r.id]: { ...edit, reason: e.target.value } })} /><button className={input} disabled={busy}>Save moderation</button></form>; })}
    </>}
    {section === "wishlist" && <><div className="flex flex-wrap gap-3"><label>From <input className={input} type="date" value={from} onChange={e => setFrom(e.target.value)} /></label><label>To <input className={input} type="date" value={to} onChange={e => setTo(e.target.value)} /></label></div><p>{data?.conversionNote}</p><table className="w-full text-left"><thead><tr><th>Product</th><th>First saves</th><th>Active wishlists</th><th>Purchased later</th></tr></thead><tbody>{data?.products?.map(p => <tr key={p.productId}><td>{p.product}</td><td>{p.additions}</td><td>{p.active}</td><td>{p.purchased} ({(100 * p.purchased / p.additions).toFixed(1)}%)</td></tr>)}</tbody></table></>}
    {data && ((section === "reviews" && !data.reviews?.length) || (section === "wishlist" && !data.products?.length)) && <p>No records in this scope.</p>}
  </section>;
}
