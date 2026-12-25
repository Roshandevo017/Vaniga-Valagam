"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { useTranslation } from "@/components/providers/LanguageProvider";

const PUBLICATION_TONES = {
  PUBLISHED: "success",
  UNPUBLISHED: "warning",
  DRAFT: "neutral",
};

const PUBLICATION_LABELS = {
  PUBLISHED: "Published",
  UNPUBLISHED: "Unpublished",
  DRAFT: "Draft",
};

const FULFILLMENT_TONES = {
  DELIVERED: "success",
  CANCELLED: "danger",
  SHIPPED: "brand",
  PACKED: "brand",
  CONFIRMED: "brand",
  PENDING: "warning",
};

function toLocalIsoDate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function getPresetRange(preset) {
  const now = new Date();
  const today = toLocalIsoDate(now);
  if (preset === "today") {
    return { fromDate: today, toDate: today };
  }
  if (preset === "7d") {
    const start = new Date(now);
    start.setDate(start.getDate() - 6);
    return { fromDate: toLocalIsoDate(start), toDate: today };
  }
  if (preset === "30d") {
    const start = new Date(now);
    start.setDate(start.getDate() - 29);
    return { fromDate: toLocalIsoDate(start), toDate: today };
  }
  return { fromDate: "", toDate: "" };
}

