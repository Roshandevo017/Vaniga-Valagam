"use client";

import { useTranslation } from "@/components/providers/LanguageProvider";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { formatPlanName } from "@/lib/subscription/formatPlanName";
import { useFlash } from "@/components/providers/FlashNotificationProvider";
import { CardSkeleton, InlineLoadingBar } from "@/components/ui/LoadingState";
import { fetchJsonWithTimeout, isAbortError, useLatestRequest } from "@/lib/utils/asyncRequest";

export function AdminOverviewClient() {
  const { currentLanguage: uiLanguage, t: ui, translateStatus: localStatus, formatCurrency: formatMoney } = useTranslation();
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
    return <CardSkeleton count={4} />;
  }

  if (error) {
    return (
      <div className="flex items-center justify-end">
        <button type="button" onClick={load} className="rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white">
          {ui("operations.retry")}
        </button>
      </div>
    );
  }

  const s = data?.summary || {};
  const charts = data?.charts || {};
  const maxTrend = Math.max(1, ...(charts.registrationTrends || []).map((t) => t.count));

  return (
    <div className="space-y-6">
      {loading ? (
        <div className="flex justify-end">
          <InlineLoadingBar />
        </div>
      ) : null}
      {/* Row 1: Business & User Statistics */}
      <div className="vv-metrics">
        <div className="rounded-[var(--radius-xl)] border border-border bg-surface p-5 shadow-[var(--shadow-card)]">
          <div className="text-[11px] font-bold uppercase tracking-wide text-ink-subtle">{ui("operations.totalBusinesses")}</div>
          <div className="mt-2 text-2xl font-extrabold text-ink">{s.totalBusinesses ?? 0}</div>
          <div className="mt-1 text-xs text-ink-muted">
            {s.activeBusinesses ?? 0} {ui("statuses.ACTIVE")} • {s.suspendedBusinesses ?? 0} {ui("statuses.SUSPENDED")} • {s.trialBusinesses ?? 0} {ui("statuses.TRIAL")}
          </div>
        </div>

        <div className="rounded-[var(--radius-xl)] border border-border bg-surface p-5 shadow-[var(--shadow-card)]">
          <div className="text-[11px] font-bold uppercase tracking-wide text-ink-subtle">{ui("operations.usersCustomersBranches")}</div>
          <div className="mt-2 text-2xl font-extrabold text-ink">{s.totalUsers ?? 0} {ui("navigation.items.users")}</div>
          <div className="mt-1 text-xs text-ink-muted">
            {s.totalCustomers ?? 0} {ui("navigation.items.customers")} • {s.totalBranches ?? 0} branches
          </div>
        </div>

        <div className="rounded-[var(--radius-xl)] border border-border bg-surface p-5 shadow-[var(--shadow-card)]">
          <div className="text-[11px] font-bold uppercase tracking-wide text-ink-subtle">{ui("operations.verifiedSaaSRevenue")}</div>
          <div className="mt-2 text-2xl font-extrabold text-success">{formatMoney(s.totalRevenue)}</div>
          <div className="mt-1 text-xs text-ink-muted">
            {s.activeSubscriptions ?? 0} {ui("statuses.ACTIVE")} {ui("operations.plans")} &bull; {s.failedPayments ?? 0} {ui("billing.failedPayments")}
          </div>
        </div>

        <div className="rounded-[var(--radius-xl)] border border-border bg-surface p-5 shadow-[var(--shadow-card)]">
          <div className="text-[11px] font-bold uppercase tracking-wide text-ink-subtle">{ui("operations.expiringIn7Days")}</div>
          <div className="mt-2 text-2xl font-extrabold text-warning">{s.expiringIn7Days ?? 0}</div>
          <div className="mt-1 text-xs text-ink-muted">
            <Link href="/admin/subscriptions" className="font-semibold text-brand-700 hover:underline">
              {ui("operations.expiryAlerts")} &rarr;
            </Link>
          </div>
        </div>
      </div>

      {/* Row 2: Charts */}
      <div className="grid gap-6 xl:grid-cols-3">
        <div className="rounded-[var(--radius-xl)] border border-border bg-surface p-5 shadow-[var(--shadow-card)] xl:col-span-2">
          <h2 className="text-base font-bold text-ink">{ui("operations.businessRegistrationTrends")}</h2>
          <p className="text-xs text-ink-subtle">{ui("superAdmin.dailySignupsSubtitle")}</p>
          {(charts.registrationTrends || []).length === 0 ? (
            <div className="mt-6 rounded-xl border border-dashed border-border p-8 text-center text-xs text-ink-subtle">
              No business registrations recorded yet.
            </div>
          ) : (
            <div className="mt-4 flex min-h-40 items-end gap-2 overflow-x-auto pb-2">
              {charts.registrationTrends.map((t) => {
                const pct = Math.max(10, Math.round((t.count / maxTrend) * 100));
                return (
                  <div key={t.date} className="flex min-w-[44px] flex-1 flex-col items-center gap-1">
                    <span className="text-[10px] font-bold text-ink">{t.count}</span>
                    <div className="flex h-24 w-full items-end rounded-lg bg-surface-subtle p-1">
                      <div style={{ height: `${pct}%` }} className="w-full rounded-md bg-brand-600" />
                    </div>
                    <span className="text-[10px] text-ink-subtle">{t.date.slice(5)}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="space-y-4 rounded-[var(--radius-xl)] border border-border bg-surface p-5 shadow-[var(--shadow-card)]">
          <h2 className="text-base font-bold text-ink">Status &amp; Plan Distribution</h2>
          <div className="space-y-2 text-xs">
            {(charts.statusDistribution || []).map((st) => (
              <div key={st.label} className="flex items-center justify-between">
                <span className="text-ink-muted">{st.label} {ui("navigation.items.businesses")}</span>
                <span className="font-bold text-ink">{st.count}</span>
              </div>
            ))}
          </div>
          <div className="border-t border-border pt-3 space-y-2 text-xs">
            {(charts.subscriptionDistribution || []).length === 0 ? (
              <p className="text-ink-subtle">No active subscription distributions.</p>
            ) : (
              charts.subscriptionDistribution.map((sub) => (
                <div key={sub.plan} className="flex items-center justify-between">
                  <span className="font-semibold text-brand-700">{formatPlanName(sub.plan)}</span>
                  <span className="font-bold text-ink">{sub.count}</span>
                </div>
              ))
            )}
          </div>
          <div className="border-t border-border pt-3 space-y-1.5 text-xs">
            <div className="font-semibold text-ink-subtle uppercase text-[10px]">{ui("operations.paymentSummary")}</div>
            {(charts.paymentSummary || []).length === 0 ? (
              <p className="text-ink-subtle">No payment records.</p>
            ) : (
              charts.paymentSummary.map((p) => (
                <div key={p.status} className="flex items-center justify-between">
                  <span className="text-ink-muted">{localStatus(p.status)} ({p.count})</span>
                  <span className="font-bold text-ink">{formatMoney(p.amount)}</span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Row 3: Latest 10 Administrative Actions */}
      <div tabIndex={0} className="overflow-x-auto rounded-[var(--radius-xl)] border border-border bg-surface shadow-[var(--shadow-card)]">
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <h2 className="text-base font-bold text-ink">Recent Administrative Activity (Latest 10)</h2>
          <Link href="/admin/activity" className="text-xs font-semibold text-brand-700 hover:underline">
            View Full Audit Log &rarr;
          </Link>
        </div>
        <table className="min-w-full divide-y divide-border text-left text-xs">
          <thead className="bg-surface-subtle font-semibold uppercase text-ink-subtle">
            <tr>
              <th scope="col" className="px-4 py-3">{ui("operations.admin")}</th>
              <th scope="col" className="px-4 py-3">{ui("operations.action")}</th>
              <th scope="col" className="px-4 py-3">Affected Business</th>
              <th scope="col" className="px-4 py-3">{ui("operations.dateTime")}</th>
              <th scope="col" className="px-4 py-3">{ui("operations.status")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {(data?.recentActivity || []).length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-ink-subtle">
                  No administrative actions recorded yet.
                </td>
              </tr>
            ) : (
              data.recentActivity.map((log) => (
                <tr key={log.id}>
                  <td className="px-4 py-3 font-medium text-ink">{log.actor?.fullName || "Super Admin"}</td>
                  <td className="px-4 py-3 font-mono font-semibold text-brand-700">{log.action}</td>
                  <td className="px-4 py-3 text-ink-muted">{log.businessName || "-"}</td>
                  <td className="px-4 py-3 text-ink-subtle">{new Date(log.createdAt).toLocaleString(uiLanguage.locale)}</td>
                  <td className="px-4 py-3">
                    <span className="rounded-full bg-success-50 px-2 py-0.5 font-semibold text-success">
                      {log.result || "SUCCESS"}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
