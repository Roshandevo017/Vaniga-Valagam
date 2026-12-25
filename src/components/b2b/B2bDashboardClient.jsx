"use client";

import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { ErrorState } from "@/components/ui/EmptyState";
import { CardSkeleton, TableSkeleton } from "@/components/ui/LoadingState";
import { useFlash } from "@/components/providers/FlashNotificationProvider";
import { Download, FileText, RefreshCw, ShoppingCart, Tag, Users } from "lucide-react";

function money(v) {
  return `₹${Number(v || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function B2bDashboardClient() {
  const flash = useFlash();
  const [tab, setTab] = useState("DEALERS");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(false);

  const [dealerForm, setDealerForm] = useState({ customerId: "", companyName: "", gstin: "", creditTermDays: "15", discountPercent: "5", status: "APPROVED" });
  const [ruleForm, setRuleForm] = useState({ scopeType: "PRODUCT", scopeValue: "", label: "", moq: "10", bulkDiscountPercent: "10" });

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/v1/b2b", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json?.success) throw new Error(json?.error?.message || "Failed to load B2B portal.");
      setData(json.data);
      if (json.data.customers?.[0]?.id) {
        const defaultCustomerId = json.data.customers[0].id;
        setDealerForm((p) => (p.customerId ? p : { ...p, customerId: defaultCustomerId }));
      }
      if (json.data.products?.[0]?.id) {
        const defaultProduct = json.data.products[0];
        setRuleForm((p) =>
          p.scopeValue ? p : { ...p, scopeValue: defaultProduct.id, label: defaultProduct.name }
        );
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function post(payload, msg) {
    setBusy(true);
    try {
      const res = await fetch("/api/v1/b2b", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) throw new Error(json?.error?.message || "Action failed.");
      flash.success(msg);
      await load();
    } catch (err) {
      flash.error(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (loading && !data) {
    return (
      <div className="space-y-4">
        <CardSkeleton count={4} />
        <TableSkeleton rows={4} columns={5} />
      </div>
    );
  }
  if (error && !data) return <ErrorState title="B2B Wholesale Unavailable" message={error} onRetry={load} />;

  const s = data?.stats || {};
  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-brand-200 bg-brand-50/60 px-4 py-3 text-xs text-ink">
        <strong>In-Store Pickup Only:</strong> Wholesale bulk orders enforce MOQ, server-side pricing, and branch stock checks. Home delivery and courier shipping are disabled.
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi label="Approved Dealers" value={s.approvedDealers ?? 0} />
        <Kpi label="Pending Approvals" value={s.pendingDealers ?? 0} />
        <Kpi label="Open Quotations" value={s.openQuotations ?? 0} />
        <Kpi label="Wholesale Order Volume" value={money(s.wholesaleOrderVolume)} />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-border bg-surface p-1.5">
          {[
            { id: "DEALERS", label: "Dealers", icon: Users },
            { id: "PRICING", label: "MOQ & Pricing", icon: Tag },
            { id: "QUOTATIONS", label: "Quotations", icon: FileText },
            { id: "ORDERS", label: "Bulk Orders", icon: ShoppingCart },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button key={t.id} type="button" onClick={() => setTab(t.id)} className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold ${tab === t.id ? "bg-brand-600 text-white" : "text-ink-muted hover:bg-surface-subtle"}`}>
                <Icon className="size-3.5" /> {t.label}
              </button>
            );
          })}
        </div>
        <button type="button" onClick={load} className="inline-flex items-center gap-1 rounded-xl border border-border bg-surface px-3 py-2 text-xs font-semibold hover:bg-surface-subtle"><RefreshCw className="size-3.5" /> Refresh</button>
      </div>

      {tab === "DEALERS" && (
        <div className="space-y-4 text-xs">
          <form onSubmit={(e) => { e.preventDefault(); post({ action: "UPSERT_DEALER", ...dealerForm, creditTermDays: Number(dealerForm.creditTermDays), discountPercent: Number(dealerForm.discountPercent), verified: dealerForm.status === "APPROVED" }, "Dealer account saved."); }} className="rounded-2xl border border-border bg-surface p-4 shadow-card grid gap-2 sm:grid-cols-3 lg:grid-cols-6 sm:items-end">
            <label className="block space-y-1">
              <span className="text-[11px] font-semibold text-ink-muted">Customer</span>
              <select aria-label="Customer" value={dealerForm.customerId} onChange={(e) => setDealerForm((p) => ({ ...p, customerId: e.target.value }))} className="w-full rounded-xl border border-border bg-porcelain px-3 py-2">
                {(data?.customers || []).map((c) => <option key={c.id} value={c.id}>{c.fullName}</option>)}
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] font-semibold text-ink-muted">Company Name</span>
              <input aria-label="Company Name" placeholder="Company Name" value={dealerForm.companyName} onChange={(e) => setDealerForm((p) => ({ ...p, companyName: e.target.value }))} className="w-full rounded-xl border border-border bg-porcelain px-3 py-2" />
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] font-semibold text-ink-muted">GSTIN</span>
              <input aria-label="GSTIN" placeholder="GSTIN (optional)" value={dealerForm.gstin} onChange={(e) => setDealerForm((p) => ({ ...p, gstin: e.target.value.toUpperCase() }))} className="w-full rounded-xl border border-border bg-porcelain px-3 py-2" />
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] font-semibold text-ink-muted">Extra Disc %</span>
              <input aria-label="Extra Discount Percent" type="number" placeholder="Extra Disc %" value={dealerForm.discountPercent} onChange={(e) => setDealerForm((p) => ({ ...p, discountPercent: e.target.value }))} className="w-full rounded-xl border border-border bg-porcelain px-3 py-2" />
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] font-semibold text-ink-muted">Status</span>
              <select aria-label="Dealer Status" value={dealerForm.status} onChange={(e) => setDealerForm((p) => ({ ...p, status: e.target.value }))} className="w-full rounded-xl border border-border bg-porcelain px-3 py-2">
                <option value="APPROVED">APPROVED</option>
                <option value="PENDING">PENDING</option>
                <option value="REJECTED">REJECTED</option>
                <option value="SUSPENDED">SUSPENDED</option>
              </select>
            </label>
            <button type="submit" disabled={busy} className="h-[38px] rounded-xl bg-brand-600 px-3 py-2 font-semibold text-white">Save Dealer</button>
          </form>
          <div className="overflow-x-auto rounded-2xl border border-border bg-surface shadow-card">
            <table className="w-full text-left">
              <thead className="border-b border-border bg-surface-subtle text-ink-muted"><tr><th className="px-4 py-2.5">Company / Contact</th><th className="px-4 py-2.5">GSTIN</th><th className="px-4 py-2.5">Discount / Terms</th><th className="px-4 py-2.5">Status</th></tr></thead>
              <tbody className="divide-y divide-border">
                {(data?.dealers || []).length === 0 ? (
                  <tr><td colSpan={4} className="px-4 py-8 text-center text-ink-muted">No wholesale dealers registered yet.</td></tr>
                ) : (data?.dealers || []).map((d) => (
                  <tr key={d.customerId}>
                    <td className="px-4 py-2.5"><div className="font-semibold">{d.companyName}</div><div className="text-[11px] text-ink-muted">{d.customerName} • {d.phone}</div></td>
                    <td className="px-4 py-2.5 font-mono text-[11px]">{d.gstin || "-"}</td>
                    <td className="px-4 py-2.5">{d.discountPercent}% • {d.creditTermDays}d</td>
                    <td className="px-4 py-2.5"><Badge tone={d.status === "APPROVED" ? "success" : d.status === "PENDING" ? "warning" : "danger"}>{d.status}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "PRICING" && (
        <div className="space-y-4 text-xs">
          <form onSubmit={(e) => { e.preventDefault(); post({ action: "SAVE_RULE", ...ruleForm, moq: Number(ruleForm.moq), bulkDiscountPercent: Number(ruleForm.bulkDiscountPercent) }, "Wholesale pricing rule saved."); }} className="rounded-2xl border border-border bg-surface p-4 shadow-card grid gap-2 sm:grid-cols-5 sm:items-end">
            <label className="block space-y-1">
              <span className="text-[11px] font-semibold text-ink-muted">Scope Type</span>
              <select aria-label="Scope Type" value={ruleForm.scopeType} onChange={(e) => setRuleForm((p) => ({ ...p, scopeType: e.target.value }))} className="w-full rounded-xl border border-border bg-porcelain px-3 py-2">
                <option value="PRODUCT">PRODUCT</option>
                <option value="BRAND">BRAND</option>
                <option value="CATEGORY">CATEGORY</option>
              </select>
            </label>
            {ruleForm.scopeType === "PRODUCT" ? (
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-ink-muted">Target Product</span>
                <select aria-label="Target Product" value={ruleForm.scopeValue} onChange={(e) => { const pr = data?.products?.find((x) => x.id === e.target.value); setRuleForm((p) => ({ ...p, scopeValue: e.target.value, label: pr?.name || e.target.value })); }} className="w-full rounded-xl border border-border bg-porcelain px-3 py-2">
                  {(data?.products || []).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </label>
            ) : (
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-ink-muted">Brand or Category</span>
                <input required aria-label="Brand or Category ID" placeholder="Brand or Category ID" value={ruleForm.scopeValue} onChange={(e) => setRuleForm((p) => ({ ...p, scopeValue: e.target.value, label: e.target.value }))} className="w-full rounded-xl border border-border bg-porcelain px-3 py-2" />
              </label>
            )}
            <label className="block space-y-1">
              <span className="text-[11px] font-semibold text-ink-muted">MOQ</span>
              <input required aria-label="Minimum Order Quantity" type="number" min="1" placeholder="MOQ" value={ruleForm.moq} onChange={(e) => setRuleForm((p) => ({ ...p, moq: e.target.value }))} className="w-full rounded-xl border border-border bg-porcelain px-3 py-2" />
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] font-semibold text-ink-muted">Bulk Disc %</span>
              <input required aria-label="Bulk Discount Percent" type="number" step="0.1" min="0" placeholder="Bulk Disc %" value={ruleForm.bulkDiscountPercent} onChange={(e) => setRuleForm((p) => ({ ...p, bulkDiscountPercent: e.target.value }))} className="w-full rounded-xl border border-border bg-porcelain px-3 py-2" />
            </label>
            <button type="submit" disabled={busy} className="h-[38px] rounded-xl bg-brand-600 px-3 py-2 font-semibold text-white">Save Rule</button>
          </form>
          <div className="overflow-x-auto rounded-2xl border border-border bg-surface shadow-card">
            <table className="w-full text-left">
              <thead className="border-b border-border bg-surface-subtle text-ink-muted"><tr><th className="px-4 py-2.5">Scope</th><th className="px-4 py-2.5">Target</th><th className="px-4 py-2.5">MOQ</th><th className="px-4 py-2.5">Bulk Discount</th></tr></thead>
              <tbody className="divide-y divide-border">
                {(data?.rules || []).length === 0 ? (
                  <tr><td colSpan={4} className="px-4 py-8 text-center text-ink-muted">No wholesale MOQ or pricing rules configured yet.</td></tr>
                ) : (data?.rules || []).map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-2.5"><Badge tone="info">{r.scopeType}</Badge></td>
                    <td className="px-4 py-2.5 font-medium">{r.label}</td>
                    <td className="px-4 py-2.5">{r.moq} units</td>
                    <td className="px-4 py-2.5 font-semibold text-success">{r.bulkDiscountPercent}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "QUOTATIONS" && (
        <div className="overflow-x-auto rounded-2xl border border-border bg-surface shadow-card text-xs">
          <table className="w-full text-left">
            <thead className="border-b border-border bg-surface-subtle text-ink-muted"><tr><th className="px-4 py-2.5">Quote #</th><th className="px-4 py-2.5">Dealer</th><th className="px-4 py-2.5">Total</th><th className="px-4 py-2.5">Status</th><th className="px-4 py-2.5">Actions</th></tr></thead>
            <tbody className="divide-y divide-border">
              {(data?.quotations || []).length === 0 ? (
                <tr><td colSpan={5} className="px-4 py-6 text-center text-ink-muted">No wholesale quotations yet.</td></tr>
              ) : (
                (data?.quotations || []).map((q) => (
                  <tr key={q.id}>
                    <td className="px-4 py-2.5 font-mono font-semibold">{q.code}</td>
                    <td className="px-4 py-2.5">{q.companyName} ({q.branchName})</td>
                    <td className="px-4 py-2.5 font-semibold">{money(q.grandTotal)}</td>
                    <td className="px-4 py-2.5"><Badge tone={q.status === "APPROVED" ? "success" : "warning"}>{q.status}</Badge></td>
                    <td className="px-4 py-2.5 flex gap-1.5">
                      {q.status === "REQUESTED" && (
                        <button type="button" onClick={() => post({ action: "UPDATE_QUOTATION_STATUS", id: q.id, status: "APPROVED" }, "Quotation approved.")} className="rounded bg-success px-2 py-0.5 text-white font-semibold">Approve</button>
                      )}
                      <a href={`/api/v1/b2b/quotations/${q.id}/pdf`} className="inline-flex items-center gap-1 rounded border border-border px-2 py-0.5 font-semibold hover:bg-surface-subtle"><Download className="size-3" /> PDF</a>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {tab === "ORDERS" && (
        <div className="overflow-x-auto rounded-2xl border border-border bg-surface shadow-card text-xs">
          <table className="w-full text-left">
            <thead className="border-b border-border bg-surface-subtle text-ink-muted"><tr><th className="px-4 py-2.5">Order #</th><th className="px-4 py-2.5">Dealer / Branch</th><th className="px-4 py-2.5">Total</th><th className="px-4 py-2.5">Status</th><th className="px-4 py-2.5">Actions</th></tr></thead>
            <tbody className="divide-y divide-border">
              {(data?.orders || []).length === 0 ? (
                <tr><td colSpan={5} className="px-4 py-6 text-center text-ink-muted">No bulk orders yet.</td></tr>
              ) : (
                (data?.orders || []).map((o) => (
                  <tr key={o.id}>
                    <td className="px-4 py-2.5 font-mono font-semibold">{o.code}</td>
                    <td className="px-4 py-2.5">{o.companyName} ({o.branchName})</td>
                    <td className="px-4 py-2.5 font-semibold">{money(o.grandTotal)}</td>
                    <td className="px-4 py-2.5"><Badge tone={o.status === "APPROVED" ? "success" : "warning"}>{o.status}</Badge></td>
                    <td className="px-4 py-2.5 flex gap-1.5">
                      {o.status === "PENDING_APPROVAL" && (
                        <>
                          <button type="button" onClick={() => post({ action: "UPDATE_ORDER_STATUS", id: o.id, status: "APPROVED" }, "Bulk order approved for pickup.")} className="rounded bg-success px-2 py-0.5 text-white font-semibold">Approve</button>
                          <button type="button" onClick={() => post({ action: "UPDATE_ORDER_STATUS", id: o.id, status: "CANCELLED" }, "Order cancelled.")} className="rounded border border-border px-2 py-0.5 text-danger">Cancel</button>
                        </>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function Kpi({ label, value }) {
  return (
    <div className="rounded-2xl border border-border bg-surface p-4 shadow-card">
      <div className="text-[11px] font-medium uppercase tracking-wide text-ink-muted">{label}</div>
      <div className="mt-1 font-display text-2xl font-bold text-ink">{value}</div>
    </div>
  );
}
