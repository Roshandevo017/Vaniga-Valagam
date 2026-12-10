"use client";

import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { useSyncedFlash } from "@/components/providers/FlashNotificationProvider";
import { CardSkeleton, InlineLoadingBar, TableSkeleton } from "@/components/ui/LoadingState";
import { fetchJsonWithTimeout, isAbortError, useLatestRequest } from "@/lib/utils/asyncRequest";

export function ReportsAnalyticsClient() {
  const [activeTab, setActiveTab] = useState("overview"); // "overview" | "sales" | "inventory" | "purchases" | "financial"

  const [report, setReport] = useState(null);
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
    if (fromDate) params.set("fromDate", fromDate);
    if (toDate) params.set("toDate", toDate);
    if (branchId !== "all") params.set("branchId", branchId);
    if (categoryId !== "all") params.set("categoryId", categoryId);
    if (productId !== "all") params.set("productId", productId);
    return params;
  }, [fromDate, toDate, branchId, categoryId, productId]);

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
      <div className="grid gap-3 rounded-2xl border border-border bg-surface p-4 shadow-xs md:grid-cols-6">
        <div>
          <label className="block text-[11px] font-semibold text-ink-muted">From Date</label>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="mt-1 w-full rounded-xl border border-border px-3 py-1.5 text-xs"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-ink-muted">To Date</label>
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="mt-1 w-full rounded-xl border border-border px-3 py-1.5 text-xs"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-ink-muted">Branch</label>
          <select
            value={branchId}
            onChange={(e) => setBranchId(e.target.value)}
            className="mt-1 w-full rounded-xl border border-border px-3 py-1.5 text-xs"
          >
            <option value="all">All Branches</option>
            {(report?.filters?.branches || []).map((b) => (
              <option key={b.id} value={b.id}>
                {b.code} · {b.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-ink-muted">Category</label>
          <select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className="mt-1 w-full rounded-xl border border-border px-3 py-1.5 text-xs"
          >
            <option value="all">All Categories</option>
            {(report?.filters?.categories || []).map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-ink-muted">Product</label>
          <select
            value={productId}
            onChange={(e) => setProductId(e.target.value)}
            className="mt-1 w-full rounded-xl border border-border px-3 py-1.5 text-xs"
          >
            <option value="all">All Products</option>
            {(report?.filters?.products || []).map((p) => (
              <option key={p.id} value={p.id}>
                {p.sku} · {p.name}
              </option>
            ))}
          </select>
        </div>
        <div className="flex items-end">
          <button
            type="button"
            onClick={handleExportCsv}
            className="w-full rounded-xl bg-brand-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-brand-700"
          >
            Export CSV
          </button>
        </div>
      </div>

      {loading && !report ? (
        <div className="space-y-4">
          <CardSkeleton count={5} columnsClass="grid gap-4 sm:grid-cols-2 lg:grid-cols-5" />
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
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <div className="rounded-2xl border border-border bg-surface p-4 shadow-xs">
              <p className="text-xs font-semibold text-ink-muted">Net Sales</p>
              <p className="mt-1 text-xl font-bold text-ink">
                {d.salesSummary.netSales.toFixed(2)}
              </p>
              <p className="text-[11px] text-ink-muted">
                {d.salesSummary.orderCount} order(s)
              </p>
            </div>
            <div className="rounded-2xl border border-border bg-surface p-4 shadow-xs">
              <p className="text-xs font-semibold text-ink-muted">Purchases</p>
              <p className="mt-1 text-xl font-bold text-ink">
                {d.purchaseSummary.totalAmount.toFixed(2)}
              </p>
              <p className="text-[11px] text-ink-muted">
                Out: {d.purchaseSummary.outstandingAmount.toFixed(2)}
              </p>
            </div>
            <div className="rounded-2xl border border-border bg-surface p-4 shadow-xs">
              <p className="text-xs font-semibold text-ink-muted">Expenses</p>
              <p className="mt-1 text-xl font-bold text-ink">
                {d.expenseSummary.totalRecorded.toFixed(2)}
              </p>
              <p className="text-[11px] text-ink-muted">
                Approved: {d.expenseSummary.approvedSpend.toFixed(2)}
              </p>
            </div>
            <div className="rounded-2xl border border-border bg-surface p-4 shadow-xs">
              <p className="text-xs font-semibold text-ink-muted">Inventory Avail.</p>
              <p className="mt-1 text-xl font-bold text-ink">
                {d.inventorySummary.totalAvailable}
              </p>
              <p className="text-[11px] text-danger-700">
                Low Stock: {d.inventorySummary.lowStockCount}
              </p>
            </div>
            <div className="rounded-2xl border border-border bg-surface p-4 shadow-xs">
              <p className="text-xs font-semibold text-ink-muted">Customers</p>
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
              { id: "sales", label: "Sales Reports" },
              { id: "inventory", label: "Inventory Reports" },
              { id: "purchases", label: "Purchase Reports" },
              { id: "financial", label: "Financial Summary" },
            ].map((t) => (
              <button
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

          {activeTab === "overview" ? (
            <div className="grid gap-5 lg:grid-cols-2">
              {/* Sales Trend Chart */}
              <div className="rounded-2xl border border-border bg-surface p-5 shadow-xs">
                <h3 className="text-sm font-bold text-ink">Sales Trend by Date</h3>
                {report.salesReport.byDate.length === 0 ? (
                  <p className="mt-3 text-xs text-ink-muted">No sales in selected range.</p>
                ) : (
                  <div className="mt-4 space-y-2.5">
                    {report.salesReport.byDate.map((row) => {
                      const pct = Math.max(4, Math.round((row.netSales / maxSalesDay) * 100));
                      return (
                        <div key={row.date} className="space-y-1 text-xs">
                          <div className="flex justify-between">
                            <span className="font-mono">{row.date}</span>
                            <span className="font-bold">
                              {row.netSales.toFixed(2)} ({row.orderCount} orders)
                            </span>
                          </div>
                          <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface-muted">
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
              <div className="rounded-2xl border border-border bg-surface p-5 shadow-xs">
                <h3 className="text-sm font-bold text-ink">Sales by Payment Method</h3>
                {report.salesReport.byPaymentMethod.length === 0 ? (
                  <p className="mt-3 text-xs text-ink-muted">No payment records found.</p>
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
                        <span className="font-bold text-ink">{pm.amount.toFixed(2)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          ) : activeTab === "sales" ? (
            <div className="grid gap-5 lg:grid-cols-2">
              <div className="overflow-hidden rounded-2xl border border-border bg-surface shadow-xs">
                <div className="border-b border-border px-5 py-3 text-sm font-bold text-ink">
                  Sales by Product
                </div>
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-border text-left text-xs">
                    <thead className="bg-surface-muted/60 uppercase text-ink-muted">
                      <tr>
                        <th className="px-4 py-2.5">Product</th>
                        <th className="px-4 py-2.5">Net Qty</th>
                        <th className="px-4 py-2.5 text-right">Revenue</th>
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
                            {p.revenue.toFixed(2)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="overflow-hidden rounded-2xl border border-border bg-surface shadow-xs">
                <div className="border-b border-border px-5 py-3 text-sm font-bold text-ink">
                  Sales by Branch
                </div>
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-border text-left text-xs">
                    <thead className="bg-surface-muted/60 uppercase text-ink-muted">
                      <tr>
                        <th className="px-4 py-2.5">Branch</th>
                        <th className="px-4 py-2.5">Orders</th>
                        <th className="px-4 py-2.5 text-right">Net Sales</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {report.salesReport.byBranch.map((b) => (
                        <tr key={b.branchId}>
                          <td className="px-4 py-2.5 font-semibold text-ink">{b.label}</td>
                          <td className="px-4 py-2.5">{b.orderCount}</td>
                          <td className="px-4 py-2.5 text-right font-bold">
                            {b.netSales.toFixed(2)}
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
              <div className="overflow-hidden rounded-2xl border border-border bg-surface shadow-xs">
                <div className="border-b border-border px-5 py-3 text-sm font-bold text-ink">
                  Branch-Wise Stock &amp; Low Stock
                </div>
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-border text-left text-xs">
                    <thead className="bg-surface-muted/60 uppercase text-ink-muted">
                      <tr>
                        <th className="px-4 py-2.5">Product</th>
                        <th className="px-4 py-2.5">Branch</th>
                        <th className="px-4 py-2.5">On Hand</th>
                        <th className="px-4 py-2.5">Available</th>
                        <th className="px-4 py-2.5">Status</th>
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
                              {i.isLowStock ? "Low Stock" : "Healthy"}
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
            <div className="overflow-hidden rounded-2xl border border-border bg-surface shadow-xs">
              <div className="border-b border-border px-5 py-3 text-sm font-bold text-ink">
                Purchases by Supplier
              </div>
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-border text-left text-xs">
                  <thead className="bg-surface-muted/60 uppercase text-ink-muted">
                    <tr>
                      <th className="px-4 py-2.5">Supplier</th>
                      <th className="px-4 py-2.5">Orders</th>
                      <th className="px-4 py-2.5">Total</th>
                      <th className="px-4 py-2.5">Paid</th>
                      <th className="px-4 py-2.5 text-right">Outstanding</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {report.purchaseReport.bySupplier.map((s) => (
                      <tr key={s.supplierId}>
                        <td className="px-4 py-2.5 font-semibold text-ink">
                          {s.companyName}
                        </td>
                        <td className="px-4 py-2.5">{s.orderCount}</td>
                        <td className="px-4 py-2.5">{s.totalAmount.toFixed(2)}</td>
                        <td className="px-4 py-2.5">{s.paidAmount.toFixed(2)}</td>
                        <td className="px-4 py-2.5 text-right font-bold text-danger-700">
                          {s.outstandingAmount.toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            /* Financial Summary */
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div className="rounded-2xl border border-border bg-surface p-5 shadow-xs">
                <p className="text-xs font-semibold text-ink-muted">Net Sales Revenue</p>
                <p className="mt-1 text-2xl font-bold text-ink">
                  {report.financialReport.netSalesRevenue.toFixed(2)}
                </p>
                <p className="mt-1 text-[11px] text-ink-muted">
                  Revenue (before COGS and operating expenses)
                </p>
              </div>

              <div className="rounded-2xl border border-border bg-surface p-5 shadow-xs">
                <p className="text-xs font-semibold text-ink-muted">
                  Estimated COGS &amp; Gross Profit
                </p>
                {report.financialReport.grossProfit !== null ? (
                  <>
                    <p className="mt-1 text-2xl font-bold text-success-700">
                      {report.financialReport.grossProfit.toFixed(2)}
                    </p>
                    <p className="mt-1 text-[11px] text-ink-muted">
                      COGS: {report.financialReport.estimatedCogs.toFixed(2)} &middot; Margin:{" "}
                      {report.financialReport.grossMarginPercent !== null
                        ? `${report.financialReport.grossMarginPercent}%`
                        : "—"}
                    </p>
                  </>
                ) : (
                  <p className="mt-2 text-xs text-ink-muted">
                    Insufficient cost/sales item data to compute gross profit.
                  </p>
                )}
              </div>

              <div className="rounded-2xl border border-border bg-surface p-5 shadow-xs">
                <p className="text-xs font-semibold text-ink-muted">Operating Expenses</p>
                <p className="mt-1 text-2xl font-bold text-ink">
                  {report.financialReport.totalActiveExpenses.toFixed(2)}
                </p>
                <p className="mt-1 text-[11px] text-ink-muted">
                  Approved: {report.financialReport.approvedExpenses.toFixed(2)}
                </p>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