function formatShortDateTime(value) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function StoreLink({ store }) {
  const [notice, setNotice] = useState("");
  const path = store.storeUrl || "/shop/" + store.slug;

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 3500);
    return () => clearTimeout(timer);
  }, [notice]);

  async function sendLink(share) {
    const url = new URL(path, window.location.origin).href;
    setNotice("");
    try {
      if (share && navigator.share) {
        await navigator.share({ title: store.shopName, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setNotice(share ? "Link copied for sharing" : "Link copied");
    } catch (error) {
      if (error.name !== "AbortError") window.prompt("Copy the storefront link", url);
    }
  }

  const iconStyle = "inline-flex size-10 items-center justify-center rounded-lg border border-border bg-surface text-ink-muted hover:border-primary/40 hover:text-primary";
  return (
    <span className="inline-flex max-w-full flex-wrap items-center gap-1.5 align-middle">
      <code className="break-all rounded-md bg-background px-2 py-1 text-xs text-ink">{path}</code>
      <button type="button" className={iconStyle} title="Copy Link" aria-label="Copy Link" onClick={() => sendLink(false)}>
        <svg aria-hidden="true" className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
          <rect x="8" y="8" width="13" height="13" rx="3" />
          <path d="M15 5V4a2 2 0 0 0-2-2H5a3 3 0 0 0-3 3v8a2 2 0 0 0 2 2h1" />
        </svg>
      </button>
      <button type="button" className={iconStyle} title="Share" aria-label="Share" onClick={() => sendLink(true)}>
        <svg aria-hidden="true" className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
          <circle cx="5" cy="12" r="3" /><circle cx="18" cy="5" r="3" /><circle cx="18" cy="19" r="3" />
          <path d="M8 10.5 15.3 6.5M8 13.5l7.3 4" />
        </svg>
      </button>
      <span role="status" className="font-medium text-ink">{notice}</span>
    </span>
  );
}

export default function StorefrontDashboardTab({ onNavigateTab }) {
  const { formatCurrency, translateStatus: localStatus } = useTranslation();
  const [preset, setPreset] = useState("30d");
  const [fromDate, setFromDate] = useState(() => getPresetRange("30d").fromDate);
  const [toDate, setToDate] = useState(() => getPresetRange("30d").toDate);
  const [branchId, setBranchId] = useState("all");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [dashboard, setDashboard] = useState(null);
  const skipNextBranchFetchRef = useRef(false);

  const loadDashboard = useCallback(async (params) => {
    setLoading(true);
    setError("");
    try {
      const qs = new URLSearchParams();
      if (params.fromDate) qs.set("fromDate", params.fromDate);
      if (params.toDate) qs.set("toDate", params.toDate);
      if (params.branchId && params.branchId !== "all") qs.set("branchId", params.branchId);
      const res = await fetch(`/api/v1/shop/dashboard?${qs.toString()}`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json.success) {
        const msg =
          typeof json?.error === "string"
            ? json.error
            : json?.error?.message || "Failed to load Storefront Dashboard.";
        throw new Error(msg);
      }
      setDashboard(json.data);
      if (json.data?.filters?.branchId && json.data.filters.branchId !== params.branchId) {
        skipNextBranchFetchRef.current = true;
        setBranchId(json.data.filters.branchId);
      }
    } catch (err) {
      setError(err.message || "Unable to load Storefront Dashboard.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (skipNextBranchFetchRef.current) {
      skipNextBranchFetchRef.current = false;
      return;
    }
    loadDashboard({ fromDate, toDate, branchId });
  }, [loadDashboard, fromDate, toDate, branchId]);

  const handlePresetClick = (nextPreset) => {
    setPreset(nextPreset);
    const range = getPresetRange(nextPreset);
    setFromDate(range.fromDate);
    setToDate(range.toDate);
  };

  const summary = dashboard?.summary || {
    totalOnlineOrders: 0,
    todayOnlineOrders: 0,
    pendingOrders: 0,
    completedOrders: 0,
    cancelledOrders: 0,
    onlineRevenue: 0,
    otherChannelOrders: 0,
    otherChannelRevenue: 0,
    onlineRevenueSharePct: 0,
  };
  const storeStatus = dashboard?.storeStatus || {};
  const branches = dashboard?.branches || [];
  const isSingleBranchLocked = dashboard?.filters?.branchScope === "SINGLE";

  const kpiCards = useMemo(
    () => [
      {
        label: "Total Online Orders",
        value: String(summary.totalOnlineOrders),
        sub: summary.cancelledOrders > 0 ? `${summary.cancelledOrders} cancelled` : "Selected period",
      },
      {
        label: "Today's Online Orders",
        value: String(summary.todayOnlineOrders),
        sub: "Active orders placed today",
      },
      {
        label: "Pending Orders",
        value: String(summary.pendingOrders),
        sub: "Pending, confirmed, packed, or shipped",
      },
      {
        label: "Completed Orders",
        value: String(summary.completedOrders),
        sub: "Delivered to customers",
      },
      {
        label: "Online Sales Revenue",
        value: formatCurrency(summary.onlineRevenue),
        sub: `${summary.onlineRevenueSharePct}% of total sales (${formatCurrency(summary.otherChannelRevenue)} in-store / other)`,
      },
    ],
    [summary, formatCurrency]
  );

  if (loading && !dashboard) {
    return (
      <div className="space-y-4">
        <div className="h-20 animate-pulse rounded-[var(--radius-xl)] border border-border bg-surface" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-[var(--radius-xl)] border border-border bg-surface" />
          ))}
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="h-64 animate-pulse rounded-[var(--radius-xl)] border border-border bg-surface" />
          <div className="h-64 animate-pulse rounded-[var(--radius-xl)] border border-border bg-surface" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Store Publication Status Banner */}
      <div className="flex flex-col gap-4 rounded-[var(--radius-xl)] border border-border bg-surface p-5 shadow-[var(--shadow-card)] sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold text-ink">
              {storeStatus.shopName || "Online Storefront"}
            </span>
            <Badge tone={storeStatus.isEnabled ? "success" : "neutral"}>
              {storeStatus.isEnabled ? "Active" : "Inactive"}
            </Badge>
            <Badge tone={PUBLICATION_TONES[storeStatus.publicationStatus] || "neutral"}>
              {PUBLICATION_LABELS[storeStatus.publicationStatus] || "Draft"}
            </Badge>
          </div>
          <p className="text-xs text-ink-muted">
            {storeStatus.hasStore ? (
              <>
                Store URL:{" "}
                <StoreLink store={storeStatus} />
                {storeStatus.fulfillmentBranchName
                  ? ` · Fulfillment: ${storeStatus.fulfillmentBranchName}`
                  : ""}
              </>
            ) : (
              "Your online store is not configured yet. Configure your store to start selling online."
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onNavigateTab && !storeStatus.hasStore ? (
            <button
              type="button"
              onClick={() => onNavigateTab("settings")}
              className="rounded-xl border border-border bg-background px-3.5 py-2 text-xs font-semibold text-ink hover:bg-surface-muted"
            >
              Create Online Store
            </button>
          ) : null}
          {storeStatus.slug && storeStatus.isEnabled && storeStatus.isPublished ? (
            <Link
              href={`/shop/${storeStatus.slug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 w-full items-center justify-center whitespace-nowrap rounded-xl bg-primary px-4 text-sm font-semibold text-on-primary hover:bg-primary-hover sm:w-auto"
            >
              Open Live Storefront
            </Link>
          ) : null}
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 rounded-[var(--radius-xl)] border border-border bg-surface p-4 shadow-[var(--shadow-card)] lg:flex-row lg:items-end lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: "today", label: "Today" },
            { id: "7d", label: "Last 7 Days" },
            { id: "30d", label: "Last 30 Days" },
            { id: "all", label: "All Time" },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handlePresetClick(item.id)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                preset === item.id
                  ? "bg-brand-600 text-white"
                  : "border border-border bg-background text-ink-muted hover:bg-surface-muted"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <label className="block text-xs">
            <span className="block font-semibold text-ink-muted">From</span>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => {
                setPreset("custom");
                setFromDate(e.target.value);
              }}
              className="mt-1 rounded-xl border border-border bg-background px-3 py-1.5 text-xs text-ink"
            />
          </label>
          <label className="block text-xs">
            <span className="block font-semibold text-ink-muted">To</span>
            <input
              type="date"
              value={toDate}
              onChange={(e) => {
                setPreset("custom");
                setToDate(e.target.value);
              }}
              className="mt-1 rounded-xl border border-border bg-background px-3 py-1.5 text-xs text-ink"
            />
          </label>
          <label className="block text-xs">
            <span className="block font-semibold text-ink-muted">Branch</span>
            <select
              aria-label="Filter by branch"
              disabled={isSingleBranchLocked}
              value={branchId}
              onChange={(e) => setBranchId(e.target.value)}
              className="mt-1 rounded-xl border border-border bg-background px-3 py-1.5 text-xs text-ink disabled:opacity-60"
            >
              {!isSingleBranchLocked ? <option value="all">All Branches</option> : null}
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            disabled={loading}
            onClick={() => loadDashboard({ fromDate, toDate, branchId })}
            className="rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-semibold text-ink hover:bg-surface-muted disabled:opacity-50"
          >
            {loading ? "Refreshing..." : "Refresh"}
          </button>
        </div>
      </div>

      {error ? (
        <div
          role="alert"
          className="rounded-xl border border-danger-200 bg-danger-50 px-4 py-3 text-xs text-danger dark:bg-danger-50/40"
        >
          {error}
        </div>
      ) : null}

      {/* Summary KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {kpiCards.map((card) => (
          <div
            key={card.label}
            className="rounded-[var(--radius-xl)] border border-border bg-surface p-4 shadow-[var(--shadow-card)]"
          >
            <p className="text-xs font-semibold text-ink-muted">{card.label}</p>
            <p className="mt-2 text-2xl font-bold tracking-tight text-ink">{card.value}</p>
            <p className="mt-1 text-[11px] text-ink-muted">{card.sub}</p>
          </div>
        ))}
      </div>

      {/* Channel Comparison Strip */}
      <div className="grid gap-4 rounded-[var(--radius-xl)] border border-border bg-surface p-4 shadow-[var(--shadow-card)] sm:grid-cols-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
            Online Storefront Channel
          </p>
          <p className="mt-1 text-base font-bold text-ink">
            {formatCurrency(summary.onlineRevenue)}
          </p>
          <p className="text-xs text-ink-muted">{summary.totalOnlineOrders} online orders</p>
        </div>
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
            POS & Other Channels
          </p>
          <p className="mt-1 text-base font-bold text-ink">
            {formatCurrency(summary.otherChannelRevenue)}
          </p>
          <p className="text-xs text-ink-muted">{summary.otherChannelOrders} in-store / other orders</p>
        </div>
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
            Online Revenue Share
          </p>
          <p className="mt-1 text-base font-bold text-brand-600">{summary.onlineRevenueSharePct}%</p>
          <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-surface-muted">
            <div
              className="h-full rounded-full bg-brand-600 transition-all"
              style={{ width: `${Math.min(100, Math.max(0, summary.onlineRevenueSharePct))}%` }}
            />
          </div>
        </div>
      </div>

      {/* Main Analytics Grid */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Best-Selling Products */}
        <section className="rounded-[var(--radius-xl)] border border-border bg-surface p-5 shadow-[var(--shadow-card)]">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-ink">Best-Selling Products</h2>
              <p className="text-xs text-ink-muted">Top online products by units sold</p>
            </div>
            {onNavigateTab ? (
              <button
                type="button"
                onClick={() => onNavigateTab("catalog")}
                className="text-xs font-semibold text-brand-600 hover:underline"
              >
                Catalog →
              </button>
            ) : null}
          </div>
          {!dashboard?.bestSellingProducts?.length ? (
            <p className="py-8 text-center text-xs text-ink-muted">
              No online product sales recorded in this period.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-border text-left text-xs">
                <thead className="text-ink-muted">
                  <tr>
                    <th scope="col" className="py-2 pr-3 font-semibold">Product</th>
                    <th scope="col" className="py-2 px-3 font-semibold text-right">Units</th>
                    <th scope="col" className="py-2 pl-3 font-semibold text-right">Revenue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {dashboard.bestSellingProducts.map((p) => (
                    <tr key={p.productId}>
                      <td className="py-2.5 pr-3">
                        <div className="font-medium text-ink">{p.name}</div>
                        <div className="text-[11px] text-ink-muted">
                          {p.categoryName}
                          {p.sku ? ` · ${p.sku}` : ""}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-right font-medium text-ink">
                        {p.unitsSold}
                      </td>
                      <td className="py-2.5 pl-3 text-right font-semibold text-ink">
                        {formatCurrency(p.revenue)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Low-Stock Products */}
        <section className="rounded-[var(--radius-xl)] border border-border bg-surface p-5 shadow-[var(--shadow-card)]">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-ink">Low-Stock Storefront Products</h2>
              <p className="text-xs text-ink-muted">Published items at or below reorder threshold</p>
            </div>
            <Link
              href="/dashboard/inventory"
              className="text-xs font-semibold text-brand-600 hover:underline"
            >
              Inventory →
            </Link>
          </div>
          {!dashboard?.lowStockProducts?.length ? (
            <p className="py-8 text-center text-xs text-ink-muted">
              All published storefront products have healthy stock levels.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-border text-left text-xs">
                <thead className="text-ink-muted">
                  <tr>
                    <th scope="col" className="py-2 pr-3 font-semibold">Product</th>
                    <th scope="col" className="py-2 px-3 font-semibold">Branch</th>
                    <th scope="col" className="py-2 pl-3 font-semibold text-right">Available</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {dashboard.lowStockProducts.map((item) => (
                    <tr key={`${item.branchId}-${item.productId}`}>
                      <td className="py-2.5 pr-3">
                        <div className="font-medium text-ink">{item.name}</div>
                        <div className="text-[11px] text-ink-muted">
                          Reorder at {item.reorderLevel}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-ink-muted">{item.branchName}</td>
                      <td className="py-2.5 pl-3 text-right">
                        <Badge tone={item.isOutOfStock ? "danger" : "warning"}>
                          {item.isOutOfStock ? "Out of stock" : `${item.availableStock} left`}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Recent Online Orders */}
        <section className="rounded-[var(--radius-xl)] border border-border bg-surface p-5 shadow-[var(--shadow-card)]">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-ink">Recent Online Orders</h2>
              <p className="text-xs text-ink-muted">Latest storefront orders in selected period</p>
            </div>
            {onNavigateTab ? (
              <button
                type="button"
                onClick={() => onNavigateTab("orders")}
                className="text-xs font-semibold text-brand-600 hover:underline"
              >
                All Orders →
              </button>
            ) : null}
          </div>
          {!dashboard?.recentOrders?.length ? (
            <p className="py-8 text-center text-xs text-ink-muted">
              No online orders found for the selected filters.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-border text-left text-xs">
                <thead className="text-ink-muted">
                  <tr>
                    <th scope="col" className="py-2 pr-3 font-semibold">Order</th>
                    <th scope="col" className="py-2 px-3 font-semibold">Customer</th>
                    <th scope="col" className="py-2 px-3 font-semibold">Status</th>
                    <th scope="col" className="py-2 pl-3 font-semibold text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {dashboard.recentOrders.map((order) => (
                    <tr key={order.id}>
                      <td className="py-2.5 pr-3">
                        <div className="font-medium text-ink">{order.invoiceNumber}</div>
                        <div className="text-[11px] text-ink-muted">
                          {formatShortDateTime(order.soldAt)} · {order.branchName}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-ink-muted">
                        <div className="text-ink">{order.customerName}</div>
                        <div className="text-[11px]">{order.customerPhone || order.customerEmail || "—"}</div>
                      </td>
                      <td className="py-2.5 px-3">
                        <Badge tone={FULFILLMENT_TONES[order.fulfillmentStatus] || "neutral"}>
                          {localStatus(order.fulfillmentStatus)}
                        </Badge>
                      </td>
                      <td className="py-2.5 pl-3 text-right font-semibold text-ink">
                        {formatCurrency(order.totalAmount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Recent Customer Activity */}
        <section className="rounded-[var(--radius-xl)] border border-border bg-surface p-5 shadow-[var(--shadow-card)]">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-ink">Recent Customer Activity</h2>
              <p className="text-xs text-ink-muted">Customers placing online orders</p>
            </div>
            <Link
              href="/dashboard/customers"
              className="text-xs font-semibold text-brand-600 hover:underline"
            >
              Customers →
            </Link>
          </div>
          {!dashboard?.recentCustomerActivity?.length ? (
            <p className="py-8 text-center text-xs text-ink-muted">
              No online customer activity recorded in this period.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-border text-left text-xs">
                <thead className="text-ink-muted">
                  <tr>
                    <th scope="col" className="py-2 pr-3 font-semibold">Customer</th>
                    <th scope="col" className="py-2 px-3 font-semibold text-right">Orders</th>
                    <th scope="col" className="py-2 pl-3 font-semibold text-right">Online Spent</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {dashboard.recentCustomerActivity.map((cust) => (
                    <tr key={cust.id}>
                      <td className="py-2.5 pr-3">
                        <div className="font-medium text-ink">{cust.customerName}</div>
                        <div className="text-[11px] text-ink-muted">
                          Last: {cust.lastOrderNumber} · {formatShortDateTime(cust.lastOrderAt)}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-right font-medium text-ink">
                        {cust.onlineOrdersCount}
                      </td>
                      <td className="py-2.5 pl-3 text-right font-semibold text-ink">
                        {formatCurrency(cust.onlineSpent)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
