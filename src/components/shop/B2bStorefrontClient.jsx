"use client";

import { useEffect, useState } from "react";
import { Package, Store } from "lucide-react";

export function B2bStorefrontClient({ businessSlug }) {
  const [data, setData] = useState(null);
  const [branchId, setBranchId] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [gstin, setGstin] = useState("");
  const [msg, setMsg] = useState("");
  const [qtyMap, setQtyMap] = useState({});

  useEffect(() => {
    fetch(`/api/v1/public/shop/${encodeURIComponent(businessSlug)}/b2b`, { cache: "no-store" })
      .then((r) => r.json())
      .then((json) => {
        if (json?.success) {
          setData(json.data);
          if (json.data.branches?.[0]?.id) setBranchId(json.data.branches[0].id);
        }
      })
      .catch(() => {});
  }, [businessSlug]);

  async function submitBulk(kind, product) {
    setMsg("");
    const qty = Math.max(product.moq || 1, Number(qtyMap[product.id] || product.moq || 1));
    const res = await fetch(`/api/v1/public/shop/${encodeURIComponent(businessSlug)}/b2b`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: kind,
        branchId,
        companyName,
        gstin,
        items: [{ productId: product.id, quantity: qty }],
      }),
    });
    const json = await res.json();
    setMsg(res.ok && json?.success ? `${kind === "ORDER" ? "Bulk pickup order" : "Quotation"} ${json.data.code} submitted!` : json?.error?.message || "Please sign in first.");
  }

  if (!data) return <div className="p-8 text-center text-sm text-ink-muted">Loading wholesale catalogue...</div>;

  return (
    <div className="mx-auto max-w-6xl space-y-5 p-6">
      <div className="rounded-2xl border border-brand-200 bg-brand-50/60 p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold text-ink flex items-center gap-2"><Package className="size-5 text-brand-600" /> {data.shopName} — B2B Wholesale &amp; Dealer Portal</h1>
          <p className="text-xs text-ink-muted">Bulk MOQ pricing &amp; quotations. <strong>In-store physical branch pickup only</strong> (no home delivery).</p>
        </div>
        <select value={branchId} onChange={(e) => setBranchId(e.target.value)} className="rounded-xl border border-border bg-surface px-3 py-2 text-xs">
          {(data.branches || []).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select>
      </div>

      <div className="grid gap-2 sm:grid-cols-2 text-xs">
        <input placeholder="Your Company / Dealer Name" value={companyName} onChange={(e) => setCompanyName(e.target.value)} className="rounded-xl border border-border bg-surface px-3 py-2" />
        <input placeholder="GSTIN (optional)" value={gstin} onChange={(e) => setGstin(e.target.value.toUpperCase())} className="rounded-xl border border-border bg-surface px-3 py-2" />
      </div>

      {msg && <div className="rounded-xl border border-brand-200 bg-brand-50 p-3 text-xs font-semibold text-ink">{msg}</div>}

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 text-xs">
        {(data.catalog || []).map((p) => {
          const st = p.stockByBranch?.find((s) => s.branchId === branchId);
          return (
            <div key={p.id} className="rounded-2xl border border-border bg-surface p-4 shadow-card space-y-2.5">
              <div className="font-semibold text-sm text-ink">{p.name}</div>
              <div className="text-ink-muted">Retail: ₹{p.retailPrice} • Wholesale: <strong className="text-success">₹{p.wholesaleUnitPrice}</strong> • MOQ: <strong>{p.moq}</strong></div>
              <div className="flex items-center gap-1 text-ink-muted"><Store className="size-3.5" /> Branch Stock: <strong>{st?.available ?? 0}</strong></div>
              <div className="flex gap-2 items-center">
                <input type="number" min={p.moq} value={qtyMap[p.id] ?? p.moq} onChange={(e) => setQtyMap((m) => ({ ...m, [p.id]: e.target.value }))} className="w-20 rounded-lg border border-border px-2 py-1.5" />
                <button type="button" onClick={() => submitBulk("QUOTATION", p)} className="rounded-lg border border-border px-2.5 py-1.5 font-semibold hover:bg-surface-subtle">Request Quote</button>
                <button type="button" onClick={() => submitBulk("ORDER", p)} className="rounded-lg bg-brand-600 px-2.5 py-1.5 font-semibold text-white">Order (Pickup)</button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
