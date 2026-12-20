"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { EmptyState, ErrorState } from "@/components/ui/EmptyState";
import { TableSkeleton } from "@/components/ui/LoadingState";
import { fetchJsonWithTimeout, isAbortError, useLatestRequest } from "@/lib/utils/asyncRequest";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  HeartPulse,
  RefreshCw,
  Search,
  ShieldAlert,
} from "lucide-react";

function formatDateTime(iso) {
  if (!iso) return "No activity recorded";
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

function getHealthTone(health) {
  switch (health) {
    case "HEALTHY":
      return "success";
    case "AT_RISK":
      return "warning";
    case "INACTIVE":
      return "neutral";
    case "CRITICAL":
      return "danger";
    default:
      return "neutral";
  }
}

export function AdminHealthClient() {
  const { beginRequest, isCurrent } = useLatestRequest();

  const [items, setItems] = useState([]);
  const [summary, setSummary] = useState({
    totalBusinesses: 0,
    activeBusinesses: 0,
    inactiveBusinesses: 0,
    healthy: 0,
    atRisk: 0,
    inactive: 0,
    critical: 0,
  });

  const [search, setSearch] = useState("");
  const [healthFilter, setHealthFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadHealth = useCallback(async () => {
    const { requestId, signal } = beginRequest();
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ healthStatus: healthFilter });
      if (search.trim()) params.set("q", search.trim());

      const { res, json } = await fetchJsonWithTimeout(
        `/api/v1/admin/health?${params.toString()}`,
        { signal }
      );
      if (!isCurrent(requestId)) return;
      if (!res.ok || !json?.success) {
        throw new Error(json?.error?.message || "Failed to load business health monitor.");
      }
      setItems(json.data.items || []);
      setSummary(
        json.data.summary || {
          totalBusinesses: 0,
          activeBusinesses: 0,
          inactiveBusinesses: 0,
          healthy: 0,
          atRisk: 0,
          inactive: 0,
          critical: 0,
        }
      );
    } catch (err) {
      if (isAbortError(err) || !isCurrent(requestId)) return;
      setError(err.message || "Failed to load business health monitor.");
    } finally {
      if (isCurrent(requestId)) setLoading(false);
    }
  }, [beginRequest, isCurrent, search, healthFilter]);

  useEffect(() => {
    loadHealth();
  }, [loadHealth]);

  return (
    <div className="min-w-0 max-w-full space-y-6">
      {/* KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-card border border-border bg-surface p-4 shadow-card">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Healthy</span>
            <CheckCircle2 className="size-4 text-success" />
          </div>
          <p className="font-display mt-2 text-2xl font-bold text-success">{summary.healthy}</p>
        </div>
        <div className="rounded-card border border-border bg-surface p-4 shadow-card">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-ink-muted">At Risk</span>
            <AlertTriangle className="size-4 text-warning" />
          </div>
          <p className="font-display mt-2 text-2xl font-bold text-warning">{summary.atRisk}</p>
        </div>
        <div className="rounded-card border border-border bg-surface p-4 shadow-card">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Inactive (30d+)</span>
            <Activity className="size-4 text-ink-muted" />
          </div>
          <p className="font-display mt-2 text-2xl font-bold text-ink">{summary.inactive}</p>
        </div>
        <div className="rounded-card border border-border bg-surface p-4 shadow-card">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Critical</span>
            <ShieldAlert className="size-4 text-danger" />
          </div>
          <p className="font-display mt-2 text-2xl font-bold text-danger">{summary.critical}</p>
        </div>
        <div className="rounded-card border border-border bg-surface p-4 shadow-card">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Active / Total</span>
            <HeartPulse className="size-4 text-primary" />
          </div>
          <p className="font-display mt-2 text-2xl font-bold text-ink">
            {summary.activeBusinesses} / {summary.totalBusinesses}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 rounded-card border border-border bg-surface p-4 shadow-card lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {[
            { key: "ALL", label: "All Businesses" },
            { key: "HEALTHY", label: "Healthy" },
            { key: "AT_RISK", label: "At Risk" },
            { key: "INACTIVE", label: "Inactive" },
            { key: "CRITICAL", label: "Critical" },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setHealthFilter(tab.key)}
              className={`rounded-control px-3 py-1.5 text-xs font-semibold transition ${
                healthFilter === tab.key
                  ? "bg-primary text-on-primary"
                  : "bg-surface-muted text-ink-muted hover:text-ink"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-muted" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search business, owner, or risk flag..."
              className="w-full rounded-control border border-border bg-porcelain py-2 pl-9 pr-3 text-xs text-ink outline-none focus:border-primary"
            />
          </div>
          <button
            type="button"
            onClick={loadHealth}
            className="inline-flex items-center gap-1.5 rounded-control border border-border bg-surface-muted px-3 py-2 text-xs font-semibold text-ink hover:bg-border/40"
          >
            <RefreshCw className="size-3.5" />
            Refresh
          </button>
        </div>
      </div>

      {/* Table */}
      {loading && items.length === 0 ? (
        <TableSkeleton rows={6} columns={5} />
      ) : error ? (
        <ErrorState title="Unable to load business health monitor" message={error} onRetry={loadHealth} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={HeartPulse}
          title="No businesses match"
          description="No businesses match the selected health status or search query."
        />
      ) : (
        <div className="overflow-hidden rounded-card border border-border bg-surface shadow-card">
          <div className="w-full overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-surface-muted/70 text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
                <tr>
                  <th className="px-4 py-3">Business</th>
                  <th className="px-4 py-3">Health</th>
                  <th className="px-4 py-3">Operational Indicators</th>
                  <th className="px-4 py-3">Last Activity</th>
                  <th className="px-4 py-3">Detected Issues / Flags</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {items.map((item) => (
                  <tr key={item.businessId} className="hover:bg-surface-muted/30">
                    <td className="px-4 py-3">
                      <Link
                        href={`/admin/businesses/${item.businessId}`}
                        className="font-semibold text-primary hover:underline"
                      >
                        {item.businessName}
                      </Link>
                      <div className="text-[11px] text-ink-muted">
                        Owner: {item.ownerName} &bull; Status: {item.businessStatus}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={getHealthTone(item.healthStatus)}>
                        {item.healthStatus.replace("_", " ")}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-ink-muted">
                      <div>
                        Branches: <strong className="text-ink">{item.indicators.activeBranches}</strong>{" "}
                        &bull; Products: <strong className="text-ink">{item.indicators.activeProducts}</strong>
                      </div>
                      <div>
                        Sales: <strong className="text-ink">{item.indicators.totalSales}</strong>{" "}
                        &bull; Open Tickets: <strong className="text-ink">{item.indicators.openTickets}</strong>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-ink">{formatDateTime(item.lastActivityAt)}</div>
                      {item.daysSinceActivity !== null ? (
                        <div className="text-[11px] text-ink-muted">
                          {item.daysSinceActivity === 0
                            ? "Active today"
                            : `${item.daysSinceActivity} day(s) ago`}
                        </div>
                      ) : null}
                    </td>
                    <td className="px-4 py-3">
                      {item.flags.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {item.flags.map((flag, idx) => (
                            <Badge key={idx} tone={item.healthStatus === "CRITICAL" ? "danger" : "amber"}>
                              {flag}
                            </Badge>
                          ))}
                        </div>
                      ) : (
                        <Badge tone="emerald">No issues detected</Badge>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
