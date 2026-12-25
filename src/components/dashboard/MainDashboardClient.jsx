"use client";
import { validDateRange } from "@/lib/reports/validation";

import { useTranslation } from "@/components/providers/LanguageProvider";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/components/providers/AuthProvider";
import { useSyncedFlash } from "@/components/providers/FlashNotificationProvider";
import { ChartSkeleton, InlineLoadingBar, Skeleton } from "@/components/ui/LoadingState";
import { EmptyState, ErrorState } from "@/components/ui/EmptyState";
import { Badge } from "@/components/ui/Badge";
import {
  ChartCard,
  HorizontalMetricBarChart,
  MultiSeriesBarChart,
  RevenueAreaChart,
} from "@/components/ui/Charts";
import { fetchJsonWithTimeout, isAbortError, useLatestRequest } from "@/lib/utils/asyncRequest";
import {
  formatShortDateLabel,
  normalizeDashboardPayload,
  truncateLabel,
} from "@/lib/utils/normalize";
import {
  AlertTriangle,
  ArrowUpRight,
  IndianRupee,
  Package,
  RefreshCw,
  ShoppingBag,
  ShoppingCart,
  Users,
  Wallet,
} from "lucide-react";

function toIsoDate(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function MainDashboardClient() {
  const { t: ui, formatCurrency: formatMoney } = useTranslation();
  const { session: authSession } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useSyncedFlash(error, "");
  const { beginRequest, isCurrent } = useLatestRequest();

  const initialBranchFilter =
    authSession?.branchScope === "SINGLE" && authSession?.activeBranch?.id
      ? authSession.activeBranch.id
      : "all";

  const [preset, setPreset] = useState("all");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [branchId, setBranchId] = useState(initialBranchFilter);
  const [categoryId, setCategoryId] = useState("all");

  // Keep local branch filter aligned if session branch scope changes
  useEffect(() => {
    const nextBranch =
      authSession?.branchScope === "SINGLE" && authSession?.activeBranch?.id
        ? authSession.activeBranch.id
        : "all";
    setBranchId((prev) => (prev === nextBranch ? prev : nextBranch));
  }, [authSession?.branchScope, authSession?.activeBranch?.id]);

  const loadDashboard = useCallback(async () => {
    const { requestId, signal } = beginRequest();
    setLoading(true);
    setError("");
    try {
      if (!validDateRange(fromDate, toDate)) throw new Error("Choose a valid date range.");
      const params = new URLSearchParams();
      if (fromDate) params.set("fromDate", fromDate);
      if (toDate) params.set("toDate", toDate);
      if (branchId && branchId !== "all") params.set("branchId", branchId);
      if (categoryId && categoryId !== "all") params.set("categoryId", categoryId);

      const { res, json } = await fetchJsonWithTimeout(
        `/api/v1/dashboard?${params.toString()}`,
        { signal }
      );
      if (!isCurrent(requestId)) return;
      if (!res.ok || !json?.success) {
        setData(null);
        throw new Error(json?.error?.message || "Failed to load dashboard data.");
      }
      if (!json.data?.visibility || !json.data?.filters) throw new Error("Dashboard data unavailable. Please retry.");
      setData(normalizeDashboardPayload(json.data));
    } catch (err) {
      if (isAbortError(err) || !isCurrent(requestId)) return;
      setData(null);
      setError(err.message || "Failed to load dashboard data.");
    } finally {
      if (isCurrent(requestId)) {
        setLoading(false);
      }
    }
  }, [fromDate, toDate, branchId, categoryId, beginRequest, isCurrent]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  function applyPreset(nextPreset) {
    setPreset(nextPreset);
    const now = new Date();
    const today = toIsoDate(now);
    if (nextPreset === "all") {
      setFromDate("");
      setToDate("");
      return;
    }
    if (nextPreset === "today") {
      setFromDate(today);
      setToDate(today);
      return;
    }
    if (nextPreset === "yesterday") {
      const y = new Date(now);
      y.setDate(y.getDate() - 1);
      const yStr = toIsoDate(y);
      setFromDate(yStr);
      setToDate(yStr);
      return;
    }
    if (nextPreset === "7d") {
      const start = new Date(now);
      start.setDate(start.getDate() - 6);
      setFromDate(toIsoDate(start));
      setToDate(today);
      return;
    }
    if (nextPreset === "30d") {
      const start = new Date(now);
      start.setDate(start.getDate() - 29);
      setFromDate(toIsoDate(start));
      setToDate(today);
      return;
    }
    if (nextPreset === "this_month") {
      setFromDate(toIsoDate(new Date(now.getFullYear(), now.getMonth(), 1)));
      setToDate(today);
      return;
    }
    if (nextPreset === "last_month") {
      const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const end = new Date(now.getFullYear(), now.getMonth(), 0);
      setFromDate(toIsoDate(start));
      setToDate(toIsoDate(end));
      return;
    }
    if (nextPreset === "this_year") {
      setFromDate(toIsoDate(new Date(now.getFullYear(), 0, 1)));
      setToDate(today);
    }
  }

  const vis = data?.visibility || {};
  const sales = data?.salesOverview;
  const purchases = data?.purchaseOverview;
  const expenses = data?.expenseOverview;
  const inventory = data?.inventoryOverview;
  const customers = data?.customerOverview;
  const financials = data?.financialOverview;
  const branches = data?.filters?.branches || [];
  const categories = data?.filters?.categories || [];

  const salesChartData = useMemo(
    () =>
      (sales?.byDate || []).map((d) => ({
        label: formatShortDateLabel(d?.date),
        netSales: Number(d?.netSales || 0),
        orders: Number(d?.orderCount || 0),
      })),
    [sales?.byDate]
  );

  const branchChartData = useMemo(
    () =>
      (sales?.byBranch || []).map((b) => ({
        label: truncateLabel(b?.branchLabel ?? b?.label, 24, "Unknown Branch"),
        netSales: Number(b?.netSales || 0),
        orders: Number(b?.orderCount || 0),
      })),
    [sales?.byBranch]
  );

  const productChartData = useMemo(
    () =>
      (sales?.byProduct || []).slice(0, 6).map((p) => ({
        name: truncateLabel(p?.productName ?? p?.name, 18, "Deleted or Unknown Product"),
        value: Number(p?.revenue || 0),
      })),
    [sales?.byProduct]
  );

  return (
    <div className="space-y-6">
      {/* Date Range, Filters & Quick Actions */}
      <div className="rounded-card border border-border bg-surface p-4 shadow-card sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: "all", label: ui("operations.allTime", "All Time") },
              { id: "today", label: "Today" },
              { id: "yesterday", label: "Yesterday" },
              { id: "7d", label: `7 ${ui("operations.days", "Days")}` },
              { id: "30d", label: `30 ${ui("operations.days", "Days")}` },
              { id: "this_month", label: "This Month" },
              { id: "last_month", label: "Last Month" },
              { id: "this_year", label: "This Year" },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={preset === item.id}
                onClick={() => applyPreset(item.id)}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                  preset === item.id
                    ? "bg-[#0C2922] text-[#CBE88B] shadow-xs"
                    : "border border-border bg-porcelain text-ink-muted hover:border-border-strong hover:text-ink"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/dashboard/pos"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-control bg-primary px-3.5 py-1.5 text-xs font-semibold text-on-primary shadow-xs transition hover:bg-primary-hover"
            >
              <ShoppingCart className="size-3.5" aria-hidden="true" />
              Open POS
            </Link>
            <button
              type="button"
              onClick={loadDashboard}
              disabled={loading}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-control border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-ink hover:bg-surface-muted disabled:opacity-60"
            >
              <RefreshCw className={`size-3.5 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
              {ui("common.refresh", "Refresh")}
            </button>
          </div>
        </div>

        <div className="vv-filters">
          <label className="block min-w-0">
            <span className="block">{ui("operations.fromDate")}</span>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => {
                setPreset("custom");
                setFromDate(e.target.value);
              }}
              className="mt-1 px-3 py-2 text-xs"
            />
          </label>
          <label className="block min-w-0">
            <span className="block">{ui("operations.toDate")}</span>
            <input
              type="date"
              value={toDate}
              onChange={(e) => {
                setPreset("custom");
                setToDate(e.target.value);
              }}
              className="mt-1 px-3 py-2 text-xs"
            />
          </label>
          <label className="block min-w-0">
            <span className="block">{ui("dashboard.branchFilter")}</span>
            <select
              value={branchId}
              onChange={(e) => {
                setData(null);
                setError("");
                setBranchId(e.target.value);
              }}
              className="mt-1 px-3 py-2 text-xs"
            >
              <option value="all">{ui("operations.allAuthorizedBranches")}</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.code} &middot; {b.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block min-w-0">
            <span className="block">{ui("operations.category")}</span>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="mt-1 px-3 py-2 text-xs"
            >
              <option value="all">{ui("operations.allCategories")}</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {loading && !data ? (
        <div className="space-y-5">
          <div className="grid gap-5 lg:grid-cols-12">
            <ChartSkeleton className="lg:col-span-8" />
            <Skeleton className="h-72 w-full rounded-card lg:col-span-4" />
          </div>
          <div className="grid gap-5 lg:grid-cols-12">
            <Skeleton className="h-44 w-full rounded-card lg:col-span-5" />
            <Skeleton className="h-44 w-full rounded-card lg:col-span-4" />
            <Skeleton className="h-44 w-full rounded-card lg:col-span-3" />
          </div>
        </div>
      ) : null}

      {loading && data ? (
        <div className="flex justify-end">
          <InlineLoadingBar />
        </div>
      ) : null}

      {!loading && error && !data ? (
        <ErrorState
          title="Unable to load branch dashboard"
          message={error}
          onRetry={loadDashboard}
          retryLabel={ui("operations.retry", "Retry")}
        />
      ) : null}

      {data ? (
        <>
          {/* Row 1: 8-Column Revenue Visualization + 4-Column Featured Deep Forest Performance Summary */}
          <div className="grid gap-5 lg:grid-cols-12">
            {sales ? (
              <ChartCard
                className="lg:col-span-8"
                title={ui("dashboard.salesTrends")}
                subtitle={ui("operations.dailyRevenue")}
                empty={salesChartData.length === 0}
                emptyTitle={ui("operations.noSalesRecordedForTheSelectedFilters")}
                action={
                  vis.canViewFinancials ? (
                    <Link
                      href="/dashboard/reports"
                      className="text-xs font-semibold text-primary hover:underline"
                    >
                      {ui("operations.fullReports")} &rarr;
                    </Link>
                  ) : null
                }
                height={280}
              >
                <RevenueAreaChart
                  data={salesChartData}
                  xKey="label"
                  series={[{ key: "netSales", name: ui("operations.netSalesRevenue"), color: "#236B50" }]}
                  valueFormatter={(val) => formatMoney(val)}
                  height={280}
                />
              </ChartCard>
            ) : null}

            {/* One Selected Forest-Green Featured Surface (4 columns) */}
            <div
              className={`flex flex-col justify-between rounded-card border border-[#124C3C] bg-[#0C2922] p-6 text-[#FAF9F6] shadow-elevated ${
                sales ? "lg:col-span-4" : "lg:col-span-12"
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#CBE88B]">
                    {ui("dashboard.revenueSummary")}
                  </span>
                  <span className="grid size-8 place-items-center rounded-lg bg-white/10 text-[#CBE88B]">
                    <IndianRupee className="size-4" aria-hidden="true" />
                  </span>
                </div>

                <div className="mt-4">
                  <div className="text-xs text-[#A7BDAA]">{ui("operations.netSalesRevenue")}</div>
                  <div className="font-display mt-1 text-3xl font-extrabold tracking-tight text-[#FAF9F6] tabular-nums sm:text-[2.1rem]">
                    {formatMoney(financials?.netSalesRevenue ?? sales?.totals?.netSales ?? 0)}
                  </div>
                  {sales ? (
                    <div className="mt-1 text-xs text-[#A7BDAA]">
                      {sales.totals.orderCount} {ui("operations.orders")} · {ui("operations.tax")} {formatMoney(sales.totals.taxCollected)}
                    </div>
                  ) : null}
                </div>

                {financials ? (
                  <dl className="mt-5 space-y-2.5 border-t border-white/12 pt-4 text-xs tabular-nums">
                    <div className="flex items-center justify-between gap-2">
                      <dt className="text-[#A7BDAA]">{ui("operations.estimatedCOGS")}</dt>
                      <dd className="font-semibold text-[#FAF9F6]">
                        {financials.cogsAvailable
                          ? formatMoney(financials.estimatedCogs)
                          : ui("operations.unavailable")}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <dt className="text-[#A7BDAA]">{ui("operations.grossProfit")}</dt>
                      <dd className="font-bold text-[#CBE88B]">
                        {financials.cogsAvailable && financials.grossProfit !== null
                          ? `${formatMoney(financials.grossProfit)} (${financials.grossMarginPercent}%)`
                          : ui("operations.costRequired")}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <dt className="text-[#A7BDAA]">{ui("operations.recordedExpenses")}</dt>
                      <dd className="font-semibold text-[#E5A64B]">
                        {formatMoney(financials.totalActiveExpenses)}
                      </dd>
                    </div>
                  </dl>
                ) : null}
              </div>

              {vis.canViewFinancials ? (
                <Link
                  href="/dashboard/reports"
                  className="mt-5 inline-flex min-h-10 items-center justify-center gap-1.5 rounded-control bg-[#CBE88B] px-4 py-2 text-xs font-bold text-[#0C2922] transition hover:bg-[#d8f0a2]"
                >
                  Open Full P&amp;L Analytics <ArrowUpRight className="size-3.5" aria-hidden="true" />
                </Link>
              ) : null}
            </div>
          </div>

          {/* Row 2: 5-Column Sales & Customer Pulse / 4-Column Inventory Health / 3-Column Operational Alerts */}
          <div className="grid gap-5 lg:grid-cols-12">
            {/* 5 Columns: Sales, Purchases & Customer Pulse */}
            <div className="rounded-card border border-border bg-surface p-5 shadow-card lg:col-span-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-base font-bold text-ink">Commercial Pulse</h2>
                <Link href="/dashboard/customers" className="text-xs font-semibold text-primary hover:underline">
                  CRM &rarr;
                </Link>
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {purchases ? (
                  <div className="rounded-xl border border-border bg-porcelain p-3.5">
                    <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                      <span>{ui("navigation.items.purchases")}</span>
                      <ShoppingBag className="size-3.5 text-primary" aria-hidden="true" />
                    </div>
                    <div className="font-display mt-2 text-xl font-bold text-ink tabular-nums">
                      {formatMoney(purchases.totals.totalAmount)}
                    </div>
                    <div className="mt-1 text-[11px] text-ink-muted">
                      {purchases.totals.orderCount} PO · Due {formatMoney(purchases.totals.outstandingAmount)}
                    </div>
                  </div>
                ) : null}

                {expenses ? (
                  <div className="rounded-xl border border-border bg-porcelain p-3.5">
                    <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                      <span>{ui("navigation.items.expenses")}</span>
                      <Wallet className="size-3.5 text-[#94600B]" aria-hidden="true" />
                    </div>
                    <div className="font-display mt-2 text-xl font-bold text-ink tabular-nums">
                      {formatMoney(expenses.totalRecorded)}
                    </div>
                    <div className="mt-1 text-[11px] text-ink-muted">
                      {ui("operations.approved")}: {formatMoney(expenses.approvedSpend)}
                    </div>
                  </div>
                ) : null}

                {customers ? (
                  <div className="rounded-xl border border-brand-200/70 bg-brand-50/55 p-3.5 sm:col-span-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-bold text-forest-800">
                        <Users className="size-4 text-primary" aria-hidden="true" />
                        <span>{ui("navigation.items.customers")}</span>
                      </div>
                      <span className="font-display text-lg font-extrabold text-ink tabular-nums">
                        {customers.totalCustomers}
                      </span>
                    </div>
                    <div className="mt-1 text-xs text-ink-muted">
                      {customers.activeCustomers} {ui("statuses.ACTIVE")} · {customers.totalLoyaltyPoints} {ui("operations.loyaltyPoints")}
                    </div>
                  </div>
                ) : null}
              </div>
            </div>

            {/* 4 Columns: Inventory Health */}
            {inventory ? (
              <div className="flex flex-col justify-between rounded-card border border-border bg-surface p-5 shadow-card lg:col-span-4">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display text-base font-bold text-ink">Inventory Health</h2>
                    <span className="grid size-8 place-items-center rounded-lg bg-brand-50 text-primary">
                      <Package className="size-4" aria-hidden="true" />
                    </span>
                  </div>
                  <div className="font-display mt-4 text-3xl font-extrabold text-ink tabular-nums">
                    {inventory.totals.totalAvailableUnits}{" "}
                    <span className="text-sm font-semibold text-ink-muted">{ui("operations.units")}</span>
                  </div>
                  <p className="mt-1 text-xs text-ink-muted">
                    Across {inventory.totals.totalSkus} active SKUs
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between rounded-xl border border-border bg-porcelain px-3.5 py-2.5 text-xs">
                  <span className="font-medium text-ink-muted">Reorder Alerts</span>
                  <Badge tone={inventory.totals.lowStockCount > 0 ? "amber" : "success"}>
                    {inventory.totals.lowStockCount} {ui("operations.lowStock")}
                  </Badge>
                </div>
              </div>
            ) : null}

            {/* 3 Columns: Operational Alerts & Quick Actions */}
            <div className="flex flex-col justify-between rounded-card border border-border bg-porcelain p-5 shadow-card lg:col-span-3">
              <div>
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#94600B]">
                  <AlertTriangle className="size-3.5" aria-hidden="true" />
                  Operational Alerts
                </div>
                <div className="mt-3 space-y-2 text-xs">
                  {inventory?.lowStockAlerts?.length > 0 ? (
                    inventory.lowStockAlerts.slice(0, 3).map((item) => (
                      <div key={item.id} className="rounded-xl border border-amber/30 bg-warning-50 px-3 py-2">
                        <div className="truncate font-semibold text-ink">{item.productName}</div>
                        <div className="mt-0.5 text-[11px] text-warning-700">
                          {item.availableQuantity} left (Min {item.reorderLevel}) · {item.branchLabel}
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="rounded-xl border border-border bg-surface px-3 py-3 text-ink-muted">
                      {ui("operations.stockAboveLimit")}
                    </div>
                  )}
                </div>
              </div>
              <Link
                href="/dashboard/inventory"
                className="mt-3 inline-flex items-center justify-between text-xs font-semibold text-primary hover:underline"
              >
                <span>Open Inventory Hub</span>
                <ArrowUpRight className="size-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>

          {/* Row 3: 7-Column Top Products / Transactions + 5-Column Branch Comparison */}
          <div className="grid gap-5 lg:grid-cols-12">
            {sales ? (
              <div className="overflow-hidden rounded-card border border-border bg-surface shadow-card lg:col-span-7">
                <div className="flex items-center justify-between border-b border-border px-5 py-4">
                  <h2 className="font-display text-base font-bold text-ink">{ui("dashboard.productPerformance")}</h2>
                  <Link
                    href="/dashboard/products"
                    className="text-xs font-semibold text-primary hover:underline"
                  >
                    {ui("navigation.items.products")} &rarr;
                  </Link>
                </div>
                <div tabIndex={0} className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-border text-left text-xs">
                    <thead>
                      <tr>
                        <th scope="col" className="px-4 py-3">{ui("operations.product")}</th>
                        <th scope="col" className="px-4 py-3">{ui("operations.unitsSold")}</th>
                        <th scope="col" className="px-4 py-3 text-right">{ui("operations.revenue")}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/60">
                      {sales.byProduct.length === 0 ? (
                        <tr>
                          <td colSpan={3} className="px-4 py-6 text-center text-ink-subtle">
                            {ui("operations.noProductSales")}
                          </td>
                        </tr>
                      ) : (
                        sales.byProduct.map((p) => (
                          <tr key={p.productId}>
                            <td className="px-4 py-3 font-semibold text-ink">
                              {p.productName}
                              <span className="ml-1.5 font-mono text-[10px] text-ink-subtle">
                                {p.sku}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-ink-muted tabular-nums">{p.unitsSold}</td>
                            <td className="px-4 py-3 text-right font-bold text-ink tabular-nums">
                              {formatMoney(p.revenue)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : null}

            <div className="space-y-5 lg:col-span-5">
              {branchChartData.length > 0 ? (
                <ChartCard
                  title={ui("dashboard.branchPerformance")}
                  subtitle="Net sales comparison across authorized locations"
                  height={230}
                >
                  <MultiSeriesBarChart
                    data={branchChartData}
                    xKey="label"
                    series={[{ key: "netSales", name: ui("operations.netSales"), color: "#236B50" }]}
                    valueFormatter={(v) => formatMoney(v)}
                    height={230}
                  />
                </ChartCard>
              ) : null}

              {productChartData.length > 0 ? (
                <ChartCard
                  title="Top Products by Revenue"
                  subtitle="Highest-performing catalog items"
                  height={220}
                >
                  <HorizontalMetricBarChart
                    data={productChartData}
                    seriesName={ui("operations.revenue")}
                    color="#78866B"
                    valueFormatter={(v) => formatMoney(v)}
                    height={220}
                  />
                </ChartCard>
              ) : null}
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
