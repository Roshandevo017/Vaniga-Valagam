"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { EmptyState, ErrorState } from "@/components/ui/EmptyState";
import { TableSkeleton } from "@/components/ui/LoadingState";
import { useFlash } from "@/components/providers/FlashNotificationProvider";
import { fetchJsonWithTimeout, isAbortError, useLatestRequest } from "@/lib/utils/asyncRequest";
import {
  Bell,
  CheckCircle2,
  Clock,
  Mail,
  RefreshCw,
  RotateCcw,
  Search,
  XCircle,
} from "lucide-react";

function getDeliveryTone(status) {
  switch (status) {
    case "SENT":
      return "success";
    case "FAILED":
      return "danger";
    case "PENDING":
      return "warning";
    default:
      return "neutral";
  }
}

function formatDateTime(iso) {
  if (!iso) return "-";
  try {
    return new Date(iso).toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "-";
  }
}

export function AdminGovernanceNotificationsClient() {
  const flash = useFlash();
  const { beginRequest, isCurrent } = useLatestRequest();

  const [items, setItems] = useState([]);
  const [stats, setStats] = useState({ total: 0, sent: 0, failed: 0, pending: 0, skipped: 0 });
  const [facets, setFacets] = useState({ events: [], channels: [], businesses: [], owners: [] });
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 20;

  const [search, setSearch] = useState("");
  const [businessId, setBusinessId] = useState("ALL");
  const [ownerId, setOwnerId] = useState("ALL");
  const [eventType, setEventType] = useState("ALL");
  const [channel, setChannel] = useState("ALL");
  const [status, setStatus] = useState("ALL");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retryingId, setRetryingId] = useState(null);

  const loadList = useCallback(async () => {
    const { requestId, signal } = beginRequest();
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({
        page: String(page),
        pageSize: String(pageSize),
        businessId,
        ownerId,
        eventType,
        channel,
        status,
      });
      if (search.trim()) params.set("q", search.trim());
      if (fromDate) params.set("fromDate", fromDate);
      if (toDate) params.set("toDate", toDate);

      const { res, json } = await fetchJsonWithTimeout(
        `/api/v1/admin/notifications?${params.toString()}`,
        { signal }
      );
      if (!isCurrent(requestId)) return;
      if (!res.ok || !json?.success) {
        throw new Error(json?.error?.message || "Failed to load governance notifications.");
      }
      setItems(json.data.items || []);
      setStats(json.data.stats || { total: 0, sent: 0, failed: 0, pending: 0, skipped: 0 });
      setFacets(json.data.filters || { events: [], channels: [], businesses: [], owners: [] });
      setTotal(json.data.total || 0);
    } catch (err) {
      if (isAbortError(err) || !isCurrent(requestId)) return;
      setError(err.message || "Failed to load governance notifications.");
    } finally {
      if (isCurrent(requestId)) setLoading(false);
    }
  }, [beginRequest, isCurrent, page, pageSize, businessId, ownerId, eventType, channel, status, search, fromDate, toDate]);

  useEffect(() => {
    loadList();
  }, [loadList]);

  const handleRetry = async (item) => {
    setRetryingId(item.id);
    try {
      const { res, json } = await fetchJsonWithTimeout(
        `/api/v1/admin/notifications/${item.id}/retry`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reason: "Manual retry from Notification Center" }),
        }
      );
      if (!res.ok || !json?.success) {
        throw new Error(json?.error?.message || "Retry failed.");
      }
      const outcome = json.data?.deliveryStatus || "PROCESSED";
      if (outcome === "SENT") {
        flash.success(`Retry succeeded for ${item.channel} (${item.businessName}).`);
      } else {
        flash.error(`Retry finished with status ${outcome}.`);
      }
      loadList();
    } catch (err) {
      flash.error(err.message || "Unable to retry notification.");
    } finally {
      setRetryingId(null);
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="min-w-0 max-w-full space-y-6">
      {/* KPI Summary */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-card border border-border bg-surface p-4 shadow-card">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Total Dispatches</span>
            <Bell className="size-4 text-primary" />
          </div>
          <p className="font-display mt-2 text-2xl font-bold text-ink">{stats.total}</p>
        </div>
        <div className="rounded-card border border-border bg-surface p-4 shadow-card">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Successful</span>
            <CheckCircle2 className="size-4 text-success" />
          </div>
          <p className="font-display mt-2 text-2xl font-bold text-ink">{stats.sent}</p>
        </div>
        <div className="rounded-card border border-border bg-surface p-4 shadow-card">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Failed</span>
            <XCircle className="size-4 text-danger" />
          </div>
          <p className="font-display mt-2 text-2xl font-bold text-ink">{stats.failed}</p>
        </div>
        <div className="rounded-card border border-border bg-surface p-4 shadow-card">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Pending</span>
            <Clock className="size-4 text-warning" />
          </div>
          <p className="font-display mt-2 text-2xl font-bold text-ink">{stats.pending}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="space-y-3 rounded-card border border-border bg-surface p-4 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-muted" />
            <input
              type="search"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              placeholder="Search business, owner, event, error..."
              className="w-full rounded-control border border-border bg-porcelain py-2 pl-9 pr-3 text-xs text-ink outline-none focus:border-primary"
            />
          </div>
          <button
            type="button"
            onClick={loadList}
            className="inline-flex items-center gap-1.5 rounded-control border border-border bg-surface-muted px-3 py-2 text-xs font-semibold text-ink hover:bg-border/40"
          >
            <RefreshCw className="size-3.5" />
            Refresh
          </button>
        </div>

        <div className="grid gap-2.5 border-t border-border pt-3 sm:grid-cols-2 lg:grid-cols-6">
          <select
            aria-label="Filter by business"
            value={businessId}
            onChange={(e) => { setBusinessId(e.target.value); setPage(1); }}
            className="rounded-control border border-border bg-porcelain px-2.5 py-1.5 text-xs"
          >
            <option value="ALL">All Businesses</option>
            {facets.businesses.map((b) => (
              <option key={b.id} value={b.id}>{b.name}</option>
            ))}
          </select>
          <select
            aria-label="Filter by owner"
            value={ownerId}
            onChange={(e) => { setOwnerId(e.target.value); setPage(1); }}
            className="rounded-control border border-border bg-porcelain px-2.5 py-1.5 text-xs"
          >
            <option value="ALL">All Owners</option>
            {facets.owners.map((o) => (
              <option key={o.id} value={o.id}>{o.name}</option>
            ))}
          </select>
          <select
            aria-label="Filter by event type"
            value={eventType}
            onChange={(e) => { setEventType(e.target.value); setPage(1); }}
            className="rounded-control border border-border bg-porcelain px-2.5 py-1.5 text-xs"
          >
            <option value="ALL">All Events</option>
            {facets.events.map((ev) => (
              <option key={ev} value={ev}>{ev}</option>
            ))}
          </select>
          <select
            aria-label="Filter by channel"
            value={channel}
            onChange={(e) => { setChannel(e.target.value); setPage(1); }}
            className="rounded-control border border-border bg-porcelain px-2.5 py-1.5 text-xs"
          >
            <option value="ALL">All Channels</option>
            <option value="IN_APP">IN_APP</option>
            <option value="EMAIL">EMAIL</option>
            {facets.channels
              .filter((c) => c !== "IN_APP" && c !== "EMAIL")
              .map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
          </select>
          <select
            aria-label="Filter by delivery status"
            value={status}
            onChange={(e) => { setStatus(e.target.value); setPage(1); }}
            className="rounded-control border border-border bg-porcelain px-2.5 py-1.5 text-xs"
          >
            <option value="ALL">All Statuses</option>
            <option value="SENT">SENT</option>
            <option value="FAILED">FAILED</option>
            <option value="PENDING">PENDING</option>
            <option value="SKIPPED">SKIPPED</option>
          </select>
          <div className="flex gap-1.5">
            <input
              aria-label="From date"
              type="date"
              value={fromDate}
              onChange={(e) => { setFromDate(e.target.value); setPage(1); }}
              className="min-w-0 flex-1 rounded-control border border-border bg-porcelain px-2 py-1.5 text-xs"
            />
            <input
              aria-label="To date"
              type="date"
              value={toDate}
              onChange={(e) => { setToDate(e.target.value); setPage(1); }}
              className="min-w-0 flex-1 rounded-control border border-border bg-porcelain px-2 py-1.5 text-xs"
            />
          </div>
        </div>
      </div>

      {/* Table */}
      {loading && items.length === 0 ? (
        <TableSkeleton rows={6} columns={7} />
      ) : error ? (
        <ErrorState title="Unable to load notifications" message={error} onRetry={loadList} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={Mail}
          title="No governance notifications found"
          description="Business creation, approval, rejection, suspension, blocking, and reactivation delivery logs will appear here."
        />
      ) : (
        <div className="overflow-hidden rounded-card border border-border bg-surface shadow-card">
          <div className="w-full overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-surface-muted/70 text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
                <tr>
                  <th className="px-4 py-3">Business</th>
                  <th className="px-4 py-3">Owner</th>
                  <th className="px-4 py-3">Event</th>
                  <th className="px-4 py-3">Channel</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Attempts / Last Attempt</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {items.map((item) => (
                  <tr key={item.id} className="hover:bg-surface-muted/30">
                    <td className="px-4 py-3">
                      {item.businessId ? (
                        <Link
                          href={`/admin/businesses/${item.businessId}`}
                          className="font-semibold text-ink hover:text-primary hover:underline"
                        >
                          {item.businessName}
                        </Link>
                      ) : (
                        <span className="font-semibold text-ink">{item.businessName}</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {item.ownerId ? (
                        <Link
                          href={`/admin/users/${item.ownerId}`}
                          className="font-medium text-ink hover:text-primary hover:underline"
                        >
                          {item.ownerName}
                        </Link>
                      ) : (
                        <span className="font-medium text-ink">{item.ownerName}</span>
                      )}
                      {item.ownerEmail ? (
                        <div className="text-[11px] text-ink-muted">{item.ownerEmail}</div>
                      ) : null}
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone="brand">{item.eventType}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone="neutral">{item.channel}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={getDeliveryTone(item.deliveryStatus)}>
                        {item.deliveryStatus}
                      </Badge>
                      {item.failureReason ? (
                        <div
                          className="mt-1 max-w-[200px] truncate text-[11px] text-danger"
                          title={item.failureReason}
                        >
                          {item.failureReason}
                        </div>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 text-ink-muted">
                      <div className="font-medium text-ink">Attempt #{item.attemptCount}</div>
                      <div className="text-[11px]">{formatDateTime(item.lastAttemptedAt)}</div>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {item.retryEligible ? (
                        <button
                          type="button"
                          disabled={retryingId === item.id}
                          onClick={() => handleRetry(item)}
                          className="inline-flex items-center gap-1 rounded-control border border-primary/40 bg-primary/5 px-2.5 py-1.5 text-xs font-semibold text-primary hover:bg-primary/10 disabled:opacity-50"
                        >
                          <RotateCcw className="size-3.5" />
                          {retryingId === item.id ? "Retrying..." : "Retry"}
                        </button>
                      ) : (
                        <span className="text-[11px] text-ink-muted">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {totalPages > 1 ? (
            <div className="flex items-center justify-between border-t border-border px-4 py-3 text-xs text-ink-muted">
              <span>
                Page {page} of {totalPages} ({total} records)
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="rounded-control border border-border px-3 py-1 font-semibold disabled:opacity-40"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="rounded-control border border-border px-3 py-1 font-semibold disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
