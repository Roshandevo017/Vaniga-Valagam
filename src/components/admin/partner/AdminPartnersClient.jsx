"use client";

import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { ErrorState } from "@/components/ui/EmptyState";
import { CardSkeleton, TableSkeleton } from "@/components/ui/LoadingState";
import { AdminKpiCard, AdminPageFrame, AdminTableShell, formatMoney } from "@/components/admin/AdminSharedUi";
import { useFlash } from "@/components/providers/FlashNotificationProvider";
import { RefreshCw, Save } from "lucide-react";

export function AdminPartnersClient() {
  const flash = useFlash();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [data, setData] = useState(null);
  const [policy, setPolicy] = useState(null);
  const [payRefMap, setPayRefMap] = useState({});
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/v1/admin/partners", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json?.success) throw new Error(json?.error?.message || "Failed to load partners.");
      setData(json.data);
      setPolicy(json.data.policy);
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
      const res = await fetch("/api/v1/admin/partners", {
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
      <AdminPageFrame>
        <CardSkeleton count={4} />
        <TableSkeleton rows={4} columns={5} />
      </AdminPageFrame>
    );
  }
  if (error && !data) return <ErrorState title="Partners Error" message={error} onRetry={load} />;

  const t = data?.totals || {};
  return (
    <AdminPageFrame>
      <div className="flex justify-end">
        <button type="button" disabled={busy} onClick={() => post({ action: "SYNC_COMMISSIONS" }, "Synced commissions from verified subscription payments.")} className="inline-flex items-center gap-1.5 rounded-control bg-primary px-3.5 py-2 text-xs font-semibold text-on-primary">
          <RefreshCw className="size-3.5" /> Sync Commissions from Verified Payments
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <AdminKpiCard label="Total Partners" value={t.totalPartners ?? 0} helper={`${t.approvedPartners ?? 0} approved • ${t.pendingPartners ?? 0} pending`} />
        <AdminKpiCard label="Total Referrals" value={t.totalReferrals ?? 0} />
        <AdminKpiCard label="Pending Commissions" value={formatMoney(t.pendingCommissions)} />
        <AdminKpiCard label="Pending Payouts" value={formatMoney(t.pendingPayouts)} />
      </div>

      {policy && (
        <form onSubmit={(e) => { e.preventDefault(); post({ action: "UPDATE_POLICY", ...policy }, "Partner commission policy saved."); }} className="rounded-card border border-border bg-surface p-5 shadow-card grid gap-3 sm:grid-cols-4 text-xs">
          <select value={policy.commissionType} onChange={(e) => setPolicy((p) => ({ ...p, commissionType: e.target.value }))} className="rounded-control border border-border bg-porcelain px-3 py-2">
            <option value="PERCENTAGE">Percentage (%)</option>
            <option value="FIXED">Fixed (INR)</option>
          </select>
          <input type="number" step="0.5" value={policy.commissionValue} onChange={(e) => setPolicy((p) => ({ ...p, commissionValue: Number(e.target.value) }))} className="rounded-control border border-border bg-porcelain px-3 py-2" placeholder="Value" />
          <select value={policy.commissionMode} onChange={(e) => setPolicy((p) => ({ ...p, commissionMode: e.target.value }))} className="rounded-control border border-border bg-porcelain px-3 py-2">
            <option value="RECURRING">Recurring</option>
            <option value="ONE_TIME">One-Time</option>
          </select>
          <button type="submit" disabled={busy} className="inline-flex items-center justify-center gap-1 rounded-control bg-primary px-3 py-2 font-semibold text-on-primary"><Save className="size-3.5" /> Save Policy</button>
        </form>
      )}

      <AdminTableShell title="Partners & Resellers">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-border bg-surface-subtle text-ink-muted"><tr><th className="px-4 py-2.5">Partner</th><th className="px-4 py-2.5">Code</th><th className="px-4 py-2.5">Status</th><th className="px-4 py-2.5">Actions</th></tr></thead>
          <tbody className="divide-y divide-border">
            {(data?.partners || []).map((p) => (
              <tr key={p.id}>
                <td className="px-4 py-2.5"><div className="font-semibold">{p.displayName}</div><div className="text-[11px] text-ink-muted">{p.email} • {p.accountType}</div></td>
                <td className="px-4 py-2.5 font-mono">{p.referralCode}</td>
                <td className="px-4 py-2.5"><Badge tone={p.status === "APPROVED" ? "success" : p.status === "PENDING" ? "warning" : "danger"}>{p.status}</Badge></td>
                <td className="px-4 py-2.5 flex gap-1.5">
                  {p.status !== "APPROVED" && <button type="button" onClick={() => post({ action: "SET_PARTNER_STATUS", partnerId: p.id, status: "APPROVED" }, "Partner approved.")} className="rounded bg-success px-2 py-0.5 text-white font-semibold">Approve</button>}
                  {p.status === "APPROVED" && <button type="button" onClick={() => post({ action: "SET_PARTNER_STATUS", partnerId: p.id, status: "SUSPENDED" }, "Partner suspended.")} className="rounded border border-border px-2 py-0.5 text-danger">Suspend</button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </AdminTableShell>

      <AdminTableShell title="Payout Requests (Requires Real Payment Reference)">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-border bg-surface-subtle text-ink-muted"><tr><th className="px-4 py-2.5">Partner</th><th className="px-4 py-2.5">Amount</th><th className="px-4 py-2.5">Status</th><th className="px-4 py-2.5">Action</th></tr></thead>
          <tbody className="divide-y divide-border">
            {(data?.payouts || []).map((po) => (
              <tr key={po.id}>
                <td className="px-4 py-2.5 font-medium">{po.partnerName}</td>
                <td className="px-4 py-2.5 font-semibold">{formatMoney(po.amount)}</td>
                <td className="px-4 py-2.5"><Badge tone={po.status === "PAID" ? "success" : "warning"}>{po.status}</Badge></td>
                <td className="px-4 py-2.5 flex gap-1.5 items-center">
                  {po.status === "PENDING" && (
                    <>
                      <input placeholder="Bank/UPI Ref #" value={payRefMap[po.id] || ""} onChange={(e) => setPayRefMap((m) => ({ ...m, [po.id]: e.target.value }))} className="rounded border border-border px-2 py-1 w-36" />
                      <button type="button" onClick={() => post({ action: "DECIDE_PAYOUT", id: po.id, status: "PAID", paymentReference: payRefMap[po.id] || "" }, "Payout marked PAID with reference.")} className="rounded bg-success px-2.5 py-1 text-white font-semibold">Mark Paid</button>
                    </>
                  )}
                  {po.paymentReference && <span className="font-mono text-[11px] text-ink-muted">Ref: {po.paymentReference}</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </AdminTableShell>
    </AdminPageFrame>
  );
}
