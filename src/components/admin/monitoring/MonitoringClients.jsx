"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { EmptyState, ErrorState } from "@/components/ui/EmptyState";
import { ModalDialog } from "@/components/ui/ModalDialog";
import { CardSkeleton, TableSkeleton } from "@/components/ui/LoadingState";
import { ChartCard, MultiSeriesBarChart } from "@/components/ui/Charts";
import { useFlash } from "@/components/providers/FlashNotificationProvider";
import { AdminKpiCard, AdminPageFrame, AdminTableShell, exportCsvFile, formatDateTimeShort } from "@/components/admin/AdminSharedUi";
import { fetchJsonWithTimeout, isAbortError, useLatestRequest } from "@/lib/utils/asyncRequest";
import { Activity, ChevronDown, ChevronUp, DatabaseBackup, Download, Gauge, KeyRound, Lock, RefreshCw, ScrollText, ServerCrash, ShieldAlert } from "lucide-react";

const STATUS_TONE = { HEALTHY: "success", DEGRADED: "warning", DOWN: "danger", UNCONFIGURED: "neutral", OPEN: "danger", INVESTIGATING: "warning", RESOLVED: "success", DISMISSED: "neutral", ACTIVE: "success", REVOKED: "danger", COMPLETED: "success", FAILED: "danger", RESTORE_REQUESTED: "warning", SCHEDULED: "aqua" };

