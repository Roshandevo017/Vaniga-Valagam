"use client";

import { useTranslation } from "@/components/providers/LanguageProvider";
import { ModalDialog } from "@/components/ui/ModalDialog";
import { useCallback, useEffect, useRef, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { formatPlanName } from "@/lib/subscription/formatPlanName";
import { useSyncedFlash } from "@/components/providers/FlashNotificationProvider";
import { TableSkeleton } from "@/components/ui/LoadingState";
import { fetchJsonWithTimeout, isAbortError, useLatestRequest } from "@/lib/utils/asyncRequest";
import { PhoneInput } from "@/components/common/PhoneInput";

const INPUT_CLASS =
  "mt-1.5 w-full rounded-[var(--radius-md)] border border-border bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-subtle shadow-xs transition-colors focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20 disabled:cursor-not-allowed disabled:bg-surface-muted/60 disabled:text-ink-muted";

const EMAIL_REGEX = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/;
const PHONE_REGEX = /^\+?[1-9]\d{7,14}$/;
const MIN_PASSWORD_LENGTH = 8;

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

function validateField(name, value, formData, isCreate) {
  switch (name) {
    case "fullName": {
      const trimmed = String(value || "").trim();
      if (!trimmed) return "Full name is required.";
      if (trimmed.length < 2) return "Full name must be at least 2 characters.";
      if (trimmed.length > 120) return "Full name must not exceed 120 characters.";
      return null;
    }
    case "email": {
      const normalized = String(value || "").trim().toLowerCase();
      if (!normalized) return "Email is required.";
      if (normalized.length > 255) return "Email is too long.";
      if (normalized.includes("..")) return "Enter a valid email address.";
      if (!EMAIL_REGEX.test(normalized)) return "Enter a valid email address (e.g., staff@example.com).";
      return null;
    }
    case "phone": {
      // Phone validation is handled by the PhoneInput component (E.164 format).
      return null;
    }
    case "password": {
      if (!isCreate) return null; // Password only validated on create
      if (!value) return null; // Optional - will be generated
      if (String(value).length < MIN_PASSWORD_LENGTH) return `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
      return null;
    }
    case "roleCode": {
      if (!value) return "Role is required.";
      return null;
    }
    case "branchId": {
      // Branch validation is handled by backend (UUID format)
      return null;
    }
    case "isActive": {
      if (typeof value !== "boolean") return "Employee status (isActive) must be a boolean.";
      return null;
    }
    default:
      return null;
  }
}

export function EmployeeManagementClient({ currentUserId }) {
  const { t: ui } = useTranslation();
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
  const [formErrors, setFormErrors] = useState({});
  useSyncedFlash(error || formError, feedback);

  const validateFieldOnChange = useCallback((name, value) => {
    const error = validateField(name, value, form, modalMode === "create");
    setFormErrors((prev) => {
      if (error) {
        if (prev[name] === error) return prev;
        return { ...prev, [name]: error };
      }
      if (!prev[name]) return prev;
      const next = { ...prev };
      delete next[name];
      return next;
    });
  }, [form, modalMode]);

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

  const hasMountedRef = useRef(false);
  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      loadEmployees(search, roleFilter, branchFilter, statusFilter);
      return;
    }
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
    setFormErrors({});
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
    setFormErrors({});
    setFeedback("");
  }

  function closeModal() {
    setModalMode(null);
    setEditingEmployee(null);
    setFormError("");
    setFormErrors({});
  }

  async function handleFormSubmit(e) {
    e.preventDefault();
    setFormError("");
    setFormErrors({});
    setFeedback("");

    const isCreate = modalMode === "create";
    const validationErrors = {};
    const nameErr = validateField("fullName", form.fullName, form, isCreate);
    if (nameErr) validationErrors.fullName = nameErr;
    const emailErr = validateField("email", form.email, form, isCreate);
    if (emailErr) validationErrors.email = emailErr;
    const phoneErr = validateField("phone", form.phone, form, isCreate);
    if (phoneErr) validationErrors.phone = phoneErr;
    const pwdErr = validateField("password", form.password, form, isCreate);
    if (pwdErr) validationErrors.password = pwdErr;
    const roleErr = validateField("roleCode", form.roleCode, form, isCreate);
    if (roleErr) validationErrors.roleCode = roleErr;

    if (Object.keys(validationErrors).length > 0) {
      setFormErrors(validationErrors);
      setFormError("Please fix the validation errors below.");
      return;
    }

    setSubmitting(true);

    try {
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
        const errorMessage = json?.error?.message;
        if (errorMessage && typeof errorMessage === "object") {
          setFormErrors(errorMessage);
          setFormError("Please fix the validation errors below.");
        } else if (typeof errorMessage === "string") {
          const lowerMsg = errorMessage.toLowerCase();
          const fieldErrs = {};
          if (lowerMsg.includes("email")) {
            fieldErrs.email = errorMessage;
          }
          if (lowerMsg.includes("phone")) {
            fieldErrs.phone = errorMessage;
          }
          if (lowerMsg.includes("role")) {
            fieldErrs.roleCode = errorMessage;
          }
          if (lowerMsg.includes("branch")) {
            fieldErrs.branchId = errorMessage;
          }
          if (Object.keys(fieldErrs).length > 0) {
            setFormErrors(fieldErrs);
          }
          setFormError(errorMessage);
        } else {
          setFormError("Unable to save employee.");
        }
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
      <div className="flex flex-col gap-4 rounded-[var(--radius-xl)] border border-border bg-surface p-5 shadow-[var(--shadow-card)] sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <Badge tone="aqua">{ui("operations.showing")}: {employees.length}</Badge>
          <Badge tone="success">{ui("statuses.ACTIVE")}: {activeCount}</Badge>
          {inactiveCount > 0 ? <Badge tone="neutral">{ui("statuses.INACTIVE")}: {inactiveCount}</Badge> : null}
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
            className="inline-flex items-center justify-center rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-[var(--shadow-card)] transition hover:bg-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
          >
            + {ui("operations.addEmployee")}
          </button>
        ) : null}
      </div>

      {/* Search & Filters */}
      <div className="vv-filters rounded-card border border-border bg-surface p-4 shadow-card">
        <input aria-label="Search name, email, or phone..."
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search name, email, or phone..."
          className="rounded-xl border border-border bg-surface px-3.5 py-2 text-sm text-ink placeholder:text-ink-subtle focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
        />

        <select aria-label={ui("operations.allRoles")}
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="rounded-xl border border-border bg-surface px-3.5 py-2 text-sm text-ink focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
        >
          <option value="ALL">{ui("operations.allRoles")}</option>
          <option value="BUSINESS_OWNER">{ui("roles.BUSINESS_OWNER")}</option>
          <option value="BUSINESS_ADMIN">{ui("roles.BUSINESS_ADMIN")}</option>
          <option value="BRANCH_MANAGER">{ui("roles.BRANCH_MANAGER")}</option>
          <option value="CASHIER">{ui("roles.CASHIER")}</option>
          <option value="SALES_STAFF">{ui("roles.SALES_STAFF")}</option>
          <option value="EMPLOYEE">{ui("roles.EMPLOYEE")}</option>
        </select>

        <select aria-label={ui("navigation.workspace.allBranches")}
          value={branchFilter}
          onChange={(e) => setBranchFilter(e.target.value)}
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
          <h3 className="text-base font-bold text-ink">{ui("operations.noEmployeesFound")}</h3>
          <p className="mt-1 text-sm text-ink-muted">
            {search || roleFilter !== "ALL" || branchFilter !== "all" || statusFilter !== "all"
              ? "Try adjusting your search or filter criteria."
              : "Add your first team member to assign roles and branch access."}
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-[var(--radius-xl)] border border-border bg-surface shadow-[var(--shadow-card)]">
          <div tabIndex={0} className="overflow-x-auto">
            <table className="min-w-full divide-y divide-border text-left text-sm">
              <thead className="bg-surface-muted/60 text-xs font-semibold uppercase tracking-wide text-ink-muted">
                <tr>
                  <th scope="col" className="px-5 py-3.5">{ui("roles.EMPLOYEE")}</th>
                  <th scope="col" className="px-5 py-3.5">{ui("operations.role")}</th>
                  <th scope="col" className="px-5 py-3.5">{ui("operations.assignedBranch")}</th>
                  <th scope="col" className="px-5 py-3.5">{ui("operations.status")}</th>
                  <th scope="col" className="px-5 py-3.5 text-right">{ui("common.actions")}</th>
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
                        <Badge tone="brand">{emp.roleCode ? ui(`roles.${emp.roleCode}`, emp.roleName) : emp.roleName}</Badge>
                      </td>
                      <td className="px-5 py-4 text-xs text-ink">
                        {emp.branchCode
                          ? `${emp.branchCode} · ${emp.branchName}`
                          : "All / Unassigned"}
                      </td>
                      <td className="px-5 py-4">
                        <Badge tone={emp.isActive ? "success" : "neutral"}>
                          {emp.isActive ? ui("statuses.ACTIVE") : ui("statuses.INACTIVE")}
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
                              {ui("operations.manage")}
                            </button>
                            {!isSelf ? (
                              <button
                                type="button"
                                onClick={() => handleToggleStatus(emp)}
                                className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-ink-muted hover:bg-surface-muted"
                              >
                                {emp.isActive ? ui("announcements.deactivate") : "Activate"}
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
        <ModalDialog labelledBy="EmployeeManagementClient-title-1" onDismiss={closeModal} className="vv-dialog max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-[var(--radius-xl)] border border-border bg-surface p-5 shadow-[var(--shadow-elevated)] sm:p-6">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <div>
              <h2 className="text-lg font-bold text-ink" id="EmployeeManagementClient-title-1">
                {modalMode === "create"
                  ? ui("operations.addEmployee")
                  : `Manage Employee · ${editingEmployee?.fullName}`}
              </h2>
              <p className="text-xs text-ink-muted">
                {modalMode === "create"
                  ? "Provision credentials in Firebase Authentication and assign branch & role."
                  : "Update profile details, branch assignment, role, and account status."}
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

          <form onSubmit={handleFormSubmit} className="mt-5 space-y-4">
            {formError && (
              <div className="rounded-lg bg-danger-50 border border-danger-200 p-3 text-sm text-danger-700" role="alert">
                {formError}
              </div>
            )}
            <div>
              <label className="block min-w-0">
                <span className="block text-xs font-semibold text-ink">
                  {ui("operations.fullName")} <span className="text-danger-600">*</span>
                </span>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={120}
                  disabled={submitting}
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  onBlur={(e) => validateFieldOnChange("fullName", e.target.value)}
                  placeholder="e.g., Karthik Sundaram"
                  className={`${INPUT_CLASS} ${formErrors.fullName ? "border-danger-500 focus:border-danger-500 focus:ring-danger-500/20" : ""}`}
                  aria-invalid={formErrors.fullName ? "true" : "false"}
                  aria-describedby={formErrors.fullName ? "fullName-error" : undefined}
                />
              </label>
              {formErrors.fullName && (
                <p id="fullName-error" className="mt-1 text-xs text-danger-600" role="alert">
                  {formErrors.fullName}
                </p>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block min-w-0">
                  <span className="block text-xs font-semibold text-ink">
                    {ui("landing.public.email")} <span className="text-danger-600">*</span>
                  </span>
                  <input
                    type="email"
                    required
                    disabled={submitting}
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    onBlur={(e) => validateFieldOnChange("email", e.target.value)}
                    placeholder="staff@example.com"
                    className={`${INPUT_CLASS} ${formErrors.email ? "border-danger-500 focus:border-danger-500 focus:ring-danger-500/20" : ""}`}
                    aria-invalid={formErrors.email ? "true" : "false"}
                    aria-describedby={formErrors.email ? "email-error" : undefined}
                  />
                </label>
                {formErrors.email && (
                  <p id="email-error" className="mt-1 text-xs text-danger-600" role="alert">
                    {formErrors.email}
                  </p>
                )}
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink">{ui("landing.public.phone")}</label>
                <PhoneInput
                  value={form.phone}
                  onChange={(val) => setForm({ ...form, phone: val || "" })}
                  label={ui("landing.public.phone")}
                  disabled={submitting}
                  defaultCountryCode="IN"
                  error={formErrors.phone || null}
                />
              </div>
            </div>

            {modalMode === "create" ? (
              <div>
                <label className="block min-w-0">
                  <span className="block text-xs font-semibold text-ink">
                    Initial Password (Firebase Auth)
                  </span>
                  <input
                    type="password"
                    minLength={8}
                    disabled={submitting}
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    onBlur={(e) => validateFieldOnChange("password", e.target.value)}
                    placeholder="Leave blank to generate secure temporary password"
                    className={`${INPUT_CLASS} ${formErrors.password ? "border-danger-500 focus:border-danger-500 focus:ring-danger-500/20" : ""}`}
                    aria-invalid={formErrors.password ? "true" : "false"}
                    aria-describedby={formErrors.password ? "password-error" : undefined}
                  />
                </label>
                {formErrors.password && (
                  <p id="password-error" className="mt-1 text-xs text-danger-600" role="alert">
                    {formErrors.password}
                  </p>
                )}
                <p className="mt-1 text-[11px] text-ink-subtle">
                  Stored only in Firebase Authentication — never stored in PostgreSQL.
                </p>
              </div>
            ) : null}

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block min-w-0">
                  <span className="block text-xs font-semibold text-ink">
                    {ui("operations.role")} <span className="text-danger-600">*</span>
                  </span>
                  <select
                    required
                    disabled={submitting}
                    value={form.roleCode}
                    onChange={(e) => setForm({ ...form, roleCode: e.target.value })}
                    onBlur={(e) => validateFieldOnChange("roleCode", e.target.value)}
                    className={`${INPUT_CLASS} ${formErrors.roleCode ? "border-danger-500 focus:border-danger-500 focus:ring-danger-500/20" : ""}`}
                    aria-invalid={formErrors.roleCode ? "true" : "false"}
                    aria-describedby={formErrors.roleCode ? "roleCode-error" : undefined}
                  >
                    {permissions.assignableRoles.map((r) => (
                      <option key={r.code} value={r.code}>
                        {ui(`roles.${r.code}`, r.label)}
                      </option>
                    ))}
                  </select>
                </label>
                {formErrors.roleCode && (
                  <p id="roleCode-error" className="mt-1 text-xs text-danger-600" role="alert">
                    {formErrors.roleCode}
                  </p>
                )}
              </div>

              <div>
                <label className="block min-w-0">
                  <span className="block text-xs font-semibold text-ink">
                    {ui("operations.assignedBranch")} {!permissions.isBusinessWide ? "*" : ""}
                  </span>
                  <select
                    required={!permissions.isBusinessWide}
                    disabled={submitting}
                    value={form.branchId}
                    onChange={(e) => setForm({ ...form, branchId: e.target.value })}
                    onBlur={(e) => validateFieldOnChange("branchId", e.target.value)}
                    className={`${INPUT_CLASS} ${formErrors.branchId ? "border-danger-500 focus:border-danger-500 focus:ring-danger-500/20" : ""}`}
                    aria-invalid={formErrors.branchId ? "true" : "false"}
                    aria-describedby={formErrors.branchId ? "branchId-error" : undefined}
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
                </label>
                {formErrors.branchId && (
                  <p id="branchId-error" className="mt-1 text-xs text-danger-600" role="alert">
                    {formErrors.branchId}
                  </p>
                )}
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
              {formErrors.isActive && (
                <p className="mt-1 text-xs text-danger-600" role="alert">
                  {formErrors.isActive}
                </p>
              )}
            </div>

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
                    ? "Create Employee"
                    : ui("operations.saveChanges")}
              </button>
            </div>
          </form>
        </ModalDialog>
      ) : null}
    </div>
  );
}
