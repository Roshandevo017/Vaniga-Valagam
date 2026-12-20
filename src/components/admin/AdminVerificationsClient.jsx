"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { EmptyState, ErrorState } from "@/components/ui/EmptyState";
import { ModalDialog } from "@/components/ui/ModalDialog";
import { CardSkeleton, TableSkeleton } from "@/components/ui/LoadingState";
import { useFlash } from "@/components/providers/FlashNotificationProvider";
import { fetchJsonWithTimeout, isAbortError, useLatestRequest } from "@/lib/utils/asyncRequest";
import {
  CheckCircle2,
  Clock,
  Eye,
  FileCheck2,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from "lucide-react";

const STATUS_TABS = [
  { key: "ALL", label: "All Registrations" },
  { key: "PENDING", label: "Pending" },
  { key: "APPROVED", label: "Approved" },
  { key: "REJECTED", label: "Rejected" },
  { key: "SUSPENDED", label: "Suspended" },
];

function getStatusTone(status) {
  switch (status) {
    case "APPROVED":
    case "ACTIVE":
      return "success";
    case "PENDING":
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

export function AdminVerificationsClient() {
  const flash = useFlash();
  const { beginRequest, isCurrent } = useLatestRequest();

  const [items, setItems] = useState([]);
  const [counts, setCounts] = useState({ total: 0, pending: 0, approved: 0, rejected: 0, suspended: 0 });
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 15;

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Inspection & Action Modal
  const [selectedId, setSelectedId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [actionConfirm, setActionConfirm] = useState(null); // { action, label, requireReason }
  const [reason, setReason] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadList = useCallback(async () => {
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
        `/api/v1/admin/verifications?${params.toString()}`,
        { signal }
      );
      if (!isCurrent(requestId)) return;
      if (!res.ok || !json?.success) {
        throw new Error(json?.error?.message || "Failed to load business verifications.");
      }
      setItems(json.data.items || []);
      setCounts(json.data.counts || { total: 0, pending: 0, approved: 0, rejected: 0, suspended: 0 });
      setTotal(json.data.total || 0);
    } catch (err) {
      if (isAbortError(err) || !isCurrent(requestId)) return;
      setError(err.message || "Failed to load business verifications.");
    } finally {
      if (isCurrent(requestId)) setLoading(false);
    }
  }, [beginRequest, isCurrent, page, statusFilter, search]);

  useEffect(() => {
    loadList();
  }, [loadList]);

  const openInspection = async (businessId) => {
    setSelectedId(businessId);
    setDetail(null);
    setDetailLoading(true);
    setActionConfirm(null);
    setReason("");
    setNotes("");
    try {
      const { res, json } = await fetchJsonWithTimeout(`/api/v1/admin/verifications/${businessId}`);
      if (!res.ok || !json?.success) {
        throw new Error(json?.error?.message || "Unable to load verification details.");
      }
      setDetail(json.data);
    } catch (err) {
      flash.error(err.message || "Unable to load verification details.");
      setSelectedId(null);
    } finally {
      setDetailLoading(false);
    }
  };

  const handleActionSubmit = async (e) => {
    e.preventDefault();
    if (!selectedId || !actionConfirm) return;
    if (actionConfirm.requireReason && !reason.trim()) {
      flash.error("Please provide a reason for this action.");
      return;
    }

    setSubmitting(true);
    try {
      const { res, json } = await fetchJsonWithTimeout(
        `/api/v1/admin/verifications/${selectedId}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: actionConfirm.action,
            reason: reason.trim() || undefined,
            notes: notes.trim() || undefined,
          }),
        }
      );
      if (!res.ok || !json?.success) {
        throw new Error(json?.error?.message || "Action failed.");
      }
      setDetail(json.data);
      setActionConfirm(null);
      setReason("");
      setNotes("");
      flash.success(`Business ${actionConfirm.label.toLowerCase()} successfully.`);
      loadList();
    } catch (err) {
      flash.error(err.message || "Unable to update verification status.");
    } finally {
      setSubmitting(false);
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="min-w-0 max-w-full space-y-6">
      {/* KPI Summary */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-card border border-border bg-surface p-4 shadow-card">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Pending Review</span>
            <Clock className="size-4 text-warning" />
          </div>
          <p className="font-display mt-2 text-2xl font-bold text-ink">{counts.pending}</p>
        </div>
        <div className="rounded-card border border-border bg-surface p-4 shadow-card">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Approved & Active</span>
            <CheckCircle2 className="size-4 text-success" />
          </div>
          <p className="font-display mt-2 text-2xl font-bold text-ink">{counts.approved}</p>
        </div>
        <div className="rounded-card border border-border bg-surface p-4 shadow-card">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Rejected</span>
            <XCircle className="size-4 text-danger" />
          </div>
          <p className="font-display mt-2 text-2xl font-bold text-ink">{counts.rejected}</p>
        </div>
        <div className="rounded-card border border-border bg-surface p-4 shadow-card">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Suspended</span>
            <ShieldAlert className="size-4 text-terracotta" />
          </div>
          <p className="font-display mt-2 text-2xl font-bold text-ink">{counts.suspended}</p>
        </div>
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

        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-muted" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search business, owner, GSTIN..."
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
      </div>

      {/* Content */}
      {loading && items.length === 0 ? (
        <TableSkeleton rows={6} columns={6} />
      ) : error ? (
        <ErrorState title="Unable to load verifications" message={error} onRetry={loadList} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={ShieldCheck}
          title="No matching registrations"
          description="No business registrations match the selected verification status or search query."
        />
      ) : (
        <div className="overflow-hidden rounded-card border border-border bg-surface shadow-card">
          <div className="w-full overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-surface-muted/70 text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
                <tr>
                  <th className="px-4 py-3">Business</th>
                  <th className="px-4 py-3">Owner / Contact</th>
                  <th className="px-4 py-3">Verification Info</th>
                  <th className="px-4 py-3">Registered</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {items.map((item) => (
                  <tr key={item.id} className="hover:bg-surface-muted/30">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-ink">{item.name}</div>
                      <div className="text-[11px] text-ink-muted">
                        {item.businessType} &bull; {item.city || "No city"}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-ink">{item.ownerName}</div>
                      <div className="text-[11px] text-ink-muted">{item.ownerEmail}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge tone={item.hasGstin ? "emerald" : "neutral"}>
                          {item.taxIdentifier ? `GSTIN: ${item.taxIdentifier}` : "No GSTIN"}
                        </Badge>
                        {item.hasCompleteAddress ? (
                          <Badge tone="aqua">Address OK</Badge>
                        ) : (
                          <Badge tone="amber">Incomplete Addr</Badge>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-ink-muted">{formatDate(item.createdAt)}</td>
                    <td className="px-4 py-3">
                      <Badge tone={getStatusTone(item.verificationStatus)}>{item.verificationStatus}</Badge>
                      {item.statusReason ? (
                        <div className="mt-1 max-w-[180px] truncate text-[11px] text-ink-muted" title={item.statusReason}>
                          {item.statusReason}
                        </div>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => openInspection(item.id)}
                        className="inline-flex items-center gap-1.5 rounded-control border border-border bg-porcelain px-3 py-1.5 text-xs font-semibold text-ink hover:border-primary hover:text-primary"
                      >
                        <Eye className="size-3.5" />
                        Review
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {totalPages > 1 ? (
            <div className="flex items-center justify-between border-t border-border px-4 py-3 text-xs text-ink-muted">
              <span>
                Page {page} of {totalPages} ({total} total)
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

      {/* Inspection & Verification Modal */}
      {selectedId ? (
        <ModalDialog
          label="Business Verification Review"
          onDismiss={() => setSelectedId(null)}
          className="m-auto w-full max-w-3xl rounded-card border border-border bg-surface p-0 text-ink shadow-xl backdrop:bg-black/50"
        >
          <div className="flex items-center justify-between border-b border-border px-6 py-4">
            <div>
              <h2 className="font-display text-base font-bold text-ink">
                {detail?.business?.name || "Business Verification Review"}
              </h2>
              <p className="text-xs text-ink-muted">
                Registration details, verification records, and approval controls
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedId(null)}
              className="rounded-control px-2.5 py-1 text-xs font-semibold text-ink-muted hover:bg-surface-muted"
            >
              Close
            </button>
          </div>

          <div className="max-h-[75vh] space-y-5 overflow-y-auto p-6">
            {detailLoading ? (
              <CardSkeleton count={3} />
            ) : detail ? (
              <>
                {/* Registration Summary */}
                <div className="grid gap-4 rounded-card border border-border bg-porcelain p-4 sm:grid-cols-2">
                  <div>
                    <div className="text-[11px] font-semibold uppercase text-ink-muted">Business Info</div>
                    <p className="mt-1 text-sm font-bold text-ink">{detail.business.name}</p>
                    <p className="text-xs text-ink-muted">
                      Slug: {detail.business.slug} &bull; {detail.business.businessType || "General Retail"}
                    </p>
                    <p className="mt-1 text-xs text-ink-muted">
                      {detail.business.email} &bull; {detail.business.phone || "No phone"}
                    </p>
                    <p className="mt-1 text-xs text-ink-muted">
                      {[
                        detail.business.addressLine1,
                        detail.business.city,
                        detail.business.state,
                        detail.business.postalCode,
                        detail.business.country,
                      ]
                        .filter(Boolean)
                        .join(", ") || "No address provided"}
                    </p>
                  </div>
                  <div>
                    <div className="text-[11px] font-semibold uppercase text-ink-muted">Owner & Status</div>
                    <p className="mt-1 text-sm font-bold text-ink">{detail.business.ownerName}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <Badge tone={getStatusTone(detail.business.verificationStatus)}>
                        {detail.business.verificationStatus}
                      </Badge>
                      <Badge tone="neutral">{detail.branches?.length || 0} Branch(es)</Badge>
                      <Link
                        href={`/admin/businesses/${detail.business.id}`}
                        className="text-xs font-semibold text-primary hover:underline"
                      >
                        Full Profile &rarr;
                      </Link>
                    </div>
                    {detail.business.statusReason ? (
                      <p className="mt-2 text-xs text-danger">Reason: {detail.business.statusReason}</p>
                    ) : null}
                  </div>
                </div>

                {/* Documents & GST Verification */}
                <div className="rounded-card border border-border bg-surface p-4">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-ink-muted">
                    <FileCheck2 className="size-4 text-primary" />
                    Tax & Verification Information
                  </div>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <div className="rounded-control border border-border bg-porcelain p-3 text-xs">
                      <span className="text-ink-muted">Primary Tax ID / GSTIN:</span>{" "}
                      <span className="font-mono font-semibold text-ink">
                        {detail.business.taxIdentifier || "Not provided"}
                      </span>
                      <div className="mt-1 text-ink-muted">
                        Registration Type: {detail.business.gstRegistrationType || "REGULAR"}
                      </div>
                    </div>
                    <div className="rounded-control border border-border bg-porcelain p-3 text-xs">
                      <span className="text-ink-muted">Online Storefront:</span>{" "}
                      <span className="font-semibold text-ink">
                        {detail.onlineShop
                          ? `${detail.onlineShop.shopName} (${detail.onlineShop.isPublished ? "Published" : "Draft"})`
                          : "Not configured"}
                      </span>
                    </div>
                  </div>
                  {detail.gstRegistrations?.length > 0 ? (
                    <div className="mt-3 space-y-2">
                      {detail.gstRegistrations.map((g) => (
                        <div
                          key={g.id}
                          className="flex flex-wrap items-center justify-between rounded-control border border-border px-3 py-2 text-xs"
                        >
                          <div>
                            <span className="font-mono font-bold text-ink">{g.gstin}</span> &mdash; {g.legalName}
                          </div>
                          <Badge tone={g.isActive ? "success" : "neutral"}>
                            {g.state} &bull; {g.registrationType}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  ) : null}
                </div>

                {/* Action Bar or Confirmation Form */}
                {!actionConfirm ? (
                  <div className="flex flex-wrap items-center gap-2 border-t border-border pt-4">
                    {detail.business.verificationStatus !== "APPROVED" ? (
                      <button
                        type="button"
                        onClick={() =>
                          setActionConfirm({
                            action: detail.business.verificationStatus === "SUSPENDED" ? "REACTIVATE" : "APPROVE",
                            label: detail.business.verificationStatus === "SUSPENDED" ? "Reactivate" : "Approve",
                            requireReason: false,
                          })
                        }
                        className="rounded-control bg-primary px-4 py-2 text-xs font-semibold text-on-primary hover:bg-primary-hover"
                      >
                        {detail.business.verificationStatus === "SUSPENDED" ? "Reactivate Business" : "Approve Business"}
                      </button>
                    ) : null}
                    {detail.business.verificationStatus !== "REJECTED" ? (
                      <button
                        type="button"
                        onClick={() =>
                          setActionConfirm({ action: "REJECT", label: "Reject", requireReason: true })
                        }
                        className="rounded-control border border-danger/40 bg-danger-50 px-4 py-2 text-xs font-semibold text-danger hover:bg-danger-100"
                      >
                        Reject Registration
                      </button>
                    ) : null}
                    {detail.business.verificationStatus !== "SUSPENDED" ? (
                      <button
                        type="button"
                        onClick={() =>
                          setActionConfirm({ action: "SUSPEND", label: "Suspend", requireReason: true })
                        }
                        className="rounded-control border border-amber/50 bg-warning-50 px-4 py-2 text-xs font-semibold text-warning-700 hover:bg-warning-100"
                      >
                        Suspend Business
                      </button>
                    ) : null}
                  </div>
                ) : (
                  <form
                    onSubmit={handleActionSubmit}
                    className="space-y-3 rounded-card border border-border bg-porcelain p-4"
                  >
                    <div className="text-xs font-bold text-ink">
                      Confirm Action: {actionConfirm.label}
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-ink-muted">
                        Reason {actionConfirm.requireReason ? "(Required)" : "(Optional)"}
                      </label>
                      <input
                        type="text"
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                        required={actionConfirm.requireReason}
                        placeholder="Enter verification or status reason..."
                        className="mt-1 w-full rounded-control border border-border bg-surface px-3 py-2 text-xs text-ink outline-none focus:border-primary"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-ink-muted">Reviewer Notes (Optional)</label>
                      <textarea
                        rows={2}
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Internal verification notes..."
                        className="mt-1 w-full rounded-control border border-border bg-surface px-3 py-2 text-xs text-ink outline-none focus:border-primary"
                      />
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="submit"
                        disabled={submitting}
                        className="rounded-control bg-primary px-4 py-2 text-xs font-semibold text-on-primary disabled:opacity-50"
                      >
                        {submitting ? "Saving..." : `Confirm ${actionConfirm.label}`}
                      </button>
                      <button
                        type="button"
                        onClick={() => setActionConfirm(null)}
                        className="rounded-control border border-border px-4 py-2 text-xs font-semibold text-ink-muted"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                )}

                {/* Verification History */}
                <div className="space-y-2 border-t border-border pt-4">
                  <h3 className="text-xs font-bold uppercase tracking-wide text-ink-muted">
                    Verification & Status History
                  </h3>
                  {detail.verificationHistory?.length > 0 ? (
                    <div className="space-y-2">
                      {detail.verificationHistory.map((h) => (
                        <div
                          key={h.id}
                          className="rounded-control border border-border bg-porcelain px-3 py-2 text-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-ink">{h.summary}</span>
                            <span className="text-[11px] text-ink-muted">{formatDateTime(h.createdAt)}</span>
                          </div>
                          {h.reason ? <div className="mt-0.5 text-ink-muted">Reason: {h.reason}</div> : null}
                          {h.actor ? (
                            <div className="mt-0.5 text-[11px] text-ink-muted">
                              By: {h.actor.fullName} ({h.actor.email})
                            </div>
                          ) : null}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-ink-muted">No verification actions recorded yet.</p>
                  )}
                </div>
              </>
            ) : null}
          </div>
        </ModalDialog>
      ) : null}
    </div>
  );
}
