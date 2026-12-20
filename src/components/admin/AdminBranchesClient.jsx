"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { EmptyState, ErrorState } from "@/components/ui/EmptyState";
import { ModalDialog } from "@/components/ui/ModalDialog";
import { TableSkeleton } from "@/components/ui/LoadingState";
import { useFlash } from "@/components/providers/FlashNotificationProvider";
import { fetchJsonWithTimeout, isAbortError, useLatestRequest } from "@/lib/utils/asyncRequest";
import {
  Building2,
  Eye,
  GitBranch,
  MapPin,
  Power,
  RefreshCw,
  Search,
} from "lucide-react";

export function AdminBranchesClient() {
  const flash = useFlash();
  const { beginRequest, isCurrent } = useLatestRequest();

  const [branches, setBranches] = useState([]);
  const [businesses, setBusinesses] = useState([]);
  const [locations, setLocations] = useState([]);
  const [counts, setCounts] = useState({
    total: 0,
    active: 0,
    inactive: 0,
    businessesWithBranches: 0,
  });
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 15;

  const [search, setSearch] = useState("");
  const [businessFilter, setBusinessFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [locationFilter, setLocationFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Detail & Status Modals
  const [detailBranch, setDetailBranch] = useState(null);
  const [statusModal, setStatusModal] = useState(null); // { branch, nextActive }
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);

  const loadBranches = useCallback(async () => {
    const { requestId, signal } = beginRequest();
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({
        page: String(page),
        pageSize: String(pageSize),
        businessId: businessFilter,
        status: statusFilter,
        location: locationFilter,
      });
      if (search.trim()) params.set("q", search.trim());

      const { res, json } = await fetchJsonWithTimeout(
        `/api/v1/admin/branches?${params.toString()}`,
        { signal }
      );
      if (!isCurrent(requestId)) return;
      if (!res.ok || !json?.success) {
        throw new Error(json?.error?.message || "Failed to load branches.");
      }
      setBranches(json.data.branches || []);
      setBusinesses(json.data.businesses || []);
      setLocations(json.data.locations || []);
      setCounts(
        json.data.counts || { total: 0, active: 0, inactive: 0, businessesWithBranches: 0 }
      );
      setTotal(json.data.total || 0);
    } catch (err) {
      if (isAbortError(err) || !isCurrent(requestId)) return;
      setError(err.message || "Failed to load branches.");
    } finally {
      if (isCurrent(requestId)) setLoading(false);
    }
  }, [beginRequest, isCurrent, page, businessFilter, statusFilter, locationFilter, search]);

  useEffect(() => {
    loadBranches();
  }, [loadBranches]);

  const handleStatusSubmit = async (e) => {
    e.preventDefault();
    if (!statusModal) return;
    if (!statusModal.nextActive && !reason.trim()) {
      flash.error("A reason is required when deactivating a branch.");
      return;
    }

    setSaving(true);
    try {
      const { res, json } = await fetchJsonWithTimeout(
        `/api/v1/admin/branches/${statusModal.branch.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            businessId: statusModal.branch.businessId,
            isActive: statusModal.nextActive,
            reason: reason.trim() || undefined,
          }),
        }
      );
      if (!res.ok || !json?.success) {
        throw new Error(json?.error?.message || "Failed to update branch status.");
      }
      flash.success(
        `Branch "${statusModal.branch.name}" ${statusModal.nextActive ? "activated" : "deactivated"}.`
      );
      setStatusModal(null);
      setReason("");
      loadBranches();
    } catch (err) {
      flash.error(err.message || "Unable to update branch status.");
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
          <span className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Total Branches</span>
          <p className="font-display mt-2 text-2xl font-bold text-ink">{counts.total}</p>
        </div>
        <div className="rounded-card border border-border bg-surface p-4 shadow-card">
          <span className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Active Branches</span>
          <p className="font-display mt-2 text-2xl font-bold text-success">{counts.active}</p>
        </div>
        <div className="rounded-card border border-border bg-surface p-4 shadow-card">
          <span className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Inactive Branches</span>
          <p className="font-display mt-2 text-2xl font-bold text-danger">{counts.inactive}</p>
        </div>
        <div className="rounded-card border border-border bg-surface p-4 shadow-card">
          <span className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Businesses Covered</span>
          <p className="font-display mt-2 text-2xl font-bold text-primary">{counts.businessesWithBranches}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="grid gap-3 rounded-card border border-border bg-surface p-4 shadow-card md:grid-cols-5">
        <div className="relative md:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-muted" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search branch name, code, business, city..."
            className="w-full rounded-control border border-border bg-porcelain py-2 pl-9 pr-3 text-xs text-ink outline-none focus:border-primary"
          />
        </div>

        <select
          value={businessFilter}
          onChange={(e) => {
            setBusinessFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-control border border-border bg-porcelain px-3 py-2 text-xs text-ink outline-none focus:border-primary"
        >
          <option value="ALL">All Businesses</option>
          {businesses.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>

        <select
          value={locationFilter}
          onChange={(e) => {
            setLocationFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-control border border-border bg-porcelain px-3 py-2 text-xs text-ink outline-none focus:border-primary"
        >
          <option value="ALL">All Locations</option>
          {locations.map((loc) => (
            <option key={loc} value={loc}>
              {loc}
            </option>
          ))}
        </select>

        <div className="flex gap-2">
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="flex-1 rounded-control border border-border bg-porcelain px-3 py-2 text-xs text-ink outline-none focus:border-primary"
          >
            <option value="ALL">All Statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
          </select>
          <button
            type="button"
            onClick={loadBranches}
            title="Refresh"
            className="inline-flex items-center justify-center rounded-control border border-border bg-surface-muted px-3 py-2 text-xs font-semibold text-ink hover:bg-border/40"
          >
            <RefreshCw className="size-3.5" />
          </button>
        </div>
      </div>

      {/* Table */}
      {loading && branches.length === 0 ? (
        <TableSkeleton rows={6} columns={6} />
      ) : error ? (
        <ErrorState title="Unable to load branches" message={error} onRetry={loadBranches} />
      ) : branches.length === 0 ? (
        <EmptyState
          icon={GitBranch}
          title="No branches found"
          description="No branches match the selected business, location, or status filters."
        />
      ) : (
        <div className="overflow-hidden rounded-card border border-border bg-surface shadow-card">
          <div className="w-full overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-surface-muted/70 text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
                <tr>
                  <th className="px-3 py-3">Branch</th>
                  <th className="px-3 py-3">Business</th>
                  <th className="px-3 py-3">Location</th>
                  <th className="hidden xl:table-cell px-3 py-3">Contact</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {branches.map((br) => (
                  <tr key={br.id} className="hover:bg-surface-muted/30">
                    <td className="px-3 py-3">
                      <div className="font-semibold text-ink">{br.name}</div>
                      <div className="font-mono text-[11px] text-ink-muted">
                        {br.code} &bull; {br.assignedEmployeesCount} staff
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <Link
                        href={`/admin/businesses/${br.businessId}`}
                        className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
                      >
                        <Building2 className="size-3.5 shrink-0" />
                        <span className="truncate max-w-[160px]">{br.businessName}</span>
                      </Link>
                      <div className="text-[11px] text-ink-muted">{br.businessStatus}</div>
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-1 font-medium text-ink">
                        <MapPin className="size-3.5 shrink-0 text-ink-muted" />
                        <span>{br.locationLabel}</span>
                      </div>
                      <div className="max-w-[180px] truncate text-[11px] text-ink-muted">
                        {br.addressLine1}
                      </div>
                    </td>
                    <td className="hidden xl:table-cell px-3 py-3 text-ink-muted">
                      <div>{br.phone}</div>
                      <div className="max-w-[160px] truncate text-[11px]">{br.email}</div>
                    </td>
                    <td className="px-3 py-3">
                      <Badge tone={br.isActive ? "success" : "danger"}>
                        {br.operationalStatus}
                      </Badge>
                    </td>
                    <td className="px-3 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setDetailBranch(br)}
                          className="inline-flex items-center gap-1 rounded-control border border-border px-2.5 py-1 text-xs font-semibold text-ink hover:border-primary hover:text-primary"
                        >
                          <Eye className="size-3.5" />
                          Details
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setReason("");
                            setStatusModal({ branch: br, nextActive: !br.isActive });
                          }}
                          className={`inline-flex items-center gap-1 rounded-control border px-2.5 py-1 text-xs font-semibold ${
                            br.isActive
                              ? "border-danger/30 text-danger hover:bg-danger-50"
                              : "border-success/30 text-success hover:bg-success-50"
                          }`}
                        >
                          <Power className="size-3.5" />
                          {br.isActive ? "Deactivate" : "Activate"}
                        </button>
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
                Page {page} of {totalPages} ({total} branches)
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

      {/* Branch Details Modal */}
      {detailBranch ? (
        <ModalDialog
          label="Branch Details"
          onDismiss={() => setDetailBranch(null)}
          className="m-auto w-full max-w-lg rounded-card border border-border bg-surface p-6 text-ink shadow-xl backdrop:bg-black/50"
        >
          <div className="flex items-start justify-between">
            <div>
              <h2 className="font-display text-base font-bold text-ink">{detailBranch.name}</h2>
              <p className="font-mono text-xs text-ink-muted">
                Code: {detailBranch.code} &bull; ID: {detailBranch.id}
              </p>
            </div>
            <Badge tone={detailBranch.isActive ? "success" : "danger"}>
              {detailBranch.operationalStatus}
            </Badge>
          </div>

          <div className="mt-4 space-y-3 rounded-card border border-border bg-porcelain p-4 text-xs">
            <div>
              <span className="text-ink-muted">Assigned Business:</span>{" "}
              <Link
                href={`/admin/businesses/${detailBranch.businessId}`}
                className="font-semibold text-primary hover:underline"
              >
                {detailBranch.businessName}
              </Link>
            </div>
            <div>
              <span className="text-ink-muted">Address:</span>{" "}
              <span className="text-ink">
                {detailBranch.addressLine1}, {detailBranch.city}, {detailBranch.state}{" "}
                {detailBranch.postalCode}, {detailBranch.country}
              </span>
            </div>
            <div>
              <span className="text-ink-muted">Phone:</span>{" "}
              <span className="text-ink">{detailBranch.phone}</span>
            </div>
            <div>
              <span className="text-ink-muted">Email:</span>{" "}
              <span className="text-ink">{detailBranch.email}</span>
            </div>
            <div>
              <span className="text-ink-muted">Timezone & Hours:</span>{" "}
              <span className="text-ink">
                {detailBranch.timezone} &bull; {detailBranch.operatingHours}
              </span>
            </div>
            <div>
              <span className="text-ink-muted">Mapped GSTIN:</span>{" "}
              <span className="font-mono text-ink">{detailBranch.gstin || "None"}</span>
            </div>
            <div>
              <span className="text-ink-muted">Assigned Staff:</span>{" "}
              <span className="font-semibold text-ink">{detailBranch.assignedEmployeesCount}</span>
            </div>
          </div>

          <div className="mt-5 flex justify-end">
            <button
              type="button"
              onClick={() => setDetailBranch(null)}
              className="rounded-control border border-border px-4 py-2 text-xs font-semibold text-ink"
            >
              Close
            </button>
          </div>
        </ModalDialog>
      ) : null}

      {/* Status Confirmation Modal */}
      {statusModal ? (
        <ModalDialog
          label="Update Branch Status"
          onDismiss={() => setStatusModal(null)}
          className="m-auto w-full max-w-md rounded-card border border-border bg-surface p-6 text-ink shadow-xl backdrop:bg-black/50"
        >
          <h2 className="font-display text-base font-bold text-ink">
            {statusModal.nextActive ? "Activate Branch" : "Deactivate Branch"}
          </h2>
          <p className="mt-1.5 text-xs text-ink-muted">
            {statusModal.nextActive
              ? `Reactivate "${statusModal.branch.name}" (${statusModal.branch.code}) for ${statusModal.branch.businessName}?`
              : `Deactivate "${statusModal.branch.name}" (${statusModal.branch.code})? Active POS/storefront operations on this branch will be disabled.`}
          </p>
          <form onSubmit={handleStatusSubmit} className="mt-4 space-y-3">
            <div>
              <label className="block text-xs font-semibold text-ink-muted">
                Reason {statusModal.nextActive ? "(Optional)" : "(Required)"}
              </label>
              <input
                type="text"
                required={!statusModal.nextActive}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Enter reason for audit log..."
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
                  statusModal.nextActive ? "bg-primary" : "bg-danger"
                }`}
              >
                {saving ? "Updating..." : statusModal.nextActive ? "Activate" : "Deactivate"}
              </button>
            </div>
          </form>
        </ModalDialog>
      ) : null}
    </div>
  );
}
