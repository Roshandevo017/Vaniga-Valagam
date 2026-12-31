"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Building2,
  CheckCircle2,
  Download,
  GitBranch,
  LayoutDashboard,
  RefreshCw,
  ScrollText,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { useFlash } from "@/components/providers/FlashNotificationProvider";

const TABS = [
  { id: "overview", label: "Overview", Icon: LayoutDashboard },
  { id: "providers", label: "Providers", Icon: ShieldCheck },
  { id: "businesses", label: "Business Merchants", Icon: Building2 },
  { id: "branches", label: "Branches & Terminals", Icon: GitBranch },
  { id: "health", label: "Webhook & API Health", Icon: Activity },
  { id: "features", label: "Feature Entitlements", Icon: Sliders },
  { id: "audit", label: "Audit Logs", Icon: ScrollText },
];

const IMPL_TONES = {
  IMPLEMENTED: "success",
  ADAPTER_READY_UNVERIFIED: "warning",
  HARDWARE_REQUIRED_UNVERIFIED: "warning",
  DEV_ONLY: "brand",
};

const CONN_TONES = {
  VERIFIED: "success",
  SANDBOX_SIMULATED: "brand",
  PENDING_VERIFICATION: "warning",
  DISCONNECTED: "neutral",
  AUTH_FAILED: "danger",
  NETWORK_ERROR: "danger",
  UNVERIFIED_EXTERNAL_API: "warning",
};

