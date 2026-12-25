"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { EmptyState, ErrorState } from "@/components/ui/EmptyState";
import { CardSkeleton, ChartSkeleton } from "@/components/ui/LoadingState";
import { CategoryDonutChart, ChartCard, MultiSeriesBarChart } from "@/components/ui/Charts";
import { AdminKpiCard, AdminPageFrame, AdminTableShell, exportCsvFile, formatDateShort, formatMoney } from "@/components/admin/AdminSharedUi";
import { fetchJsonWithTimeout, isAbortError, useLatestRequest } from "@/lib/utils/asyncRequest";
import { Activity, BarChart3, CalendarClock, Download, Gauge, MapPin, RefreshCw, TrendingDown } from "lucide-react";

const LeafletGeoMap = dynamic(() => import("./LeafletGeoMap"), { ssr: false, loading: () => <ChartSkeleton /> });

function useIntelData(query) {
  const { beginRequest, isCurrent } = useLatestRequest();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    const { requestId, signal } = beginRequest();
    setLoading(true); setError("");
    try {
      const { res, json } = await fetchJsonWithTimeout(`/api/v1/admin/intelligence?${query}`, { signal });
      if (!isCurrent(requestId)) return;
      if (!res.ok || !json?.success) throw new Error(json?.error?.message || "Unable to load analytics.");
      setData(json.data);
    } catch (err) { if (isAbortError(err) || !isCurrent(requestId)) return; setError(err.message); } finally { if (isCurrent(requestId)) setLoading(false); }
  }, [beginRequest, isCurrent, query]);
  useEffect(() => { load(); }, [load]);
  return { data, loading, error, load };
}

export function AdminBusinessAnalyticsClient() {
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const q = new URLSearchParams({ module: "BUSINESS", ...(fromDate ? { fromDate } : {}), ...(toDate ? { toDate } : {}) }).toString();
  const { data, loading, error, load } = useIntelData(q);
  if (loading && !data) return <AdminPageFrame><CardSkeleton count={4} /><ChartSkeleton /></AdminPageFrame>;
  if (error && !data) return <ErrorState title="Business Analytics Failed" message={error} onRetry={load} />;
  const s = data?.summary || {};
  const trend = (data?.growthTrend || []).map((t) => ({ label: t.period, businesses: t.businesses, branches: t.branches }));

  return (
    <AdminPageFrame>
      <div className="flex flex-wrap items-center justify-end gap-2 rounded-card border border-border bg-surface p-4 shadow-card text-xs">
        <input aria-label="Start date" type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="rounded-control border border-border bg-porcelain px-2.5 py-1.5" />
        <input aria-label="End date" type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="rounded-control border border-border bg-porcelain px-2.5 py-1.5" />
        <button type="button" onClick={load} className="inline-flex items-center gap-1 rounded-control border border-border bg-surface-muted px-3 py-1.5 font-semibold"><RefreshCw className="size-3.5" /> Refresh</button>
        <button type="button" onClick={() => exportCsvFile("business-analytics.csv", ["Period", "Businesses", "Branches"], trend.map((t) => [t.label, t.businesses, t.branches]))} className="inline-flex items-center gap-1 rounded-control bg-primary px-3 py-1.5 font-semibold text-on-primary"><Download className="size-3.5" /> CSV</button>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <AdminKpiCard label="Businesses" value={s.total || 0} icon={BarChart3} tone="primary" />
        <AdminKpiCard label="Active" value={s.active || 0} tone="success" />
        <AdminKpiCard label="Suspended" value={s.suspended || 0} tone="danger" />
        <AdminKpiCard label="Inactive" value={s.inactive || 0} />
        <AdminKpiCard label="Branches Added" value={s.branchesAdded || 0} tone="primary" />
      </div>
      <div className="grid gap-5 lg:grid-cols-12">
        <ChartCard title="Business & Branch Growth" empty={trend.length === 0} className="lg:col-span-7">
          <MultiSeriesBarChart data={trend} series={[{ key: "businesses", label: "Businesses", color: "#236B50" }, { key: "branches", label: "Branches", color: "#E5A64B" }]} />
        </ChartCard>
        <ChartCard title="Businesses by Category" empty={(data?.byCategory || []).length === 0} className="lg:col-span-5">
          <CategoryDonutChart data={data?.byCategory || []} />
        </ChartCard>
      </div>
    </AdminPageFrame>
  );
}

