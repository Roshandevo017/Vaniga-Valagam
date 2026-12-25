"use client";

import { useTranslation } from "@/components/providers/LanguageProvider";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { KpiCard } from "@/components/ui/KpiCard";
import {
  CategoryDonutChart,
  ChartCard,
  HorizontalMetricBarChart,
  MultiSeriesBarChart,
  RevenueAreaChart,
} from "@/components/ui/Charts";
import { useSyncedFlash } from "@/components/providers/FlashNotificationProvider";
import {
  CardSkeleton,
  ChartSkeleton,
  InlineLoadingBar,
  TableSkeleton,
} from "@/components/ui/LoadingState";
import { fetchJsonWithTimeout, isAbortError, useLatestRequest } from "@/lib/utils/asyncRequest";
import {
  formatShortDateLabel,
  normalizeReportPayload,
  truncateLabel,
} from "@/lib/utils/normalize";
import { ErrorState } from "@/components/ui/EmptyState";
import { useAuth } from "@/components/providers/AuthProvider";
import {
  Download,
  IndianRupee,
  Package,
  ShoppingBag,
  Users,
  Wallet,
} from "lucide-react";

function toIsoDate(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function ReportsAnalyticsClient() {
  const { formatDecimal, t: ui } = useTranslation();
  const { session: authSession } = useAuth();
  const [activeTab, setActiveTab] = useState("overview");

  const [report, setReport] = useState(null);
  const [preset, setPreset] = useState("all");
  const [channel, setChannel] = useState("all");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [branchId, setBranchId] = useState(() =>
    authSession?.branchScope === "SINGLE" && authSession?.activeBranch?.id
      ? authSession.activeBranch.id
      : "all"
  );
  const [categoryId, setCategoryId] = useState("all");
  const [productId, setProductId] = useState("all");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useSyncedFlash(error, "");
  const { beginRequest, isCurrent } = useLatestRequest();

  useEffect(() => {
    const nextBranch =
      authSession?.branchScope === "SINGLE" && authSession?.activeBranch?.id
        ? authSession.activeBranch.id
        : "all";
    setBranchId((prev) => (prev === nextBranch ? prev : nextBranch));
  }, [authSession?.branchScope, authSession?.activeBranch?.id]);

  const buildQueryParams = useCallback(() => {
    const params = new URLSearchParams();
    params.set("channel", channel);
    if (fromDate) params.set("fromDate", fromDate);
    if (toDate) params.set("toDate", toDate);
    if (branchId !== "all") params.set("branchId", branchId);
    if (categoryId !== "all") params.set("categoryId", categoryId);
    if (productId !== "all") params.set("productId", productId);
    return params;
  }, [fromDate, toDate, branchId, categoryId, productId, channel]);

  const loadReports = useCallback(async () => {
    const { requestId, signal } = beginRequest();
    setLoading(true);
    setError("");
    try {
      const params = buildQueryParams();
      const { res, json } = await fetchJsonWithTimeout(
        `/api/v1/reports?${params.toString()}`,
        { signal }
      );
      if (!isCurrent(requestId)) return;
      if (!res.ok || !json?.success) {
        setReport(null);
        setError(json?.error?.message || "Unable to load reports.");
        return;
      }
      setReport(normalizeReportPayload(json.data.report));
    } catch (err) {
      if (isAbortError(err) || !isCurrent(requestId)) return;
      setReport(null);
      setError(err.message || "Network error while loading reports.");
    } finally {
      if (isCurrent(requestId)) {
        setLoading(false);
      }
    }
  }, [buildQueryParams, beginRequest, isCurrent]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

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
      const s = new Date(now);
      s.setDate(s.getDate() - 6);
      setFromDate(toIsoDate(s));
      setToDate(today);
      return;
    }
    if (nextPreset === "30d") {
      const s = new Date(now);
      s.setDate(s.getDate() - 29);
      setFromDate(toIsoDate(s));
      setToDate(today);
      return;
    }
    if (nextPreset === "this_month") {
      setFromDate(toIsoDate(new Date(now.getFullYear(), now.getMonth(), 1)));
      setToDate(today);
      return;
    }
    if (nextPreset === "last_month") {
      setFromDate(toIsoDate(new Date(now.getFullYear(), now.getMonth() - 1, 1)));
      setToDate(toIsoDate(new Date(now.getFullYear(), now.getMonth(), 0)));
      return;
    }
    if (nextPreset === "this_year") {
      setFromDate(toIsoDate(new Date(now.getFullYear(), 0, 1)));
      setToDate(today);
    }
  }

  function handleExportCsv() {
    const params = buildQueryParams();
    const section = activeTab === "overview" ? "sales" : activeTab;
    params.set("format", "csv");
    params.set("section", section);
    window.location.href = `/api/v1/reports?${params.toString()}`;
  }

  const d = report?.dashboard;

  const trendChartData = useMemo(
    () =>
      (report?.salesReport?.byDate || []).map((row) => ({
        label: formatShortDateLabel(row?.date),
        netSales: Number(row?.netSales || 0),
        orders: Number(row?.orderCount || 0),
      })),
    [report?.salesReport?.byDate]
  );

  const paymentDonutData = useMemo(
    () =>
      (report?.salesReport?.byPaymentMethod || []).map((pm) => ({
        name: truncateLabel(pm?.method, 24, "OTHER"),
        value: Number(pm?.amount || 0),
      })),
    [report?.salesReport?.byPaymentMethod]
  );

  const productBarData = useMemo(
    () =>
      (report?.salesReport?.byProduct || []).slice(0, 8).map((p) => ({
        name: truncateLabel(p?.productName ?? p?.name, 20, "Deleted or Unknown Product"),
        value: Number(p?.revenue || 0),
      })),
    [report?.salesReport?.byProduct]
  );

  const branchBarData = useMemo(
    () =>
      (report?.salesReport?.byBranch || []).map((b) => ({
        label: truncateLabel(b?.branchLabel ?? b?.label, 24, "Unknown Branch"),
        netSales: Number(b?.netSales || 0),
      })),
    [report?.salesReport?.byBranch]
  );

  const supplierBarData = useMemo(
    () =>
      (report?.purchaseReport?.bySupplier || []).slice(0, 8).map((s) => ({
        label: truncateLabel(s?.companyName, 14, "Unknown Supplier"),
        paid: Number(s?.paidAmount || 0),
        outstanding: Number(s?.outstandingAmount || 0),
      })),
    [report?.purchaseReport?.bySupplier]
  );

  return (
    <div className="min-w-0 max-w-full space-y-6 overflow-x-hidden">
      {/* Filter Toolbar */}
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
            ].map((p) => (
              <button
                key={p.id}
                type="button"
                aria-pressed={preset === p.id}
                onClick={() => applyPreset(p.id)}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                  preset === p.id
                    ? "bg-primary text-on-primary shadow-xs"
                    : "border border-border bg-surface-muted/50 text-ink-muted hover:border-border-strong hover:text-ink"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-control bg-primary px-4 py-2 text-xs font-semibold text-on-primary shadow-card transition hover:bg-primary-hover"
          >
            <Download className="size-3.5" aria-hidden="true" />
            {ui("common.exportCsv")}
          </button>
        </div>

        <div className="vv-filters">
          <label className="block min-w-0">
            <span className="block">Sales channel</span>
            <select
              className="mt-1 w-full px-3 py-2 text-xs"
              value={channel}
              onChange={(e) => setChannel(e.target.value)}
            >
              <option value="all">All sales</option>
              <option value="online">Online store</option>
              <option value="offline">In-store sales</option>
            </select>
          </label>
          <label className="block min-w-0">
            <span className="block">{ui("operations.fromDate")}</span>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => {
                setPreset("custom");
                setFromDate(e.target.value);
              }}
              className="mt-1 w-full px-3 py-2 text-xs"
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
              className="mt-1 w-full px-3 py-2 text-xs"
            />
          </label>
          <label className="block min-w-0">
            <span className="block">{ui("dashboard.branchFilter")}</span>
            <select
              value={branchId}
              onChange={(e) => {
                setReport(null);
                setError("");
                setBranchId(e.target.value);
              }}
              className="mt-1 w-full px-3 py-2 text-xs"
            >
              <option value="all">{ui("navigation.workspace.allBranches")}</option>
              {(report?.filters?.branches || []).map((b) => (
                <option key={b.id} value={b.id}>
                  {b.code} · {b.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block min-w-0">
            <span className="block">{ui("operations.category")}</span>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="mt-1 w-full px-3 py-2 text-xs"
            >
              <option value="all">{ui("operations.allCategories")}</option>
              {(report?.filters?.categories || []).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block min-w-0">
            <span className="block">{ui("operations.product")}</span>
            <select
              value={productId}
              onChange={(e) => setProductId(e.target.value)}
              className="mt-1 w-full px-3 py-2 text-xs"
            >
              <option value="all">{ui("operations.allProducts")}</option>
              {(report?.filters?.products || []).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.sku} · {p.name}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {loading && !report ? (
        <div className="space-y-5">
          <CardSkeleton count={5} columnsClass="vv-metrics" />
          <div className="grid gap-5 xl:grid-cols-2">
            <ChartSkeleton />
            <ChartSkeleton />
          </div>
          <TableSkeleton rows={5} columns={5} />
        </div>
      ) : !report ? null : (
        <>
          {loading ? (
            <div className="flex justify-end">
              <InlineLoadingBar />
            </div>
          ) : null}

          {/* 5 Dashboard Summary KPI Cards */}
          <div className="vv-metrics">
            <KpiCard
              label={ui("operations.netSales")}
              value={formatDecimal(d.salesSummary.netSales)}
              icon={IndianRupee}
              tone="blue"
              subtitle={`${d.salesSummary.orderCount} ${ui("operations.orders")}`}
            />
            <KpiCard
              label={ui("navigation.items.purchases")}
              value={formatDecimal(d.purchaseSummary.totalAmount)}
              icon={ShoppingBag}
              tone="violet"
              subtitle={`${ui("operations.outstanding")}: ${formatDecimal(d.purchaseSummary.outstandingAmount)}`}
            />
            <KpiCard
              label={ui("navigation.items.expenses")}
              value={formatDecimal(d.expenseSummary.totalRecorded)}
              icon={Wallet}
              tone="amber"
              subtitle={`${ui("operations.approved")}: ${formatDecimal(d.expenseSummary.approvedSpend)}`}
            />
            <KpiCard
              label={ui("operations.availableUnits")}
              value={d.inventorySummary.totalAvailable}
              icon={Package}
              tone={d.inventorySummary.lowStockCount > 0 ? "danger" : "emerald"}
              subtitle={`${ui("operations.lowStock")}: ${d.inventorySummary.lowStockCount}`}
            />
            <KpiCard
              label={ui("navigation.items.customers")}
              value={d.customerSummary.totalCustomers}
              icon={Users}
              tone="cyan"
              subtitle={`VIP: ${d.customerSummary.vipCustomers}`}
            />
          </div>

          {/* Section Tabs */}
          <div className="inline-flex flex-wrap gap-1 rounded-2xl border border-border bg-surface p-1.5 shadow-xs">
            {[
              { id: "overview", label: "Overview & Trends" },
              { id: "online", label: "Online Store" },
              { id: "sales", label: "Sales Reports" },
              { id: "inventory", label: "Inventory Reports" },
              { id: "purchases", label: "Purchase Reports" },
              { id: "financial", label: "Financial Summary" },
            ].map((t) => (
              <button
                aria-pressed={activeTab === t.id}
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
                  activeTab === t.id
                    ? "bg-primary text-on-primary shadow-xs"
                    : "text-ink-muted hover:bg-surface-muted hover:text-ink"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {activeTab === "online" && (
            <section className="space-y-4 text-ink">
              <p className="rounded-xl border border-border bg-surface px-4 py-3 text-xs text-ink-muted">
                {report.storefrontReport?.attributionNote}
              </p>
              <div className="grid gap-5 lg:grid-cols-2">
                {Object.entries(report.storefrontReport || {})
                  .filter(([, value]) => Array.isArray(value))
                  .map(([key, rows]) => (
                    <div
                      key={key}
                      className="overflow-hidden rounded-card border border-border bg-surface shadow-card"
                    >
                      <div className="border-b border-border px-5 py-3.5">
                        <h3 className="text-sm font-bold capitalize text-ink">{key}</h3>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead>
                            <tr>
                              <th className="px-4 py-2.5">Group</th>
                              <th className="px-4 py-2.5">Count</th>
                              <th className="px-4 py-2.5 text-right">Amount</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-border/60">
                            {rows.length === 0 ? (
                              <tr>
                                <td colSpan={3} className="px-4 py-6 text-center text-ink-muted">
                                  No records in this scope.
                                </td>
                              </tr>
                            ) : (
                              rows.map((row) => (
                                <tr key={row.label}>
                                  <td className="px-4 py-2.5 font-medium text-ink">{row.label}</td>
                                  <td className="px-4 py-2.5 text-ink-muted">{row.count}</td>
                                  <td className="px-4 py-2.5 text-right font-bold text-ink">
                                    {formatDecimal(row.amount)}
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  ))}
              </div>
            </section>
          )}

          {activeTab === "overview" ? (
            <div className="grid gap-6 xl:grid-cols-3">
              <ChartCard
                className="xl:col-span-2"
                title={ui("operations.salesTrendByDate")}
                subtitle="Daily net sales trajectory across selected filters"
                empty={trendChartData.length === 0}
                emptyTitle={ui("operations.noSalesRecordedForTheSelectedFilters")}
                height={290}
              >
                <RevenueAreaChart
                  data={trendChartData}
                  xKey="label"
                  series={[{ key: "netSales", name: ui("operations.netSales"), color: "#236B50" }]}
                  valueFormatter={(v) => formatDecimal(v)}
                  height={290}
                />
              </ChartCard>

              <ChartCard
                title={ui("operations.salesByPaymentMethod")}
                subtitle="Revenue share by payment instrument"
                empty={paymentDonutData.length === 0}
                emptyTitle={ui("operations.noPayments")}
                height={290}
              >
                <CategoryDonutChart
                  data={paymentDonutData}
                  valueFormatter={(v) => formatDecimal(v)}
                  height={290}
                />
              </ChartCard>
            </div>
          ) : activeTab === "sales" ? (
            <div className="space-y-6">
              <div className="grid gap-6 xl:grid-cols-2">
                <ChartCard
                  title={ui("operations.salesByProduct")}
                  subtitle="Top revenue products"
                  empty={productBarData.length === 0}
                  height={260}
                >
                  <HorizontalMetricBarChart
                    data={productBarData}
                    seriesName={ui("operations.revenue")}
                    color="#236B50"
                    valueFormatter={(v) => formatDecimal(v)}
                    height={260}
                  />
                </ChartCard>

                <ChartCard
                  title={ui("operations.salesByBranch")}
                  subtitle="Branch net sales comparison"
                  empty={branchBarData.length === 0}
                  height={260}
                >
                  <MultiSeriesBarChart
                    data={branchBarData}
                    xKey="label"
                    series={[{ key: "netSales", name: ui("operations.netSales"), color: "#78866B" }]}
                    valueFormatter={(v) => formatDecimal(v)}
                    height={260}
                  />
                </ChartCard>
              </div>

              <div className="grid gap-5 xl:grid-cols-2">
                <div className="overflow-hidden rounded-card border border-border bg-surface shadow-card">
                  <div className="border-b border-border px-5 py-3.5 text-sm font-bold text-ink">
                    {ui("operations.salesByProduct")}
                  </div>
                  <div tabIndex={0} className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-border text-left text-xs">
                      <thead>
                        <tr>
                          <th scope="col" className="px-4 py-2.5">{ui("operations.product")}</th>
                          <th scope="col" className="px-4 py-2.5">{ui("operations.netQty")}</th>
                          <th scope="col" className="px-4 py-2.5 text-right">{ui("operations.revenue")}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {report.salesReport.byProduct.map((p) => (
                          <tr key={p.productId}>
                            <td className="px-4 py-2.5 font-semibold text-ink">
                              {p.name} ({p.sku})
                            </td>
                            <td className="px-4 py-2.5">{p.netQuantity}</td>
                            <td className="px-4 py-2.5 text-right font-bold">
                              {formatDecimal(p.revenue)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="overflow-hidden rounded-card border border-border bg-surface shadow-card">
                  <div className="border-b border-border px-5 py-3.5 text-sm font-bold text-ink">
                    {ui("operations.salesByBranch")}
                  </div>
                  <div tabIndex={0} className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-border text-left text-xs">
                      <thead>
                        <tr>
                          <th scope="col" className="px-4 py-2.5">{ui("dashboard.branchFilter")}</th>
                          <th scope="col" className="px-4 py-2.5">{ui("operations.orders")}</th>
                          <th scope="col" className="px-4 py-2.5 text-right">{ui("operations.netSales")}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {report.salesReport.byBranch.map((b) => (
                          <tr key={b.branchId}>
                            <td className="px-4 py-2.5 font-semibold text-ink">{b.label}</td>
                            <td className="px-4 py-2.5">{b.orderCount}</td>
                            <td className="px-4 py-2.5 text-right font-bold">
                              {formatDecimal(b.netSales)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          ) : activeTab === "inventory" ? (
            <div className="overflow-hidden rounded-card border border-border bg-surface shadow-card">
              <div className="border-b border-border px-5 py-3.5 text-sm font-bold text-ink">
                {ui("operations.branchStock")}
              </div>
              <div tabIndex={0} className="overflow-x-auto">
                <table className="min-w-full divide-y divide-border text-left text-xs">
                  <thead>
                    <tr>
                      <th scope="col" className="px-4 py-2.5">{ui("operations.product")}</th>
                      <th scope="col" className="px-4 py-2.5">{ui("dashboard.branchFilter")}</th>
                      <th scope="col" className="px-4 py-2.5">{ui("operations.onHand")}</th>
                      <th scope="col" className="px-4 py-2.5">{ui("operations.available")}</th>
                      <th scope="col" className="px-4 py-2.5">{ui("operations.status")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {report.inventoryReport.currentStock.map((i) => (
                      <tr key={i.id}>
                        <td className="px-4 py-2.5 font-semibold text-ink">
                          {i.productName} ({i.sku})
                        </td>
                        <td className="px-4 py-2.5">{i.branchLabel}</td>
                        <td className="px-4 py-2.5">{i.quantityOnHand}</td>
                        <td className="px-4 py-2.5 font-bold">{i.availableQuantity}</td>
                        <td className="px-4 py-2.5">
                          <Badge tone={i.isLowStock ? "danger" : "success"}>
                            {i.isLowStock ? ui("operations.lowStock") : "Healthy"}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : activeTab === "purchases" ? (
            <div className="space-y-6">
              <ChartCard
                title={ui("operations.purchasesBySupplier")}
                subtitle="Paid vs. outstanding payables by supplier"
                empty={supplierBarData.length === 0}
                height={260}
              >
                <MultiSeriesBarChart
                  data={supplierBarData}
                  xKey="label"
                  stacked
                  series={[
                    { key: "paid", name: ui("operations.paid"), color: "#236B50" },
                    { key: "outstanding", name: ui("operations.outstanding"), color: "#E5A64B" },
                  ]}
                  valueFormatter={(v) => formatDecimal(v)}
                  height={260}
                />
              </ChartCard>

              <div className="overflow-hidden rounded-card border border-border bg-surface shadow-card">
                <div className="border-b border-border px-5 py-3.5 text-sm font-bold text-ink">
                  {ui("operations.purchasesBySupplier")}
                </div>
                <div tabIndex={0} className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-border text-left text-xs">
                    <thead>
                      <tr>
                        <th scope="col" className="px-4 py-2.5">{ui("operations.supplier")}</th>
                        <th scope="col" className="px-4 py-2.5">{ui("operations.orders")}</th>
                        <th scope="col" className="px-4 py-2.5">{ui("operations.total")}</th>
                        <th scope="col" className="px-4 py-2.5">{ui("operations.paid")}</th>
                        <th scope="col" className="px-4 py-2.5 text-right">{ui("operations.outstanding")}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {report.purchaseReport.bySupplier.map((s) => (
                        <tr key={s.supplierId}>
                          <td className="px-4 py-2.5 font-semibold text-ink">
                            {s.companyName}
                          </td>
                          <td className="px-4 py-2.5">{s.orderCount}</td>
                          <td className="px-4 py-2.5">{formatDecimal(s.totalAmount)}</td>
                          <td className="px-4 py-2.5">{formatDecimal(s.paidAmount)}</td>
                          <td className="px-4 py-2.5 text-right font-bold text-danger-700">
                            {formatDecimal(s.outstandingAmount)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ) : (
            /* Financial Summary */
            <div className="space-y-6">
              <div className="vv-metrics">
                <KpiCard
                  label={ui("operations.netSalesRevenue")}
                  value={formatDecimal(report.financialReport.netSalesRevenue)}
                  icon={IndianRupee}
                  tone="blue"
                  subtitle={ui("operations.beforeExpenses")}
                />

                <KpiCard
                  label={`${ui("operations.estimatedCOGS")} & ${ui("operations.grossProfit")}`}
                  value={
                    report.financialReport.grossProfit !== null
                      ? formatDecimal(report.financialReport.grossProfit)
                      : "—"
                  }
                  icon={ShoppingBag}
                  tone="emerald"
                  subtitle={
                    report.financialReport.grossProfit !== null
                      ? `COGS: ${formatDecimal(report.financialReport.estimatedCogs)} · ${ui("operations.margin")}: ${
                          report.financialReport.grossMarginPercent !== null
                            ? `${report.financialReport.grossMarginPercent}%`
                            : "—"
                        }`
                      : ui("operations.insufficientData")
                  }
                />

                <KpiCard
                  label={ui("operations.operatingExpenses")}
                  value={formatDecimal(report.financialReport.totalActiveExpenses)}
                  icon={Wallet}
                  tone="amber"
                  subtitle={`${ui("operations.approved")}: ${formatDecimal(report.financialReport.approvedExpenses)}`}
                />
              </div>

              <ChartCard
                title="Financial Breakdown"
                subtitle="Revenue vs COGS vs Operating Expenses"
                height={260}
              >
                <MultiSeriesBarChart
                  data={[
                    {
                      label: "Summary",
                      revenue: Number(report.financialReport.netSalesRevenue || 0),
                      cogs: Number(report.financialReport.estimatedCogs || 0),
                      expenses: Number(report.financialReport.totalActiveExpenses || 0),
                    },
                  ]}
                  xKey="label"
                  series={[
                    { key: "revenue", name: ui("operations.netSalesRevenue"), color: "#236B50" },
                    { key: "cogs", name: ui("operations.estimatedCOGS"), color: "#78866B" },
                    { key: "expenses", name: ui("operations.operatingExpenses"), color: "#E5A64B" },
                  ]}
                  valueFormatter={(v) => formatDecimal(v)}
                  height={260}
                />
              </ChartCard>
            </div>
          )}
        </>
      )}
    </div>
  );
}