export function AdminMerchantPaymentsClient() {
  const flash = useFlash();
  const [tab, setTab] = useState("overview");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Overview
  const [overview, setOverview] = useState(null);

  // Providers
  const [providers, setProviders] = useState([]);
  const [maintDraft, setMaintDraft] = useState({});
  const [provBusyId, setProvBusyId] = useState(null);

  // Businesses
  const [bizList, setBizList] = useState([]);
  const [bizPagination, setBizPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [bizFilters, setBizFilters] = useState({ q: "", provider: "ALL", mode: "ALL", suspended: "ALL", page: 1 });
  const [selectedBiz, setSelectedBiz] = useState(null);
  const [suspendReason, setSuspendReason] = useState("");
  const [govBusy, setGovBusy] = useState(false);

  // Branches
  const [branchList, setBranchList] = useState([]);
  const [branchQuery, setBranchQuery] = useState("");
  const [branchPage, setBranchPage] = useState(1);
  const [branchPagination, setBranchPagination] = useState({ page: 1, totalPages: 1, total: 0 });

  // Health
  const [health, setHealth] = useState(null);
  const [healthFilters, setHealthFilters] = useState({ fromDate: "", toDate: "", provider: "ALL" });

  // Audit logs
  const [auditLogs, setAuditLogs] = useState([]);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/v1/admin/merchant-payments/overview", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json?.error?.message || "Failed to load overview.");
      setOverview(json.data);
      setProviders(json.data?.providers || []);
    } catch (err) {
      setError(err.message || "Unable to load merchant payment overview.");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadProviders = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/v1/admin/merchant-payments/providers", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json?.error?.message || "Failed to load providers.");
      setProviders(json.data?.providers || []);
    } catch (err) {
      setError(err.message || "Unable to load providers.");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadBusinesses = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({
        q: bizFilters.q,
        provider: bizFilters.provider,
        mode: bizFilters.mode,
        suspended: bizFilters.suspended,
        page: String(bizFilters.page),
        pageSize: "20",
      });
      const res = await fetch(`/api/v1/admin/merchant-payments/businesses?${params.toString()}`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json?.error?.message || "Failed to load businesses.");
      setBizList(json.data?.businesses || []);
      setBizPagination(json.data?.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      setError(err.message || "Unable to load business merchants.");
    } finally {
      setLoading(false);
    }
  }, [bizFilters]);

  const loadBranches = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ q: branchQuery, page: String(branchPage), pageSize: "25" });
      const res = await fetch(`/api/v1/admin/merchant-payments/branches?${params.toString()}`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json?.error?.message || "Failed to load branches.");
      setBranchList(json.data?.branches || []);
      setBranchPagination(json.data?.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      setError(err.message || "Unable to load branches.");
    } finally {
      setLoading(false);
    }
  }, [branchQuery, branchPage]);

  const loadHealth = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      if (healthFilters.fromDate) params.set("fromDate", healthFilters.fromDate);
      if (healthFilters.toDate) params.set("toDate", healthFilters.toDate);
      if (healthFilters.provider) params.set("provider", healthFilters.provider);
      const res = await fetch(`/api/v1/admin/merchant-payments/health?${params.toString()}`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json?.error?.message || "Failed to load health metrics.");
      setHealth(json.data);
    } catch (err) {
      setError(err.message || "Unable to load webhook & API health.");
    } finally {
      setLoading(false);
    }
  }, [healthFilters]);

  const loadAuditLogs = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/v1/admin/audit-logs?scope=merchant_payments&pageSize=100`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json?.error?.message || "Failed to load audit logs.");
      setAuditLogs(json.data?.logs || []);
    } catch (err) {
      setError(err.message || "Unable to load merchant payment audit logs.");
    } finally {
      setLoading(false);
    }
  }, []);

  const retryCurrentTab = useCallback(() => {
    if (tab === "overview") loadOverview();
    else if (tab === "providers") loadProviders();
    else if (tab === "businesses") loadBusinesses();
    else if (tab === "branches") loadBranches();
    else if (tab === "health") loadHealth();
    else if (tab === "audit") loadAuditLogs();
  }, [tab, loadOverview, loadProviders, loadBusinesses, loadBranches, loadHealth, loadAuditLogs]);

  useEffect(() => {
    if (tab === "overview") loadOverview();
    else if (tab === "providers") loadProviders();
    else if (tab === "businesses") loadBusinesses();
    else if (tab === "branches") loadBranches();
    else if (tab === "health") loadHealth();
    else if (tab === "audit") loadAuditLogs();
    else setLoading(false);
  }, [tab, loadOverview, loadProviders, loadBusinesses, loadBranches, loadHealth, loadAuditLogs]);

  const handleToggleProvider = async (providerId, patch) => {
    setProvBusyId(providerId);
    try {
      const res = await fetch("/api/v1/admin/merchant-payments/providers", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ providerId, ...patch }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json?.error?.message || "Failed to update provider.");
      setProviders(json.data?.providers || []);
      flash.success(`Updated ${providerId} governance settings.`);
    } catch (err) {
      flash.error(err.message || "Update failed.");
    } finally {
      setProvBusyId(null);
    }
  };

  const openBusinessDetail = async (businessId) => {
    try {
      const res = await fetch(`/api/v1/admin/merchant-payments/businesses/${businessId}`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json?.error?.message || "Failed to load detail.");
      setSelectedBiz(json.data.detail);
      setSuspendReason("");
    } catch (err) {
      flash.error(err.message || "Unable to load business integration details.");
    }
  };

  const handleGovernanceAction = async (businessId, action) => {
    if (!suspendReason.trim() || suspendReason.trim().length < 5) {
      flash.error("Enter a clear administrative reason (at least 5 characters).");
      return;
    }
    const label = action === "SUSPEND" ? "suspend integrated payments" : "reactivate integrated payments";
    if (!window.confirm(`Confirm: ${label} for this business? Manual payment methods and encrypted credentials remain preserved.`)) {
      return;
    }
    setGovBusy(true);
    try {
      const res = await fetch(`/api/v1/admin/merchant-payments/businesses/${businessId}/governance`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, reason: suspendReason.trim() }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json?.error?.message || "Action failed.");
      flash.success(action === "SUSPEND" ? "Integrated payments suspended." : "Integrated payments reactivated.");
      setSelectedBiz(null);
      setSuspendReason("");
      await loadBusinesses();
    } catch (err) {
      flash.error(err.message || "Governance action failed.");
    } finally {
      setGovBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Governance Boundary Notice */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface p-4 text-xs">
        <div className="flex items-start gap-2.5">
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-success" />
          <div>
            <p className="font-semibold text-ink">Governance-Only Boundary Enforced</p>
            <p className="text-ink-muted">
              Super Admin monitors integration health and enforces provider/security policies. Merchant API secrets, customer funds, retail refunds, and settlements are never accessible here. SaaS billing remains separate under{" "}
              <Link href="/admin/gateways" className="font-semibold text-brand-600 hover:underline">
                Payment Gateways
              </Link>
              .
            </p>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-border pb-3">
        {TABS.map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
              tab === id
                ? "bg-brand-600 text-white shadow-xs"
                : "border border-border bg-surface text-ink-muted hover:text-ink"
            }`}
          >
            <Icon className="size-3.5" aria-hidden="true" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {error && (
        <div role="alert" className="flex items-center justify-between rounded-xl border border-danger/40 bg-danger-50/70 px-4 py-3 text-xs text-danger">
          <span>{error}</span>
          <button type="button" onClick={retryCurrentTab} className="font-semibold underline">
            Retry
          </button>
        </div>
      )}

      {loading && <div className="h-44 animate-pulse rounded-xl border border-border bg-surface" />}

      {/* 1. OVERVIEW */}
      {!loading && tab === "overview" && overview && (
        <div className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {[
              { label: "Total Businesses", value: overview.totals.totalBusinesses },
              { label: "Integrated Mode", value: overview.totals.integratedBusinesses },
              { label: "Manual-Only", value: overview.totals.manualOnlyBusinesses },
              { label: "Verified Connections", value: overview.totals.verifiedConnections, tone: "text-success" },
              { label: "Suspended", value: overview.totals.suspendedIntegrations, tone: overview.totals.suspendedIntegrations > 0 ? "text-danger" : "text-ink" },
              { label: "Configured Merchants", value: overview.totals.configuredIntegrations },
              { label: "Unverified Integrations", value: overview.totals.unverifiedIntegrations },
              { label: "Available Providers", value: overview.totals.availableProviders },
              { label: "Webhook Failures", value: overview.totals.recentWebhookFailures, tone: overview.totals.recentWebhookFailures > 0 ? "text-danger" : "text-ink" },
              { label: "Security Events", value: overview.totals.securityEventCount, tone: overview.totals.securityEventCount > 0 ? "text-warning" : "text-ink" },
            ].map((kpi) => (
              <div key={kpi.label} className="rounded-xl border border-border bg-surface p-4 shadow-card">
                <p className="text-[11px] font-semibold text-ink-muted">{kpi.label}</p>
                <p className={`mt-1.5 text-2xl font-bold ${kpi.tone || "text-ink"}`}>{kpi.value}</p>
              </div>
            ))}
          </div>

          <div className="rounded-xl border border-border bg-surface p-4">
            <h3 className="text-sm font-semibold text-ink">Recent Integration Security Events</h3>
            {(overview.recentSecurityEvents || []).length === 0 ? (
              <p className="mt-2 text-xs text-ink-muted">No webhook or merchant integration security events recorded.</p>
            ) : (
              <div className="mt-2 divide-y divide-border text-xs">
                {overview.recentSecurityEvents.map((ev) => (
                  <div key={ev.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <div>
                      <Badge tone={ev.severity === "HIGH" || ev.severity === "CRITICAL" ? "danger" : "warning"}>{ev.eventType}</Badge>
                      <span className="ml-2 text-ink">{ev.summary}</span>
                    </div>
                    <span className="text-[11px] text-ink-muted">{new Date(ev.createdAt).toLocaleString()}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 2. PROVIDERS */}
      {!loading && tab === "providers" && (
        <div className="grid gap-4 lg:grid-cols-2">
          {providers.map((p) => {
            const draftReason = maintDraft[p.id] ?? p.maintenanceReason ?? "";
            return (
              <div key={p.id} className="space-y-3 rounded-xl border border-border bg-surface p-4 shadow-card">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-ink">{p.name}</h3>
                    <p className="mt-0.5 text-[11px] text-ink-muted">{p.onboardingSummary}</p>
                  </div>
                  <Badge tone={IMPL_TONES[p.implementationStatus] || "neutral"}>
                    {p.implementationStatus.replace(/_/g, " ")}
                  </Badge>
                </div>

                <div className="flex flex-wrap gap-1.5 text-[11px]">
                  <Badge tone={p.enabled ? "success" : "danger"}>{p.enabled ? "Enabled" : "Disabled"}</Badge>
                  {p.maintenanceMode && <Badge tone="warning">Maintenance</Badge>}
                  <span className="rounded-full border border-border px-2 py-0.5 text-ink-muted">
                    Businesses: {p.businessCount} • Verified: {p.verifiedCount}
                  </span>
                </div>

                <div className="space-y-2 border-t border-border pt-3 text-xs">
                  <input
                    type="text"
                    placeholder="Maintenance reason (required to enable maintenance)"
                    value={draftReason}
                    onChange={(e) => setMaintDraft((prev) => ({ ...prev, [p.id]: e.target.value }))}
                    className="w-full rounded-lg border border-border bg-background px-3 py-1.5 text-xs text-ink"
                  />
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant={p.enabled ? "secondary" : "primary"}
                      size="sm"
                      disabled={provBusyId === p.id}
                      onClick={() => handleToggleProvider(p.id, { enabled: !p.enabled })}
                    >
                      {p.enabled ? "Disable Globally" : "Enable Globally"}
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={provBusyId === p.id}
                      onClick={() =>
                        handleToggleProvider(p.id, {
                          maintenanceMode: !p.maintenanceMode,
                          maintenanceReason: !p.maintenanceMode ? draftReason : "",
                        })
                      }
                    >
                      {p.maintenanceMode ? "Exit Maintenance" : "Enable Maintenance"}
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 3. BUSINESS MERCHANTS */}
      {!loading && tab === "businesses" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-surface p-3">
            <input
              type="text"
              placeholder="Search business name, ID, or provider..."
              value={bizFilters.q}
              onChange={(e) => setBizFilters((p) => ({ ...p, q: e.target.value, page: 1 }))}
              className="min-w-56 flex-1 rounded-lg border border-border bg-background px-3 py-1.5 text-xs text-ink"
            />
            <select
              value={bizFilters.provider}
              onChange={(e) => setBizFilters((p) => ({ ...p, provider: e.target.value, page: 1 }))}
              className="rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs text-ink"
            >
              <option value="ALL">All Providers</option>
              <option value="NONE">Manual / None</option>
              <option value="RAZORPAY">Razorpay</option>
              <option value="PHONEPE">PhonePe</option>
              <option value="PAYTM">Paytm</option>
              <option value="PINELABS">Pine Labs</option>
              <option value="MOCK_SANDBOX">Mock Sandbox</option>
            </select>
            <select
              value={bizFilters.mode}
              onChange={(e) => setBizFilters((p) => ({ ...p, mode: e.target.value, page: 1 }))}
              className="rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs text-ink"
            >
              <option value="ALL">All Modes</option>
              <option value="INTEGRATED">Integrated</option>
              <option value="MANUAL">Manual</option>
            </select>
            <select
              value={bizFilters.suspended}
              onChange={(e) => setBizFilters((p) => ({ ...p, suspended: e.target.value, page: 1 }))}
              className="rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs text-ink"
            >
              <option value="ALL">All States</option>
              <option value="ACTIVE">Active</option>
              <option value="SUSPENDED">Suspended</option>
            </select>
          </div>

          <div className="overflow-x-auto rounded-xl border border-border bg-surface">
            <table className="min-w-full divide-y divide-border text-xs">
              <thead className="bg-surface-muted text-ink-muted">
                <tr>
                  <th className="px-3 py-2.5 text-left font-semibold">Business</th>
                  <th className="px-3 py-2.5 text-left font-semibold">Plan</th>
                  <th className="px-3 py-2.5 text-left font-semibold">Mode / Provider</th>
                  <th className="px-3 py-2.5 text-left font-semibold">Status</th>
                  <th className="px-3 py-2.5 text-left font-semibold">Branches / Terminals</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {bizList.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-3 py-8 text-center text-ink-muted">
                      No businesses match the current filters.
                    </td>
                  </tr>
                ) : (
                  bizList.map((b) => (
                    <tr key={b.businessId}>
                      <td className="px-3 py-2.5">
                        <div className="font-semibold text-ink">{b.businessName}</div>
                        <div className="font-mono text-[10px] text-ink-muted">{b.businessId}</div>
                      </td>
                      <td className="px-3 py-2.5"><Badge tone="neutral">{b.planCode}</Badge></td>
                      <td className="px-3 py-2.5">
                        <div className="font-semibold text-ink">{b.processingMode}</div>
                        <div className="text-[11px] text-ink-muted">{b.provider} ({b.environment})</div>
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex flex-wrap gap-1">
                          <Badge tone={CONN_TONES[b.connectionStatus] || "neutral"}>{b.connectionStatus}</Badge>
                          {b.suspended && <Badge tone="danger">SUSPENDED</Badge>}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-ink-muted">
                        {b.branchCount} branches ({b.branchOverrideCount} overrides) • {b.terminalCount} terminals
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <Button variant="secondary" size="sm" onClick={() => openBusinessDetail(b.businessId)}>
                          Manage
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between text-xs text-ink-muted">
            <span>Page {bizPagination.page} of {bizPagination.totalPages} ({bizPagination.total} total)</span>
            <div className="flex gap-2">
              <Button variant="secondary" size="sm" disabled={bizPagination.page <= 1} onClick={() => setBizFilters((p) => ({ ...p, page: p.page - 1 }))}>Prev</Button>
              <Button variant="secondary" size="sm" disabled={bizPagination.page >= bizPagination.totalPages} onClick={() => setBizFilters((p) => ({ ...p, page: p.page + 1 }))}>Next</Button>
            </div>
          </div>
        </div>
      )}

      {/* 4. BRANCHES & TERMINALS */}
      {!loading && tab === "branches" && (
        <div className="space-y-4">
          <input
            type="text"
            placeholder="Filter by business, branch, code, or provider..."
            value={branchQuery}
            onChange={(e) => {
              setBranchQuery(e.target.value);
              setBranchPage(1);
            }}
            className="w-full max-w-md rounded-lg border border-border bg-surface px-3 py-2 text-xs text-ink"
          />
          <div className="overflow-x-auto rounded-xl border border-border bg-surface">
            <table className="min-w-full divide-y divide-border text-xs">
              <thead className="bg-surface-muted text-ink-muted">
                <tr>
                  <th className="px-3 py-2.5 text-left font-semibold">Business / Branch</th>
                  <th className="px-3 py-2.5 text-left font-semibold">Inheritance</th>
                  <th className="px-3 py-2.5 text-left font-semibold">Effective Provider</th>
                  <th className="px-3 py-2.5 text-left font-semibold">Static UPI</th>
                  <th className="px-3 py-2.5 text-left font-semibold">Counters / Terminals</th>
                  <th className="px-3 py-2.5 text-left font-semibold">Restrictions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {branchList.length === 0 ? (
                  <tr><td colSpan={6} className="px-3 py-8 text-center text-ink-muted">No branch configurations found.</td></tr>
                ) : (
                  branchList.map((br) => (
                    <tr key={br.branchId}>
                      <td className="px-3 py-2.5">
                        <div className="font-semibold text-ink">{br.businessName}</div>
                        <div className="text-[11px] text-ink-muted">{br.branchName} ({br.branchCode})</div>
                      </td>
                      <td className="px-3 py-2.5">
                        <Badge tone={br.hasMerchantOverride ? "brand" : "neutral"}>
                          {br.hasMerchantOverride ? "Override" : "Inherited"}
                        </Badge>
                      </td>
                      <td className="px-3 py-2.5 text-ink">{br.effectiveProvider} ({br.effectiveMode})</td>
                      <td className="px-3 py-2.5">{br.staticUpiConfigured ? <CheckCircle2 className="size-4 text-success" /> : <span className="text-ink-muted">Not set</span>}</td>
                      <td className="px-3 py-2.5 text-ink-muted">{br.counterCount} counters • {br.terminalCount} terminals</td>
                      <td className="px-3 py-2.5">
                        {br.restricted ? <Badge tone="danger">{br.restrictionReason}</Badge> : <Badge tone="success">Active</Badge>}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between text-xs text-ink-muted">
            <span>Page {branchPagination.page} of {branchPagination.totalPages}</span>
            <div className="flex gap-2">
              <Button variant="secondary" size="sm" disabled={branchPage <= 1} onClick={() => setBranchPage((p) => p - 1)}>Prev</Button>
              <Button variant="secondary" size="sm" disabled={branchPage >= branchPagination.totalPages} onClick={() => setBranchPage((p) => p + 1)}>Next</Button>
            </div>
          </div>
        </div>
      )}

      {/* 5. WEBHOOK & API HEALTH */}
      {!loading && tab === "health" && health && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-end gap-2 rounded-xl border border-border bg-surface p-3">
            <label className="text-[11px] font-semibold text-ink-muted">
              From
              <input type="date" value={healthFilters.fromDate} onChange={(e) => setHealthFilters((p) => ({ ...p, fromDate: e.target.value }))} className="mt-1 block rounded-lg border border-border bg-background px-2 py-1 text-xs text-ink" />
            </label>
            <label className="text-[11px] font-semibold text-ink-muted">
              To
              <input type="date" value={healthFilters.toDate} onChange={(e) => setHealthFilters((p) => ({ ...p, toDate: e.target.value }))} className="mt-1 block rounded-lg border border-border bg-background px-2 py-1 text-xs text-ink" />
            </label>
            <select value={healthFilters.provider} onChange={(e) => setHealthFilters((p) => ({ ...p, provider: e.target.value }))} className="rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs text-ink">
              <option value="ALL">All Providers</option>
              <option value="RAZORPAY">Razorpay</option>
              <option value="PHONEPE">PhonePe</option>
              <option value="PAYTM">Paytm</option>
              <option value="PINELABS">Pine Labs</option>
            </select>
            <Button variant="secondary" size="sm" onClick={loadHealth}><RefreshCw className="size-3.5" /> Refresh</Button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-border bg-surface p-4"><p className="text-[11px] text-ink-muted">Webhook Processed / Failed</p><p className="mt-1 text-xl font-bold text-ink">{health.summary.webhookSuccessCount} / <span className="text-danger">{health.summary.webhookFailedCount}</span></p></div>
            <div className="rounded-xl border border-border bg-surface p-4"><p className="text-[11px] text-ink-muted">Invalid Signatures / Replays</p><p className="mt-1 text-xl font-bold text-warning">{health.summary.invalidSignatureCount} / {health.summary.replayAttemptCount}</p></div>
            <div className="rounded-xl border border-border bg-surface p-4"><p className="text-[11px] text-ink-muted">API Requests / Errors</p><p className="mt-1 text-xl font-bold text-ink">{health.summary.apiRequestCount} / <span className="text-danger">{health.summary.apiErrorCount}</span></p></div>
            <div className="rounded-xl border border-border bg-surface p-4"><p className="text-[11px] text-ink-muted">Avg API Latency</p><p className="mt-1 text-xl font-bold text-ink">{health.summary.avgLatencyMs !== null ? `${health.summary.avgLatencyMs} ms` : "No data"}</p></div>
          </div>

          <div className="rounded-xl border border-border bg-surface p-4">
            <h3 className="text-sm font-semibold text-ink">Recent Webhook Events</h3>
            {(health.webhookEvents || []).length === 0 ? (
              <p className="mt-2 text-xs text-ink-muted">No webhook events recorded for the selected range.</p>
            ) : (
              <div className="mt-2 overflow-x-auto">
                <table className="min-w-full divide-y divide-border text-xs">
                  <thead><tr className="text-ink-muted"><th className="py-2 text-left">Provider</th><th className="py-2 text-left">Event</th><th className="py-2 text-left">Status</th><th className="py-2 text-left">Outcome / Error</th><th className="py-2 text-left">Timestamp</th></tr></thead>
                  <tbody className="divide-y divide-border">
                    {health.webhookEvents.map((w) => (
                      <tr key={w.eventKey}>
                        <td className="py-2 font-semibold text-ink">{w.provider}</td>
                        <td className="py-2 text-ink-muted">{w.eventName || "—"}</td>
                        <td className="py-2"><Badge tone={w.status === "PROCESSED" ? "success" : "danger"}>{w.status}</Badge></td>
                        <td className="py-2 text-ink-muted">{w.error || w.outcome || "—"}</td>
                        <td className="py-2 text-ink-muted">{w.timestamp ? new Date(w.timestamp).toLocaleString() : "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 6. SUBSCRIPTION FEATURE ENTITLEMENTS */}
      {!loading && tab === "features" && (
        <div className="rounded-xl border border-border bg-surface p-6 text-center space-y-3">
          <Sliders className="mx-auto size-8 text-brand-600" />
          <h3 className="text-base font-bold text-ink">Centralized Subscription Feature Entitlements</h3>
          <p className="mx-auto max-w-xl text-xs text-ink-muted">
            Merchant payment entitlements (<code className="font-mono">MERCHANT_INTEGRATED_PAYMENTS</code>,{" "}
            <code className="font-mono">DYNAMIC_UPI_QR</code>, <code className="font-mono">CARD_TERMINAL_INTEGRATION</code>) are registered in the existing Feature Management system so there is zero duplication.
          </p>
          <Link href="/admin/features" className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700">
            Open Feature Management
          </Link>
        </div>
      )}

      {/* 7. AUDIT LOGS */}
      {!loading && tab === "audit" && (
        <div className="space-y-3">
          <div className="flex justify-end">
            <a href="/api/v1/admin/audit-logs?scope=merchant_payments&export=csv" className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface px-3.5 py-2 text-xs font-semibold text-ink hover:bg-surface-muted">
              <Download className="size-3.5" /> Export CSV
            </a>
          </div>
          <div className="overflow-x-auto rounded-xl border border-border bg-surface">
            <table className="min-w-full divide-y divide-border text-xs">
              <thead className="bg-surface-muted text-ink-muted">
                <tr>
                  <th className="px-3 py-2 text-left font-semibold">Action</th>
                  <th className="px-3 py-2 text-left font-semibold">Summary</th>
                  <th className="px-3 py-2 text-left font-semibold">Business</th>
                  <th className="px-3 py-2 text-left font-semibold">Reason</th>
                  <th className="px-3 py-2 text-left font-semibold">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {auditLogs.length === 0 ? (
                  <tr><td colSpan={5} className="px-3 py-8 text-center text-ink-muted">No merchant payment audit events recorded yet.</td></tr>
                ) : (
                  auditLogs.map((l) => (
                    <tr key={l.id}>
                      <td className="px-3 py-2 font-mono text-[11px] text-ink">{l.action}</td>
                      <td className="px-3 py-2 text-ink">{l.summary}</td>
                      <td className="px-3 py-2 text-ink-muted">{l.businessName || "—"}</td>
                      <td className="px-3 py-2 text-ink-muted">{l.reason || "—"}</td>
                      <td className="px-3 py-2 text-ink-muted">{l.createdAt ? new Date(l.createdAt).toLocaleString() : "—"}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* BUSINESS DETAIL & SUSPENSION MODAL */}
      {selectedBiz && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-xl rounded-2xl border border-border bg-surface p-5 shadow-xl space-y-4">
            <div className="flex items-start justify-between border-b border-border pb-3">
              <div>
                <h3 className="text-base font-bold text-ink">{selectedBiz.businessName}</h3>
                <p className="font-mono text-[11px] text-ink-muted">{selectedBiz.businessId} • Plan: {selectedBiz.planCode}</p>
              </div>
              <button type="button" onClick={() => setSelectedBiz(null)} className="text-ink-muted hover:text-ink"><X className="size-4" /></button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-lg border border-border bg-background p-3">
                <p className="text-ink-muted">Effective Mode / Provider</p>
                <p className="mt-0.5 font-bold text-ink">{selectedBiz.config.processingMode} • {selectedBiz.config.merchant.provider}</p>
              </div>
              <div className="rounded-lg border border-border bg-background p-3">
                <p className="text-ink-muted">Credentials Present (Hidden)</p>
                <p className="mt-0.5 font-semibold text-ink">
                  Secret: {selectedBiz.config.merchant.hasKeySecret ? "Configured" : "No"} • Webhook: {selectedBiz.config.merchant.hasWebhookSecret ? "Configured" : "No"}
                </p>
              </div>
            </div>

            <div className="rounded-lg border border-border bg-background p-3 text-xs">
              <p className="font-semibold text-ink">6-Gate Policy Evaluation</p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {Object.entries(selectedBiz.policyEvaluation?.gates || {}).map(([k, v]) => (
                  <Badge key={k} tone={v ? "success" : "danger"}>{k}: {v ? "PASS" : "FAIL"}</Badge>
                ))}
              </div>
            </div>

            <div className="space-y-2 border-t border-border pt-3 text-xs">
              <label className="block font-semibold text-ink">
                Administrative Reason (required)
                <input
                  type="text"
                  placeholder="Reason for suspending or reactivating integrated payments..."
                  value={suspendReason}
                  onChange={(e) => setSuspendReason(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-ink"
                />
              </label>
              <div className="flex items-center justify-between pt-1">
                <span className="inline-flex items-center gap-1 text-[11px] text-ink-muted">
                  <AlertTriangle className="size-3.5 text-warning" /> Manual Mode &amp; credentials are preserved.
                </span>
                {selectedBiz.suspension?.suspended ? (
                  <Button variant="primary" size="sm" disabled={govBusy} onClick={() => handleGovernanceAction(selectedBiz.businessId, "REACTIVATE")}>
                    Reactivate Integration
                  </Button>
                ) : (
                  <button
                    type="button"
                    disabled={govBusy}
                    onClick={() => handleGovernanceAction(selectedBiz.businessId, "SUSPEND")}
                    className="inline-flex items-center gap-1 rounded-xl bg-danger px-3.5 py-2 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50"
                  >
                    <ShieldAlert className="size-3.5" /> Suspend Integration
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