export function AdminUsageAnalyticsClient() {
  const [planCode, setPlanCode] = useState("ALL");
  const { data, loading, error, load } = useIntelData(`module=USAGE&planCode=${planCode}`);
  if (loading && !data) return <AdminPageFrame><CardSkeleton count={4} /></AdminPageFrame>;
  if (error && !data) return <ErrorState title="Usage Analytics Failed" message={error} onRetry={load} />;
  const s = data?.summary || {};
  return (
    <AdminPageFrame>
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-card border border-border bg-surface p-4 shadow-card text-xs">
        <select value={planCode} onChange={(e) => setPlanCode(e.target.value)} className="rounded-control border border-border bg-porcelain px-3 py-1.5">
          <option value="ALL">All Plans</option>
          {(data?.plans || []).map((p) => <option key={p.code} value={p.code}>{p.name}</option>)}
        </select>
        <button type="button" onClick={load} className="inline-flex items-center gap-1 rounded-control border border-border bg-surface-muted px-3 py-1.5 font-semibold"><RefreshCw className="size-3.5" /> Refresh</button>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <AdminKpiCard label="Businesses" value={s.businesses || 0} icon={Gauge} tone="primary" />
        <AdminKpiCard label="Registered Users" value={s.users || 0} />
        <AdminKpiCard label="Total Branches" value={s.branches || 0} />
        <AdminKpiCard label="Active Products" value={s.activeProducts || 0} />
        <AdminKpiCard label="Inventory Records" value={s.inventoryRecords || 0} />
        <AdminKpiCard label="Total Stock Units" value={s.inventoryUnits || 0} />
        <AdminKpiCard label="API Requests Tracked" value={s.apiCallsTracked || 0} />
      </div>
    </AdminPageFrame>
  );
}

export function AdminChurnAnalyticsClient() {
  const { data, loading, error, load } = useIntelData("module=CHURN");
  if (loading && !data) return <AdminPageFrame><CardSkeleton count={3} /><ChartSkeleton /></AdminPageFrame>;
  if (error && !data) return <ErrorState title="Churn Analytics Failed" message={error} onRetry={load} />;
  const s = data?.summary || {};
  const trend = (data?.trend || []).map((t) => ({ label: t.period, cancelled: t.cancelled, expired: t.expired }));
  return (
    <AdminPageFrame>
      <div className="rounded-control border border-amber/40 bg-warning-50 px-4 py-2.5 text-xs text-warning-700">{data?.disclaimer}</div>
      <div className="grid gap-4 sm:grid-cols-3">
        <AdminKpiCard label="Actual Cancellations" value={s.actualCancelledCount || 0} icon={TrendingDown} tone="danger" />
        <AdminKpiCard label="Actual Expirations" value={s.actualExpiredCount || 0} tone="warning" />
        <AdminKpiCard label="Rule-Based Risk Signals" value={s.ruleBasedAtRiskCount || 0} subtitle="Inactivity ≥30d or ≤7d to expiry" />
      </div>
      <ChartCard title="Historical Cancellations & Expirations" empty={trend.length === 0}>
        <MultiSeriesBarChart data={trend} series={[{ key: "cancelled", label: "Cancelled", color: "#B96B4D" }, { key: "expired", label: "Expired", color: "#E5A64B" }]} />
      </ChartCard>
      <h3 className="font-display text-sm font-bold">Transparent Rule-Based Risk Indicators</h3>
      <AdminTableShell>
        <table className="w-full text-left text-xs">
          <thead className="border-b border-border bg-surface-muted/70 text-[11px] font-semibold uppercase text-ink-muted">
            <tr><th className="px-3 py-3">Business</th><th className="px-3 py-3">Plan</th><th className="px-3 py-3">Risk Signals</th></tr>
          </thead>
          <tbody className="divide-y divide-border">
            {(data?.riskIndicators || []).length === 0 ? <tr><td colSpan={3} className="px-4 py-6 text-center text-ink-muted">No active businesses meet risk thresholds.</td></tr> : data.riskIndicators.map((r) => (
              <tr key={r.businessId}><td className="px-3 py-2.5 font-semibold">{r.businessName}</td><td className="px-3 py-2.5"><Badge tone="brand">{r.planCode}</Badge></td><td className="px-3 py-2.5"><Badge tone="amber">{r.reasons.join(", ")}</Badge></td></tr>
            ))}
          </tbody>
        </table>
      </AdminTableShell>
    </AdminPageFrame>
  );
}

