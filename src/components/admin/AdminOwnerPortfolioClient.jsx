"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { EmptyState, ErrorState } from "@/components/ui/EmptyState";
import { CardSkeleton, TableSkeleton } from "@/components/ui/LoadingState";
import { fetchJsonWithTimeout, isAbortError, useLatestRequest } from "@/lib/utils/asyncRequest";
import {
  ArrowLeft,
  Building2,
  GitBranch,
  History,
  RefreshCw,
  Search,
  ShieldCheck,
  UserCircle2,
} from "lucide-react";

const STATUS_TABS = [
  { key: "ALL", label: "All Businesses" },
  { key: "PENDING", label: "Pending" },
  { key: "APPROVED", label: "Approved" },
  { key: "REJECTED", label: "Rejected" },
  { key: "SUSPENDED", label: "Suspended" },
  { key: "BLOCKED", label: "Blocked" },
  { key: "ARCHIVED", label: "Archived" },
];

function getStatusTone(status) {
  switch (status) {
    case "APPROVED":
    case "ACTIVE":
      return "success";
    case "PENDING":
    case "TRIAL":
      return "warning";
    case "REJECTED":
    case "SUSPENDED":
    case "BLOCKED":
      return "danger";
    default:
      return "neutral";
  }
}

function formatDate(iso) {
  if (!iso) return "Unavailable";
  try {
    return new Date(iso).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch {
    return "Unavailable";
  }
}

function formatDateTime(iso) {
  if (!iso) return "Unavailable";
  try {
    return new Date(iso).toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "Unavailable";
  }
}

export function AdminOwnerPortfolioClient({ userId }) {
  const { beginRequest, isCurrent } = useLatestRequest();

  const [data, setData] = useState(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [page, setPage] = useState(1);
  const pageSize = 10;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadPortfolio = useCallback(async () => {
    const { requestId, signal } = beginRequest();
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({
        page: String(page),
        pageSize: String(pageSize),
        status: statusFilter,
      });
      if (search.trim()) params.set("q", search.trim());

      const { res, json } = await fetchJsonWithTimeout(
        `/api/v1/admin/users/${userId}/businesses?${params.toString()}`,
        { signal }
      );
      if (!isCurrent(requestId)) return;
      if (!res.ok || !json?.success) {
        throw new Error(json?.error?.message || "Unable to load owner business portfolio.");
      }
      setData(json.data);
    } catch (err) {
      if (isAbortError(err) || !isCurrent(requestId)) return;
      setError(err.message || "Unable to load owner business portfolio.");
    } finally {
      if (isCurrent(requestId)) setLoading(false);
    }
  }, [beginRequest, isCurrent, userId, page, pageSize, statusFilter, search]);

  useEffect(() => {
    loadPortfolio();
  }, [loadPortfolio]);

  if (loading && !data) {
    return (
      <div className="space-y-4">
        <CardSkeleton count={4} />
        <TableSkeleton rows={4} columns={4} />
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="space-y-4">
        <Link
          href="/admin/users"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
        >
          <ArrowLeft className="size-3.5" />
          Back to Users
        </Link>
        <ErrorState title="Unable to load portfolio" message={error} onRetry={loadPortfolio} />
      </div>
    );
  }

  const owner = data?.owner;
  const summary = data?.summary || {};
  const businesses = data?.businesses || [];
  const total = data?.total || 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="min-w-0 max-w-full space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/admin/users"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
        >
          <ArrowLeft className="size-3.5" />
          Back to Users
        </Link>
        <button
          type="button"
          onClick={loadPortfolio}
          className="inline-flex items-center gap-1.5 rounded-control border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-ink hover:bg-surface-muted"
        >
          <RefreshCw className="size-3.5" />
          Refresh
        </button>
      </div>

      {/* Owner Profile Card */}
      {owner ? (
        <div className="rounded-card border border-border bg-surface p-5 shadow-card">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                <UserCircle2 className="size-6" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-lg font-bold text-ink">{owner.fullName}</h2>
                  <Badge tone={owner.isActive ? "success" : "danger"}>
                    {owner.isActive ? "ACTIVE" : "DEACTIVATED"}
                  </Badge>
                </div>
                <p className="mt-0.5 text-xs text-ink-muted">
                  {owner.email || "Email unavailable"} &bull; {owner.phone || "Phone unavailable"}
                </p>
                <p className="mt-1 text-[11px] text-ink-muted">
                  Joined: {formatDate(owner.createdAt)} &bull; Last login: {formatDateTime(owner.lastLoginAt)}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 text-xs">
              <div className="rounded-control border border-border bg-porcelain px-3 py-2 text-center">
                <div className="text-[10px] font-semibold uppercase text-ink-muted">Businesses</div>
                <div className="font-display text-lg font-bold text-ink">{summary.totalBusinesses || 0}</div>
              </div>
              <div className="rounded-control border border-border bg-porcelain px-3 py-2 text-center">
                <div className="text-[10px] font-semibold uppercase text-ink-muted">Branches</div>
                <div className="font-display text-lg font-bold text-ink">{summary.totalBranches || 0}</div>
                <div className="text-[10px] text-ink-muted">
                  {summary.activeBranches || 0} active / {summary.inactiveBranches || 0} inactive
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* Portfolio KPI Summary */}
      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {[
          { label: "Approved", value: summary.approved || 0, tone: "text-success" },
          { label: "Pending", value: summary.pending || 0, tone: "text-warning" },
          { label: "Rejected", value: summary.rejected || 0, tone: "text-danger" },
          { label: "Suspended", value: summary.suspended || 0, tone: "text-terracotta" },
          { label: "Blocked", value: summary.blocked || 0, tone: "text-danger" },
          { label: "Archived", value: summary.archived || 0, tone: "text-ink-muted" },
        ].map((kpi) => (
          <div key={kpi.label} className="rounded-card border border-border bg-surface p-3.5 shadow-card">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
              {kpi.label}
            </div>
            <p className={`font-display mt-1.5 text-xl font-bold ${kpi.tone}`}>{kpi.value}</p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 rounded-card border border-border bg-surface p-4 shadow-card lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => {
                setStatusFilter(tab.key);
                setPage(1);
              }}
              className={`rounded-control px-3 py-1.5 text-xs font-semibold transition ${
                statusFilter === tab.key
                  ? "bg-primary text-on-primary shadow-xs"
                  : "bg-surface-muted text-ink-muted hover:text-ink"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full lg:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-muted" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search owned businesses..."
            className="w-full rounded-control border border-border bg-porcelain py-2 pl-9 pr-3 text-xs text-ink outline-none focus:border-primary"
          />
        </div>
      </div>

      {/* Owned Businesses List */}
      {businesses.length === 0 ? (
        <EmptyState
          icon={Building2}
          title="No owned businesses found"
          description={
            summary.totalBusinesses === 0
              ? "This account does not hold BUSINESS_OWNER ownership for any business."
              : "No owned businesses match the selected status or search filter."
          }
        />
      ) : (
        <div className="space-y-4">
          {businesses.map((biz) => (
            <div key={biz.id} className="rounded-card border border-border bg-surface p-5 shadow-card">
              <div className="flex flex-col gap-3 border-b border-border pb-4 lg:flex-row lg:items-start lg:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-display text-base font-bold text-ink">{biz.name}</h3>
                    <Badge tone={getStatusTone(biz.verificationStatus)}>
                      {biz.verificationStatus}
                    </Badge>
                    {biz.status !== biz.verificationStatus ? (
                      <Badge tone="neutral">{biz.status}</Badge>
                    ) : null}
                  </div>
                  <p className="mt-1 text-xs text-ink-muted">
                    {biz.businessType || "Business type unavailable"} &bull;{" "}
                    {[biz.city, biz.state].filter(Boolean).join(", ") || "Location unavailable"} &bull;{" "}
                    Created: {formatDate(biz.createdAt)}
                  </p>
                  {biz.statusReason ? (
                    <p className="mt-1 text-xs text-danger">Reason: {biz.statusReason}</p>
                  ) : null}
                </div>

                <div className="flex flex-wrap gap-2">
                  <Link
                    href={`/admin/businesses/${biz.id}`}
                    className="rounded-control border border-border bg-porcelain px-3 py-1.5 text-xs font-semibold text-ink hover:border-primary hover:text-primary"
                  >
                    Business Details
                  </Link>
                  <Link
                    href="/admin/verifications"
                    className="inline-flex items-center gap-1 rounded-control border border-border bg-porcelain px-3 py-1.5 text-xs font-semibold text-ink hover:border-primary hover:text-primary"
                  >
                    <ShieldCheck className="size-3.5" />
                    Review Queue
                  </Link>
                  <Link
                    href="/admin/audit-logs"
                    className="inline-flex items-center gap-1 rounded-control border border-border bg-porcelain px-3 py-1.5 text-xs font-semibold text-ink hover:border-primary hover:text-primary"
                  >
                    <History className="size-3.5" />
                    Audit Logs
                  </Link>
                </div>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {/* Branches */}
                <div className="rounded-control border border-border bg-porcelain p-3 text-xs">
                  <div className="flex items-center gap-1.5 font-semibold uppercase tracking-wide text-ink-muted">
                    <GitBranch className="size-3.5 text-primary" />
                    Branches
                  </div>
                  <p className="mt-1.5 text-sm font-bold text-ink">{biz.branches.total} Total</p>
                  <p className="text-ink-muted">
                    {biz.branches.active} active &bull; {biz.branches.inactive} inactive
                  </p>
                </div>

                {/* Subscription */}
                <div className="rounded-control border border-border bg-porcelain p-3 text-xs">
                  <div className="font-semibold uppercase tracking-wide text-ink-muted">
                    Subscription
                  </div>
                  {biz.subscription ? (
                    <>
                      <div className="mt-1.5 flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-ink">
                          {biz.subscription.planCode || "Plan unavailable"}
                        </span>
                        <Badge tone={getStatusTone(biz.subscription.status)}>
                          {biz.subscription.status || "UNKNOWN"}
                        </Badge>
                      </div>
                      <p className="mt-1 text-ink-muted">
                        Cycle: {biz.subscription.billingCycle || "Unavailable"}
                      </p>
                      <p className="text-ink-muted">
                        {biz.subscription.trialEndsAt
                          ? `Trial ends: ${formatDate(biz.subscription.trialEndsAt)}`
                          : `Ends: ${formatDate(biz.subscription.endsAt)}`}
                      </p>
                    </>
                  ) : (
                    <p className="mt-1.5 text-ink-muted">Subscription data unavailable</p>
                  )}
                </div>

                {/* GST */}
                <div className="rounded-control border border-border bg-porcelain p-3 text-xs">
                  <div className="font-semibold uppercase tracking-wide text-ink-muted">
                    GST Registration
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2">
                    <Badge tone={biz.gst.status === "ACTIVE" ? "success" : biz.gst.hasGst ? "warning" : "neutral"}>
                      {biz.gst.status.replace(/_/g, " ")}
                    </Badge>
                  </div>
                  <p className="mt-1 font-mono text-ink">
                    {biz.gst.primaryTaxIdentifier || "Not provided"}
                  </p>
                  <p className="text-ink-muted">
                    {biz.gst.registrationsCount} registration(s) &bull;{" "}
                    {biz.gst.registrationType || "Type unavailable"}
                  </p>
                </div>
              </div>

              {/* Recent Governance Audits */}
              {biz.recentAudits?.length > 0 ? (
                <div className="mt-4 border-t border-border pt-3">
                  <div className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
                    Recent Governance History
                  </div>
                  <div className="space-y-1.5">
                    {biz.recentAudits.map((log) => (
                      <div
                        key={log.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-control border border-border bg-porcelain px-3 py-1.5 text-[11px]"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge tone="brand">{log.action}</Badge>
                          <span className="text-ink">{log.summary}</span>
                          {log.reason ? <span className="text-ink-muted">({log.reason})</span> : null}
                        </div>
                        <span className="text-ink-muted">{formatDateTime(log.createdAt)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="mt-3 text-[11px] text-ink-muted">No recent governance audit events recorded.</p>
              )}
            </div>
          ))}

          {totalPages > 1 ? (
            <div className="flex items-center justify-between text-xs text-ink-muted">
              <span>
                Page {page} of {totalPages} ({total} owned businesses)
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
