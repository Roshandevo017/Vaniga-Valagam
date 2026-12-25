"use client";

import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { ErrorState } from "@/components/ui/EmptyState";
import { CardSkeleton, ChartSkeleton } from "@/components/ui/LoadingState";
import { CategoryDonutChart, ChartCard, MultiSeriesBarChart } from "@/components/ui/Charts";
import { AdminKpiCard, AdminPageFrame, AdminTableShell, formatMoney } from "@/components/admin/AdminSharedUi";
import { fetchJsonWithTimeout, isAbortError, useLatestRequest } from "@/lib/utils/asyncRequest";
import { AlertCircle, CreditCard, IndianRupee, RefreshCw, TrendingUp } from "lucide-react";

export function AdminRevenueClient() {
  const { beginRequest, isCurrent } = useLatestRequest();
  const [data, setData] = useState(null);
  const [granularity, setGranularity] = useState("monthly");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const { requestId, signal } = beginRequest();
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ granularity });
      if (fromDate) params.set("fromDate", fromDate);
      if (toDate) params.set("toDate", toDate);
      const { res, json } = await fetchJsonWithTimeout(`/api/v1/admin/revenue?${params}`, { signal });
      if (!isCurrent(requestId)) return;
      if (!res.ok || !json?.success) throw new Error(json?.error?.message || "Failed to load revenue analytics.");
      setData(json.data);
    } catch (err) {
      if (isAbortError(err) || !isCurrent(requestId)) return;
      setError(err.message || "Failed to load revenue analytics.");
    } finally {
      if (isCurrent(requestId)) setLoading(false);
    }
  }, [beginRequest, isCurrent, granularity, fromDate, toDate]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading && !data) {
    return (
      <AdminPageFrame>
        <CardSkeleton count={4} />
        <ChartSkeleton />
      </AdminPageFrame>
    );
  }
  if (error && !data) return <ErrorState title="Revenue Load Failed" message={error} onRetry={load} />;

  const s = data?.summary || {};
  const trends = (data?.trends || []).map((t) => ({
    label: t.period,
    collected: t.collectedRevenue,
    pending: t.pendingAmount,
    failed: t.failedAmount,
  }));
  const planPie = (data?.revenueByPlan || []).map((p) => ({
    name: p.planName,
    value: p.revenue,
  }));

  return (
    <AdminPageFrame>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <AdminKpiCard label="Total SaaS Revenue" value={formatMoney(s.totalSaasRevenue, s.currency)} subtitle="Verified non-mock payments" tone="primary" icon={IndianRupee} />
        <AdminKpiCard label="Collected Net Revenue" value={formatMoney(s.collectedRevenue, s.currency)} subtitle={`Refunded: ${formatMoney(s.refundedTotal, s.currency)}`} tone="success" icon={TrendingUp} />
        <AdminKpiCard label="Pending Payments" value={formatMoney(s.pendingPayments, s.currency)} subtitle={`${s.pendingCount || 0} pending txns`} tone="warning" icon={CreditCard} />
        <AdminKpiCard label="Active Subs / Failed" value={`${s.activeSubscriptions || 0} / ${s.failedCount || 0}`} subtitle={`Failed: ${formatMoney(s.failedPaymentsAmount, s.currency)}`} tone={s.failedCount > 0 ? "danger" : "default"} icon={AlertCircle} />
      </div>

      {s.simulatedCount > 0 ? (
        <div className="rounded-control border border-amber/40 bg-warning-50 px-4 py-2.5 text-xs text-warning-700">
          {s.simulatedCount} sandbox/mock payment(s) totaling {formatMoney(s.simulatedAmount, s.currency)} are excluded from real SaaS revenue totals.
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-border bg-surface p-4 shadow-card">
        <div className="flex flex-wrap gap-1.5">
          {["monthly", "quarterly", "yearly"].map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setGranularity(g)}
              className={`rounded-control px-3 py-1.5 text-xs font-semibold capitalize ${
                granularity === g ? "bg-primary text-on-primary" : "bg-surface-muted text-ink-muted hover:text-ink"
              }`}
            >
              {g}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <input aria-label="Start date" type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="rounded-control border border-border bg-porcelain px-2.5 py-1.5 text-ink" />
          <span className="text-ink-muted">to</span>
          <input aria-label="End date" type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="rounded-control border border-border bg-porcelain px-2.5 py-1.5 text-ink" />
          <button type="button" onClick={load} className="inline-flex items-center gap-1 rounded-control border border-border bg-surface-muted px-3 py-1.5 font-semibold text-ink">
            <RefreshCw className="size-3.5" /> Refresh
          </button>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        <ChartCard title="Revenue Trends" subtitle={`${granularity} breakdown from verified billing records`} empty={trends.length === 0} className="lg:col-span-8">
          <MultiSeriesBarChart
            data={trends}
            series={[
              { key: "collected", label: "Collected", color: "#236B50" },
              { key: "pending", label: "Pending", color: "#E5A64B" },
              { key: "failed", label: "Failed", color: "#B96B4D" },
            ]}
            valueFormatter={(v) => formatMoney(v, s.currency)}
          />
        </ChartCard>
        <ChartCard title="Revenue by Plan" subtitle="Verified SaaS plan share" empty={planPie.every((x) => x.value === 0)} className="lg:col-span-4">
          <CategoryDonutChart data={planPie} valueFormatter={(v) => formatMoney(v, s.currency)} />
        </ChartCard>
      </div>

      <AdminTableShell>
        <table className="w-full text-left text-xs">
          <thead className="border-b border-border bg-surface-muted/70 text-[11px] font-semibold uppercase text-ink-muted">
            <tr>
              <th className="px-4 py-3">Plan</th>
              <th className="px-4 py-3">Verified Revenue</th>
              <th className="px-4 py-3">Paid Count</th>
              <th className="px-4 py-3">Pending Amount</th>
              <th className="px-4 py-3">Failed Count</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {(data?.revenueByPlan || []).map((p) => (
              <tr key={p.planCode} className="hover:bg-surface-muted/30">
                <td className="px-4 py-3 font-semibold text-ink"><Badge tone="brand">{p.planName}</Badge></td>
                <td className="px-4 py-3 font-mono font-semibold text-ink">{formatMoney(p.revenue, s.currency)}</td>
                <td className="px-4 py-3 text-ink-muted">{p.verifiedCount}</td>
                <td className="px-4 py-3 font-mono text-ink-muted">{formatMoney(p.pendingAmount, s.currency)}</td>
                <td className="px-4 py-3 text-ink-muted">{p.failedCount}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </AdminTableShell>
    </AdminPageFrame>
  );
}