export function AdminRenewalForecastClient() {
  const [days, setDays] = useState("90");
  const { data, loading, error, load } = useIntelData(`module=RENEWALS&days=${days}`);
  if (loading && !data) return <AdminPageFrame><CardSkeleton count={3} /></AdminPageFrame>;
  if (error && !data) return <ErrorState title="Forecast Load Failed" message={error} onRetry={load} />;
  const s = data?.summary || {};
  return (
    <AdminPageFrame>
      <div className="rounded-control border border-brand-200 bg-brand-50/70 px-4 py-2.5 text-xs text-ink">{data?.disclaimer}</div>
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-card border border-border bg-surface p-4 shadow-card text-xs">
        <div className="flex gap-1.5">{["30", "60", "90", "180", "365"].map((d) => <button key={d} type="button" onClick={() => setDays(d)} className={`rounded-control px-3 py-1.5 font-semibold ${days === d ? "bg-primary text-on-primary" : "bg-surface-muted text-ink-muted"}`}>{d}d</button>)}</div>
        <button type="button" onClick={() => exportCsvFile("renewal-forecast.csv", ["Business", "Plan", "Cycle", "Ends At", "Forecasted Amount"], (data?.upcoming || []).map((u) => [u.businessName, u.planName, u.billingCycle, u.endsAt, u.expectedAmount]))} className="inline-flex items-center gap-1 rounded-control bg-primary px-3 py-1.5 font-semibold text-on-primary"><Download className="size-3.5" /> Export Forecast</button>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <AdminKpiCard label="Forecasted Renewal Revenue" value={formatMoney(s.forecastedRevenue)} subtitle={`Next ${days} days (estimated)`} icon={CalendarClock} tone="primary" />
        <AdminKpiCard label="Upcoming Renewals" value={s.upcomingCount || 0} tone="success" />
        <AdminKpiCard label="Expired Subscriptions" value={s.expiredCount || 0} tone="danger" />
      </div>
      <AdminTableShell>
        <table className="w-full text-left text-xs">
          <thead className="border-b border-border bg-surface-muted/70 text-[11px] font-semibold uppercase text-ink-muted">
            <tr><th className="px-3 py-3">Business</th><th className="px-3 py-3">Plan / Cycle</th><th className="px-3 py-3">Renewal Date</th><th className="px-3 py-3">Expected Amount</th></tr>
          </thead>
          <tbody className="divide-y divide-border">
            {(data?.upcoming || []).length === 0 ? <tr><td colSpan={4} className="px-4 py-6 text-center text-ink-muted">No upcoming renewals within {days} days.</td></tr> : data.upcoming.map((u) => (
              <tr key={u.id}><td className="px-3 py-2.5 font-semibold">{u.businessName}</td><td className="px-3 py-2.5">{u.planName} ({u.billingCycle})</td><td className="px-3 py-2.5 text-ink-muted">{formatDateShort(u.endsAt)}</td><td className="px-3 py-2.5 font-mono font-bold">{formatMoney(u.expectedAmount)}</td></tr>
            ))}
          </tbody>
        </table>
      </AdminTableShell>
    </AdminPageFrame>
  );
}

