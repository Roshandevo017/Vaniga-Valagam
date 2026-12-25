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
  emptySupplierForm,
  SupplierFormFields,
  supplierToForm,
} from "./SupplierFormFields";

export function SupplierManagementClient() {
  const { formatDecimal, t: ui } = useTranslation();
  const [suppliers, setSuppliers] = useState([]);
  const [branches, setBranches] = useState([]);
  const [summary, setSummary] = useState({
    totalSuppliers: 0,
    activeSuppliers: 0,
    totalOutstanding: 0,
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
  const [branchFilter, setBranchFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  const [modalMode, setModalMode] = useState(null);
  const [editingSupplier, setEditingSupplier] = useState(null);
  const [form, setForm] = useState(emptySupplierForm());
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  useSyncedFlash(error || formError, feedback);
  const { beginRequest, isCurrent } = useLatestRequest();

  const loadSuppliers = useCallback(async (qVal, brVal, stVal, pageVal) => {
    const { requestId, signal } = beginRequest();
    setLoading(true);
    setError("");
    try {
      const { res, json } = await fetchJsonWithTimeout(
        "/api/v1/suppliers/search",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            q: qVal.trim(),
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
        setError(json?.error?.message || "Unable to load suppliers.");
        setSuppliers([]);
        return;
      }
      setSuppliers(json.data.suppliers || []);
      setBranches(json.data.branches || []);
      if (json.data.summary) setSummary(json.data.summary);
      if (json.data.pagination) setPagination(json.data.pagination);
      if (json.data.permissions) setPermissions(json.data.permissions);
    } catch (err) {
      if (isAbortError(err) || !isCurrent(requestId)) return;
      setError(err.message || "Network error while loading suppliers.");
    } finally {
      if (isCurrent(requestId)) {
        setLoading(false);
      }
    }
  }, [beginRequest, isCurrent]);

  const hasMountedRef = useRef(false);
  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      loadSuppliers(search, branchFilter, statusFilter, page);
      return;
    }
    const timer = setTimeout(() => {
      loadSuppliers(search, branchFilter, statusFilter, page);
    }, 200);
    return () => clearTimeout(timer);
  }, [search, branchFilter, statusFilter, page, loadSuppliers]);

  function openCreateModal() {
    const defaultBranch = branches.find((b) => b.isActive)?.id || branches[0]?.id || "";
    setModalMode("create");
    setEditingSupplier(null);
    setForm(emptySupplierForm(permissions.isBusinessWide ? "" : defaultBranch));
    setFormError("");
    setFeedback("");
  }

  function openEditModal(supplier) {
    setModalMode("edit");
    setEditingSupplier(supplier);
    setForm(supplierToForm(supplier));
    setFormError("");
    setFeedback("");
  }

  async function handleFormSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setFormError("");
    setFeedback("");

    try {
      const isCreate = modalMode === "create";
      const url = isCreate
        ? "/api/v1/suppliers"
        : `/api/v1/suppliers/${editingSupplier.id}`;
      const method = isCreate ? "POST" : "PATCH";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          branchId: form.branchId || null,
          email: form.email || null,
          contactPerson: form.contactPerson || null,
          taxIdentifier: form.taxIdentifier || null,
          notes: form.notes || null,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setFormError(json?.error?.message || "Unable to save supplier.");
        return;
      }

      setFeedback(
        isCreate
          ? `Supplier "${json.data.supplier.companyName}" added.`
          : `Supplier "${json.data.supplier.companyName}" updated.`
      );
      setModalMode(null);
      await loadSuppliers(search, branchFilter, statusFilter, page);
    } catch {
      setFormError("Network error while saving supplier.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleStatus(supplier) {
    setError("");
    setFeedback("");
    try {
      const res = await fetch(`/api/v1/suppliers/${supplier.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !supplier.isActive }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json?.error?.message || "Unable to update supplier status.");
        return;
      }
      setFeedback(
        `Supplier "${supplier.companyName}" is now ${
          json.data.supplier.isActive ? "Active" : "Inactive"
        }.`
      );
      await loadSuppliers(search, branchFilter, statusFilter, page);
    } catch {
      setError("Network error while updating supplier status.");
    }
  }

  return (
    <div className="space-y-6">
      {/* KPI Summary Cards */}
      <div className="vv-metrics">
        <div className="rounded-[var(--radius-xl)] border border-border bg-surface p-4 shadow-[var(--shadow-card)]">
          <p className="text-xs font-semibold text-ink-muted">Total Suppliers</p>
          <p className="mt-1 text-2xl font-bold text-ink">{summary.totalSuppliers}</p>
        </div>
        <div className="rounded-[var(--radius-xl)] border border-border bg-surface p-4 shadow-[var(--shadow-card)]">
          <p className="text-xs font-semibold text-ink-muted">Active Suppliers</p>
          <p className="mt-1 text-2xl font-bold text-success-700">{summary.activeSuppliers}</p>
        </div>
        <div className="rounded-[var(--radius-xl)] border border-border bg-surface p-4 shadow-[var(--shadow-card)]">
          <p className="text-xs font-semibold text-ink-muted">Outstanding Payable</p>
          <p className="mt-1 text-2xl font-bold text-ink">
            {formatDecimal(Number(summary.totalOutstanding || 0))}
          </p>
        </div>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="vv-filters rounded-card border border-border bg-surface p-4 shadow-card">
        <input aria-label="Search company, contact, phone, GST..."
          type="search"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          placeholder="Search company, contact, phone, GST..."
          className="rounded-xl border border-border bg-surface px-3.5 py-2 text-sm text-ink placeholder:text-ink-subtle focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
        />

        <select aria-label={ui("navigation.workspace.allBranches")}
          value={branchFilter}
          onChange={(e) => {
            setBranchFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-xl border border-border bg-surface px-3.5 py-2 text-sm text-ink"
        >
          <option value="all">{ui("navigation.workspace.allBranches")}</option>
          {branches.map((b) => (
            <option key={b.id} value={b.id}>
              {b.code} · {b.name}
            </option>
          ))}
        </select>

        <div className="flex flex-wrap items-center gap-1.5">
          {["all", "active", "inactive"].map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => {
                setStatusFilter(s);
                setPage(1);
              }}
              className={`flex-1 whitespace-nowrap rounded-xl px-3 py-2 text-xs font-semibold capitalize transition ${
                statusFilter === s
                  ? "bg-brand-600 text-white"
                  : "border border-border bg-surface text-ink-muted hover:bg-surface-muted"
              }`}
            >
              {s}
            </button>
          ))}
        </div>

        {permissions.canWrite ? (
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center justify-center whitespace-nowrap rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-brand-700"
          >
            + {ui("operations.addSupplier")}
          </button>
        ) : null}
      </div>

      {/* Supplier Table */}
      {loading && suppliers.length === 0 ? (
        <TableSkeleton rows={5} columns={5} />
      ) : suppliers.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-surface p-10 text-center">
          <h3 className="text-base font-bold text-ink">No suppliers found</h3>
          <p className="mt-1 text-sm text-ink-muted">
            Add your first supplier or adjust your search and filters.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-[var(--radius-xl)] border border-border bg-surface shadow-[var(--shadow-card)]">
          <div tabIndex={0} className="overflow-x-auto">
            <table className="min-w-full divide-y divide-border text-left text-sm">
              <thead className="bg-surface-muted/60 text-xs font-semibold uppercase tracking-wide text-ink-muted">
                <tr>
                  <th scope="col" className="px-5 py-3.5">{ui("operations.supplier")}</th>
                  <th scope="col" className="px-5 py-3.5">{ui("operations.contact")}</th>
                  <th scope="col" className="px-5 py-3.5">Address &amp; Tax ID</th>
                  <th scope="col" className="px-5 py-3.5">{ui("operations.status")}</th>
                  <th scope="col" className="px-5 py-3.5 text-right">{ui("common.actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {suppliers.map((s) => (
                  <tr key={s.id} className="hover:bg-surface-muted/30">
                    <td className="px-5 py-4">
                      <Link
                        href={`/dashboard/suppliers/${s.id}`}
                        className="font-semibold text-ink hover:text-brand-700 hover:underline"
                      >
                        {s.companyName}
                      </Link>
                      <div className="text-xs text-ink-muted">
                        {ui("operations.contact")}: {s.contactPerson || "—"}
                      </div>
                    </td>
                    <td className="px-5 py-4 text-xs text-ink">
                      <div>{s.phone}</div>
                      <div className="text-ink-muted">{s.email || "—"}</div>
                    </td>
                    <td className="px-5 py-4 text-xs text-ink-muted">
                      <div>
                        {[s.addressLine1, s.city, s.state].filter(Boolean).join(", ") || "—"}
                      </div>
                      {s.taxIdentifier ? (
                        <div className="mt-0.5 font-mono text-[11px] text-ink">
                          {ui("operations.tax")}: {s.taxIdentifier}
                        </div>
                      ) : null}
                    </td>
                    <td className="px-5 py-4">
                      <Badge tone={s.isActive ? "success" : "neutral"}>
                        {s.isActive ? ui("statuses.ACTIVE") : ui("statuses.INACTIVE")}
                      </Badge>
                    </td>
                    <td className="px-5 py-4 text-right">
                      <div className="inline-flex flex-wrap items-center justify-end gap-2">
                        <Link
                          href={`/dashboard/suppliers/${s.id}`}
                          className="whitespace-nowrap rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-ink hover:bg-surface-muted"
                        >
                          {ui("operations.profile")}
                        </Link>
                        {permissions.canWrite ? (
                          <>
                            <button
                              type="button"
                              onClick={() => openEditModal(s)}
                              className="whitespace-nowrap rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-brand-700 hover:bg-brand-50"
                            >
                              {ui("common.edit")}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleStatus(s)}
                              className="whitespace-nowrap rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-ink-muted hover:bg-surface-muted"
                            >
                              {s.isActive ? ui("announcements.deactivate") : "Activate"}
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
        <ModalDialog labelledBy="SupplierManagementClient-title-1" onDismiss={() => setModalMode(null)} className="vv-dialog max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-[var(--radius-xl)] border border-border bg-surface p-5 shadow-[var(--shadow-elevated)] sm:p-6">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <div>
              <h2 className="text-lg font-bold text-ink" id="SupplierManagementClient-title-1">
                {modalMode === "create"
                  ? ui("operations.addSupplier")
                  : `Edit Supplier · ${editingSupplier?.companyName}`}
              </h2>
              <p className="text-xs text-ink-muted">
                Manage vendor contact details, tax ID, address, and notes.
              </p>
            </div>
            <button aria-label={ui("common.close")}
              type="button"
              onClick={() => setModalMode(null)}
              className="rounded-lg px-2.5 py-1 text-sm font-semibold text-ink-muted hover:bg-surface-muted"
            >
              ✕
            </button>
          </div>

          <form onSubmit={handleFormSubmit} className="mt-5 space-y-5">
            <SupplierFormFields
              form={form}
              onChange={setForm}
              branches={branches}
              isBusinessWide={permissions.isBusinessWide}
              disabled={submitting}
            />

            <div className="flex items-center justify-end gap-3 border-t border-border pt-4">
              <button
                type="button"
                onClick={() => setModalMode(null)}
                disabled={submitting}
                className="rounded-xl border border-border px-4 py-2 text-sm font-semibold text-ink-muted"
              >
                {ui("common.cancel")}
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-xl bg-brand-600 px-5 py-2 text-sm font-semibold text-white shadow-xs hover:bg-brand-700 disabled:opacity-60"
              >
                {submitting ? ui("common.saving") : "Save Supplier"}
              </button>
            </div>
          </form>
        </ModalDialog>
      ) : null}
    </div>
  );
}
