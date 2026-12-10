"use client";

import { useCallback, useEffect, useState } from "react";
import { useFlash } from "@/components/providers/FlashNotificationProvider";
import { Skeleton } from "@/components/ui/LoadingState";
import { fetchJsonWithTimeout, isAbortError, useLatestRequest } from "@/lib/utils/asyncRequest";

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

export function AdminActivityClient() {
  const flash = useFlash();
  const [auditLogs, setAuditLogs] = useState([]);
  const [allMatching, setAllMatching] = useState([]);
  const [actions, setActions] = useState([]);
  const [businesses, setBusinesses] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 20;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [actionFilter, setActionFilter] = useState("ALL");
  const [businessFilter, setBusinessFilter] = useState("ALL");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const { beginRequest, isCurrent } = useLatestRequest();

  const loadActivity = useCallback(async () => {
    const { requestId, signal } = beginRequest();
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
      if (search.trim()) params.set("q", search.trim());
      if (actionFilter !== "ALL") params.set("action", actionFilter);
      if (businessFilter !== "ALL") params.set("businessName", businessFilter);
      if (fromDate) params.set("fromDate", fromDate);
      if (toDate) params.set("toDate", toDate);

      const { res, json } = await fetchJsonWithTimeout(
        `/api/v1/admin/activity?${params.toString()}`,
        { signal }
      );
      if (!isCurrent(requestId)) return;
      if (!res.ok || !json?.success) {
        throw new Error(json?.error?.message || "Failed to load audit logs.");
      }
      setAuditLogs(json.data.auditLogs || []);
      setAllMatching(json.data.allMatching || []);
      setTotal(json.data.total || 0);
      setActions(json.data.actions || []);
      setBusinesses(json.data.businesses || []);
    } catch (err) {
      if (isAbortError(err) || !isCurrent(requestId)) return;
      const errMsg = err.message || "Failed to load audit logs.";
      setError(errMsg);
      flash.error(errMsg, {
        title: "Audit Logs Load Failed",
        action: { label: "Retry", onClick: () => loadActivity() },
      });
    } finally {
      if (isCurrent(requestId)) {
        setLoading(false);
      }
    }
  }, [page, search, actionFilter, businessFilter, fromDate, toDate, beginRequest, isCurrent, flash]);

  useEffect(() => {
    loadActivity();
  }, [loadActivity]);

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <input
            value={search}
            onChange={(e) => { setPage(1); setSearch(e.target.value); }}
            placeholder="Search admin, action, business, reason..."
            className="w-64 rounded-xl border border-border bg-surface px-3 py-2 text-xs"
          />
          <select value={actionFilter} onChange={(e) => { setPage(1); setActionFilter(e.target.value); }} className="rounded-xl border border-border bg-surface px-3 py-2 text-xs">
            <option value="ALL">All Actions</option>
            {actions.map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
          <select value={businessFilter} onChange={(e) => { setPage(1); setBusinessFilter(e.target.value); }} className="rounded-xl border border-border bg-surface px-3 py-2 text-xs">
            <option value="ALL">All Businesses</option>
            {businesses.map((b) => <option key={b} value={b}>{b}</option>)}
          </select>
          <input type="date" value={fromDate} onChange={(e) => { setPage(1); setFromDate(e.target.value); }} className="rounded-xl border border-border bg-surface px-2.5 py-2 text-xs" />
          <input type="date" value={toDate} onChange={(e) => { setPage(1); setToDate(e.target.value); }} className="rounded-xl border border-border bg-surface px-2.5 py-2 text-xs" />
        </div>

        <button
          type="button"
          onClick={() =>
            downloadCsv(
              "platform-audit-logs.csv",
              ["Admin", "Action", "Business", "Date", "Time", "Reason", "Record ID", "Result"],
              allMatching.map((l) => {
                const d = new Date(l.createdAt);
                return [
                  l.actor?.fullName || "Super Admin",
                  l.action,
                  l.businessName || "",
                  d.toLocaleDateString(),
                  d.toLocaleTimeString(),
                  l.reason || "",
                  l.targetId || "",
                  l.result || "SUCCESS",
                ];
              })
            )
          }
          className="rounded-xl border border-border bg-surface px-3 py-2 text-xs font-semibold hover:bg-surface-subtle"
        >
          Export CSV
        </button>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-border bg-surface shadow-xs">
        <table className="min-w-full divide-y divide-border text-left text-xs">
          <thead className="bg-surface-subtle font-semibold uppercase text-ink-subtle">
            <tr>
              <th className="px-4 py-3">Admin</th>
              <th className="px-4 py-3">Action</th>
              <th className="px-4 py-3">Business</th>
              <th className="px-4 py-3">Date &amp; Time</th>
              <th className="px-4 py-3">Reason / Summary</th>
              <th className="px-4 py-3">Record ID</th>
              <th className="px-4 py-3">Result</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {loading && auditLogs.length === 0 ? (
              Array.from({ length: 5 }).map((_, idx) => (
                <tr key={idx}>
                  <td colSpan={7} className="px-4 py-3">
                    <Skeleton className="h-5 w-full" />
                  </td>
                </tr>
              ))
            ) : auditLogs.length === 0 ? (
              <tr><td colSpan={7} className="px-4 py-8 text-center text-ink-subtle">No audit records found.</td></tr>
            ) : (
              auditLogs.map((l) => (
                <tr key={l.id}>
                  <td className="px-4 py-3 font-medium text-ink">{l.actor?.fullName || "Super Admin"}</td>
                  <td className="px-4 py-3 font-mono font-semibold text-brand-700">{l.action}</td>
                  <td className="px-4 py-3 text-ink-muted">{l.businessName || "-"}</td>
                  <td className="px-4 py-3 text-ink-subtle">{new Date(l.createdAt).toLocaleString()}</td>
                  <td className="px-4 py-3 text-ink-muted">{l.reason || l.summary}</td>
                  <td className="px-4 py-3 font-mono text-[11px] text-ink-subtle">{l.targetId ? `${l.targetId.slice(0, 8)}...` : "-"}</td>
                  <td className="px-4 py-3"><span className="rounded-full bg-emerald-100 px-2 py-0.5 font-semibold text-emerald-700">{l.result || "SUCCESS"}</span></td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between text-xs text-ink-muted">
        <span>Showing {auditLogs.length} of {total} audit entries</span>
        <div className="flex gap-2">
          <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="rounded-lg border border-border px-3 py-1 disabled:opacity-50">Previous</button>
          <span>Page {page} of {totalPages}</span>
          <button type="button" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="rounded-lg border border-border px-3 py-1 disabled:opacity-50">Next</button>
        </div>
      </div>
    </div>
  );
}
