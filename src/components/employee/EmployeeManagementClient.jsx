"use client";

import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { formatPlanName } from "@/lib/subscription/formatPlanName";
import { useSyncedFlash } from "@/components/providers/FlashNotificationProvider";
import { TableSkeleton } from "@/components/ui/LoadingState";
import { fetchJsonWithTimeout, isAbortError, useLatestRequest } from "@/lib/utils/asyncRequest";

const INPUT_CLASS =
  "mt-1 w-full rounded-xl border border-border bg-surface px-3.5 py-2 text-sm text-ink placeholder:text-ink-subtle focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20 disabled:cursor-not-allowed disabled:bg-surface-muted/60 disabled:text-ink-muted";

function emptyEmployeeForm(defaultBranchId = "", defaultRoleCode = "EMPLOYEE") {
  return {
    fullName: "",
    email: "",
    phone: "",
    password: "",
    roleCode: defaultRoleCode,
    branchId: defaultBranchId,
    isActive: true,
  };
}

export function EmployeeManagementClient({ currentUserId }) {
  const [employees, setEmployees] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [branches, setBranches] = useState([]);
  const [subscription, setSubscription] = useState(null);
  const [permissions, setPermissions] = useState({
    canView: true,
    canManage: false,
    isBusinessWide: false,
    assignableRoles: [],
  });

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [branchFilter, setBranchFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  const [modalMode, setModalMode] = useState(null); // "create" | "edit" | null
  const [editingEmployee, setEditingEmployee] = useState(null);
  const [form, setForm] = useState(emptyEmployeeForm());
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  useSyncedFlash(error || formError, feedback);

  const { beginRequest, isCurrent } = useLatestRequest();

  const loadEmployees = useCallback(async (qVal, rVal, bVal, sVal) => {
    const { requestId, signal } = beginRequest();
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      if (qVal.trim()) params.set("q", qVal.trim());
      if (rVal && rVal !== "ALL") params.set("role", rVal);
      if (bVal && bVal !== "all") params.set("branchId", bVal);
      if (sVal && sVal !== "all") params.set("status", sVal);

      const { res, json } = await fetchJsonWithTimeout(
        `/api/v1/employees?${params.toString()}`,
        { signal }
      );
      if (!isCurrent(requestId)) return;
      if (!res.ok || !json?.success) {
        setError(json?.error?.message || "Unable to load employees.");
        setEmployees([]);
        return;
      }
      setEmployees(json.data.employees || []);
      setTotalCount(json.data.totalCount ?? (json.data.employees || []).length);
      setBranches(json.data.branches || []);
      setSubscription(json.data.subscription || null);
      if (json.data.permissions) {
        setPermissions(json.data.permissions);
      }
    } catch (err) {
      if (isAbortError(err) || !isCurrent(requestId)) return;
      setError(err.message || "Network error while loading employees.");
    } finally {
      if (isCurrent(requestId)) {
        setLoading(false);
      }
    }
  }, [beginRequest, isCurrent]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadEmployees(search, roleFilter, branchFilter, statusFilter);
    }, 200);
    return () => clearTimeout(timer);
  }, [search, roleFilter, branchFilter, statusFilter, loadEmployees]);

  function openCreateModal() {
    const defaultBranch = branches.find((b) => b.isActive)?.id || branches[0]?.id || "";
    setModalMode("create");
    setEditingEmployee(null);
    setForm(emptyEmployeeForm(defaultBranch, "EMPLOYEE"));
    setFormError("");
    setFeedback("");
  }

  function openEditModal(emp) {
    setModalMode("edit");
    setEditingEmployee(emp);
    setForm({
      fullName: emp.fullName || "",
      email: emp.email || "",
      phone: emp.phone || "",
      password: "",
      roleCode: emp.roleCode || "EMPLOYEE",
      branchId: emp.branchId || "",
      isActive: emp.isActive !== false,
    });
    setFormError("");
    setFeedback("");
  }

  function closeModal() {
    setModalMode(null);
    setEditingEmployee(null);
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
        ? "/api/v1/employees"
        : `/api/v1/employees/${editingEmployee.membershipId}`;
      const method = isCreate ? "POST" : "PATCH";

      const payload = {
        fullName: form.fullName,
        email: form.email,
        phone: form.phone || null,
        roleCode: form.roleCode,
        branchId: form.branchId || null,
        isActive: Boolean(form.isActive),
      };
      if (isCreate && form.password) {
        payload.password = form.password;
      }

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setFormError(json?.error?.message || "Unable to save employee.");
        return;
      }

      setFeedback(
        isCreate
          ? `Employee "${json.data.employee.fullName}" added and provisioned in Firebase Authentication.`
          : `Employee "${json.data.employee.fullName}" updated.`
      );
      closeModal();
      await loadEmployees(search, roleFilter, branchFilter, statusFilter);
    } catch {
      setFormError("Network error while saving employee.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleStatus(emp) {
    setError("");
    setFeedback("");
    try {
      const res = await fetch(`/api/v1/employees/${emp.membershipId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !emp.isActive }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json?.error?.message || "Unable to update employee status.");
        return;
      }
      setFeedback(
        `Employee "${emp.fullName}" is now ${json.data.employee.isActive ? "Active" : "Inactive"}.`
      );
      await loadEmployees(search, roleFilter, branchFilter, statusFilter);
    } catch {
      setError("Network error while updating employee status.");
    }
  }

  const activeCount = employees.filter((e) => e.isActive).length;
  const inactiveCount = employees.length - activeCount;

  return (
    <div className="space-y-6">
      {/* Top Summary & Actions */}
      <div className="flex flex-col gap-4 rounded-2xl border border-border bg-surface p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <Badge tone="aqua">Showing: {employees.length}</Badge>
          <Badge tone="success">Active: {activeCount}</Badge>
          {inactiveCount > 0 ? <Badge tone="neutral">Inactive: {inactiveCount}</Badge> : null}
          {subscription?.maxUsers ? (
            <span className="text-xs text-ink-muted">
              Plan User Limit: {totalCount} / {subscription.maxUsers} ({formatPlanName(subscription.planCode)})
            </span>
          ) : null}
        </div>

        {permissions.canManage ? (
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center justify-center rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-brand-700"
          >
            + Add Employee
          </button>
        ) : null}
      </div>

      {/* Search & Filters */}
      <div className="grid gap-3 rounded-2xl border border-border bg-surface p-4 shadow-xs md:grid-cols-4">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search name, email, or phone..."
          className="rounded-xl border border-border bg-surface px-3.5 py-2 text-sm text-ink placeholder:text-ink-subtle focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
        />

        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="rounded-xl border border-border bg-surface px-3.5 py-2 text-sm text-ink focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
        >
          <option value="ALL">All Roles</option>
          <option value="BUSINESS_OWNER">Business Owner</option>
          <option value="BUSINESS_ADMIN">Business Admin</option>
          <option value="BRANCH_MANAGER">Branch Manager</option>
          <option value="CASHIER">Cashier</option>
          <option value="SALES_STAFF">Sales Staff</option>
          <option value="EMPLOYEE">Employee</option>
        </select>

        <select
          value={branchFilter}
          onChange={(e) => setBranchFilter(e.target.value)}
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
              onClick={() => setStatusFilter(s)}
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

      {/* Responsive Employee Table / Cards */}
      {loading && employees.length === 0 ? (
        <TableSkeleton rows={5} columns={5} />
      ) : employees.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-surface p-10 text-center">
          <h3 className="text-base font-bold text-ink">No employees found</h3>
          <p className="mt-1 text-sm text-ink-muted">
            {search || roleFilter !== "ALL" || branchFilter !== "all" || statusFilter !== "all"
              ? "Try adjusting your search or filter criteria."
              : "Add your first team member to assign roles and branch access."}
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border bg-surface shadow-xs">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-border text-left text-sm">
              <thead className="bg-surface-muted/60 text-xs font-semibold uppercase tracking-wide text-ink-muted">
                <tr>
                  <th className="px-5 py-3.5">Employee</th>
                  <th className="px-5 py-3.5">Role</th>
                  <th className="px-5 py-3.5">Assigned Branch</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {employees.map((emp) => {
                  const isSelf = emp.userId === currentUserId;
                  return (
                    <tr key={emp.membershipId} className="hover:bg-surface-muted/30">
                      <td className="px-5 py-4">
                        <div className="font-semibold text-ink">
                          {emp.fullName}{" "}
                          {isSelf ? (
                            <span className="ml-1 text-[11px] font-medium text-brand-700">
                              (You)
                            </span>
                          ) : null}
                        </div>
                        <div className="text-xs text-ink-muted">
                          {emp.email || "—"}
                          {emp.phone ? ` · ${emp.phone}` : ""}
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <Badge tone="brand">{emp.roleName}</Badge>
                      </td>
                      <td className="px-5 py-4 text-xs text-ink">
                        {emp.branchCode
                          ? `${emp.branchCode} · ${emp.branchName}`
                          : "All / Unassigned"}
                      </td>
                      <td className="px-5 py-4">
                        <Badge tone={emp.isActive ? "success" : "neutral"}>
                          {emp.isActive ? "Active" : "Inactive"}
                        </Badge>
                      </td>
                      <td className="px-5 py-4 text-right">
                        {permissions.canManage ? (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => openEditModal(emp)}
                              className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-brand-700 hover:bg-brand-50"
                            >
                              Manage
                            </button>
                            {!isSelf ? (
                              <button
                                type="button"
                                onClick={() => handleToggleStatus(emp)}
                                className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-ink-muted hover:bg-surface-muted"
                              >
                                {emp.isActive ? "Deactivate" : "Activate"}
                              </button>
                            ) : null}
                          </div>
                        ) : (
                          <span className="text-xs text-ink-subtle">Read-only</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create / Edit Modal */}
      {modalMode ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-border bg-surface p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div>
                <h2 className="text-lg font-bold text-ink">
                  {modalMode === "create"
                    ? "Add Employee"
                    : `Manage Employee · ${editingEmployee?.fullName}`}
                </h2>
                <p className="text-xs text-ink-muted">
                  {modalMode === "create"
                    ? "Provision credentials in Firebase Authentication and assign branch & role."
                    : "Update profile details, branch assignment, role, and account status."}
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

            <form onSubmit={handleFormSubmit} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-ink">
                  Full Name <span className="text-danger-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={120}
                  disabled={submitting}
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  placeholder="e.g., Karthik Sundaram"
                  className={INPUT_CLASS}
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-ink">
                    Email <span className="text-danger-600">*</span>
                  </label>
                  <input
                    type="email"
                    required
                    disabled={submitting}
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="staff@example.com"
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink">Phone</label>
                  <input
                    type="tel"
                    disabled={submitting}
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="+919876543210"
                    className={INPUT_CLASS}
                  />
                </div>
              </div>

              {modalMode === "create" ? (
                <div>
                  <label className="block text-xs font-semibold text-ink">
                    Initial Password (Firebase Auth)
                  </label>
                  <input
                    type="password"
                    minLength={8}
                    disabled={submitting}
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    placeholder="Leave blank to generate secure temporary password"
                    className={INPUT_CLASS}
                  />
                  <p className="mt-1 text-[11px] text-ink-subtle">
                    Stored only in Firebase Authentication — never stored in PostgreSQL.
                  </p>
                </div>
              ) : null}

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-ink">
                    Role <span className="text-danger-600">*</span>
                  </label>
                  <select
                    required
                    disabled={submitting}
                    value={form.roleCode}
                    onChange={(e) => setForm({ ...form, roleCode: e.target.value })}
                    className={INPUT_CLASS}
                  >
                    {permissions.assignableRoles.map((r) => (
                      <option key={r.code} value={r.code}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-ink">
                    Assigned Branch {!permissions.isBusinessWide ? "*" : ""}
                  </label>
                  <select
                    required={!permissions.isBusinessWide}
                    disabled={submitting}
                    value={form.branchId}
                    onChange={(e) => setForm({ ...form, branchId: e.target.value })}
                    className={INPUT_CLASS}
                  >
                    {permissions.isBusinessWide ? (
                      <option value="">All / Unassigned</option>
                    ) : null}
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.code} · {b.name} {!b.isActive ? "(Inactive)" : ""}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="inline-flex cursor-pointer items-center gap-2.5 text-xs font-semibold text-ink">
                  <input
                    type="checkbox"
                    disabled={submitting || editingEmployee?.userId === currentUserId}
                    checked={Boolean(form.isActive)}
                    onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                    className="h-4 w-4 rounded border-border text-brand-600 focus:ring-brand-600"
                  />
                  Account Active (syncs with Firebase Authentication)
                </label>
              </div>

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
                      ? "Create Employee"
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
