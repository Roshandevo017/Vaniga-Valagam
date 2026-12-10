"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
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
      const params = new URLSearchParams();
      if (qVal.trim()) params.set("q", qVal.trim());
      if (segVal && segVal !== "ALL") params.set("segment", segVal);
      if (brVal && brVal !== "all") params.set("branchId", brVal);
      if (stVal && stVal !== "all") params.set("status", stVal);
      params.set("page", String(pageVal));
      params.set("pageSize", "10");

      const { res, json } = await fetchJsonWithTimeout(
        `/api/v1/customers?${params.toString()}`,
        { signal }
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
  }, [beginRequest, isCurrent]);

  useEffect(() => {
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
      {/* KPI Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-border bg-surface p-4 shadow-xs">
          <p className="text-xs font-semibold text-ink-muted">Total Customers</p>
          <p className="mt-1 text-2xl font-bold text-ink">{summary.totalCustomers}</p>
        </div>
        <div className="rounded-2xl border border-border bg-surface p-4 shadow-xs">
          <p className="text-xs font-semibold text-ink-muted">Active Customers</p>
          <p className="mt-1 text-2xl font-bold text-success-700">{summary.activeCustomers}</p>
        </div>
        <div className="rounded-2xl border border-border bg-surface p-4 shadow-xs">
          <p className="text-xs font-semibold text-ink-muted">VIP Segment</p>
          <p className="mt-1 text-2xl font-bold text-brand-700">{summary.vipCustomers}</p>
        </div>
        <div className="rounded-2xl border border-border bg-surface p-4 shadow-xs">
          <p className="text-xs font-semibold text-ink-muted">Loyalty Points</p>
          <p className="mt-1 text-2xl font-bold text-ink">{summary.totalLoyaltyPoints}</p>
        </div>
      </div>

      {/* Action & Filter Toolbar */}
      <div className="space-y-3 rounded-2xl border border-border bg-surface p-4 shadow-xs">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <input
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
              className="inline-flex items-center justify-center rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-brand-700"
            >
              + Add Customer
            </button>
          ) : null}
        </div>

        <div className="grid gap-3 md:grid-cols-3">
          <select
            value={segmentFilter}
            onChange={(e) => {
              setSegmentFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-border bg-surface px-3.5 py-2 text-sm text-ink focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
          >
            <option value="ALL">All Segments</option>
            {SEGMENT_OPTIONS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>

          <select
            value={branchFilter}
            onChange={(e) => {
              setBranchFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-border bg-surface px-3.5 py-2 text-sm text-ink focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
          >
            <option value="all">All Branches</option>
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
      ) : customers.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-surface p-10 text-center">
          <h3 className="text-base font-bold text-ink">No customers found</h3>
          <p className="mt-1 text-sm text-ink-muted">
            {search || segmentFilter !== "ALL" || branchFilter !== "all" || statusFilter !== "all"
              ? "Try adjusting your search or filters."
              : "Add your first customer to start tracking CRM profiles and loyalty."}
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border bg-surface shadow-xs">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-border text-left text-sm">
              <thead className="bg-surface-muted/60 text-xs font-semibold uppercase tracking-wide text-ink-muted">
                <tr>
                  <th className="px-5 py-3.5">Customer</th>
                  <th className="px-5 py-3.5">Address</th>
                  <th className="px-5 py-3.5">Segment &amp; Loyalty</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {customers.map((c) => (
                  <tr key={c.id} className="hover:bg-surface-muted/30">
                    <td className="px-5 py-4">
                      <Link
                        href={`/dashboard/customers/${c.id}`}
                        className="font-semibold text-ink hover:text-brand-700 hover:underline"
                      >
                        {c.fullName}
                      </Link>
                      <div className="text-xs text-ink-muted">
                        {c.phone}
                        {c.email ? ` · ${c.email}` : ""}
                      </div>
                    </td>
                    <td className="px-5 py-4 text-xs text-ink-muted">
                      {[c.addressLine1, c.city, c.state].filter(Boolean).join(", ") || "—"}
                      {c.branch?.code ? (
                        <div className="mt-0.5 text-[11px] text-ink-subtle">
                          Branch: {c.branch.code}
                        </div>
                      ) : null}
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge tone="brand">{c.segment}</Badge>
                        <Badge tone="aqua">
                          {c.loyaltyTier} ({c.loyaltyPoints} pts)
                        </Badge>
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <Badge tone={c.isActive ? "success" : "neutral"}>
                        {c.isActive ? "Active" : "Inactive"}
                      </Badge>
                    </td>
                    <td className="px-5 py-4 text-right">
                      <div className="inline-flex items-center gap-2">
                        <Link
                          href={`/dashboard/customers/${c.id}`}
                          className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-ink hover:bg-surface-muted"
                        >
                          Profile
                        </Link>
                        {permissions.canWrite ? (
                          <>
                            <button
                              type="button"
                              onClick={() => openEditModal(c)}
                              className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-brand-700 hover:bg-brand-50"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleStatus(c)}
                              className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-ink-muted hover:bg-surface-muted"
                            >
                              {c.isActive ? "Deactivate" : "Activate"}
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
          <div className="flex items-center justify-between border-t border-border px-5 py-3 text-xs text-ink-muted">
            <span>
              Page {pagination.page} of {pagination.totalPages} ({pagination.totalCount} total)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={pagination.page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded-lg border border-border px-3 py-1.5 font-semibold text-ink disabled:opacity-40"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                className="rounded-lg border border-border px-3 py-1.5 font-semibold text-ink disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create / Edit Modal */}
      {modalMode ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-border bg-surface p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div>
                <h2 className="text-lg font-bold text-ink">
                  {modalMode === "create"
                    ? "Add Customer"
                    : `Edit Customer · ${editingCustomer?.fullName}`}
                </h2>
                <p className="text-xs text-ink-muted">
                  Manage contact information, segmentation, loyalty tier, and notes.
                </p>
              </div>
              <button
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
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-xl bg-brand-600 px-5 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-brand-700 disabled:opacity-60"
                >
                  {submitting
                    ? "Saving..."
                    : modalMode === "create"
                      ? "Create Customer"
                      : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
