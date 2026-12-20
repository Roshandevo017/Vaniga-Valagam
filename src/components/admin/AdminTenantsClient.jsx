"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { EmptyState, ErrorState } from "@/components/ui/EmptyState";
import { ModalDialog } from "@/components/ui/ModalDialog";
import { TableSkeleton } from "@/components/ui/LoadingState";
import { useFlash } from "@/components/providers/FlashNotificationProvider";
import { formatPlanName } from "@/lib/subscription/formatPlanName";
import { fetchJsonWithTimeout, isAbortError, useLatestRequest } from "@/lib/utils/asyncRequest";
import {
  Building2,
  Eye,
  Power,
  RefreshCw,
  Search,
  ShieldAlert,
} from "lucide-react";

function formatDate(iso) {
  if (!iso) return "-";
  try {
    return new Date(iso).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch {
    return "-";
  }
}

function getStatusTone(status) {
  switch (status) {
    case "ACTIVE":
      return "success";
    case "PENDING":
      return "warning";
    case "SUSPENDED":
    case "BLOCKED":
    case "REJECTED":
      return "danger";
    default:
      return "neutral";
  }
}

function formatLimit(used, max) {
  return `${used} / ${max === null || max === undefined ? "∞" : max}`;
}

export function AdminTenantsClient() {
  const flash = useFlash();
  const { beginRequest, isCurrent } = useLatestRequest();

  const [tenants, setTenants] = useState([]);
  const [plans, setPlans] = useState([]);
  const [counts, setCounts] = useState({ total: 0, active: 0, suspended: 0, pending: 0 });
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 15;

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [planFilter, setPlanFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Inspector & Status Modal
  const [selectedTenant, setSelectedTenant] = useState(null);
  const [statusModal, setStatusModal] = useState(null); // { tenant, nextStatus }
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);

  const loadTenants = useCallback(async () => {
    const { requestId, signal } = beginRequest();
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({
        page: String(page),
        pageSize: String(pageSize),
        status: statusFilter,
        planCode: planFilter,
      });
      if (search.trim()) params.set("q", search.trim());

      const { res, json } = await fetchJsonWithTimeout(
        `/api/v1/admin/tenants?${params.toString()}`,
        { signal }
      );
      if (!isCurrent(requestId)) return;
      if (!res.ok || !json?.success) {
        throw new Error(json?.error?.message || "Failed to load tenant directory.");
      }
      setTenants(json.data.tenants || []);
      setPlans(json.data.plans || []);
      setCounts(json.data.counts || { total: 0, active: 0, suspended: 0, pending: 0 });
      setTotal(json.data.total || 0);
    } catch (err) {
      if (isAbortError(err) || !isCurrent(requestId)) return;
      setError(err.message || "Failed to load tenant directory.");
    } finally {
      if (isCurrent(requestId)) setLoading(false);
    }
  }, [beginRequest, isCurrent, page, statusFilter, planFilter, search]);

  useEffect(() => {
    loadTenants();
  }, [loadTenants]);

  const handleStatusUpdate = async (e) => {
    e.preventDefault();
    if (!statusModal) return;
    if (statusModal.nextStatus === "SUSPENDED" && !reason.trim()) {
      flash.error("A reason is required when suspending a tenant.");
      return;
    }

    setSaving(true);
    try {
      const { res, json } = await fetchJsonWithTimeout(
        `/api/v1/admin/tenants/${statusModal.tenant.tenantId}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            status: statusModal.nextStatus,
            reason: reason.trim() || undefined,
          }),
        }
      );
      if (!res.ok || !json?.success) {
        throw new Error(json?.error?.message || "Failed to update tenant status.");
      }
      flash.success(
        `Tenant "${statusModal.tenant.businessName}" ${
          statusModal.nextStatus === "ACTIVE" ? "reactivated" : "suspended"
        }.`
      );
      setStatusModal(null);
      setReason("");
      loadTenants();
    } catch (err) {
      flash.error(err.message || "Unable to update tenant status.");
    } finally {
      setSaving(false);
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="min-w-0 max-w-full space-y-6">
      {/* KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-card border border-border bg-surface p-4 shadow-card">
          <span className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Total Tenants</span>
          <p className="font-display mt-2 text-2xl font-bold text-ink">{counts.total}</p>
        </div>
        <div className="rounded-card border border-border bg-surface p-4 shadow-card">
          <span className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Active Tenants</span>
          <p className="font-display mt-2 text-2xl font-bold text-success">{counts.active}</p>
        </div>
        <div className="rounded-card border border-border bg-surface p-4 shadow-card">
          <span className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Suspended / Blocked</span>
          <p className="font-display mt-2 text-2xl font-bold text-danger">{counts.suspended}</p>
        </div>
        <div className="rounded-card border border-border bg-surface p-4 shadow-card">
          <span className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Pending Approval</span>
          <p className="font-display mt-2 text-2xl font-bold text-warning">{counts.pending}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="grid gap-3 rounded-card border border-border bg-surface p-4 shadow-card md:grid-cols-4">
        <div className="relative md:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-muted" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search tenant ID, business name, owner..."
            className="w-full rounded-control border border-border bg-porcelain py-2 pl-9 pr-3 text-xs text-ink outline-none focus:border-primary"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-control border border-border bg-porcelain px-3 py-2 text-xs text-ink outline-none focus:border-primary"
        >
          <option value="ALL">All Statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="SUSPENDED">Suspended</option>
          <option value="PENDING">Pending</option>
          <option value="REJECTED">Rejected</option>
        </select>

        <div className="flex gap-2">
          <select
            value={planFilter}
            onChange={(e) => {
              setPlanFilter(e.target.value);
              setPage(1);
            }}
            className="flex-1 rounded-control border border-border bg-porcelain px-3 py-2 text-xs text-ink outline-none focus:border-primary"
          >
            <option value="ALL">All Plans</option>
            {plans.map((p) => (
              <option key={p.code} value={p.code}>
                {formatPlanName(p.code)}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={loadTenants}
            title="Refresh"
            className="inline-flex items-center justify-center rounded-control border border-border bg-surface-muted px-3 py-2 text-xs font-semibold text-ink hover:bg-border/40"
          >
            <RefreshCw className="size-3.5" />
          </button>
        </div>
      </div>

      {/* Table */}
      {loading && tenants.length === 0 ? (
        <TableSkeleton rows={6} columns={6} />
      ) : error ? (
        <ErrorState title="Unable to load tenant directory" message={error} onRetry={loadTenants} />
      ) : tenants.length === 0 ? (
        <EmptyState
          icon={Building2}
          title="No tenants found"
          description="No isolated tenant records match your current search or filter criteria."
        />
      ) : (
        <div className="overflow-hidden rounded-card border border-border bg-surface shadow-card">
          <div className="w-full overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-surface-muted/70 text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
                <tr>
                  <th className="px-4 py-3">Tenant ID / Business</th>
                  <th className="px-4 py-3">Owner</th>
                  <th className="px-4 py-3">Registered</th>
                  <th className="px-4 py-3">Subscription</th>
                  <th className="px-4 py-3">Usage (Br / Staff / Cust)</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {tenants.map((t) => (
                  <tr key={t.tenantId} className="hover:bg-surface-muted/30">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-ink">{t.businessName}</div>
                      <div className="font-mono text-[11px] text-ink-muted" title={t.tenantId}>
                        {t.tenantId.slice(0, 8)}... &bull; {t.slug}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-ink">{t.ownerName}</div>
                      <div className="text-[11px] text-ink-muted">{t.ownerEmail}</div>
                    </td>
                    <td className="px-4 py-3 text-ink-muted">{formatDate(t.registrationDate)}</td>
                    <td className="px-4 py-3">
                      <Badge tone="brand">{formatPlanName(t.subscription.planCode)}</Badge>
                      <div className="mt-1 text-[11px] text-ink-muted">
                        {t.subscription.status} &bull; {t.subscription.billingCycle}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-ink-muted">
                      <div>Br: {formatLimit(t.usage.branches, t.usage.maxBranches)}</div>
                      <div>Staff: {formatLimit(t.usage.users, t.usage.maxUsers)}</div>
                      <div>Cust: {formatLimit(t.usage.customers, t.usage.maxCustomers)}</div>
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={getStatusTone(t.status)}>{t.status}</Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSelectedTenant(t)}
                          className="inline-flex items-center gap-1 rounded-control border border-border px-2.5 py-1 text-xs font-semibold text-ink hover:border-primary hover:text-primary"
                        >
                          <Eye className="size-3.5" />
                          Inspect
                        </button>
                        {t.status === "ACTIVE" ? (
                          <button
                            type="button"
                            onClick={() => {
                              setReason("");
                              setStatusModal({ tenant: t, nextStatus: "SUSPENDED" });
                            }}
                            className="inline-flex items-center gap-1 rounded-control border border-danger/30 px-2.5 py-1 text-xs font-semibold text-danger hover:bg-danger-50"
                          >
                            <ShieldAlert className="size-3.5" />
                            Suspend
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setReason("");
                              setStatusModal({ tenant: t, nextStatus: "ACTIVE" });
                            }}
                            className="inline-flex items-center gap-1 rounded-control border border-success/30 px-2.5 py-1 text-xs font-semibold text-success hover:bg-success-50"
                          >
                            <Power className="size-3.5" />
                            Reactivate
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {totalPages > 1 ? (
            <div className="flex items-center justify-between border-t border-border px-4 py-3 text-xs text-ink-muted">
              <span>
                Page {page} of {totalPages} ({total} tenants)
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

      {/* Tenant Inspector Modal */}
      {selectedTenant ? (
        <ModalDialog
          label="Tenant Details"
          onDismiss={() => setSelectedTenant(null)}
          className="m-auto w-full max-w-xl rounded-card border border-border bg-surface p-6 text-ink shadow-xl backdrop:bg-black/50"
        >
          <div className="flex items-start justify-between">
            <div>
              <h2 className="font-display text-base font-bold text-ink">
                {selectedTenant.businessName}
              </h2>
              <p className="font-mono text-xs text-ink-muted">
                Tenant ID: {selectedTenant.tenantId}
              </p>
            </div>
            <Badge tone={getStatusTone(selectedTenant.status)}>{selectedTenant.status}</Badge>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="rounded-card border border-border bg-porcelain p-3 text-xs space-y-1">
              <div className="font-bold uppercase text-[11px] text-ink-muted">Configuration</div>
              <div>Currency: {selectedTenant.configuration.currency}</div>
              <div>Timezone: {selectedTenant.configuration.timezone}</div>
              <div>Country: {selectedTenant.configuration.country}</div>
              <div>GST Type: {selectedTenant.configuration.gstRegistrationType}</div>
              <div>
                Online Shop:{" "}
                {selectedTenant.configuration.onlineShopPublished
                  ? "Published"
                  : selectedTenant.configuration.onlineShopEnabled
                  ? "Enabled (Draft)"
                  : "Disabled"}
              </div>
            </div>

            <div className="rounded-card border border-border bg-porcelain p-3 text-xs space-y-1">
              <div className="font-bold uppercase text-[11px] text-ink-muted">Subscription & Usage</div>
              <div>Plan: {formatPlanName(selectedTenant.subscription.planCode)}</div>
              <div>Billing: {selectedTenant.subscription.billingCycle}</div>
              <div>
                Branches: {formatLimit(selectedTenant.usage.branches, selectedTenant.usage.maxBranches)}
              </div>
              <div>
                Users: {formatLimit(selectedTenant.usage.users, selectedTenant.usage.maxUsers)}
              </div>
              <div>
                Customers: {formatLimit(selectedTenant.usage.customers, selectedTenant.usage.maxCustomers)}
              </div>
              <div>Products: {selectedTenant.usage.products}</div>
            </div>
          </div>

          <div className="mt-5 flex items-center justify-between">
            <Link
              href={`/admin/businesses/${selectedTenant.tenantId}`}
              className="text-xs font-semibold text-primary hover:underline"
            >
              Open Full Tenant Workspace &rarr;
            </Link>
            <button
              type="button"
              onClick={() => setSelectedTenant(null)}
              className="rounded-control border border-border px-4 py-2 text-xs font-semibold text-ink"
            >
              Close
            </button>
          </div>
        </ModalDialog>
      ) : null}

      {/* Suspend / Reactivate Modal */}
      {statusModal ? (
        <ModalDialog
          label="Update Tenant Status"
          onDismiss={() => setStatusModal(null)}
          className="m-auto w-full max-w-md rounded-card border border-border bg-surface p-6 text-ink shadow-xl backdrop:bg-black/50"
        >
          <h2 className="font-display text-base font-bold text-ink">
            {statusModal.nextStatus === "SUSPENDED" ? "Suspend Tenant" : "Reactivate Tenant"}
          </h2>
          <p className="mt-1.5 text-xs text-ink-muted">
            {statusModal.nextStatus === "SUSPENDED"
              ? `Suspending "${statusModal.tenant.businessName}" will immediately block tenant access across all branches and staff.`
              : `Reactivate "${statusModal.tenant.businessName}" and restore tenant access?`}
          </p>
          <form onSubmit={handleStatusUpdate} className="mt-4 space-y-3">
            <div>
              <label className="block text-xs font-semibold text-ink-muted">
                Reason {statusModal.nextStatus === "SUSPENDED" ? "(Required)" : "(Optional)"}
              </label>
              <input
                type="text"
                required={statusModal.nextStatus === "SUSPENDED"}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Enter reason for audit trail..."
                className="mt-1 w-full rounded-control border border-border bg-porcelain px-3 py-2 text-xs text-ink outline-none focus:border-primary"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setStatusModal(null)}
                className="rounded-control border border-border px-4 py-2 text-xs font-semibold text-ink-muted"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className={`rounded-control px-4 py-2 text-xs font-semibold text-white disabled:opacity-50 ${
                  statusModal.nextStatus === "SUSPENDED" ? "bg-danger" : "bg-primary"
                }`}
              >
                {saving
                  ? "Saving..."
                  : statusModal.nextStatus === "SUSPENDED"
                  ? "Confirm Suspend"
                  : "Confirm Reactivate"}
              </button>
            </div>
          </form>
        </ModalDialog>
      ) : null}
    </div>
  );
}
