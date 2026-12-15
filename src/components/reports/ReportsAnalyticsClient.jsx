"use client";

import { useTranslation } from "@/components/providers/LanguageProvider";
import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { useSyncedFlash } from "@/components/providers/FlashNotificationProvider";
import { CardSkeleton, InlineLoadingBar, TableSkeleton } from "@/components/ui/LoadingState";
import { fetchJsonWithTimeout, isAbortError, useLatestRequest } from "@/lib/utils/asyncRequest";

export function ReportsAnalyticsClient() {
  const { formatDecimal, t: ui } = useTranslation();
  const [activeTab, setActiveTab] = useState("overview"); // "overview" | "sales" | "inventory" | "purchases" | "financial"

  const [report, setReport] = useState(null);
  const [channel, setChannel] = useState("all");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [branchId, setBranchId] = useState("all");
  const [categoryId, setCategoryId] = useState("all");
  const [productId, setProductId] = useState("all");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useSyncedFlash(error, "");
  const { beginRequest, isCurrent } = useLatestRequest();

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
        setError(json?.error?.message || "Unable to load reports.");
        return;
      }
      setReport(json.data.report);
    } catch (err) {
      if (isAbortError(err) || !isCurrent(requestId)) return;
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

  function handleExportCsv() {
    const params = buildQueryParams();
    const section = activeTab === "overview" ? "sales" : activeTab;
    params.set("format", "csv");
    params.set("section", section);
    window.location.href = `/api/v1/reports?${params.toString()}`;
  }

  const d = report?.dashboard;
  const maxSalesDay = Math.max(
    1,
    ...(report?.salesReport?.byDate || []).map((x) => Number(x.netSales || 0))
  );

  return (
    <div className="space-y-6">
      {/* Filter Toolbar */}
      <div className="vv-filters rounded-card border border-border bg-surface p-4 shadow-card">
        <label className="text-xs text-ink">Sales channel<select className="mt-1 w-full rounded-xl border border-border bg-surface p-2 text-ink" value={channel} onChange={e => setChannel(e.target.value)}><option value="all">All sales</option><option value="online">Online store</option><option value="offline">In-store sales</option></select></label>
        <div>
          <label className="block min-w-0">
            <span className="block text-[11px] font-semibold text-ink-muted">{ui("operations.fromDate")}</span>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-ink focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
            />
          </label>
        </div>
        <div>
          <label className="block min-w-0">
            <span className="block text-[11px] font-semibold text-ink-muted">{ui("operations.toDate")}</span>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-ink focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
            />
          </label>
        </div>
        <div>
          <label className="block min-w-0">
            <span className="block text-[11px] font-semibold text-ink-muted">{ui("dashboard.branchFilter")}</span>
            <select
              value={branchId}
              onChange={(e) => setBranchId(e.target.value)}
              className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-ink focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
            >
              <option value="all">{ui("navigation.workspace.allBranches")}</option>
              {(report?.filters?.branches || []).map((b) => (
                <option key={b.id} value={b.id}>
                  {b.code} · {b.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div>
          <label className="block min-w-0">
            <span className="block text-[11px] font-semibold text-ink-muted">{ui("operations.category")}</span>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-ink focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
            >
              <option value="all">{ui("operations.allCategories")}</option>
              {(report?.filters?.categories || []).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div>
          <label className="block min-w-0">
            <span className="block text-[11px] font-semibold text-ink-muted">{ui("operations.product")}</span>
            <select
              value={productId}
              onChange={(e) => setProductId(e.target.value)}
              className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-ink focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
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
        <div className="flex items-end">
          <button
            type="button"
            onClick={handleExportCsv}
            className="w-full rounded-xl bg-brand-600 px-3.5 py-2.5 text-xs font-semibold text-white shadow-[var(--shadow-card)] transition hover:bg-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
          >
            {ui("common.exportCsv")}
          </button>
        </div>
      </div>

      {loading && !report ? (
        <div className="space-y-4">
          <CardSkeleton count={5} columnsClass="vv-metrics" />
          <TableSkeleton rows={5} columns={5} />
        </div>
      ) : !report ? null : (
        <>
          {loading ? (
            <div className="flex justify-end">
              <InlineLoadingBar />
            </div>
          ) : null}
          {/* 5 Dashboard Summary Cards */}
          <div className="vv-metrics">
            <div className="rounded-[var(--radius-xl)] border border-border bg-surface p-4 shadow-[var(--shadow-card)]">
              <p className="text-xs font-semibold text-ink-muted">{ui("operations.netSales")}</p>
              <p className="mt-1 text-xl font-bold text-ink">
                {formatDecimal(d.salesSummary.netSales)}
              </p>
              <p className="text-[11px] text-ink-muted">
                {d.salesSummary.orderCount} {ui("operations.orders")}
              </p>
            </div>
            <div className="rounded-[var(--radius-xl)] border border-border bg-surface p-4 shadow-[var(--shadow-card)]">
              <p className="text-xs font-semibold text-ink-muted">{ui("navigation.items.purchases")}</p>
              <p className="mt-1 text-xl font-bold text-ink">
                {formatDecimal(d.purchaseSummary.totalAmount)}
              </p>
              <p className="text-[11px] text-ink-muted">
                {ui("operations.outstanding")}: {formatDecimal(d.purchaseSummary.outstandingAmount)}
              </p>
            </div>
            <div className="rounded-[var(--radius-xl)] border border-border bg-surface p-4 shadow-[var(--shadow-card)]">
              <p className="text-xs font-semibold text-ink-muted">{ui("navigation.items.expenses")}</p>
              <p className="mt-1 text-xl font-bold text-ink">
                {formatDecimal(d.expenseSummary.totalRecorded)}
              </p>
              <p className="text-[11px] text-ink-muted">
                {ui("operations.approved")}: {formatDecimal(d.expenseSummary.approvedSpend)}
              </p>
            </div>
            <div className="rounded-[var(--radius-xl)] border border-border bg-surface p-4 shadow-[var(--shadow-card)]">
              <p className="text-xs font-semibold text-ink-muted">{ui("operations.availableUnits")}</p>
              <p className="mt-1 text-xl font-bold text-ink">
                {d.inventorySummary.totalAvailable}
              </p>
              <p className="text-[11px] text-danger-700">
                {ui("operations.lowStock")}: {d.inventorySummary.lowStockCount}
              </p>
            </div>
            <div className="rounded-[var(--radius-xl)] border border-border bg-surface p-4 shadow-[var(--shadow-card)]">
              <p className="text-xs font-semibold text-ink-muted">{ui("navigation.items.customers")}</p>
              <p className="mt-1 text-xl font-bold text-ink">
                {d.customerSummary.totalCustomers}
              </p>
              <p className="text-[11px] text-ink-muted">
                VIP: {d.customerSummary.vipCustomers}
              </p>
            </div>
          </div>

          {/* Section Tabs */}
          <div className="inline-flex flex-wrap rounded-xl border border-border bg-surface p-1">
            {[
              { id: "overview", label: "Overview & Trends" },
              { id: "online", label: "Online Store" },
              { id: "sales", label: "Sales Reports" },
              { id: "inventory", label: "Inventory Reports" },
              { id: "purchases", label: "Purchase Reports" },
              { id: "financial", label: "Financial Summary" },
            ].map((t) => (
              <button aria-pressed={activeTab === t.id}
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`rounded-lg px-4 py-2 text-xs font-semibold transition ${
                  activeTab === t.id ? "bg-brand-600 text-white" : "text-ink-muted"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {activeTab === "online" && <section className="space-y-4 text-ink"><p>{report.storefrontReport?.attributionNote}</p>{Object.entries(report.storefrontReport || {}).filter(([, value]) => Array.isArray(value)).map(([key, rows]) => <div key={key} className="rounded-xl border border-border bg-surface p-4"><h3 className="font-semibold capitalize">{key}</h3><table className="mt-3 w-full text-left text-sm"><thead><tr><th>Group</th><th>Count</th><th>Amount</th></tr></thead><tbody>{rows.map(row => <tr key={row.label}><td>{row.label}</td><td>{row.count}</td><td>{formatDecimal(row.amount)}</td></tr>)}</tbody></table>{!rows.length && <p>No records in this scope.</p>}</div>)}</section>}
          {activeTab === "overview" ? (
            <div className="grid gap-5 xl:grid-cols-2">
              {/* Sales Trend Chart */}
              <div className="rounded-[var(--radius-xl)] border border-border bg-surface p-5 shadow-[var(--shadow-card)]">
                <h3 className="text-sm font-bold text-ink">{ui("operations.salesTrendByDate")}</h3>
                {report.salesReport.byDate.length === 0 ? (
                  <p className="mt-3 text-xs text-ink-muted">{ui("operations.noSalesRecordedForTheSelectedFilters")}</p>
                ) : (
                  <div className="mt-4 max-h-96 space-y-2.5 overflow-y-auto pr-2">
                    {report.salesReport.byDate.map((row) => {
                      const pct = Math.max(4, Math.round((row.netSales / maxSalesDay) * 100));
                      return (
                        <div key={row.date} className="space-y-1 text-xs">
                          <div className="flex flex-wrap justify-between gap-x-3">
                            <span className="font-mono">{row.date}</span>
                            <span className="font-bold">
                              {formatDecimal(row.netSales)} ({row.orderCount} {ui("operations.orders")})
                            </span>
                          </div>
                          <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface-subtle">
                            <div
                              className="h-full rounded-full bg-brand-600"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Payment Methods */}
              <div className="rounded-[var(--radius-xl)] border border-border bg-surface p-5 shadow-[var(--shadow-card)]">
                <h3 className="text-sm font-bold text-ink">{ui("operations.salesByPaymentMethod")}</h3>
                {report.salesReport.byPaymentMethod.length === 0 ? (
                  <p className="mt-3 text-xs text-ink-muted">{ui("operations.noPayments")}</p>
                ) : (
                  <ul className="mt-4 space-y-2 text-xs">
                    {report.salesReport.byPaymentMethod.map((pm) => (
                      <li
                        key={pm.method}
                        className="flex items-center justify-between rounded-xl border border-border p-3"
                      >
                        <span className="font-semibold text-ink">
                          {pm.method} ({pm.count})
                        </span>
                        <span className="font-bold text-ink">{formatDecimal(pm.amount)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          ) : activeTab === "sales" ? (
            <div className="grid gap-5 xl:grid-cols-2">
              <div className="overflow-hidden rounded-[var(--radius-xl)] border border-border bg-surface shadow-[var(--shadow-card)]">
                <div className="border-b border-border px-5 py-3 text-sm font-bold text-ink">
                  {ui("operations.salesByProduct")}
                </div>
                <div tabIndex={0} className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-border text-left text-xs">
                    <thead className="bg-surface-muted/60 uppercase text-ink-muted">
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

              <div className="overflow-hidden rounded-[var(--radius-xl)] border border-border bg-surface shadow-[var(--shadow-card)]">
                <div className="border-b border-border px-5 py-3 text-sm font-bold text-ink">
                  {ui("operations.salesByBranch")}
                </div>
                <div tabIndex={0} className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-border text-left text-xs">
                    <thead className="bg-surface-muted/60 uppercase text-ink-muted">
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
          ) : activeTab === "inventory" ? (
            <div className="space-y-5">
              <div className="overflow-hidden rounded-[var(--radius-xl)] border border-border bg-surface shadow-[var(--shadow-card)]">
                <div className="border-b border-border px-5 py-3 text-sm font-bold text-ink">
                  {ui("operations.branchStock")}
                </div>
                <div tabIndex={0} className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-border text-left text-xs">
                    <thead className="bg-surface-muted/60 uppercase text-ink-muted">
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
            </div>
          ) : activeTab === "purchases" ? (
            <div className="overflow-hidden rounded-[var(--radius-xl)] border border-border bg-surface shadow-[var(--shadow-card)]">
              <div className="border-b border-border px-5 py-3 text-sm font-bold text-ink">
                {ui("operations.purchasesBySupplier")}
              </div>
              <div tabIndex={0} className="overflow-x-auto">
                <table className="min-w-full divide-y divide-border text-left text-xs">
                  <thead className="bg-surface-muted/60 uppercase text-ink-muted">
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
          ) : (
            /* Financial Summary */
            <div className="vv-metrics">
              <div className="rounded-[var(--radius-xl)] border border-border bg-surface p-5 shadow-[var(--shadow-card)]">
                <p className="text-xs font-semibold text-ink-muted">{ui("operations.netSalesRevenue")}</p>
                <p className="mt-1 text-2xl font-bold text-ink">
                  {formatDecimal(report.financialReport.netSalesRevenue)}
                </p>
                <p className="mt-1 text-[11px] text-ink-muted">
                  {ui("operations.beforeExpenses")}
                </p>
              </div>

              <div className="rounded-[var(--radius-xl)] border border-border bg-surface p-5 shadow-[var(--shadow-card)]">
                <p className="text-xs font-semibold text-ink-muted">
                  {ui("operations.estimatedCOGS")} &amp; {ui("operations.grossProfit")}
                </p>
                {report.financialReport.grossProfit !== null ? (
                  <>
                    <p className="mt-1 text-2xl font-bold text-success-700">
                      {formatDecimal(report.financialReport.grossProfit)}
                    </p>
                    <p className="mt-1 text-[11px] text-ink-muted">
                      COGS: {formatDecimal(report.financialReport.estimatedCogs)} &middot; {ui("operations.margin")}:{" "}
                      {report.financialReport.grossMarginPercent !== null
                        ? `${report.financialReport.grossMarginPercent}%`
                        : "—"}
                    </p>
                  </>
                ) : (
                  <p className="mt-2 text-xs text-ink-muted">
                    {ui("operations.insufficientData")}
                  </p>
                )}
              </div>

              <div className="rounded-[var(--radius-xl)] border border-border bg-surface p-5 shadow-[var(--shadow-card)]">
                <p className="text-xs font-semibold text-ink-muted">{ui("operations.operatingExpenses")}</p>
                <p className="mt-1 text-2xl font-bold text-ink">
                  {formatDecimal(report.financialReport.totalActiveExpenses)}
                </p>
                <p className="mt-1 text-[11px] text-ink-muted">
                  {ui("operations.approved")}: {formatDecimal(report.financialReport.approvedExpenses)}
                </p>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
