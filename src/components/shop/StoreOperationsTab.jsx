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
  return (
    <section className="space-y-5 rounded-[var(--radius-xl)] border border-border bg-surface p-6 text-ink shadow-[var(--shadow-card)]">
      <div className="border-b border-border pb-3">
        <h2 className="font-display text-lg font-bold text-ink">
          {{reviews: "Product Reviews", wishlist: "Wishlist Analytics", domains: "Store Domains", settings: "Advanced Storefront Settings"}[section]}
        </h2>
      </div>
      {error && <p role="alert" className="rounded-xl border border-danger-200 bg-danger-50 px-3.5 py-2.5 text-xs font-medium text-danger">{error}</p>}
      {busy && <p role="status" className="text-xs font-medium text-ink-muted">Loading…</p>}
      {section === "settings" && data && (
        <form className="space-y-4" onSubmit={e => { e.preventDefault(); load({ settings: data.settings }); }}>
          <p className="rounded-xl border border-border bg-porcelain px-3.5 py-2.5 text-xs text-ink-muted">
            Currency: <strong className="text-ink">{data.currency}</strong>. Tax and billing use your existing business configuration.
          </p>
          <div className="divide-y divide-border rounded-xl border border-border">
            {Object.entries(data.settings).map(([key, value]) => (
              <label key={key} className="flex items-center justify-between gap-4 px-4 py-3 text-xs font-medium text-ink">
                <span className="capitalize">{key.replace(/([A-Z])/g, " $1")}</span>
                {typeof value === "boolean" ? (
                  <input type="checkbox" className="h-4 w-4 accent-brand-600" checked={value} onChange={e => setData({ ...data, settings: { ...data.settings, [key]: e.target.checked } })} />
                ) : key === "cancellationBefore" ? (
                  <select className={input} value={value} onChange={e => setData({ ...data, settings: { ...data.settings, [key]: e.target.value } })}>
                    {["CONFIRMED", "PACKED", "SHIPPED", "NEVER"].map(v => <option key={v}>{v}</option>)}
                  </select>
                ) : (
                  <input className={input} type="number" value={value} onChange={e => setData({ ...data, settings: { ...data.settings, [key]: Number(e.target.value) } })} />
                )}
              </label>
            ))}
          </div>
          <button className="rounded-control bg-primary px-5 py-2 text-xs font-semibold text-on-primary shadow-card transition hover:bg-primary-hover disabled:opacity-50" disabled={busy || !data.shopId}>
            Save settings
          </button>
        </form>
      )}
      {section === "domains" && <>
        <p className="text-xs text-ink-muted">Business subdomain: <code className="rounded bg-porcelain px-2 py-0.5 font-mono text-ink">{data?.subdomain}</code></p>
        <form className="flex flex-wrap gap-2" onSubmit={e => { e.preventDefault(); load({ hostname }); }}>
          <input className={`${input} flex-1 text-xs`} aria-label="Custom domain" placeholder="store.example.com" value={hostname} onChange={e => setHostname(e.target.value)} required />
          <button className="rounded-control bg-primary px-4 py-2 text-xs font-semibold text-on-primary shadow-card hover:bg-primary-hover disabled:opacity-50" disabled={busy}>Add domain</button>
        </form>
        {data?.domains?.map(d => (
          <article key={d.id} className="space-y-2.5 rounded-xl border border-border bg-porcelain/60 p-4 text-xs">
            <h3 className="text-sm font-bold text-ink">{d.hostname}{d.isPrimary ? " (Primary)" : ""}</h3>
            <p className="text-ink-muted">Verification: <strong className="text-ink">{d.verificationStatus}</strong> · SSL: <strong className="text-ink">{d.sslStatus}</strong> · {d.isActive ? "Active" : "Inactive"}</p>
            <p className="break-words rounded-lg border border-border bg-surface p-2.5 font-mono text-[11px] text-ink-muted">{d.dnsInstructions}</p>
            <div className="flex flex-wrap gap-2">
              <button className="rounded-lg border border-border bg-surface px-3 py-1.5 font-semibold text-ink hover:bg-surface-muted disabled:opacity-50" disabled={busy} onClick={() => load({ id: d.id, isActive: false })}>{d.isActive ? "Deactivate" : "Check DNS and SSL"}</button>
              <button className="rounded-lg border border-border bg-surface px-3 py-1.5 font-semibold text-ink hover:bg-surface-muted disabled:opacity-50" disabled={busy} onClick={() => load({ id: d.id, isActive: true, isPrimary: false })}>Activate</button>
              <button className="rounded-lg bg-primary px-3 py-1.5 font-semibold text-on-primary hover:bg-primary-hover disabled:opacity-50" disabled={busy || !d.isActive} onClick={() => load({ id: d.id, isActive: true, isPrimary: true })}>Make primary</button>
            </div>
          </article>
        ))}
      </>}
      {section === "reviews" && <>
        <input className={`${input} w-full max-w-sm text-xs`} aria-label="Search reviews" placeholder="Search product or feedback" value={search} onChange={e => setSearch(e.target.value)} />
        {data?.summaries?.map(r => <p key={r.product} className="text-xs text-ink-muted"><strong className="text-ink">{r.product}</strong>: {r.rating.toFixed(1)} / 5 ({r.count} approved reviews)</p>)}
        {data?.reviews?.filter(r => `${r.product?.name} ${r.content} ${r.status}`.toLowerCase().includes(search.toLowerCase())).map(r => { const edit = edits[r.id] || { status: r.status, businessReply: r.businessReply || "", reason: "" }; return (
          <form key={r.id} className="space-y-3 rounded-xl border border-border bg-porcelain/50 p-4 text-xs" onSubmit={e => { e.preventDefault(); load({ id: r.id, ...edit }); }}>
            <h3 className="text-sm font-bold text-ink">{r.product?.name} · {r.rating}/5 · Reports: {r.reportCount}</h3>
            <blockquote className="whitespace-pre-wrap rounded-lg border border-border bg-surface p-3 text-ink">{r.content}</blockquote>
            <details className="text-ink-muted"><summary className="cursor-pointer font-semibold text-ink">Moderation history</summary>{r.history?.map(h => <p key={h.id} className="mt-1">{new Date(h.createdAt).toLocaleString()} · {h.summary}</p>)}</details>
            <div className="grid gap-3 sm:grid-cols-2">
              <select aria-label="Moderation status" className={input} value={edit.status} onChange={e => setEdits({ ...edits, [r.id]: { ...edit, status: e.target.value } })}>{["PENDING", "APPROVED", "REJECTED", "HIDDEN"].map(s => <option key={s}>{s}</option>)}</select>
              <input className={input} aria-label="Moderation reason" placeholder="Reason (recorded in audit history)" required value={edit.reason} onChange={e => setEdits({ ...edits, [r.id]: { ...edit, reason: e.target.value } })} />
            </div>
            <textarea className={`${input} w-full`} aria-label="Business reply" placeholder="Business reply" maxLength={2000} value={edit.businessReply} onChange={e => setEdits({ ...edits, [r.id]: { ...edit, businessReply: e.target.value } })} />
            <button className="rounded-control bg-primary px-4 py-2 font-semibold text-on-primary hover:bg-primary-hover disabled:opacity-50" disabled={busy}>Save moderation</button>
          </form>
        ); })}
      </>}
      {section === "wishlist" && <>
        <div className="flex flex-wrap gap-3 text-xs"><label className="font-semibold">From <input className={`${input} ml-1`} type="date" value={from} onChange={e => setFrom(e.target.value)} /></label><label className="font-semibold">To <input className={`${input} ml-1`} type="date" value={to} onChange={e => setTo(e.target.value)} /></label></div>
        <p className="text-xs text-ink-muted">{data?.conversionNote}</p>
        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full text-left text-xs tabular-nums">
            <thead className="bg-surface-muted text-ink-muted"><tr><th className="px-4 py-2.5 font-semibold">Product</th><th className="px-4 py-2.5 font-semibold">First saves</th><th className="px-4 py-2.5 font-semibold">Active wishlists</th><th className="px-4 py-2.5 font-semibold">Purchased later</th></tr></thead>
            <tbody className="divide-y divide-border">{data?.products?.map(p => <tr key={p.productId}><td className="px-4 py-2.5 font-semibold">{p.product}</td><td className="px-4 py-2.5">{p.additions}</td><td className="px-4 py-2.5">{p.active}</td><td className="px-4 py-2.5">{p.purchased} ({(100 * p.purchased / p.additions).toFixed(1)}%)</td></tr>)}</tbody>
          </table>
        </div>
      </>}
      {data && ((section === "reviews" && !data.reviews?.length) || (section === "wishlist" && !data.products?.length)) && <p className="text-xs text-ink-muted">No records in this scope.</p>}
    </section>
  );
}