export function AdminGeoAnalyticsClient() {
  const [category, setCategory] = useState("ALL");
  const [status, setStatus] = useState("ALL");
  const { data, loading, error, load } = useIntelData(`module=GEO&category=${encodeURIComponent(category)}&status=${status}`);
  if (loading && !data) return <AdminPageFrame><CardSkeleton count={4} /><ChartSkeleton /></AdminPageFrame>;
  if (error && !data) return <ErrorState title="Geographic Analytics Failed" message={error} onRetry={load} />;
  const s = data?.summary || {};
  return (
    <AdminPageFrame>
      <div className="flex flex-wrap gap-2 rounded-card border border-border bg-surface p-4 shadow-card text-xs">
        <select value={category} onChange={(e) => setCategory(e.target.value)} className="rounded-control border border-border bg-porcelain px-3 py-1.5">
          <option value="ALL">All Categories</option>
          {(data?.categories || []).map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <select value={status} onChange={(e) => setStatus(e.target.value)} className="rounded-control border border-border bg-porcelain px-3 py-1.5">
          <option value="ALL">All Statuses</option><option value="ACTIVE">Active</option><option value="SUSPENDED">Suspended</option><option value="PENDING">Pending</option>
        </select>
        <button type="button" onClick={load} className="inline-flex items-center gap-1 rounded-control border border-border bg-surface-muted px-3 py-1.5 font-semibold"><RefreshCw className="size-3.5" /> Refresh</button>
      </div>
      <div className="grid gap-4 sm:grid-cols-4">
        <AdminKpiCard label="Businesses" value={s.totalBusinesses || 0} icon={MapPin} tone="primary" />
        <AdminKpiCard label="Mapped Branch Pins" value={s.mappedBranches || 0} tone="success" />
        <AdminKpiCard label="Cities" value={s.uniqueCities || 0} />
        <AdminKpiCard label="States" value={s.uniqueStates || 0} />
      </div>
      <LeafletGeoMap pins={data?.pins || []} />
      <div className="grid gap-5 lg:grid-cols-2">
        <ChartCard title="Businesses by State" empty={(data?.byState || []).length === 0}>
          <CategoryDonutChart data={data?.byState || []} />
        </ChartCard>
        <AdminTableShell>
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border bg-surface-muted/70 text-[11px] font-semibold uppercase text-ink-muted">
              <tr><th className="px-3 py-3">City / State</th><th className="px-3 py-3 text-right">Businesses</th></tr>
            </thead>
            <tbody className="divide-y divide-border">
              {(data?.byCity || []).map((c) => <tr key={c.location}><td className="px-3 py-2.5">{c.location}</td><td className="px-3 py-2.5 text-right font-bold">{c.count}</td></tr>)}
            </tbody>
          </table>
        </AdminTableShell>
      </div>
    </AdminPageFrame>
  );
}

export function AdminActivityInsightsClient() {
  const { data, loading, error, load } = useIntelData("module=ACTIVITY");
  if (loading && !data) return <AdminPageFrame><CardSkeleton count={4} /><ChartSkeleton /></AdminPageFrame>;
  if (error && !data) return <ErrorState title="Activity Insights Failed" message={error} onRetry={load} />;
  const s = data?.summary || {};
  return (
    <AdminPageFrame>
      <div className="grid gap-4 sm:grid-cols-4">
        <AdminKpiCard label="Total Users" value={s.totalUsers || 0} icon={Activity} tone="primary" />
        <AdminKpiCard label="Users With Logins" value={s.usersWithLogins || 0} tone="success" />
        <AdminKpiCard label="Audit Events" value={s.auditEventsTracked || 0} />
        <AdminKpiCard label="API Calls Tracked" value={s.apiRequestsTracked || 0} />
      </div>
      <div className="grid gap-5 lg:grid-cols-12">
        <ChartCard title="Daily Login Activity" empty={(data?.loginTrend || []).length === 0} className="lg:col-span-7">
          <MultiSeriesBarChart data={data?.loginTrend || []} series={[{ key: "logins", label: "Logins", color: "#236B50" }]} />
        </ChartCard>
        <ChartCard title="Most Active Modules (Audit)" empty={(data?.topModules || []).length === 0} className="lg:col-span-5">
          <CategoryDonutChart data={data?.topModules || []} />
        </ChartCard>
      </div>
    </AdminPageFrame>
  );
}
