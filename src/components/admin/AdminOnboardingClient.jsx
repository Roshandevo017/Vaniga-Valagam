"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { EmptyState, ErrorState } from "@/components/ui/EmptyState";
import { TableSkeleton } from "@/components/ui/LoadingState";
import { fetchJsonWithTimeout, isAbortError, useLatestRequest } from "@/lib/utils/asyncRequest";
import {
  CheckCircle2,
  Download,
  ListChecks,
  RefreshCw,
  Search,
} from "lucide-react";

function downloadCsv(filename, headers, rows) {
  const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const csv = [headers.map(esc).join(","), ...rows.map((r) => r.map(esc).join(","))].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function getStatusTone(status) {
  if (status === "COMPLETED") return "success";
  if (status === "IN_PROGRESS") return "warning";
  return "danger";
}

export function AdminOnboardingClient() {
  const { beginRequest, isCurrent } = useLatestRequest();

  const [items, setItems] = useState([]);
  const [summary, setSummary] = useState({
    totalBusinesses: 0,
    completed: 0,
    inProgress: 0,
    notStarted: 0,
    avgCompletionPercentage: 0,
  });
  const [stepBreakdown, setStepBreakdown] = useState([]);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadOnboarding = useCallback(async () => {
    const { requestId, signal } = beginRequest();
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ status: statusFilter });
      if (search.trim()) params.set("q", search.trim());

      const { res, json } = await fetchJsonWithTimeout(
        `/api/v1/admin/onboarding?${params.toString()}`,
        { signal }
      );
      if (!isCurrent(requestId)) return;
      if (!res.ok || !json?.success) {
        throw new Error(json?.error?.message || "Failed to load onboarding report.");
      }
      setItems(json.data.items || []);
      setSummary(
        json.data.summary || {
          totalBusinesses: 0,
          completed: 0,
          inProgress: 0,
          notStarted: 0,
          avgCompletionPercentage: 0,
        }
      );
      setStepBreakdown(json.data.stepBreakdown || []);
    } catch (err) {
      if (isAbortError(err) || !isCurrent(requestId)) return;
      setError(err.message || "Failed to load onboarding report.");
    } finally {
      if (isCurrent(requestId)) setLoading(false);
    }
  }, [beginRequest, isCurrent, search, statusFilter]);

  useEffect(() => {
    loadOnboarding();
  }, [loadOnboarding]);

  const exportReport = () => {
    downloadCsv(
      "business-onboarding-report.csv",
      ["Business", "Owner", "Email", "Completion %", "Status", "Incomplete Steps"],
      items.map((i) => [
        i.businessName,
        i.ownerName,
        i.ownerEmail,
        `${i.completionPercentage}%`,
        i.onboardingStatus,
        i.incompleteSteps.join("; "),
      ])
    );
  };

  return (
    <div className="min-w-0 max-w-full space-y-6">
      {/* KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-card border border-border bg-surface p-4 shadow-card">
          <span className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
            Average Completion
          </span>
          <p className="font-display mt-2 text-2xl font-bold text-primary">
            {summary.avgCompletionPercentage}%
          </p>
        </div>
        <div className="rounded-card border border-border bg-surface p-4 shadow-card">
          <span className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
            Fully Onboarded
          </span>
          <p className="font-display mt-2 text-2xl font-bold text-success">{summary.completed}</p>
        </div>
        <div className="rounded-card border border-border bg-surface p-4 shadow-card">
          <span className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
            In Progress
          </span>
          <p className="font-display mt-2 text-2xl font-bold text-warning">{summary.inProgress}</p>
        </div>
        <div className="rounded-card border border-border bg-surface p-4 shadow-card">
          <span className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
            Early / Stalled
          </span>
          <p className="font-display mt-2 text-2xl font-bold text-danger">{summary.notStarted}</p>
        </div>
      </div>

      {/* Step Completion Report */}
      {stepBreakdown.length > 0 ? (
        <div className="rounded-card border border-border bg-surface p-4 shadow-card">
          <h2 className="text-xs font-bold uppercase tracking-wide text-ink-muted">
            Onboarding Step Completion Report
          </h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {stepBreakdown.map((step) => (
              <div key={step.key} className="rounded-control border border-border bg-porcelain p-3">
                <div className="text-xs font-semibold text-ink">{step.label}</div>
                <div className="mt-1 flex items-baseline justify-between">
                  <span className="font-display text-lg font-bold text-primary">{step.rate}%</span>
                  <span className="text-[11px] text-ink-muted">
                    {step.completed}/{step.completed + step.incomplete}
                  </span>
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-border">
                  <div
                    className="h-full rounded-full bg-primary"
                    style={{ width: `${step.rate}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {/* Filters */}
      <div className="flex flex-col gap-3 rounded-card border border-border bg-surface p-4 shadow-card lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {[
            { key: "ALL", label: "All Businesses" },
            { key: "COMPLETED", label: "Completed" },
            { key: "IN_PROGRESS", label: "In Progress" },
            { key: "NOT_STARTED", label: "Stalled / Early" },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStatusFilter(tab.key)}
              className={`rounded-control px-3 py-1.5 text-xs font-semibold transition ${
                statusFilter === tab.key
                  ? "bg-primary text-on-primary"
                  : "bg-surface-muted text-ink-muted hover:text-ink"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-muted" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search business or owner..."
              className="w-full rounded-control border border-border bg-porcelain py-2 pl-9 pr-3 text-xs text-ink outline-none focus:border-primary"
            />
          </div>
          <button
            type="button"
            onClick={loadOnboarding}
            className="inline-flex items-center gap-1.5 rounded-control border border-border bg-surface-muted px-3 py-2 text-xs font-semibold text-ink hover:bg-border/40"
          >
            <RefreshCw className="size-3.5" />
            Refresh
          </button>
          <button
            type="button"
            onClick={exportReport}
            disabled={items.length === 0}
            className="inline-flex items-center gap-1.5 rounded-control bg-primary px-3 py-2 text-xs font-semibold text-on-primary disabled:opacity-40"
          >
            <Download className="size-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Table */}
      {loading && items.length === 0 ? (
        <TableSkeleton rows={6} columns={5} />
      ) : error ? (
        <ErrorState title="Unable to load onboarding report" message={error} onRetry={loadOnboarding} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={ListChecks}
          title="No onboarding records"
          description="No businesses match the selected onboarding filter."
        />
      ) : (
        <div className="overflow-hidden rounded-card border border-border bg-surface shadow-card">
          <div className="w-full overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-surface-muted/70 text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
                <tr>
                  <th className="px-3 py-3">Business</th>
                  <th className="px-3 py-3">Completion</th>
                  <th className="px-3 py-3">Checklist</th>
                  <th className="hidden lg:table-cell px-3 py-3">Incomplete Steps</th>
                  <th className="px-3 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {items.map((item) => (
                  <tr key={item.businessId} className="hover:bg-surface-muted/30">
                    <td className="px-3 py-3">
                      <Link
                        href={`/admin/businesses/${item.businessId}`}
                        className="font-semibold text-primary hover:underline"
                      >
                        {item.businessName}
                      </Link>
                      <div className="text-[11px] text-ink-muted">
                        {item.ownerName} &bull; {item.memberCount} member(s)
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-2">
                        <div className="h-2 w-16 overflow-hidden rounded-full bg-border">
                          <div
                            className="h-full rounded-full bg-primary"
                            style={{ width: `${item.completionPercentage}%` }}
                          />
                        </div>
                        <span className="font-bold text-ink">{item.completionPercentage}%</span>
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex max-w-[260px] flex-wrap gap-1">
                        {item.steps.map((st) => (
                          <span
                            key={st.key}
                            title={st.detail}
                            className={`inline-flex items-center gap-1 rounded-chip px-2 py-0.5 text-[10px] font-semibold ${
                              st.completed
                                ? "bg-success-50 text-success-700"
                                : "bg-surface-muted text-ink-muted"
                            }`}
                          >
                            {st.completed ? <CheckCircle2 className="size-3 shrink-0" /> : null}
                            {st.label}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="hidden lg:table-cell max-w-[180px] whitespace-normal px-3 py-3 text-ink-muted">
                      {item.incompleteSteps.length > 0 ? item.incompleteSteps.join(", ") : "All complete"}
                    </td>
                    <td className="px-3 py-3">
                      <Badge tone={getStatusTone(item.onboardingStatus)}>
                        {item.onboardingStatus.replace("_", " ")}
                      </Badge>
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
