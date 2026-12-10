"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSyncedFlash } from "@/components/providers/FlashNotificationProvider";
import { CardSkeleton, InlineLoadingBar } from "@/components/ui/LoadingState";
import { fetchJsonWithTimeout, isAbortError, useLatestRequest } from "@/lib/utils/asyncRequest";

function formatMoney(val) {
  return `₹${Number(val || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function MainDashboardClient() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useSyncedFlash(error, "");
  const { beginRequest, isCurrent } = useLatestRequest();

  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [branchId, setBranchId] = useState("all");
  const [categoryId, setCategoryId] = useState("all");

  const loadDashboard = useCallback(async () => {
    const { requestId, signal } = beginRequest();
    setLoading(true);
    setError("");
    try {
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
        throw new Error(json?.error?.message || "Failed to load dashboard data.");
      }
      setData(json.data);
    } catch (err) {
      if (isAbortError(err) || !isCurrent(requestId)) return;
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

  function applyPreset(days) {
    if (!days) {
      setFromDate("");
      setToDate("");
      return;
    }
    const end = new Date();
    const start = new Date(end.getTime() - (days - 1) * 24 * 60 * 60 * 1000);
    setFromDate(start.toISOString().slice(0, 10));
    setToDate(end.toISOString().slice(0, 10));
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

  const maxDailySales = Math.max(
    1,
    ...(sales?.byDate || []).map((d) => Number(d.netSales || 0))
  );

  return (
    <div className="space-y-6">
      {/* Filters Bar */}
      <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-border bg-surface p-4 shadow-xs">
        <div>
          <label className="block text-[11px] font-semibold text-ink-subtle">
            From Date
          </label>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="mt-1 rounded-xl border border-border bg-surface px-3 py-1.5 text-xs text-ink"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-ink-subtle">
            To Date
          </label>
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="mt-1 rounded-xl border border-border bg-surface px-3 py-1.5 text-xs text-ink"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-ink-subtle">
            Branch
          </label>
          <select
            value={branchId}
            onChange={(e) => setBranchId(e.target.value)}
            className="mt-1 rounded-xl border border-border bg-surface px-3 py-1.5 text-xs text-ink"
          >
            <option value="all">All Authorized Branches</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.code} &middot; {b.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-ink-subtle">
            Category
          </label>
          <select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className="mt-1 rounded-xl border border-border bg-surface px-3 py-1.5 text-xs text-ink"
          >
            <option value="all">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div className="ml-auto flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => applyPreset(null)}
            className="rounded-lg border border-border px-2.5 py-1.5 text-xs font-semibold text-ink-muted hover:bg-brand-50 hover:text-brand-700"
          >
            All Time
          </button>
          <button
            type="button"
            onClick={() => applyPreset(7)}
            className="rounded-lg border border-border px-2.5 py-1.5 text-xs font-semibold text-ink-muted hover:bg-brand-50 hover:text-brand-700"
          >
            7 Days
          </button>
          <button
            type="button"
            onClick={() => applyPreset(30)}
            className="rounded-lg border border-border px-2.5 py-1.5 text-xs font-semibold text-ink-muted hover:bg-brand-50 hover:text-brand-700"
          >
            30 Days
          </button>
        </div>
      </div>

      {loading && !data ? (
        <CardSkeleton count={5} columnsClass="grid gap-4 sm:grid-cols-2 lg:grid-cols-5" />
      ) : null}

      {loading && data ? (
        <div className="flex justify-end">
          <InlineLoadingBar />
        </div>
      ) : null}

      {data ? (
        <>
          {/* Role-Scoped KPI Overview Cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {sales ? (
              <div className="rounded-2xl border border-border bg-surface p-5 shadow-xs">
                <div className="text-[11px] font-bold uppercase tracking-wide text-ink-subtle">
                  Net Sales Revenue
                </div>
                <div className="mt-2 text-2xl font-extrabold text-ink">
                  {formatMoney(sales.totals.netSales)}
                </div>
                <div className="mt-1 text-xs text-ink-muted">
                  {sales.totals.orderCount} order(s) &bull; Tax{" "}
                  {formatMoney(sales.totals.taxCollected)}
                </div>
              </div>
            ) : null}

            {purchases ? (
              <div className="rounded-2xl border border-border bg-surface p-5 shadow-xs">
                <div className="text-[11px] font-bold uppercase tracking-wide text-ink-subtle">
                  Purchases
                </div>
                <div className="mt-2 text-2xl font-extrabold text-ink">
                  {formatMoney(purchases.totals.totalAmount)}
                </div>
                <div className="mt-1 text-xs text-ink-muted">
                  {purchases.totals.orderCount} PO(s) &bull; Due{" "}
                  {formatMoney(purchases.totals.outstandingAmount)}
                </div>
              </div>
            ) : null}

            {expenses ? (
              <div className="rounded-2xl border border-border bg-surface p-5 shadow-xs">
                <div className="text-[11px] font-bold uppercase tracking-wide text-ink-subtle">
                  Expenses
                </div>
                <div className="mt-2 text-2xl font-extrabold text-ink">
                  {formatMoney(expenses.totalRecorded)}
                </div>
                <div className="mt-1 text-xs text-ink-muted">
                  Approved: {formatMoney(expenses.approvedSpend)}
                </div>
              </div>
            ) : null}

            {inventory ? (
              <div className="rounded-2xl border border-border bg-surface p-5 shadow-xs">
                <div className="text-[11px] font-bold uppercase tracking-wide text-ink-subtle">
                  Inventory &amp; Alerts
                </div>
                <div className="mt-2 text-2xl font-extrabold text-ink">
                  {inventory.totals.totalAvailableUnits} units
                </div>
                <div className="mt-1 text-xs">
                  <span className="text-ink-muted">
                    {inventory.totals.totalSkus} SKUs &bull;{" "}
                  </span>
                  <span
                    className={
                      inventory.totals.lowStockCount > 0
                        ? "font-bold text-rose-600"
                        : "text-emerald-700"
                    }
                  >
                    {inventory.totals.lowStockCount} low stock
                  </span>
                </div>
              </div>
            ) : null}

            {customers ? (
              <div className="rounded-2xl border border-border bg-surface p-5 shadow-xs">
                <div className="text-[11px] font-bold uppercase tracking-wide text-ink-subtle">
                  Customers
                </div>
                <div className="mt-2 text-2xl font-extrabold text-ink">
                  {customers.totalCustomers}
                </div>
                <div className="mt-1 text-xs text-ink-muted">
                  {customers.activeCustomers} active &bull;{" "}
                  {customers.totalLoyaltyPoints} pts
                </div>
              </div>
            ) : null}
          </div>

          {/* Analytics Row: Sales Trends & Revenue Summary */}
          <div className="grid gap-6 lg:grid-cols-3">
            {sales ? (
              <div className="rounded-2xl border border-border bg-surface p-5 shadow-xs lg:col-span-2">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-base font-bold text-ink">Sales Trends</h2>
                    <p className="text-xs text-ink-subtle">
                      Daily net sales revenue from completed &amp; pending orders
                    </p>
                  </div>
                  {vis.canViewFinancials ? (
                    <Link
                      href="/dashboard/reports"
                      className="text-xs font-semibold text-brand-700 hover:underline"
                    >
                      Full Reports &rarr;
                    </Link>
                  ) : null}
                </div>

                {sales.byDate.length === 0 ? (
                  <div className="mt-6 rounded-xl border border-dashed border-border p-8 text-center text-xs text-ink-subtle">
                    No sales recorded for the selected filters.
                  </div>
                ) : (
                  <div className="mt-5 flex h-44 items-end gap-2 overflow-x-auto pb-2">
                    {sales.byDate.slice(-14).map((d) => {
                      const pct = Math.max(
                        6,
                        Math.round((Number(d.netSales || 0) / maxDailySales) * 100)
                      );
                      return (
                        <div
                          key={d.date}
                          className="flex min-w-[44px] flex-1 flex-col items-center gap-1.5"
                          title={`${d.date}: ${formatMoney(d.netSales)} (${d.orderCount} orders)`}
                        >
                          <span className="text-[10px] font-semibold text-ink-muted">
                            {Number(d.netSales || 0).toFixed(0)}
                          </span>
                          <div className="flex h-28 w-full items-end rounded-lg bg-surface-subtle p-1">
                            <div
                              style={{ height: `${pct}%` }}
                              className="w-full rounded-md bg-brand-600 transition-all duration-300"
                            />
                          </div>
                          <span className="text-[10px] text-ink-subtle">
                            {d.date.slice(5)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : null}

            {financials ? (
              <div className="rounded-2xl border border-border bg-surface p-5 shadow-xs">
                <h2 className="text-base font-bold text-ink">Revenue Summary</h2>
                <p className="text-xs text-ink-subtle">
                  Revenue and gross profit (never equating revenue to profit)
                </p>
                <dl className="mt-4 space-y-2.5 text-sm">
                  <div className="flex justify-between">
                    <dt className="text-ink-muted">Net Sales Revenue</dt>
                    <dd className="font-bold text-ink">
                      {formatMoney(financials.netSalesRevenue)}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-ink-muted">Estimated COGS</dt>
                    <dd className="font-semibold text-ink">
                      {financials.cogsAvailable
                        ? formatMoney(financials.estimatedCogs)
                        : "Unavailable"}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-ink-muted">Gross Profit</dt>
                    <dd className="font-bold text-emerald-700">
                      {financials.cogsAvailable && financials.grossProfit !== null
                        ? `${formatMoney(financials.grossProfit)} (${financials.grossMarginPercent}%)`
                        : "Cost data required"}
                    </dd>
                  </div>
                  <div className="flex justify-between border-t border-border pt-2">
                    <dt className="text-ink-muted">Recorded Expenses</dt>
                    <dd className="font-semibold text-rose-700">
                      {formatMoney(financials.totalActiveExpenses)}
                    </dd>
                  </div>
                </dl>
              </div>
            ) : null}
          </div>

          {/* Performance & Alerts Tables */}
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Top Products */}
            {sales ? (
              <div className="overflow-x-auto rounded-2xl border border-border bg-surface shadow-xs">
                <div className="flex items-center justify-between border-b border-border px-5 py-4">
                  <h2 className="text-base font-bold text-ink">Product Performance</h2>
                  <Link
                    href="/dashboard/products"
                    className="text-xs font-semibold text-brand-700 hover:underline"
                  >
                    Products &rarr;
                  </Link>
                </div>
                <table className="min-w-full divide-y divide-border text-left text-xs">
                  <thead className="bg-surface-subtle font-semibold uppercase text-ink-subtle">
                    <tr>
                      <th className="px-4 py-3">Product</th>
                      <th className="px-4 py-3">Units Sold</th>
                      <th className="px-4 py-3 text-right">Revenue</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {sales.byProduct.length === 0 ? (
                      <tr>
                        <td colSpan={3} className="px-4 py-6 text-center text-ink-subtle">
                          No product sales recorded yet.
                        </td>
                      </tr>
                    ) : (
                      sales.byProduct.map((p) => (
                        <tr key={p.productId}>
                          <td className="px-4 py-3 font-medium text-ink">
                            {p.productName}
                            <span className="ml-1.5 font-mono text-[10px] text-ink-subtle">
                              {p.sku}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-ink-muted">{p.unitsSold}</td>
                          <td className="px-4 py-3 text-right font-semibold text-ink">
                            {formatMoney(p.revenue)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            ) : null}

            {/* Low-Stock Alerts */}
            {inventory ? (
              <div className="overflow-x-auto rounded-2xl border border-border bg-surface shadow-xs">
                <div className="flex items-center justify-between border-b border-border px-5 py-4">
                  <h2 className="text-base font-bold text-ink">Low-Stock Alerts</h2>
                  <Link
                    href="/dashboard/inventory"
                    className="text-xs font-semibold text-brand-700 hover:underline"
                  >
                    Inventory &rarr;
                  </Link>
                </div>
                <table className="min-w-full divide-y divide-border text-left text-xs">
                  <thead className="bg-surface-subtle font-semibold uppercase text-ink-subtle">
                    <tr>
                      <th className="px-4 py-3">Product</th>
                      <th className="px-4 py-3">Branch</th>
                      <th className="px-4 py-3 text-right">Avail / Reorder</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {inventory.lowStockAlerts.length === 0 ? (
                      <tr>
                        <td colSpan={3} className="px-4 py-6 text-center text-emerald-700">
                          All stocked items are above reorder levels.
                        </td>
                      </tr>
                    ) : (
                      inventory.lowStockAlerts.map((item) => (
                        <tr key={item.id}>
                          <td className="px-4 py-3 font-medium text-ink">
                            {item.productName}
                          </td>
                          <td className="px-4 py-3 text-ink-muted">{item.branchLabel}</td>
                          <td className="px-4 py-3 text-right font-bold text-rose-600">
                            {item.availableQuantity} / {item.reorderLevel}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            ) : null}
          </div>

          {/* Branch Performance (shown when sales by branch exist) */}
          {sales && sales.byBranch.length > 0 ? (
            <div className="overflow-x-auto rounded-2xl border border-border bg-surface shadow-xs">
              <div className="border-b border-border px-5 py-4">
                <h2 className="text-base font-bold text-ink">Branch Performance</h2>
              </div>
              <table className="min-w-full divide-y divide-border text-left text-xs">
                <thead className="bg-surface-subtle font-semibold uppercase text-ink-subtle">
                  <tr>
                    <th className="px-4 py-3">Branch</th>
                    <th className="px-4 py-3">Orders</th>
                    <th className="px-4 py-3 text-right">Net Sales</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {sales.byBranch.map((b) => (
                    <tr key={b.branchId}>
                      <td className="px-4 py-3 font-medium text-ink">{b.branchLabel}</td>
                      <td className="px-4 py-3 text-ink-muted">{b.orderCount}</td>
                      <td className="px-4 py-3 text-right font-semibold text-ink">
                        {formatMoney(b.netSales)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
