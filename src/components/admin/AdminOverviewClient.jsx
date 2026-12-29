"use client";

import { useTranslation } from "@/components/providers/LanguageProvider";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { formatPlanName } from "@/lib/subscription/formatPlanName";
import { useFlash } from "@/components/providers/FlashNotificationProvider";
import { ChartSkeleton, InlineLoadingBar, Skeleton } from "@/components/ui/LoadingState";
import { Badge } from "@/components/ui/Badge";
import { EmptyState, ErrorState } from "@/components/ui/EmptyState";
import {
  CategoryDonutChart,
  ChartCard,
  MultiSeriesBarChart,
} from "@/components/ui/Charts";
import { fetchJsonWithTimeout, isAbortError, useLatestRequest } from "@/lib/utils/asyncRequest";
import { formatShortDateLabel } from "@/lib/utils/normalize";
import {
  ArrowUpRight,
  Building2,
  Clock,
  IndianRupee,
  RefreshCw,
  ShieldCheck,
  Users,
} from "lucide-react";

export function AdminOverviewClient() {
  const {
    currentLanguage: uiLanguage,
    t: ui,
    translateStatus: localStatus,
    formatCurrency: formatMoney,
  } = useTranslation();
  const flash = useFlash();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const { beginRequest, isCurrent } = useLatestRequest();

  const load = useCallback(async () => {
    const { requestId, signal } = beginRequest();
    setLoading(true);
    setError("");
    try {
      const { res, json } = await fetchJsonWithTimeout("/api/v1/admin/overview", { signal });
      if (!isCurrent(requestId)) return;
      if (!res.ok || !json?.success) {
        throw new Error(json?.error?.message || "Failed to load platform overview.");
      }
      setData(json.data);
    } catch (err) {
      if (isAbortError(err) || !isCurrent(requestId)) return;
      const errMsg = err.message || "Failed to load platform overview.";
      setError(errMsg);
      flash.error(errMsg, {
        title: "Overview Load Failed",
        action: { label: "Retry", onClick: () => load() },
      });
    } finally {
      if (isCurrent(requestId)) {
        setLoading(false);
      }
    }
  }, [flash, beginRequest, isCurrent]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading && !data) {
    return (
      <div className="space-y-6">
        <div className="grid gap-5 lg:grid-cols-12">
          <ChartSkeleton className="lg:col-span-8" />
          <Skeleton className="h-72 w-full rounded-card lg:col-span-4" />
        </div>
        <div className="grid gap-5 lg:grid-cols-12">
          <Skeleton className="h-64 w-full rounded-card lg:col-span-5" />
          <Skeleton className="h-64 w-full rounded-card lg:col-span-7" />
        </div>
      </div>
    );
  }

  if (error && !data) {
    return <ErrorState title="Overview Load Failed" message={error} onRetry={load} retryLabel={ui("operations.retry")} />;
  }

  const s = data?.summary || {};
  const charts = data?.charts || {};
  const trendData = (charts.registrationTrends || []).map((t) => ({
    label: formatShortDateLabel(t?.date),
    count: Number(t?.count || 0),
  }));
  const subscriptionPieData = (charts.subscriptionDistribution || []).map((sub) => ({
    name: formatPlanName(sub.plan),
    value: Number(sub.count || 0),
  }));

  return (
    <div className="space-y-6">
      {/* Contextual Actions Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1 text-xs font-semibold text-ink-muted">
            <ShieldCheck className="size-3.5 text-primary" aria-hidden="true" />
            {s.activeBusinesses ?? 0} Active Tenants · {s.totalBranches ?? 0} Branches
          </span>
          {loading ? <InlineLoadingBar /> : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/admin/businesses"
            className="inline-flex min-h-9 items-center gap-1.5 rounded-control border border-border bg-surface px-3.5 py-1.5 text-xs font-semibold text-ink transition hover:border-primary hover:text-primary"
          >
            Directory <ArrowUpRight className="size-3.5" aria-hidden="true" />
          </Link>
          <button
            type="button"
            onClick={load}
            disabled={loading}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-control border border-border bg-surface px-3.5 py-1.5 text-xs font-semibold text-ink shadow-xs transition hover:bg-surface-muted disabled:opacity-60"
          >
            <RefreshCw className={`size-3.5 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
            {ui("common.refresh", "Refresh")}
          </button>
        </div>
      </div>

      {/* Main Asymmetric Row: 8-col Platform Analytics + 4-col Forest Platform Health Summary */}
      <div className="grid gap-5 lg:grid-cols-12">
        <ChartCard
          className="lg:col-span-8"
          title={ui("operations.businessRegistrationTrends")}
          subtitle={ui("superAdmin.dailySignupsSubtitle")}
          loading={loading && !data}
          empty={trendData.length === 0}
          emptyTitle="No business registrations recorded yet"
          height={275}
        >
          <MultiSeriesBarChart
            data={trendData}
            xKey="label"
            series={[{ key: "count", name: "Registrations", color: "#236B50" }]}
            height={275}
          />
        </ChartCard>

        {/* 4-column Deep Forest Featured Health & Revenue Summary */}
        <div className="flex flex-col justify-between rounded-card border border-[#124C3C] bg-[#0C2922] p-6 text-[#FAF9F6] shadow-elevated lg:col-span-4">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#CBE88B]">
                Platform Intelligence
              </span>
              <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#E4EDE3]">
                Live Data
              </span>
            </div>

            <div className="mt-4">
              <div className="text-xs text-[#A7BDAA]">{ui("operations.verifiedSaaSRevenue")}</div>
              <div className="font-display mt-1 text-3xl font-extrabold tracking-tight text-[#FAF9F6] tabular-nums">
                {formatMoney(s.totalRevenue)}
              </div>
              <div className="mt-1 text-xs text-[#A7BDAA]">
                {s.activeSubscriptions ?? 0} Paid · {s.trialBusinesses ?? 0} Trial · {s.failedPayments ?? 0} {ui("billing.failedPayments")}
              </div>
              {Number(s.totalRevenue || 0) === 0 && (Number(s.simulatedCount || 0) > 0 || Number(s.pendingPayments || 0) > 0) ? (
                <p className="mt-2 rounded-lg bg-white/10 px-2.5 py-1.5 text-[11px] leading-snug text-[#CBE88B]">
                  No live verified payments yet. {s.simulatedCount ? `${s.simulatedCount} sandbox (${formatMoney(s.simulatedAmount)})` : ""}{s.simulatedCount && s.pendingPayments ? " & " : ""}{s.pendingPayments ? `${s.pendingPayments} pending (${formatMoney(s.pendingAmount)})` : ""} excluded from real revenue.
                </p>
              ) : null}
            </div>

            <dl className="mt-5 space-y-2 border-t border-white/12 pt-4 text-xs tabular-nums">
              <div className="flex items-center justify-between">
                <dt className="text-[#A7BDAA]">Excl. GST / GST Collected</dt>
                <dd className="font-semibold text-[#FAF9F6]">
                  {formatMoney(s.revenueExcludingGst ?? 0)} / {formatMoney(s.gstCollected ?? 0)}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-[#A7BDAA]">MRR / ARR (Run-rate)</dt>
                <dd className="font-semibold text-[#CBE88B]">
                  {formatMoney(s.mrr ?? 0)} / {formatMoney(s.arr ?? 0)}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-[#A7BDAA]">Refunds / Renewals</dt>
                <dd className="font-semibold text-[#FAF9F6]">
                  {formatMoney(s.refundedTotal ?? 0)} / {s.renewalsCount ?? 0}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="flex items-center gap-2 text-[#A7BDAA]">
                  <Building2 className="size-3.5 text-[#CBE88B]" aria-hidden="true" />
                  {ui("operations.totalBusinesses")}
                </dt>
                <dd className="font-bold text-[#FAF9F6]">{s.totalBusinesses ?? 0}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="flex items-center gap-2 text-[#A7BDAA]">
                  <Users className="size-3.5 text-[#CBE88B]" aria-hidden="true" />
                  {ui("operations.usersCustomersBranches")}
                </dt>
                <dd className="font-bold text-[#FAF9F6]">
                  {s.totalUsers ?? 0} / {s.totalCustomers ?? 0}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="flex items-center gap-2 text-[#A7BDAA]">
                  <Clock className="size-3.5 text-[#E5A64B]" aria-hidden="true" />
                  {ui("operations.expiringIn7Days")}
                </dt>
                <dd className="font-bold text-[#E5A64B]">{s.expiringIn7Days ?? 0}</dd>
              </div>
            </dl>
          </div>

          <Link
            href="/admin/subscriptions"
            className="mt-5 inline-flex min-h-10 items-center justify-center gap-1.5 rounded-control bg-[#CBE88B] px-4 py-2 text-xs font-bold text-[#0C2922] transition hover:bg-[#d8f0a2]"
          >
            {ui("operations.expiryAlerts")} <ArrowUpRight className="size-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>

      {/* Secondary Asymmetric Row: Subscription Distribution (4) + Tenant Status & Payments (4) + Operational Alerts (4) */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="rounded-card border border-border bg-surface p-5 shadow-card lg:col-span-5">
          <h2 className="font-display text-base font-bold text-ink">Subscription Plan Distribution</h2>
          <p className="mt-0.5 text-xs text-ink-muted">Active plan breakdown across tenants</p>
          {subscriptionPieData.length > 0 ? (
            <div className="mt-3 h-52 w-full">
              <CategoryDonutChart data={subscriptionPieData} height={208} />
            </div>
          ) : (
            <div className="py-10 text-center text-xs text-ink-muted">No subscription plans recorded.</div>
          )}
        </div>

        <div className="rounded-card border border-border bg-surface p-5 shadow-card lg:col-span-4">
          <h2 className="font-display text-base font-bold text-ink">Tenant Lifecycle &amp; Payments</h2>
          <p className="mt-0.5 text-xs text-ink-muted">Status breakdown &amp; billing records</p>

          <div className="mt-4 space-y-2 text-xs">
            {(charts.statusDistribution || []).map((st) => (
              <div key={st.label} className="flex items-center justify-between rounded-xl bg-porcelain px-3 py-2">
                <span className="text-ink-muted">
                  {st.label} {ui("navigation.items.businesses")}
                </span>
                <span className="font-bold text-ink tabular-nums">{st.count}</span>
              </div>
            ))}
          </div>

          <div className="mt-4 space-y-1.5 border-t border-border pt-3 text-xs">
            <div className="text-[10px] font-bold uppercase tracking-wider text-ink-subtle">
              {ui("operations.paymentSummary")}
            </div>
            {(charts.paymentSummary || []).length === 0 ? (
              <p className="text-ink-subtle">No payment records.</p>
            ) : (
              charts.paymentSummary.map((p) => (
                <div key={p.status} className="flex items-center justify-between">
                  <span className="text-ink-muted">
                    {localStatus(p.status)} ({p.count})
                  </span>
                  <span className="font-bold text-ink tabular-nums">{formatMoney(p.amount)}</span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-card border border-border bg-porcelain p-5 shadow-card lg:col-span-3">
          <div>
            <h2 className="font-display text-base font-bold text-ink">Operational Alerts</h2>
            <p className="mt-0.5 text-xs text-ink-muted">Immediate governance checks</p>
            <div className="mt-4 space-y-2.5 text-xs">
              <div className="rounded-xl border border-amber/30 bg-warning-50 p-3">
                <div className="font-bold text-warning-700">
                  {s.expiringIn7Days ?? 0} Expiring Subscriptions
                </div>
                <p className="mt-0.5 text-ink-muted">Plans renewing or expiring within 7 days.</p>
              </div>
              <div className="rounded-xl border border-border bg-surface p-3">
                <div className="font-bold text-ink">
                  {s.suspendedBusinesses ?? 0} Suspended · {s.trialBusinesses ?? 0} Trial
                </div>
                <p className="mt-0.5 text-ink-muted">Review tenant lifecycle states.</p>
              </div>
            </div>
          </div>
          <Link
            href="/admin/support"
            className="mt-4 inline-flex items-center justify-between rounded-control border border-border bg-surface px-3.5 py-2 text-xs font-semibold text-ink transition hover:border-primary hover:text-primary"
          >
            <span>Support &amp; Announcements</span>
            <ArrowUpRight className="size-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>

      {/* Bottom Row: Recent Administrative Activity */}
      <div className="overflow-hidden rounded-card border border-border bg-surface shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-4">
          <h2 className="font-display text-base font-bold text-ink">
            Recent Administrative Activity (Latest 10)
          </h2>
          <Link
            href="/admin/activity"
            className="text-xs font-semibold text-primary hover:underline"
          >
            View Full Audit Log &rarr;
          </Link>
        </div>
        {(data?.recentActivity || []).length === 0 ? (
          <div className="p-6">
            <EmptyState title="No administrative actions recorded yet." description="Super Admin audit events will appear here." />
          </div>
        ) : (
          <div tabIndex={0} className="overflow-x-auto">
            <table className="min-w-full divide-y divide-border text-left text-xs">
              <thead>
                <tr>
                  <th scope="col" className="px-4 py-3">{ui("operations.admin")}</th>
                  <th scope="col" className="px-4 py-3">{ui("operations.action")}</th>
                  <th scope="col" className="px-4 py-3">Affected Business</th>
                  <th scope="col" className="px-4 py-3">{ui("operations.dateTime")}</th>
                  <th scope="col" className="px-4 py-3">{ui("operations.status")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {data.recentActivity.map((log) => (
                  <tr key={log.id}>
                    <td className="px-4 py-3 font-semibold text-ink">
                      {log.actor?.fullName || "Super Admin"}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-primary">
                      {log.action}
                    </td>
                    <td className="px-4 py-3 text-ink-muted">{log.businessName || "-"}</td>
                    <td className="px-4 py-3 text-ink-muted">
                      {new Date(log.createdAt).toLocaleString(uiLanguage.locale)}
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone="success">{log.result || "SUCCESS"}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
