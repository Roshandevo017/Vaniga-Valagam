"use client";

import { useTranslation } from "@/components/providers/LanguageProvider";
import { ModalDialog } from "@/components/ui/ModalDialog";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { formatPlanName } from "@/lib/subscription/formatPlanName";
import { useSyncedFlash } from "@/components/providers/FlashNotificationProvider";
import { CardSkeleton } from "@/components/ui/LoadingState";
import { fetchJsonWithTimeout, isAbortError, useLatestRequest } from "@/lib/utils/asyncRequest";
import { LayoutGrid, List } from "lucide-react";
import {
  BranchFormFields,
  branchToForm,
  emptyBranchForm,
} from "./BranchFormFields";

export function BranchManagementClient() {
  const { t: ui } = useTranslation();
  const [branches, setBranches] = useState([]);
  const [gstRegistrations, setGstRegistrations] = useState([]);
  const [subscription, setSubscription] = useState(null);
  const [permissions, setPermissions] = useState({
    canView: true,
    canCreate: false,
    canEdit: false,
    canToggleStatus: false,
    isBusinessWide: false,
  });

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [viewMode, setViewMode] = useState("grid");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  const [modalMode, setModalMode] = useState(null); // "create" | "edit" | null
  const [editingBranch, setEditingBranch] = useState(null);
  const [form, setForm] = useState(emptyBranchForm());
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  useSyncedFlash(error || formError, feedback);
  const { beginRequest, isCurrent } = useLatestRequest();

  const loadBranches = useCallback(async (qValue, statusValue) => {
    const { requestId, signal } = beginRequest();
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      if (qValue.trim()) params.set("q", qValue.trim());
      if (statusValue && statusValue !== "all") params.set("status", statusValue);

      const { res, json } = await fetchJsonWithTimeout(
        `/api/v1/branches?${params.toString()}`,
        { signal }
      );
      if (!isCurrent(requestId)) return;
      if (!res.ok || !json?.success) {
        setError(json?.error?.message || "Unable to load branches.");
        setBranches([]);
        return;
      }
      setBranches(json.data.branches || []);
      setGstRegistrations(json.data.gstRegistrations || []);
      setSubscription(json.data.subscription || null);
      if (json.data.permissions) {
        setPermissions(json.data.permissions);
      }
    } catch (err) {
      if (isAbortError(err) || !isCurrent(requestId)) return;
      setError(err.message || "Network error while loading branches.");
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
      loadBranches(search, statusFilter);
      return;
    }
    const timer = setTimeout(() => {
      loadBranches(search, statusFilter);
    }, 200);
    return () => clearTimeout(timer);
  }, [search, statusFilter, loadBranches]);

  function openCreateModal() {
    setModalMode("create");
    setEditingBranch(null);
    setForm(emptyBranchForm());
    setFormError("");
    setFeedback("");
  }

  function openEditModal(branch) {
    setModalMode("edit");
    setEditingBranch(branch);
    setForm(branchToForm(branch));
    setFormError("");
    setFeedback("");
  }

  function closeModal() {
    setModalMode(null);
    setEditingBranch(null);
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
        ? "/api/v1/branches"
        : `/api/v1/branches/${editingBranch.id}`;
      const method = isCreate ? "POST" : "PATCH";

      const payload = {
        ...form,
        gstRegistrationId: form.gstRegistrationId || null,
      };
      if (!permissions.canToggleStatus) {
        delete payload.isActive;
      }

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setFormError(json?.error?.message || "Unable to save branch.");
        return;
      }

      setFeedback(
        isCreate
          ? `Branch "${json.data.branch.name}" (${json.data.branch.code}) created.`
          : `Branch "${json.data.branch.name}" updated.`
      );
      closeModal();
      await loadBranches(search, statusFilter);
    } catch {
      setFormError("Network error while saving branch.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleStatus(branch) {
    setFeedback("");
    setError("");
    try {
      const res = await fetch(`/api/v1/branches/${branch.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !branch.isActive }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json?.error?.message || "Unable to update branch status.");
        return;
      }
      setFeedback(
        `Branch "${branch.name}" is now ${json.data.branch.isActive ? "Active" : "Inactive"}.`
      );
      await loadBranches(search, statusFilter);
    } catch {
      setError("Network error while updating branch status.");
    }
  }

  const activeCount = branches.filter((b) => b.isActive).length;
  const inactiveCount = branches.length - activeCount;

  return (
    <div className="space-y-6">
      {/* Top Summary & Actions */}
      <div className="flex flex-col gap-4 rounded-2xl border border-border bg-surface p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <Badge tone="aqua">{ui("operations.total")}: {branches.length}</Badge>
          <Badge tone="success">{ui("statuses.ACTIVE")}: {activeCount}</Badge>
          {inactiveCount > 0 ? <Badge tone="neutral">{ui("statuses.INACTIVE")}: {inactiveCount}</Badge> : null}
          {subscription?.maxBranches ? (
            <span className="text-xs text-ink-muted">
              Plan Limit: {branches.length} / {subscription.maxBranches} ({formatPlanName(subscription.planCode)})
            </span>
          ) : null}
        </div>

        {permissions.canCreate ? (
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center justify-center rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-brand-700"
          >
            + {ui("operations.addBranch")}
          </button>
        ) : null}
      </div>

      {/* Search & Filter Toolbar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4 shadow-xs sm:flex-row sm:items-center">
        <div className="flex-1">
          <input aria-label="Search by branch name, code, city, or phone..."
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by branch name, code, city, or phone..."
            className="w-full rounded-xl border border-border bg-surface px-3.5 py-2 text-sm text-ink placeholder:text-ink-subtle focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
          />
        </div>
        <div className="flex items-center gap-2">
          {["all", "active", "inactive"].map((statusOption) => (
            <button
              key={statusOption}
              type="button"
              onClick={() => setStatusFilter(statusOption)}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold capitalize transition ${
                statusFilter === statusOption
                  ? "bg-brand-600 text-white"
                  : "border border-border bg-surface text-ink-muted hover:bg-surface-muted"
              }`}
            >
              {statusOption}
            </button>
          ))}
          <div className="inline-flex rounded-xl border border-border bg-porcelain p-1">
            <button
              type="button"
              aria-label="Grid view"
              aria-pressed={viewMode === "grid"}
              onClick={() => setViewMode("grid")}
              className={`grid size-8 place-items-center rounded-lg transition ${
                viewMode === "grid" ? "bg-[#0C2922] text-[#CBE88B]" : "text-ink-muted hover:text-ink"
              }`}
            >
              <LayoutGrid className="size-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="List view"
              aria-pressed={viewMode === "list"}
              onClick={() => setViewMode("list")}
              className={`grid size-8 place-items-center rounded-lg transition ${
                viewMode === "list" ? "bg-[#0C2922] text-[#CBE88B]" : "text-ink-muted hover:text-ink"
              }`}
            >
              <List className="size-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {/* Branch List */}
      {loading && branches.length === 0 ? (
        <CardSkeleton count={2} columnsClass="grid gap-4 md:grid-cols-2" heightClass="h-44" />
      ) : branches.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-surface p-10 text-center">
          <h3 className="text-base font-bold text-ink">No branches found</h3>
          <p className="mt-1 text-sm text-ink-muted">
            {search || statusFilter !== "all"
              ? "Try adjusting your search query or status filter."
              : "Create your first branch to start managing store locations."}
          </p>
        </div>
      ) : viewMode === "list" ? (
        <div className="overflow-hidden rounded-card border border-border bg-surface shadow-card">
          <div tabIndex={0} className="overflow-x-auto">
            <table className="min-w-full divide-y divide-border text-left text-xs">
              <thead>
                <tr>
                  <th scope="col" className="px-4 py-3">Branch</th>
                  <th scope="col" className="px-4 py-3">Location</th>
                  <th scope="col" className="px-4 py-3">GSTIN</th>
                  <th scope="col" className="px-4 py-3">{ui("operations.status")}</th>
                  <th scope="col" className="px-4 py-3 text-right">{ui("common.actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {branches.map((branch) => (
                  <tr key={branch.id}>
                    <td className="px-4 py-3">
                      <div className="font-bold text-ink">{branch.name}</div>
                      <div className="font-mono text-[11px] text-ink-muted">{branch.code}</div>
                    </td>
                    <td className="px-4 py-3 text-ink-muted">
                      {[branch.city, branch.state, branch.country].filter(Boolean).join(", ")}
                    </td>
                    <td className="px-4 py-3 font-mono text-ink-muted">
                      {branch.gstRegistration?.gstin || "Default"}
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={branch.isActive ? "success" : "neutral"}>
                        {branch.isActive ? ui("statuses.ACTIVE") : ui("statuses.INACTIVE")}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <Link
                          href={`/dashboard/branch/${branch.id}`}
                          className="rounded-lg border border-border px-2.5 py-1 font-semibold text-ink hover:bg-surface-muted"
                        >
                          {ui("businessSupport.viewDetails")}
                        </Link>
                        {permissions.canEdit ? (
                          <button
                            type="button"
                            onClick={() => openEditModal(branch)}
                            className="rounded-lg border border-border px-2.5 py-1 font-semibold text-primary hover:bg-brand-50"
                          >
                            {ui("common.edit")}
                          </button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {branches.map((branch) => (
            <div
              key={branch.id}
              className="flex flex-col justify-between rounded-2xl border border-border bg-surface p-5 shadow-xs transition hover:border-brand-600/40"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="inline-block rounded-md bg-surface-muted px-2 py-0.5 font-mono text-xs font-semibold text-ink">
                      {branch.code}
                    </span>
                    <h3 className="mt-2 text-base font-bold text-ink">{branch.name}</h3>
                  </div>
                  <Badge tone={branch.isActive ? "success" : "neutral"}>
                    {branch.isActive ? ui("statuses.ACTIVE") : ui("statuses.INACTIVE")}
                  </Badge>
                </div>

                <div className="mt-3 space-y-1 text-xs text-ink-muted">
                  <p>
                    {branch.addressLine1}, {branch.city}, {branch.state} {branch.postalCode},{" "}
                    {branch.country}
                  </p>
                  <p>
                    {ui("landing.public.phone")}: <span className="font-medium text-ink">{branch.phone || "—"}</span>
                    {branch.email ? (
                      <>
                        {" "}
                        · {ui("landing.public.email")}:{" "}
                        <span className="font-medium text-ink">{branch.email}</span>
                      </>
                    ) : null}
                  </p>
                  <p>
                    Hours:{" "}
                    <span className="font-medium text-ink">
                      {branch.operatingHours || "Not set"}
                    </span>{" "}
                    &middot; {branch.timezone}
                  </p>
                  <p>
                    Map Coordinates:{" "}
                    {branch.coordinates ? (
                      <span className="font-mono font-medium text-emerald-700">
                        {branch.coordinates.lat}, {branch.coordinates.lng}
                      </span>
                    ) : (
                      <span className="font-medium text-amber-700">
                        Not set (edit branch to lookup or enter lat/lng)
                      </span>
                    )}
                  </p>
                  <p>
                    GSTIN:{" "}
                    <span className="font-mono font-medium text-ink">
                      {branch.gstRegistration
                        ? `${branch.gstRegistration.gstin} (${branch.gstRegistration.state})`
                        : "Business Default / Unassigned"}
                    </span>
                  </p>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border pt-3">
                <Link
                  href={`/dashboard/branch/${branch.id}`}
                  className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-ink transition hover:bg-surface-muted"
                >
                  {ui("businessSupport.viewDetails")}
                </Link>
                {permissions.canEdit ? (
                  <button
                    type="button"
                    onClick={() => openEditModal(branch)}
                    className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-brand-700 transition hover:bg-brand-50"
                  >
                    {ui("common.edit")}
                  </button>
                ) : null}
                {permissions.canToggleStatus ? (
                  <button
                    type="button"
                    onClick={() => handleToggleStatus(branch)}
                    className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-ink-muted transition hover:bg-surface-muted"
                  >
                    {branch.isActive ? ui("announcements.deactivate") : "Activate"}
                  </button>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create / Edit Modal */}
      {modalMode ? (
        <ModalDialog labelledBy="BranchManagementClient-title-1" onDismiss={closeModal} className="vv-dialog max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-border bg-surface p-6 shadow-xl">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <div>
              <h2 className="text-lg font-bold text-ink" id="BranchManagementClient-title-1">
                {modalMode === "create" ? "Create New Branch" : `Edit Branch · ${editingBranch?.code}`}
              </h2>
              <p className="text-xs text-ink-muted">
                {modalMode === "create"
                  ? "Add a store or office location under your business."
                  : "Update branch profile, contact details, and operating hours."}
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
            <BranchFormFields
              form={form}
              onChange={setForm}
              disabled={submitting}
              canToggleStatus={permissions.canToggleStatus}
              gstRegistrations={gstRegistrations}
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
                    ? "Create Branch"
                    : ui("operations.saveChanges")}
              </button>
            </div>
          </form>
        </ModalDialog>
      ) : null}
    </div>
  );
}