export function AdminSystemHealthClient() {
  const { beginRequest, isCurrent } = useLatestRequest();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async (snapshot = false) => {
    const { requestId, signal } = beginRequest();
    setLoading(true);
    setError("");
    try {
      const { res, json } = await fetchJsonWithTimeout(`/api/v1/admin/system-health${snapshot ? "?snapshot=1" : ""}`, { signal });
      if (!isCurrent(requestId)) return;
      if (!res.ok || !json?.success) throw new Error(json?.error?.message || "Failed to load system health.");
      setData(json.data);
    } catch (err) {
      if (isAbortError(err) || !isCurrent(requestId)) return;
      setError(err.message || "Failed to load system health.");
    } finally {
      if (isCurrent(requestId)) setLoading(false);
    }
  }, [beginRequest, isCurrent]);

  useEffect(() => { load(false); }, [load]);

  if (loading && !data) return <AdminPageFrame><CardSkeleton count={4} /></AdminPageFrame>;
  if (error && !data) return <ErrorState title="Health Check Failed" message={error} onRetry={() => load(false)} />;
  const sv = data?.services || {};

  return (
    <AdminPageFrame>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-border bg-surface p-4 shadow-card">
        <div className="flex items-center gap-2 text-xs">
          <Badge tone={STATUS_TONE[data?.overallStatus] || "neutral"}>{data?.overallStatus || "UNKNOWN"}</Badge>
          <span className="text-ink-muted">Last checked: {formatDateTimeShort(data?.checkedAt)}</span>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => load(false)} className="inline-flex items-center gap-1 rounded-control border border-border bg-surface-muted px-3 py-1.5 text-xs font-semibold"><RefreshCw className="size-3.5" /> Re-check</button>
          <button type="button" onClick={() => load(true)} className="inline-flex items-center gap-1 rounded-control bg-primary px-3 py-1.5 text-xs font-semibold text-on-primary">Record Health Snapshot</button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <AdminKpiCard label="Data Connect DB" value={sv.dataconnect?.status || "-"} subtitle={sv.dataconnect?.latencyMs !== null ? `${sv.dataconnect?.latencyMs} ms latency` : sv.dataconnect?.error} tone={sv.dataconnect?.status === "HEALTHY" ? "success" : "danger"} icon={Activity} />
        <AdminKpiCard label="Firebase Auth" value={sv.firebaseAuth?.status || "-"} subtitle={sv.firebaseAuth?.error || "Admin SDK reachable"} tone={sv.firebaseAuth?.status === "HEALTHY" ? "success" : "warning"} />
        <AdminKpiCard label="Email Delivery" value={sv.emailService?.status || "-"} subtitle={`${sv.emailService?.provider || "N/A"}`} tone={sv.emailService?.status === "HEALTHY" ? "success" : "warning"} />
        <AdminKpiCard label="Errors (24h)" value={data?.errors24h ?? 0} subtitle={`Node ${sv.runtime?.nodeVersion || ""} · ${sv.runtime?.memoryRssMb || 0} MB RSS`} tone={(data?.errors24h || 0) > 0 ? "danger" : "default"} />
      </div>

      <h3 className="font-display text-sm font-bold text-ink">Health Check History</h3>
      <AdminTableShell>
        <table className="w-full text-left text-xs">
          <thead className="border-b border-border bg-surface-muted/70 text-[11px] font-semibold uppercase text-ink-muted">
            <tr><th className="px-3 py-3">Timestamp</th><th className="px-3 py-3">Overall</th><th className="px-3 py-3">Data Connect</th><th className="px-3 py-3">Auth</th><th className="px-3 py-3">Email</th></tr>
          </thead>
          <tbody className="divide-y divide-border">
            {(data?.history || []).length === 0 ? (
              <tr><td colSpan={5} className="px-4 py-6 text-center text-ink-muted">No recorded snapshots yet. Click &quot;Record Health Snapshot&quot; to log one.</td></tr>
            ) : data.history.map((h) => (
              <tr key={h.id}>
                <td className="px-3 py-2.5 text-ink-muted">{formatDateTimeShort(h.createdAt)}</td>
                <td className="px-3 py-2.5"><Badge tone={STATUS_TONE[h.overallStatus]}>{h.overallStatus}</Badge></td>
                <td className="px-3 py-2.5 font-mono">{h.dataConnectStatus} ({h.dataConnectLatencyMs ?? "-"}ms)</td>
                <td className="px-3 py-2.5">{h.authStatus}</td>
                <td className="px-3 py-2.5">{h.emailStatus}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </AdminTableShell>
    </AdminPageFrame>
  );
}

export function AdminErrorLogsClient() {
  const { beginRequest, isCurrent } = useLatestRequest();
  const [data, setData] = useState(null);
  const [search, setSearch] = useState("");
  const [severity, setSeverity] = useState("ALL");
  const [moduleFilter, setModuleFilter] = useState("ALL");
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const { requestId, signal } = beginRequest();
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ severity, module: moduleFilter });
      if (search.trim()) params.set("q", search.trim());
      const { res, json } = await fetchJsonWithTimeout(`/api/v1/admin/error-logs?${params}`, { signal });
      if (!isCurrent(requestId)) return;
      if (!res.ok || !json?.success) throw new Error(json?.error?.message || "Failed to load error logs.");
      setData(json.data);
    } catch (err) {
      if (isAbortError(err) || !isCurrent(requestId)) return;
      setError(err.message || "Failed to load error logs.");
    } finally {
      if (isCurrent(requestId)) setLoading(false);
    }
  }, [beginRequest, isCurrent, search, severity, moduleFilter]);

  useEffect(() => { load(); }, [load]);
  const c = data?.counts || {};
  const logs = data?.logs || [];

  return (
    <AdminPageFrame>
      <div className="grid gap-4 sm:grid-cols-4">
        <AdminKpiCard label="Total Logs" value={c.total || 0} icon={ServerCrash} />
        <AdminKpiCard label="Critical" value={c.critical || 0} tone="danger" />
        <AdminKpiCard label="Errors" value={c.error || 0} tone="warning" />
        <AdminKpiCard label="Warnings" value={c.warning || 0} />
      </div>

      <div className="grid gap-2.5 rounded-card border border-border bg-surface p-4 shadow-card sm:grid-cols-4">
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search error message or path..." className="sm:col-span-2 rounded-control border border-border bg-porcelain px-3 py-2 text-xs" />
        <select aria-label="Error severity" value={severity} onChange={(e) => setSeverity(e.target.value)} className="rounded-control border border-border bg-porcelain px-3 py-2 text-xs">
          <option value="ALL">All Severities</option>
          <option value="CRITICAL">Critical</option><option value="ERROR">Error</option><option value="WARNING">Warning</option>
        </select>
        <div className="flex gap-2">
          <select aria-label="Module" value={moduleFilter} onChange={(e) => setModuleFilter(e.target.value)} className="min-w-0 flex-1 rounded-control border border-border bg-porcelain px-3 py-2 text-xs">
            <option value="ALL">All Modules</option>
            {(data?.modules || []).map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
          <button aria-label="Refresh error logs" type="button" onClick={load} className="rounded-control border border-border bg-surface-muted px-2.5"><RefreshCw className="size-3.5" /></button>
        </div>
      </div>

      {loading && !data ? <TableSkeleton rows={5} columns={5} /> : error ? <ErrorState title="Unable to load logs" message={error} onRetry={load} /> : logs.length === 0 ? (
        <EmptyState icon={ServerCrash} title="No exceptions logged" description="Zero sanitized backend errors match your current filters." />
      ) : (
        <AdminTableShell>
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border bg-surface-muted/70 text-[11px] font-semibold uppercase text-ink-muted">
              <tr><th className="px-3 py-3">Timestamp</th><th className="px-3 py-3">Module / Source</th><th className="px-3 py-3">Severity</th><th className="px-3 py-3">Message</th><th className="px-3 py-3 text-right">Stack</th></tr>
            </thead>
            <tbody className="divide-y divide-border">
              {logs.map((l) => (
                <tr key={l.id}>
                  <td className="px-3 py-2.5 text-ink-muted whitespace-nowrap">{formatDateTimeShort(l.createdAt)}</td>
                  <td className="px-3 py-2.5 font-semibold text-ink">{l.module} <span className="text-[11px] font-normal text-ink-muted">({l.source})</span></td>
                  <td className="px-3 py-2.5"><Badge tone={l.severity === "CRITICAL" || l.severity === "ERROR" ? "danger" : "warning"}>{l.severity}</Badge></td>
                  <td className="max-w-md truncate px-3 py-2.5 text-ink">{l.message}</td>
                  <td className="px-3 py-2.5 text-right"><button type="button" onClick={() => setSelected(l)} className="rounded-control border border-border px-2.5 py-1 font-semibold">Inspect</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </AdminTableShell>
      )}

      {selected ? (
        <ModalDialog label="Error Details" onDismiss={() => setSelected(null)} className="m-auto w-full max-w-2xl rounded-card border border-border bg-surface p-6 text-ink shadow-xl backdrop:bg-black/50">
          <h2 className="font-display text-base font-bold">{selected.errorType} ({selected.module})</h2>
          <p className="mt-1 text-xs text-ink-muted">{selected.path} &bull; HTTP {selected.statusCode ?? "-"} &bull; {formatDateTimeShort(selected.createdAt)}</p>
          <div className="mt-3 rounded-control border border-border bg-porcelain p-3 text-xs font-medium">{selected.message}</div>
          <pre className="mt-3 max-h-72 overflow-auto rounded-control border border-border bg-surface-muted p-3 font-mono text-[11px] whitespace-pre-wrap">{selected.stackTrace || "No stack trace captured."}</pre>
          <div className="mt-4 flex justify-end"><button type="button" onClick={() => setSelected(null)} className="rounded-control border border-border px-4 py-2 text-xs font-semibold">Close</button></div>
        </ModalDialog>
      ) : null}
    </AdminPageFrame>
  );
}

export function AdminSecurityClient() {
  const flash = useFlash();
  const { beginRequest, isCurrent } = useLatestRequest();
  const [data, setData] = useState(null);
  const [status, setStatus] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const { requestId, signal } = beginRequest();
    setLoading(true);
    setError("");
    try {
      const { res, json } = await fetchJsonWithTimeout(`/api/v1/admin/security?status=${status}`, { signal });
      if (!isCurrent(requestId)) return;
      if (!res.ok || !json?.success) throw new Error(json?.error?.message || "Failed to load security alerts.");
      setData(json.data);
    } catch (err) {
      if (isAbortError(err) || !isCurrent(requestId)) return;
      setError(err.message || "Failed to load security alerts.");
    } finally {
      if (isCurrent(requestId)) setLoading(false);
    }
  }, [beginRequest, isCurrent, status]);

  useEffect(() => { load(); }, [load]);

  const updateIncident = async (id, nextStatus) => {
    try {
      const { res, json } = await fetchJsonWithTimeout(`/api/v1/admin/security/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus, resolutionNote: `Marked ${nextStatus} by Super Admin` }),
      });
      if (!res.ok || !json?.success) throw new Error(json?.error?.message || "Failed to update incident.");
      setData(json.data);
      flash.success(`Incident updated to ${nextStatus}.`);
    } catch (err) {
      flash.error(err.message || "Unable to update incident.");
    }
  };

  const c = data?.counts || {};
  return (
    <AdminPageFrame>
      <div className="grid gap-4 sm:grid-cols-4">
        <AdminKpiCard label="Total Alerts" value={c.total || 0} icon={Lock} />
        <AdminKpiCard label="Open Alerts" value={c.open || 0} tone="danger" />
        <AdminKpiCard label="Investigating" value={c.investigating || 0} tone="warning" />
        <AdminKpiCard label="Resolved" value={c.resolved || 0} tone="success" />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-card border border-border bg-surface p-4 shadow-card">
        <div className="flex flex-wrap gap-1.5">
          {["ALL", "OPEN", "INVESTIGATING", "RESOLVED", "DISMISSED"].map((st) => (
            <button key={st} type="button" onClick={() => setStatus(st)} className={`rounded-control px-3 py-1.5 text-xs font-semibold ${status === st ? "bg-primary text-on-primary" : "bg-surface-muted text-ink-muted"}`}>{st}</button>
          ))}
        </div>
        <button type="button" onClick={load} className="inline-flex items-center gap-1 rounded-control border border-border bg-surface-muted px-3 py-1.5 text-xs font-semibold"><RefreshCw className="size-3.5" /> Refresh</button>
      </div>

      {loading && !data ? <TableSkeleton rows={4} columns={5} /> : error ? <ErrorState title="Security Monitor Failed" message={error} onRetry={load} /> : (data?.events || []).length === 0 ? (
        <EmptyState icon={ShieldAlert} title="No security alerts recorded" description="Real security events appear here automatically when detected. No fabricated alerts are shown." />
      ) : (
        <AdminTableShell>
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border bg-surface-muted/70 text-[11px] font-semibold uppercase text-ink-muted">
              <tr><th className="px-3 py-3">Event</th><th className="px-3 py-3">Severity</th><th className="px-3 py-3">Summary</th><th className="px-3 py-3">Status</th><th className="px-3 py-3 text-right">Actions</th></tr>
            </thead>
            <tbody className="divide-y divide-border">
              {data.events.map((ev) => (
                <tr key={ev.id}>
                  <td className="px-3 py-2.5 font-semibold">{ev.eventType}<div className="text-[11px] font-normal text-ink-muted">{formatDateTimeShort(ev.createdAt)}</div></td>
                  <td className="px-3 py-2.5"><Badge tone={ev.severity === "CRITICAL" || ev.severity === "HIGH" ? "danger" : "warning"}>{ev.severity}</Badge></td>
                  <td className="px-3 py-2.5 text-ink-muted">{ev.summary}</td>
                  <td className="px-3 py-2.5"><Badge tone={STATUS_TONE[ev.status]}>{ev.status}</Badge></td>
                  <td className="px-3 py-2.5 text-right space-x-1">
                    {ev.status !== "RESOLVED" ? <button type="button" onClick={() => updateIncident(ev.id, "RESOLVED")} className="rounded-control border border-success/30 px-2.5 py-1 font-semibold text-success">Resolve</button> : null}
                    {ev.status === "OPEN" ? <button type="button" onClick={() => updateIncident(ev.id, "INVESTIGATING")} className="rounded-control border border-border px-2.5 py-1 font-semibold">Investigate</button> : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </AdminTableShell>
      )}

      <h3 className="font-display text-sm font-bold text-ink">Recent Auth & Privilege Audit Signals</h3>
      <AdminTableShell>
        <table className="w-full text-left text-xs">
          <thead className="border-b border-border bg-surface-muted/70 text-[11px] font-semibold uppercase text-ink-muted">
            <tr><th className="px-3 py-3">Action</th><th className="px-3 py-3">Summary</th><th className="px-3 py-3">Actor</th><th className="px-3 py-3">Time</th></tr>
          </thead>
          <tbody className="divide-y divide-border">
            {(data?.authAuditSignals || []).length === 0 ? (
              <tr><td colSpan={4} className="px-4 py-6 text-center text-ink-muted">No privilege or suspension audit events recorded yet.</td></tr>
            ) : data.authAuditSignals.map((a) => (
              <tr key={a.id}>
                <td className="px-3 py-2.5 font-mono font-semibold">{a.action}</td>
                <td className="px-3 py-2.5 text-ink-muted">{a.summary}</td>
                <td className="px-3 py-2.5">{a.actor?.email || "System"}</td>
                <td className="px-3 py-2.5 text-ink-muted">{formatDateTimeShort(a.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </AdminTableShell>
    </AdminPageFrame>
  );
}

export function AdminSessionsClient() {
  const flash = useFlash();
  const { beginRequest, isCurrent } = useLatestRequest();
  const [data, setData] = useState(null);
  const [status, setStatus] = useState("ALL");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const { requestId, signal } = beginRequest();
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ status });
      if (search.trim()) params.set("q", search.trim());
      const { res, json } = await fetchJsonWithTimeout(`/api/v1/admin/sessions?${params}`, { signal });
      if (!isCurrent(requestId)) return;
      if (!res.ok || !json?.success) throw new Error(json?.error?.message || "Failed to load sessions.");
      setData(json.data);
    } catch (err) {
      if (isAbortError(err) || !isCurrent(requestId)) return;
      setError(err.message || "Failed to load sessions.");
    } finally {
      if (isCurrent(requestId)) setLoading(false);
    }
  }, [beginRequest, isCurrent, status, search]);

  useEffect(() => { load(); }, [load]);

  const revoke = async (id) => {
    try {
      const { res, json } = await fetchJsonWithTimeout(`/api/v1/admin/sessions/${id}`, { method: "DELETE" });
      if (!res.ok || !json?.success) throw new Error(json?.error?.message || "Unable to revoke session.");
      setData(json.data);
      flash.success("Session revoked immediately.");
    } catch (err) {
      flash.error(err.message || "Unable to revoke session.");
    }
  };

  return (
    <AdminPageFrame>
      <div className="grid gap-4 sm:grid-cols-3">
        <AdminKpiCard label="Tracked Sessions" value={data?.counts?.total || 0} icon={KeyRound} />
        <AdminKpiCard label="Active Sessions" value={data?.counts?.active || 0} tone="success" />
        <AdminKpiCard label="Revoked Sessions" value={data?.counts?.revoked || 0} tone="danger" />
      </div>

      <div className="flex flex-wrap gap-2 rounded-card border border-border bg-surface p-4 shadow-card">
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search user or business..." className="min-w-0 flex-1 rounded-control border border-border bg-porcelain px-3 py-2 text-xs" />
        <select value={status} onChange={(e) => setStatus(e.target.value)} className="rounded-control border border-border bg-porcelain px-3 py-2 text-xs">
          <option value="ALL">All Statuses</option><option value="ACTIVE">Active</option><option value="REVOKED">Revoked</option>
        </select>
        <button type="button" onClick={load} className="inline-flex items-center gap-1 rounded-control border border-border bg-surface-muted px-3 py-2 text-xs font-semibold"><RefreshCw className="size-3.5" /> Refresh</button>
      </div>

      {loading && !data ? <TableSkeleton rows={4} columns={5} /> : error ? <ErrorState title="Sessions Load Failed" message={error} onRetry={load} /> : (data?.sessions || []).length > 0 ? (
        <AdminTableShell>
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border bg-surface-muted/70 text-[11px] font-semibold uppercase text-ink-muted">
              <tr><th className="px-3 py-3">User</th><th className="px-3 py-3">Business / Role</th><th className="px-3 py-3">Login Time</th><th className="px-3 py-3">Status</th><th className="px-3 py-3 text-right">Action</th></tr>
            </thead>
            <tbody className="divide-y divide-border">
              {data.sessions.map((s) => (
                <tr key={s.id}>
                  <td className="px-3 py-2.5 font-semibold">{s.user?.fullName || "-"}<div className="text-[11px] font-normal text-ink-muted">{s.user?.email}</div></td>
                  <td className="px-3 py-2.5">{s.businessName || "Platform"} ({s.roleCode || "-"})</td>
                  <td className="px-3 py-2.5 text-ink-muted">{formatDateTimeShort(s.loginAt)}</td>
                  <td className="px-3 py-2.5"><Badge tone={STATUS_TONE[s.status]}>{s.status}</Badge></td>
                  <td className="px-3 py-2.5 text-right">{s.status === "ACTIVE" ? <button type="button" onClick={() => revoke(s.id)} className="rounded-control border border-danger/30 px-2.5 py-1 font-semibold text-danger">Revoke</button> : null}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </AdminTableShell>
      ) : (
        <EmptyState icon={KeyRound} title="No active tracked session records yet" description="Recent user logins from UserProfile are listed below. New sessions will appear here once tracked." />
      )}

      <h3 className="font-display text-sm font-bold text-ink">Recent Account Login Activity</h3>
      <AdminTableShell>
        <table className="w-full text-left text-xs">
          <thead className="border-b border-border bg-surface-muted/70 text-[11px] font-semibold uppercase text-ink-muted">
            <tr><th className="px-3 py-3">User</th><th className="px-3 py-3">Email</th><th className="px-3 py-3">Type</th><th className="px-3 py-3">Last Login</th></tr>
          </thead>
          <tbody className="divide-y divide-border">
            {(data?.recentLogins || []).map((u) => (
              <tr key={u.id}>
                <td className="px-3 py-2.5 font-semibold">{u.fullName}</td>
                <td className="px-3 py-2.5 text-ink-muted">{u.email}</td>
                <td className="px-3 py-2.5"><Badge tone={u.isSuperAdmin ? "brand" : "neutral"}>{u.isSuperAdmin ? "SUPER ADMIN" : "TENANT USER"}</Badge></td>
                <td className="px-3 py-2.5 text-ink-muted">{formatDateTimeShort(u.lastLoginAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </AdminTableShell>
    </AdminPageFrame>
  );
}

export function AdminAuditLogsClient() {
  const { beginRequest, isCurrent } = useLatestRequest();
  const [data, setData] = useState(null);
  const [search, setSearch] = useState("");
  const [businessId, setBusinessId] = useState("");
  const [actorUserId, setActorUserId] = useState("");
  const [action, setAction] = useState("ALL");
  const [targetType, setTargetType] = useState("ALL");
  const [resultFilter, setResultFilter] = useState("ALL");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [page, setPage] = useState(1);
  const [expandedId, setExpandedId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const buildParams = useCallback(
    (includePaging = true) => {
      const params = new URLSearchParams({
        action,
        targetType,
        result: resultFilter,
      });
      if (includePaging) {
        params.set("page", String(page));
        params.set("pageSize", "25");
      }
      if (search.trim()) params.set("q", search.trim());
      if (businessId.trim()) params.set("businessId", businessId.trim());
      if (actorUserId.trim()) params.set("actorUserId", actorUserId.trim());
      if (fromDate) params.set("fromDate", fromDate);
      if (toDate) params.set("toDate", toDate);
      return params;
    },
    [action, targetType, resultFilter, page, search, businessId, actorUserId, fromDate, toDate]
  );

  const load = useCallback(async () => {
    const { requestId, signal } = beginRequest();
    setLoading(true);
    setError("");
    try {
      const params = buildParams(true);
      const { res, json } = await fetchJsonWithTimeout(`/api/v1/admin/audit-logs?${params}`, { signal });
      if (!isCurrent(requestId)) return;
      if (!res.ok || !json?.success) throw new Error(json?.error?.message || "Failed to load audit logs.");
      setData(json.data);
    } catch (err) {
      if (isAbortError(err) || !isCurrent(requestId)) return;
      setError(err.message || "Failed to load audit logs.");
    } finally {
      if (isCurrent(requestId)) setLoading(false);
    }
  }, [beginRequest, isCurrent, buildParams]);

  const handleServerCsvExport = () => {
    const params = buildParams(false);
    params.set("export", "csv");
    window.location.href = `/api/v1/admin/audit-logs?${params.toString()}`;
  };

  useEffect(() => { load(); }, [load]);
  const logs = data?.logs || [];

  return (
    <AdminPageFrame>
      <div className="space-y-2.5 rounded-card border border-border bg-surface p-4 shadow-card">
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-6">
          <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search summary, business, actor, hash..." className="lg:col-span-2 rounded-control border border-border bg-porcelain px-3 py-2 text-xs" />
          <select aria-label="Audit action" value={action} onChange={(e) => { setAction(e.target.value); setPage(1); }} className="rounded-control border border-border bg-porcelain px-2.5 py-2 text-xs">
            <option value="ALL">All Actions</option>
            {(data?.actions || []).map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
          <select aria-label="Target type" value={targetType} onChange={(e) => { setTargetType(e.target.value); setPage(1); }} className="rounded-control border border-border bg-porcelain px-2.5 py-2 text-xs">
            <option value="ALL">All Targets</option>
            {(data?.targetTypes || []).map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
          <select aria-label="Audit result" value={resultFilter} onChange={(e) => { setResultFilter(e.target.value); setPage(1); }} className="rounded-control border border-border bg-porcelain px-2.5 py-2 text-xs">
            <option value="ALL">All Results</option>
            {["SUCCESS", "SENT", "FAILED", "SKIPPED", "PENDING"].map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
          <button aria-label="Download audit logs as CSV" type="button" onClick={handleServerCsvExport} className="inline-flex items-center justify-center gap-1.5 rounded-control bg-primary px-3 py-2 text-xs font-semibold text-on-primary">
            <Download className="size-3.5" />
            Export CSV
          </button>
        </div>

        <div className="grid gap-2.5 border-t border-border pt-2.5 sm:grid-cols-2 lg:grid-cols-4">
          <input aria-label="Business ID" value={businessId} onChange={(e) => { setBusinessId(e.target.value); setPage(1); }} placeholder="Filter by Business ID (UUID)" className="rounded-control border border-border bg-porcelain px-3 py-1.5 text-xs font-mono" />
          <input aria-label="Actor User ID" value={actorUserId} onChange={(e) => { setActorUserId(e.target.value); setPage(1); }} placeholder="Filter by Actor User ID (UUID)" className="rounded-control border border-border bg-porcelain px-3 py-1.5 text-xs font-mono" />
          <input aria-label="Start date" type="date" value={fromDate} onChange={(e) => { setFromDate(e.target.value); setPage(1); }} className="rounded-control border border-border bg-porcelain px-2 py-1.5 text-xs" />
          <input aria-label="End date" type="date" value={toDate} onChange={(e) => { setToDate(e.target.value); setPage(1); }} className="rounded-control border border-border bg-porcelain px-2 py-1.5 text-xs" />
        </div>
      </div>

      {loading && !data ? <TableSkeleton rows={6} columns={6} /> : error ? <ErrorState title="Audit Log Load Failed" message={error} onRetry={load} /> : logs.length === 0 ? (
        <EmptyState icon={ScrollText} title="No audit logs found" />
      ) : (
        <AdminTableShell>
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border bg-surface-muted/70 text-[11px] font-semibold uppercase text-ink-muted">
              <tr>
                <th className="px-3 py-3">Timestamp</th>
                <th className="px-3 py-3">Action / Target</th>
                <th className="px-3 py-3">Summary</th>
                <th className="hidden lg:table-cell px-3 py-3">Result</th>
                <th className="hidden lg:table-cell px-3 py-3">Actor</th>
                <th className="hidden xl:table-cell px-3 py-3">SHA-256</th>
                <th className="px-3 py-3 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {logs.map((l) => {
                const isExpanded = expandedId === l.id;
                const d = l.details || {};
                const resultTone =
                  l.result === "SUCCESS" || l.result === "SENT"
                    ? "success"
                    : l.result === "FAILED"
                    ? "danger"
                    : "neutral";
                return (
                  <tr key={l.id} className="align-top">
                    <td className="px-3 py-2.5 whitespace-nowrap text-ink-muted" colSpan={isExpanded ? 7 : 1}>
                      {!isExpanded ? (
                        formatDateTimeShort(l.createdAt)
                      ) : (
                        <div className="space-y-3 whitespace-normal py-1">
                          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <Badge tone="brand">{l.action}</Badge>
                              <Badge tone={resultTone}>{l.result}</Badge>
                              <span className="text-xs font-semibold text-ink">{l.summary}</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => setExpandedId(null)}
                              className="inline-flex items-center gap-1 rounded-control border border-border bg-porcelain px-2 py-1 text-[11px] font-semibold text-ink"
                            >
                              <ChevronUp className="size-3.5" />
                              Hide
                            </button>
                          </div>

                          <div className="grid gap-2 text-[11px] sm:grid-cols-2 lg:grid-cols-3">
                            <div><span className="text-ink-muted">Timestamp:</span> <span className="text-ink">{formatDateTimeShort(l.createdAt)}</span></div>
                            <div><span className="text-ink-muted">Actor:</span> <span className="text-ink">{l.actor?.email || "System"}</span>{l.actorUserId ? <span className="ml-1 font-mono text-[10px] text-ink-muted">({l.actorUserId})</span> : null}</div>
                            <div><span className="text-ink-muted">SHA-256 Digest:</span> <span className="font-mono text-ink">{l.integrityHash}</span></div>
                            {l.businessName ? <div><span className="text-ink-muted">Business:</span> <span className="font-semibold text-ink">{l.businessName}</span></div> : null}
                            {l.businessId ? <div><span className="text-ink-muted">Business ID:</span> <span className="font-mono text-ink">{l.businessId}</span></div> : null}
                            {l.ownerId ? <div><span className="text-ink-muted">Owner ID:</span> <span className="font-mono text-ink">{l.ownerId}</span></div> : null}
                            {d.previousStatus || d.newStatus ? (
                              <div><span className="text-ink-muted">Status Change:</span> <span className="font-semibold text-ink">{d.previousStatus || "—"} &rarr; {d.newStatus || "—"}</span></div>
                            ) : null}
                            {d.changedFields?.length > 0 ? (
                              <div><span className="text-ink-muted">Changed Fields:</span> <span className="text-ink">{d.changedFields.join(", ")}</span></div>
                            ) : null}
                            {l.reason ? <div><span className="text-ink-muted">Reason:</span> <span className="text-ink">{l.reason}</span></div> : null}
                            {d.notes ? <div><span className="text-ink-muted">Notes:</span> <span className="text-ink">{d.notes}</span></div> : null}
                            {d.channel ? <div><span className="text-ink-muted">Channel:</span> <span className="text-ink">{d.channel} ({d.deliveryStatus || l.result})</span></div> : null}
                            {d.attemptCount !== null && d.attemptCount !== undefined ? <div><span className="text-ink-muted">Attempts:</span> <span className="text-ink">{d.attemptCount}</span></div> : null}
                            {d.failureReason ? <div className="text-danger"><span>Failure:</span> {d.failureReason}</div> : null}
                            {d.parentDeliveryId ? <div><span className="text-ink-muted">Parent Delivery:</span> <span className="font-mono text-ink">{d.parentDeliveryId}</span></div> : null}
                          </div>

                          {(l.links?.businessUrl || l.links?.ownerUrl || l.links?.verificationsUrl) ? (
                            <div className="flex flex-wrap gap-2">
                              {l.links.businessUrl ? (
                                <Link href={l.links.businessUrl} className="rounded-control border border-border bg-porcelain px-2.5 py-1 text-[11px] font-semibold text-primary hover:underline">
                                  Open Business &rarr;
                                </Link>
                              ) : null}
                              {l.links.ownerUrl ? (
                                <Link href={l.links.ownerUrl} className="rounded-control border border-border bg-porcelain px-2.5 py-1 text-[11px] font-semibold text-primary hover:underline">
                                  Owner Portfolio &rarr;
                                </Link>
                              ) : null}
                              {l.links.verificationsUrl ? (
                                <Link href={l.links.verificationsUrl} className="rounded-control border border-border bg-porcelain px-2.5 py-1 text-[11px] font-semibold text-primary hover:underline">
                                  Verification Queue &rarr;
                                </Link>
                              ) : null}
                            </div>
                          ) : null}

                          {l.metadata ? (
                            <pre className="max-h-48 overflow-auto rounded-control border border-border bg-porcelain p-2.5 font-mono text-[10px] text-ink">
                              {JSON.stringify(l.metadata, null, 2)}
                            </pre>
                          ) : null}
                        </div>
                      )}
                    </td>
                    {!isExpanded ? (
                      <>
                        <td className="px-3 py-2.5">
                          <Badge tone="brand">{l.action}</Badge>
                          <div className="mt-0.5 text-[10px] text-ink-muted">{l.targetType}</div>
                        </td>
                        <td className="max-w-sm px-3 py-2.5 text-ink">
                          <div>{l.summary}</div>
                          {l.businessName ? <div className="text-[11px] font-medium text-ink-muted">{l.businessName}</div> : null}
                          {l.reason ? <div className="text-[11px] text-ink-muted">Reason: {l.reason}</div> : null}
                        </td>
                        <td className="hidden lg:table-cell px-3 py-2.5"><Badge tone={resultTone}>{l.result}</Badge></td>
                        <td className="hidden lg:table-cell px-3 py-2.5 text-ink-muted">{l.actor?.email || "System"}</td>
                        <td className="hidden xl:table-cell px-3 py-2.5 font-mono text-[11px] text-ink-muted">{l.integrityHash}</td>
                        <td className="px-3 py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => setExpandedId(l.id)}
                            className="inline-flex items-center gap-1 rounded-control border border-border bg-porcelain px-2 py-1 text-[11px] font-semibold text-ink hover:border-primary hover:text-primary"
                          >
                            <ChevronDown className="size-3.5" />
                            Details
                          </button>
                        </td>
                      </>
                    ) : null}
                  </tr>
                );
              })}
            </tbody>
          </table>
          <div className="flex items-center justify-between border-t border-border px-4 py-3 text-xs text-ink-muted">
            <span>Page {page} &bull; Showing {logs.length} record(s)</span>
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
                disabled={!data?.hasMore}
                onClick={() => setPage((p) => p + 1)}
                className="rounded-control border border-border px-3 py-1 font-semibold disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        </AdminTableShell>
      )}
    </AdminPageFrame>
  );
}

export function AdminBackupsClient() {
  const flash = useFlash();
  const { beginRequest, isCurrent } = useLatestRequest();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [restoreRef, setRestoreRef] = useState("");
  const [restoreNotes, setRestoreNotes] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const { requestId, signal } = beginRequest();
    setLoading(true);
    setError("");
    try {
      const { res, json } = await fetchJsonWithTimeout("/api/v1/admin/backups", { signal });
      if (!isCurrent(requestId)) return;
      if (!res.ok || !json?.success) throw new Error(json?.error?.message || "Failed to load backups.");
      setData(json.data);
    } catch (err) {
      if (isAbortError(err) || !isCurrent(requestId)) return;
      setError(err.message || "Failed to load backups.");
    } finally {
      if (isCurrent(requestId)) setLoading(false);
    }
  }, [beginRequest, isCurrent]);

  useEffect(() => { load(); }, [load]);

  const submit = async (payload, okMsg) => {
    setSaving(true);
    try {
      const { res, json } = await fetchJsonWithTimeout("/api/v1/admin/backups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok || !json?.success) throw new Error(json?.error?.message || "Action failed.");
      setData(json.data);
      flash.success(okMsg);
      setRestoreRef(""); setRestoreNotes(""); setConfirmation("");
    } catch (err) {
      flash.error(err.message || "Action failed.");
    } finally {
      setSaving(false);
    }
  };

  if (loading && !data) return <AdminPageFrame><CardSkeleton count={3} /></AdminPageFrame>;
  if (error && !data) return <ErrorState title="Backups Load Failed" message={error} onRetry={load} />;
  const sch = data?.schedule || {};
  const c = data?.counts || {};

  return (
    <AdminPageFrame>
      <div className="grid gap-4 sm:grid-cols-4">
        <AdminKpiCard label="Backup Schedule" value={sch.frequency || "DAILY"} subtitle={`${sch.retentionDays || 7}d retention`} icon={DatabaseBackup} tone="primary" />
        <AdminKpiCard label="Recorded Checkpoints" value={c.completed || 0} tone="success" />
        <AdminKpiCard label="Failed" value={c.failed || 0} tone={c.failed > 0 ? "danger" : "default"} />
        <AdminKpiCard label="Restore Requests" value={c.restoreRequests || 0} tone="warning" />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-card border border-border bg-surface p-5 shadow-card space-y-3 text-xs">
          <h3 className="font-display text-sm font-bold text-ink">Cloud SQL Backup Policy</h3>
          <p className="text-ink-muted">{sch.provider}</p>
          <p className="text-ink-muted">{sch.notes}</p>
          <button type="button" disabled={saving} onClick={() => submit({ actionType: "LOG_BACKUP", status: "COMPLETED", target: "fdcdb" }, "Backup verification checkpoint logged.")} className="rounded-control bg-primary px-4 py-2 font-semibold text-on-primary">Log Verification Checkpoint</button>
        </div>

        <form onSubmit={(e) => { e.preventDefault(); submit({ actionType: "REQUEST_RESTORE", referenceId: restoreRef, notes: restoreNotes, confirmation }, "Formal recovery request recorded."); }} className="rounded-card border border-danger-200 bg-danger-50/40 p-5 shadow-card space-y-2.5 text-xs">
          <h3 className="font-display text-sm font-bold text-danger">Request Approved Recovery (No Auto-Overwrite)</h3>
          <input required value={restoreRef} onChange={(e) => setRestoreRef(e.target.value)} placeholder="Backup Reference ID" className="w-full rounded-control border border-border bg-surface px-3 py-2" />
          <input required value={restoreNotes} onChange={(e) => setRestoreNotes(e.target.value)} placeholder="Justification & approval ticket" className="w-full rounded-control border border-border bg-surface px-3 py-2" />
          <input required value={confirmation} onChange={(e) => setConfirmation(e.target.value)} placeholder='Type CONFIRM_RESTORE' className="w-full rounded-control border border-border bg-surface px-3 py-2 font-mono" />
          <button type="submit" disabled={saving} className="rounded-control bg-danger px-4 py-2 font-semibold text-white">Submit Recovery Request</button>
        </form>
      </div>

      <AdminTableShell>
        <table className="w-full text-left text-xs">
          <thead className="border-b border-border bg-surface-muted/70 text-[11px] font-semibold uppercase text-ink-muted">
            <tr><th className="px-3 py-3">Date</th><th className="px-3 py-3">Type</th><th className="px-3 py-3">Reference</th><th className="px-3 py-3">Status</th><th className="px-3 py-3">Notes</th></tr>
          </thead>
          <tbody className="divide-y divide-border">
            {(data?.records || []).length === 0 ? (
              <tr><td colSpan={5} className="px-4 py-6 text-center text-ink-muted">No backup or recovery records logged yet.</td></tr>
            ) : data.records.map((r) => (
              <tr key={r.id}>
                <td className="px-3 py-2.5 text-ink-muted">{formatDateTimeShort(r.createdAt)}</td>
                <td className="px-3 py-2.5 font-semibold">{r.backupType}</td>
                <td className="px-3 py-2.5 font-mono">{r.referenceId || "-"}</td>
                <td className="px-3 py-2.5"><Badge tone={STATUS_TONE[r.status]}>{r.status}</Badge></td>
                <td className="px-3 py-2.5 text-ink-muted">{r.notes || "-"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </AdminTableShell>
    </AdminPageFrame>
  );
}

export function AdminApiMonitoringClient() {
  const { beginRequest, isCurrent } = useLatestRequest();
  const [data, setData] = useState(null);
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const { requestId, signal } = beginRequest();
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      if (fromDate) params.set("fromDate", fromDate);
      if (toDate) params.set("toDate", toDate);
      const { res, json } = await fetchJsonWithTimeout(`/api/v1/admin/api-monitoring?${params}`, { signal });
      if (!isCurrent(requestId)) return;
      if (!res.ok || !json?.success) throw new Error(json?.error?.message || "Failed to load API metrics.");
      setData(json.data);
    } catch (err) {
      if (isAbortError(err) || !isCurrent(requestId)) return;
      setError(err.message || "Failed to load API metrics.");
    } finally {
      if (isCurrent(requestId)) setLoading(false);
    }
  }, [beginRequest, isCurrent, fromDate, toDate]);

  useEffect(() => { load(); }, [load]);
  const s = data?.summary || {};
  const trend = (data?.dailyTrend || []).map((d) => ({ label: d.date, requests: d.requests, errors: d.errors }));

  return (
    <AdminPageFrame>
      <div className="grid gap-4 sm:grid-cols-4">
        <AdminKpiCard label="Recorded Requests" value={s.totalRequests || 0} icon={Gauge} tone="primary" />
        <AdminKpiCard label="Total Errors" value={s.totalErrors || 0} tone={s.totalErrors > 0 ? "danger" : "default"} />
        <AdminKpiCard label="Error Rate" value={`${s.errorRate || 0}%`} tone={s.errorRate > 5 ? "danger" : "success"} />
        <AdminKpiCard label="Avg Latency" value={`${s.avgLatencyMs || 0} ms`} />
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2 rounded-card border border-border bg-surface p-4 shadow-card text-xs">
        <input aria-label="Start date" type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="rounded-control border border-border bg-porcelain px-2.5 py-1.5" />
        <span className="text-ink-muted">to</span>
        <input aria-label="End date" type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="rounded-control border border-border bg-porcelain px-2.5 py-1.5" />
        <button type="button" onClick={load} className="inline-flex items-center gap-1 rounded-control border border-border bg-surface-muted px-3 py-1.5 font-semibold"><RefreshCw className="size-3.5" /> Refresh</button>
      </div>

      <ChartCard title="Daily API Traffic & Errors" subtitle="Captured live via server-side API telemetry" empty={trend.length === 0}>
        <MultiSeriesBarChart data={trend} series={[{ key: "requests", label: "Requests", color: "#236B50" }, { key: "errors", label: "Errors", color: "#B96B4D" }]} />
      </ChartCard>

      {loading && !data ? <TableSkeleton rows={5} columns={5} /> : error ? <ErrorState title="API Metrics Failed" message={error} onRetry={load} /> : (
        <AdminTableShell>
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border bg-surface-muted/70 text-[11px] font-semibold uppercase text-ink-muted">
              <tr><th className="px-3 py-3">Endpoint</th><th className="px-3 py-3">Requests</th><th className="px-3 py-3">Errors</th><th className="px-3 py-3">Failure %</th><th className="px-3 py-3">Avg / Max Latency</th></tr>
            </thead>
            <tbody className="divide-y divide-border">
              {(data?.endpoints || []).length === 0 ? (
                <tr><td colSpan={5} className="px-4 py-6 text-center text-ink-muted">Metrics will populate automatically as instrumented API routes receive traffic.</td></tr>
              ) : data.endpoints.map((ep) => (
                <tr key={ep.key}>
                  <td className="px-3 py-2.5 font-mono font-semibold text-ink">{ep.method} {ep.endpoint}</td>
                  <td className="px-3 py-2.5">{ep.requests}</td>
                  <td className="px-3 py-2.5">{ep.errors}</td>
                  <td className="px-3 py-2.5"><Badge tone={ep.failureRate > 5 ? "danger" : "success"}>{ep.failureRate}%</Badge></td>
                  <td className="px-3 py-2.5 font-mono text-ink-muted">{ep.avgLatencyMs}ms / {ep.maxMs}ms</td>
                </tr>
              ))}
            </tbody>
          </table>
        </AdminTableShell>
      )}
    </AdminPageFrame>
  );
}
