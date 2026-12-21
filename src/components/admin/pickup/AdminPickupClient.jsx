"use client";

import { useCallback, useEffect, useState } from "react";
import { ErrorState } from "@/components/ui/EmptyState";
import { CardSkeleton, TableSkeleton } from "@/components/ui/LoadingState";
import { AdminKpiCard, AdminPageFrame, AdminTableShell } from "@/components/admin/AdminSharedUi";
import { useFlash } from "@/components/providers/FlashNotificationProvider";
import { Save, ShieldCheck } from "lucide-react";

export function AdminPickupClient() {
  const flash = useFlash();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [data, setData] = useState(null);
  const [policy, setPolicy] = useState(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/v1/admin/pickup", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json?.success) throw new Error(json?.error?.message || "Failed to load pickup monitor.");
      setData(json.data);
      setPolicy(json.data.policy);
    } catch (err) {
      setError(err.message || "Failed to load pickup monitor.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function savePolicy(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/v1/admin/pickup", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(policy),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) throw new Error(json?.error?.message || "Failed to save policy.");
      flash.success("Platform pickup reservation policy updated.");
      await load();
    } catch (err) {
      flash.error(err.message);
    } finally {
      setSaving(false);
    }
  }

  if (loading && !data) {
    return (
      <AdminPageFrame>
        <CardSkeleton count={4} />
        <TableSkeleton rows={4} columns={4} />
      </AdminPageFrame>
    );
  }

  if (error && !data) {
    return <ErrorState title="Pickup Monitor Error" message={error} onRetry={load} />;
  }

  const t = data?.totals || {};

  return (
    <AdminPageFrame>
      <div className="flex items-center gap-2 rounded-card border border-brand-200 bg-brand-50/70 px-4 py-3 text-xs">
        <ShieldCheck className="size-4 text-primary shrink-0" />
        <span>Home delivery, courier shipping, AWB, and delivery partners are permanently disabled by platform policy. Store pickup only.</span>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <AdminKpiCard label="Total Reservations" value={t.totalReservations ?? 0} helper="Platform-wide holds" />
        <AdminKpiCard label="Active Holds" value={t.active ?? 0} helper="Pending / Confirmed / Ready" />
        <AdminKpiCard label="Completed in POS" value={t.completed ?? 0} helper="Converted to physical sales" />
        <AdminKpiCard label="Expired / Cancelled" value={(t.expired ?? 0) + (t.cancelled ?? 0)} helper={`${t.expired ?? 0} expired • ${t.cancelled ?? 0} cancelled`} />
      </div>

      {policy && (
        <form onSubmit={savePolicy} className="rounded-card border border-border bg-surface p-5 shadow-card space-y-4 text-xs">
          <div className="font-display text-sm font-bold text-ink">Global Reservation Policy</div>
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="inline-flex items-center gap-2 sm:col-span-3 font-semibold">
              <input type="checkbox" checked={Boolean(policy.enabled)} onChange={(e) => setPolicy((p) => ({ ...p, enabled: e.target.checked }))} />
              Enable Store Pickup Reservations across platform
            </label>
            <label>
              Default Duration (hours)
              <input type="number" min="1" max="168" value={policy.defaultDurationHours} onChange={(e) => setPolicy((p) => ({ ...p, defaultDurationHours: Number(e.target.value) }))} className="mt-1 w-full rounded-control border border-border bg-porcelain px-3 py-2" />
            </label>
            <label>
              Max Duration Cap (hours)
              <input type="number" min="1" max="168" value={policy.maxDurationHours} onChange={(e) => setPolicy((p) => ({ ...p, maxDurationHours: Number(e.target.value) }))} className="mt-1 w-full rounded-control border border-border bg-porcelain px-3 py-2" />
            </label>
            <label>
              Max Active / Customer
              <input type="number" min="1" max="20" value={policy.maxActivePerCustomer} onChange={(e) => setPolicy((p) => ({ ...p, maxActivePerCustomer: Number(e.target.value) }))} className="mt-1 w-full rounded-control border border-border bg-porcelain px-3 py-2" />
            </label>
          </div>
          <button type="submit" disabled={saving} className="inline-flex items-center gap-1.5 rounded-control bg-primary px-4 py-2 font-semibold text-on-primary">
            <Save className="size-3.5" /> {saving ? "Saving..." : "Save Policy"}
          </button>
        </form>
      )}

      <AdminTableShell title="Business-Wise Reservation Usage">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-border bg-surface-subtle text-ink-muted">
            <tr>
              <th className="px-4 py-2.5">Business</th>
              <th className="px-4 py-2.5">Total</th>
              <th className="px-4 py-2.5">Active</th>
              <th className="px-4 py-2.5">Completed</th>
              <th className="px-4 py-2.5">Cancelled / Expired</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {(data?.businesses || []).length === 0 ? (
              <tr><td colSpan={5} className="px-4 py-6 text-center text-ink-muted">No reservations yet.</td></tr>
            ) : (
              (data?.businesses || []).map((b) => (
                <tr key={b.businessId}>
                  <td className="px-4 py-2.5 font-semibold">{b.businessName}</td>
                  <td className="px-4 py-2.5">{b.total}</td>
                  <td className="px-4 py-2.5">{b.active}</td>
                  <td className="px-4 py-2.5">{b.completed}</td>
                  <td className="px-4 py-2.5">{b.cancelledOrExpired}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </AdminTableShell>
    </AdminPageFrame>
  );
}
