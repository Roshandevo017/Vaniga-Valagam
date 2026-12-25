"use client";

import { useTranslation } from "@/components/providers/LanguageProvider";
import { ModalDialog } from "@/components/ui/ModalDialog";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { useSyncedFlash } from "@/components/providers/FlashNotificationProvider";
import { TableSkeleton } from "@/components/ui/LoadingState";
import { fetchJsonWithTimeout, isAbortError, useLatestRequest } from "@/lib/utils/asyncRequest";
import {
  CustomerFormFields,
  customerToForm,
  emptyCustomerForm,
  SEGMENT_OPTIONS,
} from "./CustomerFormFields";

export function CustomerManagementClient() {
  const { t: ui } = useTranslation();
  const [customers, setCustomers] = useState([]);
  const [branches, setBranches] = useState([]);
  const [summary, setSummary] = useState({
    totalCustomers: 0,
    activeCustomers: 0,
    vipCustomers: 0,
    totalLoyaltyPoints: 0,
    totalRevenue: 0,
  });
  const [pagination, setPagination] = useState({
    page: 1,
    pageSize: 10,
    totalCount: 0,
    totalPages: 1,
  });
  const [permissions, setPermissions] = useState({
    canRead: true,
    canWrite: false,
    isBusinessWide: true,
  });

  const [search, setSearch] = useState("");
  const [onlineOnly, setOnlineOnly] = useState(false);
  const [segmentFilter, setSegmentFilter] = useState("ALL");
  const [branchFilter, setBranchFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  const [modalMode, setModalMode] = useState(null); // "create" | "edit" | null
  const [editingCustomer, setEditingCustomer] = useState(null);
  const [form, setForm] = useState(emptyCustomerForm());
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  useSyncedFlash(error || formError, feedback);
  const { beginRequest, isCurrent } = useLatestRequest();

  const loadCustomers = useCallback(async (qVal, segVal, brVal, stVal, pageVal) => {
    const { requestId, signal } = beginRequest();
    setLoading(true);
    setError("");
    try {
      const { res, json } = await fetchJsonWithTimeout(
        "/api/v1/customers/search",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            onlineOnly: Boolean(onlineOnly),
            q: qVal.trim(),
            segment: segVal && segVal !== "ALL" ? segVal : "ALL",
            branchId: brVal && brVal !== "all" ? brVal : "all",
            status: stVal && stVal !== "all" ? stVal : "all",
            page: pageVal,
            pageSize: 10,
          }),
          signal,
        }
      );
      if (!isCurrent(requestId)) return;
      if (!res.ok || !json?.success) {
        setError(json?.error?.message || "Unable to load customers.");
        setCustomers([]);
        return;
      }
      setCustomers(json.data.customers || []);
      setBranches(json.data.branches || []);
      if (json.data.summary) setSummary(json.data.summary);
      if (json.data.pagination) setPagination(json.data.pagination);
      if (json.data.permissions) setPermissions(json.data.permissions);
    } catch (err) {
      if (isAbortError(err) || !isCurrent(requestId)) return;
      setError(err.message || "Network error while loading customers.");
    } finally {
      if (isCurrent(requestId)) {
        setLoading(false);
      }
    }
  }, [beginRequest, isCurrent, onlineOnly]);

  const hasMountedRef = useRef(false);
  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      loadCustomers(search, segmentFilter, branchFilter, statusFilter, page);
      return;
    }
    const timer = setTimeout(() => {
      loadCustomers(search, segmentFilter, branchFilter, statusFilter, page);
    }, 200);
    return () => clearTimeout(timer);
  }, [search, segmentFilter, branchFilter, statusFilter, page, loadCustomers]);

  function openCreateModal() {
    const defaultBranch = branches.find((b) => b.isActive)?.id || branches[0]?.id || "";
    setModalMode("create");
    setEditingCustomer(null);
    setForm(emptyCustomerForm(permissions.isBusinessWide ? "" : defaultBranch));
    setFormError("");
    setFeedback("");
  }

  function openEditModal(customer) {
    setModalMode("edit");
    setEditingCustomer(customer);
    setForm(customerToForm(customer));
    setFormError("");
    setFeedback("");
  }

  function closeModal() {
    setModalMode(null);
    setEditingCustomer(null);
    setFormError("");
  }

  async function handleFormSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setFormError("");
    setFeedback("");

    try {
      const isCreate = modalMode === "create";
      const url = isCreate
        ? "/api/v1/customers"
        : `/api/v1/customers/${editingCustomer.id}`;
      const method = isCreate ? "POST" : "PATCH";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          branchId: form.branchId || null,
          email: form.email || null,
          notes: form.notes || null,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setFormError(json?.error?.message || "Unable to save customer.");
        return;
      }

      setFeedback(
        isCreate
          ? `Customer "${json.data.customer.fullName}" added.`
          : `Customer "${json.data.customer.fullName}" updated.`
      );
      closeModal();
      await loadCustomers(search, segmentFilter, branchFilter, statusFilter, page);
    } catch {
      setFormError("Network error while saving customer.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleStatus(customer) {
    setError("");
    setFeedback("");
    try {
      const res = await fetch(`/api/v1/customers/${customer.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !customer.isActive }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json?.error?.message || "Unable to update customer status.");
        return;
      }
      setFeedback(
        `Customer "${customer.fullName}" is now ${json.data.customer.isActive ? "Active" : "Inactive"}.`
      );
      await loadCustomers(search, segmentFilter, branchFilter, statusFilter, page);
    } catch {
      setError("Network error while updating customer status.");
    }
  }

  return (
    <div className="space-y-6">
      <label className="flex gap-2 text-sm text-ink"><input type="checkbox" checked={onlineOnly} onChange={e => { setOnlineOnly(e.target.checked); setPage(1); }} />Online customers</label>
      {/* KPI Summary Cards */}
      <div className="vv-metrics">
        <div className="rounded-[var(--radius-xl)] border border-border bg-surface p-4 shadow-[var(--shadow-card)]">
          <p className="text-xs font-semibold text-ink-muted">{ui("operations.totalCustomers")}</p>
          <p className="mt-1 text-2xl font-bold text-ink">{summary.totalCustomers}</p>
        </div>
        <div className="rounded-[var(--radius-xl)] border border-border bg-surface p-4 shadow-[var(--shadow-card)]">
          <p className="text-xs font-semibold text-ink-muted">{ui("operations.activeCustomers")}</p>
          <p className="mt-1 text-2xl font-bold text-success-700">{summary.activeCustomers}</p>
        </div>
        <div className="rounded-[var(--radius-xl)] border border-border bg-surface p-4 shadow-[var(--shadow-card)]">
          <p className="text-xs font-semibold text-ink-muted">VIP Segment</p>
          <p className="mt-1 text-2xl font-bold text-brand-700">{summary.vipCustomers}</p>
        </div>
        <div className="rounded-[var(--radius-xl)] border border-border bg-surface p-4 shadow-[var(--shadow-card)]">
          <p className="text-xs font-semibold text-ink-muted">{ui("operations.loyaltyPoints")}</p>
          <p className="mt-1 text-2xl font-bold text-ink">{summary.totalLoyaltyPoints}</p>
        </div>
      </div>

      {/* Action & Filter Toolbar */}
      <div className="space-y-3 rounded-[var(--radius-xl)] border border-border bg-surface p-4 shadow-[var(--shadow-card)] sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <input aria-label="Search by name, phone, email, or city..."
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search by name, phone, email, or city..."
            className="w-full rounded-xl border border-border bg-surface px-3.5 py-2 text-sm text-ink placeholder:text-ink-subtle focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20 sm:max-w-sm"
          />

          {permissions.canWrite ? (
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center justify-center rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-[var(--shadow-card)] transition hover:bg-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
            >
              + {ui("operations.addCustomer")}
            </button>
          ) : null}
        </div>

        <div className="grid gap-3 md:grid-cols-3">
          <select
            aria-label={ui("operations.customerSegment")}
            value={segmentFilter}
            onChange={(e) => {
              setSegmentFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-border bg-surface px-3.5 py-2 text-sm text-ink focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
          >
            <option value="ALL">{ui("operations.allSegments")}</option>
            {SEGMENT_OPTIONS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>

          <select aria-label={ui("navigation.workspace.allBranches")}
            value={branchFilter}
            onChange={(e) => {
              setBranchFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-border bg-surface px-3.5 py-2 text-sm text-ink focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
          >
            <option value="all">{ui("navigation.workspace.allBranches")}</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.code} · {b.name}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1.5">
            {["all", "active", "inactive"].map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => {
                  setStatusFilter(s);
                  setPage(1);
                }}
                className={`flex-1 rounded-xl px-3 py-2 text-xs font-semibold capitalize transition ${
                  statusFilter === s
                    ? "bg-brand-600 text-white"
                    : "border border-border bg-surface text-ink-muted hover:bg-surface-muted"
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Customer Table */}
      {loading && customers.length === 0 ? (
        <TableSkeleton rows={5} columns={5} />
      ) : error && customers.length === 0 ? (
        <div className="rounded-2xl border border-danger-200 bg-danger-50/60 p-10 text-center">
          <h3 className="text-base font-bold text-danger-800">Unable to load customers</h3>
          <p className="mt-1 text-sm text-danger-700">{error}</p>
          <button
            type="button"
            onClick={() => loadCustomers(search, segmentFilter, branchFilter, statusFilter, page)}
            className="mt-4 rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700"
          >
            Retry
          </button>
        </div>
      ) : customers.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-surface p-10 text-center">
          <h3 className="text-base font-bold text-ink">{ui("operations.noCustomersFound")}</h3>
          <p className="mt-1 text-sm text-ink-muted">
            {search || segmentFilter !== "ALL" || branchFilter !== "all" || statusFilter !== "all"
              ? "Try adjusting your search or filters."
              : "Add your first customer to start tracking CRM profiles and loyalty."}
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-[var(--radius-xl)] border border-border bg-surface shadow-[var(--shadow-card)]">
          <div tabIndex={0} className="overflow-x-auto">
            <table className="min-w-full divide-y divide-border text-left text-sm">
              <thead className="bg-surface-muted/60 text-xs font-semibold uppercase tracking-wide text-ink-muted">
                <tr>
                  <th scope="col" className="px-5 py-3.5">{ui("operations.customer")}</th>
                  <th scope="col" className="px-5 py-3.5">{ui("operations.address")}</th>
                  <th scope="col" className="px-5 py-3.5">Segment &amp; Loyalty</th>
                  <th scope="col" className="px-5 py-3.5">{ui("operations.status")}</th>
                  <th scope="col" className="px-5 py-3.5 text-right">{ui("common.actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {customers.map((c) => (
                  <tr key={c.id} className="hover:bg-surface-muted/30">
                    <td className="px-5 py-4">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Link
                          href={`/dashboard/customers/${c.id}`}
                          className="font-semibold text-ink hover:text-brand-700 hover:underline"
                        >
                          {c.fullName}
                        </Link>
                        {c.emailVerified === true ? (
                          <Badge tone="success">Verified</Badge>
                        ) : c.emailVerified === false ? (
                          <Badge tone="warning">Unverified</Badge>
                        ) : null}
                      </div>
                      <div className="text-xs text-ink-muted">
                        {c.phone || "No phone"}
                        {c.email ? ` · ${c.email}` : ""}
                      </div>
                    </td>
                    <td className="px-5 py-4 text-xs text-ink-muted">
                      {[c.addressLine1, c.city, c.state].filter(Boolean).join(", ") || "—"}
                      {c.branch?.code ? (
                        <div className="mt-0.5 text-[11px] text-ink-subtle">
                          {ui("dashboard.branchFilter")}: {c.branch.code}
                        </div>
                      ) : null}
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge tone="brand">{c.segment}</Badge>
                        <Badge tone="aqua">
                          {c.loyaltyTier} ({c.loyaltyPoints} {ui("operations.loyaltyPoints")})
                        </Badge>
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <Badge tone={c.isActive ? "success" : "neutral"}>
                        {c.isActive ? ui("statuses.ACTIVE") : ui("statuses.INACTIVE")}
                      </Badge>
                    </td>
                    <td className="px-5 py-4 text-right">
                      <div className="inline-flex items-center gap-2">
                        <Link
                          href={`/dashboard/customers/${c.id}`}
                          className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-ink hover:bg-surface-muted"
                        >
                          {ui("operations.profile")}
                        </Link>
                        {permissions.canWrite ? (
                          <>
                            <button
                              type="button"
                              onClick={() => openEditModal(c)}
                              className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-brand-700 hover:bg-brand-50"
                            >
                              {ui("common.edit")}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleStatus(c)}
                              className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-ink-muted hover:bg-surface-muted"
                            >
                              {c.isActive ? ui("announcements.deactivate") : "Activate"}
                            </button>
                          </>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="flex flex-col gap-3 border-t border-border px-4 py-3 text-xs text-ink-muted sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <span>
              {ui("common.pageOf", { page: pagination.page, total: pagination.totalPages })} ({pagination.totalCount} {ui("operations.total")})
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={pagination.page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded-lg border border-border px-3 py-1.5 font-semibold text-ink disabled:opacity-40"
              >
                {ui("common.previous")}
              </button>
              <button
                type="button"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                className="rounded-lg border border-border px-3 py-1.5 font-semibold text-ink disabled:opacity-40"
              >
                {ui("common.next")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create / Edit Modal */}
      {modalMode ? (
        <ModalDialog labelledBy="CustomerManagementClient-title-1" onDismiss={closeModal} className="vv-dialog max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-[var(--radius-xl)] border border-border bg-surface p-5 shadow-[var(--shadow-elevated)] sm:p-6">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <div>
              <h2 className="text-lg font-bold text-ink" id="CustomerManagementClient-title-1">
                {modalMode === "create"
                  ? ui("operations.addCustomer")
                  : `Edit Customer · ${editingCustomer?.fullName}`}
              </h2>
              <p className="text-xs text-ink-muted">
                Manage contact information, segmentation, loyalty tier, and notes.
              </p>
            </div>
            <button aria-label={ui("common.close")}
              type="button"
              onClick={closeModal}
              className="rounded-lg px-2.5 py-1 text-sm font-semibold text-ink-muted hover:bg-surface-muted"
            >
              ✕
            </button>
          </div>

          <form onSubmit={handleFormSubmit} className="mt-5 space-y-5">
            <CustomerFormFields
              form={form}
              onChange={setForm}
              branches={branches}
              isBusinessWide={permissions.isBusinessWide}
              disabled={submitting}
            />

            <div className="flex items-center justify-end gap-3 border-t border-border pt-4">
              <button
                type="button"
                onClick={closeModal}
                disabled={submitting}
                className="rounded-xl border border-border px-4 py-2 text-sm font-semibold text-ink-muted hover:bg-surface-muted"
              >
                {ui("common.cancel")}
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-xl bg-brand-600 px-5 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-brand-700 disabled:opacity-60"
              >
                {submitting
                  ? ui("common.saving")
                  : modalMode === "create"
                    ? "Create Customer"
                    : ui("operations.saveChanges")}
              </button>
            </div>
          </form>
        </ModalDialog>
      ) : null}
    </div>
  );
}
