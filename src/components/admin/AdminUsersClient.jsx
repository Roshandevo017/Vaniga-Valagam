"use client";

import { useTranslation } from "@/components/providers/LanguageProvider";
import { ModalDialog } from "@/components/ui/ModalDialog";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useFlash } from "@/components/providers/FlashNotificationProvider";
import { Skeleton } from "@/components/ui/LoadingState";
import { fetchJsonWithTimeout, isAbortError, useLatestRequest } from "@/lib/utils/asyncRequest";

function downloadCsv(filename, headers, rows) {
  const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const csv = [headers.map(esc).join(","), ...rows.map((r) => r.map(esc).join(","))].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function AdminUsersClient() {
  const { currentLanguage: uiLanguage, t: ui } = useTranslation();
  const flash = useFlash();
  const [users, setUsers] = useState([]);
  const [allMatching, setAllMatching] = useState([]);
  const [businesses, setBusinesses] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 15;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  const [search, setSearch] = useState("");
  const [accountTypeFilter, setAccountTypeFilter] = useState("ALL");
  const [summary, setSummary] = useState(null);
  const [businessFilter, setBusinessFilter] = useState("ALL");
  const [businessStatusFilter, setBusinessStatusFilter] = useState("ALL");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [sortBy, setSortBy] = useState("createdAt_desc");

  const [formModal, setFormModal] = useState(null);
  const [formState, setFormState] = useState({ fullName: "", email: "", phone: "", businessId: "", roleCode: "EMPLOYEE" });
  const [confirmModal, setConfirmModal] = useState(null);
  const [detailUser, setDetailUser] = useState(null);
  const [saving, setSaving] = useState(false);
  const { beginRequest, isCurrent } = useLatestRequest();

  const loadUsers = useCallback(async () => {
    const { requestId, signal } = beginRequest();
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
      if (search.trim()) params.set("q", search.trim());
      if (accountTypeFilter !== "ALL") params.set("accountType", accountTypeFilter);
      if (businessFilter !== "ALL") params.set("businessId", businessFilter);
      if (businessStatusFilter !== "ALL") params.set("businessStatus", businessStatusFilter);
      if (roleFilter !== "ALL") params.set("roleCode", roleFilter);
      if (statusFilter !== "ALL") params.set("status", statusFilter);
      if (fromDate) params.set("fromDate", fromDate);
      if (toDate) params.set("toDate", toDate);
      if (sortBy && sortBy !== "createdAt_desc") params.set("sortBy", sortBy);

      const { res, json } = await fetchJsonWithTimeout(
        `/api/v1/admin/users?${params.toString()}`,
        { signal }
      );
      if (!isCurrent(requestId)) return;
      if (!res.ok || !json?.success) {
        throw new Error(json?.error?.message || "Failed to load users.");
      }
      setUsers(json.data.users || []);
      setAllMatching(json.data.allMatching || []);
      setTotal(json.data.total || 0);
      setSummary(json.data.summary || null);
      setBusinesses(json.data.businesses || []);
    } catch (err) {
      if (isAbortError(err) || !isCurrent(requestId)) return;
      const errMsg = err.message || "Failed to load users.";
      setError(errMsg);
      flash.error(errMsg, {
        title: "Users Load Failed",
        action: { label: "Retry", onClick: () => loadUsers() },
      });
    } finally {
      if (isCurrent(requestId)) {
        setLoading(false);
      }
    }
  }, [page, search, accountTypeFilter, businessFilter, businessStatusFilter, roleFilter, statusFilter, fromDate, toDate, sortBy, beginRequest, isCurrent, flash]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  async function handleSaveUser(e) {
    e.preventDefault();
    setSaving(true);
    setError("");
    setFeedback("");
    try {
      const isCreate = formModal.mode === "CREATE";
      const url = isCreate ? "/api/v1/admin/users" : `/api/v1/admin/users/${formModal.userId}`;
      const method = isCreate ? "POST" : "PATCH";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formState),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || "Failed to save user.");
      }
      setFormModal(null);
      const okMsg = isCreate ? "User created." : "User updated.";
      setFeedback(okMsg);
      flash.success(okMsg, { title: isCreate ? "User Created" : "User Updated" });
      await loadUsers();
    } catch (err) {
      const errMsg = err.message || "Failed to save user.";
      setError(errMsg);
      flash.error(errMsg, { title: "Save Failed" });
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmSecurityOrStatus() {
    if (!confirmModal) return;
    setSaving(true);
    setError("");
    setFeedback("");
    try {
      const { action, user } = confirmModal;
      if (action === "RESET_PASSWORD" || action === "FORCE_LOGOUT") {
        const res = await fetch(`/api/v1/admin/users/${user.id}/security`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action }),
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          throw new Error(json?.error?.message || "Security action failed.");
        }
        const okMsg =
          action === "RESET_PASSWORD"
            ? `Password reset link generated for ${user.email}.`
            : `All active refresh tokens revoked for ${user.fullName}.`;
        setFeedback(okMsg);
        flash.success(okMsg, { title: "Security Action Completed" });
      } else {
        const res = await fetch(`/api/v1/admin/users/${user.id}`, {
          method: action === "DELETE" ? "DELETE" : "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ isActive: action === "ACTIVATE" }),
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          throw new Error(json?.error?.message || "Status update failed.");
        }
        const okMsg = `User "${user.fullName}" updated.`;
        setFeedback(okMsg);
        flash.success(okMsg, { title: "User Updated" });
      }
      setConfirmModal(null);
      await loadUsers();
    } catch (err) {
      const errMsg = err.message || "Operation failed.";
      setError(errMsg);
      flash.error(errMsg, { title: "Operation Failed" });
    } finally {
      setSaving(false);
    }
  }

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 border-b border-border pb-3">
        {[
          { key: "ALL", label: "All Platform Accounts", count: summary?.totalUsers },
          { key: "OWNERS", label: "Business Owners", count: summary?.ownerCount },
          { key: "CUSTOMERS", label: "Centralized Customers", count: summary?.customerCount },
          { key: "STAFF", label: "Business Owners & Staff", count: summary?.staffCount },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => {
              setPage(1);
              setAccountTypeFilter(tab.key);
            }}
            className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
              accountTypeFilter === tab.key
                ? "bg-primary text-on-primary shadow-card"
                : "border border-border bg-surface text-ink-muted hover:bg-surface-muted hover:text-ink"
            }`}
          >
            <span>{tab.label}</span>
            {typeof tab.count === "number" ? (
              <span className="rounded-full bg-black/10 px-2 py-0.5 font-mono text-[10px]">
                {tab.count}
              </span>
            ) : null}
          </button>
        ))}
      </div>

      {error ? (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-danger-200 bg-danger-50 px-4 py-3 text-xs text-danger">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => loadUsers()}
            className="rounded-lg border border-danger-200 bg-surface px-2.5 py-1 font-semibold text-danger hover:bg-danger-100"
          >
            Retry
          </button>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <input aria-label="Search name, email, phone..."
            value={search}
            onChange={(e) => { setPage(1); setSearch(e.target.value); }}
            placeholder="Search name, email, phone, business..."
            className="w-60 rounded-xl border border-border bg-surface px-3 py-2 text-xs"
          />
          <select aria-label={ui("operations.allBusinesses")} value={businessFilter} onChange={(e) => { setPage(1); setBusinessFilter(e.target.value); }} className="rounded-xl border border-border bg-surface px-3 py-2 text-xs">
            <option value="ALL">{ui("operations.allBusinesses")}</option>
            {businesses.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
          <select aria-label="Filter by business status" value={businessStatusFilter} onChange={(e) => { setPage(1); setBusinessStatusFilter(e.target.value); }} className="rounded-xl border border-border bg-surface px-3 py-2 text-xs">
            <option value="ALL">All Business Statuses</option>
            <option value="ACTIVE">ACTIVE</option>
            <option value="PENDING">PENDING</option>
            <option value="REJECTED">REJECTED</option>
            <option value="SUSPENDED">SUSPENDED</option>
            <option value="BLOCKED">BLOCKED</option>
          </select>
          <select aria-label={ui("operations.allRoles")} value={roleFilter} onChange={(e) => { setPage(1); setRoleFilter(e.target.value); }} className="rounded-xl border border-border bg-surface px-3 py-2 text-xs">
            <option value="ALL">{ui("operations.allRoles")}</option>
            <option value="CUSTOMER">CUSTOMER</option>
            <option value="SUPER_ADMIN">SUPER_ADMIN</option>
            <option value="BUSINESS_OWNER">BUSINESS_OWNER</option>
            <option value="BUSINESS_ADMIN">BUSINESS_ADMIN</option>
            <option value="BRANCH_MANAGER">BRANCH_MANAGER</option>
            <option value="CASHIER">{ui("roles.CASHIER")}</option>
            <option value="SALES_STAFF">SALES_STAFF</option>
            <option value="EMPLOYEE">{ui("roles.EMPLOYEE")}</option>
          </select>
          <select aria-label={ui("operations.allStatuses")} value={statusFilter} onChange={(e) => { setPage(1); setStatusFilter(e.target.value); }} className="rounded-xl border border-border bg-surface px-3 py-2 text-xs">
            <option value="ALL">{ui("operations.allStatuses")}</option>
            <option value="ACTIVE">{ui("statuses.ACTIVE")}</option>
            <option value="INACTIVE">Deactivated</option>
          </select>
          <input aria-label="Registered from date" type="date" value={fromDate} onChange={(e) => { setPage(1); setFromDate(e.target.value); }} className="rounded-xl border border-border bg-surface px-2.5 py-2 text-xs" />
          <input aria-label="Registered to date" type="date" value={toDate} onChange={(e) => { setPage(1); setToDate(e.target.value); }} className="rounded-xl border border-border bg-surface px-2.5 py-2 text-xs" />
          <select aria-label="Sort users" value={sortBy} onChange={(e) => { setPage(1); setSortBy(e.target.value); }} className="rounded-xl border border-border bg-surface px-3 py-2 text-xs">
            <option value="createdAt_desc">Newest Registered</option>
            <option value="createdAt_asc">Oldest Registered</option>
            <option value="name_asc">Name (A–Z)</option>
            <option value="businessCount_desc">Most Businesses</option>
            <option value="lastActivity_desc">Latest Activity</option>
          </select>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() =>
              downloadCsv(
                "users.csv",
                ["Name", "Email", "Phone", "Associated Businesses", "Role", "Status", "Orders", "Registered"],
                allMatching.map((u) => [
                  u.fullName,
                  u.email || "",
                  u.phone || "",
                  (u.associatedBusinesses || u.businesses).map((b) => b.businessName).join("; "),
                  u.primaryRole,
                  u.isActive ? "ACTIVE" : "DEACTIVATED",
                  u.totalOrders || 0,
                  new Date(u.createdAt).toLocaleDateString(),
                ])
              )
            }
            className="rounded-xl border border-border bg-surface px-3 py-2 text-xs font-semibold"
          >
            {ui("common.exportCsv")}
          </button>
          <button
            type="button"
            onClick={() => {
              setFormState({ fullName: "", email: "", phone: "", businessId: "", roleCode: "EMPLOYEE" });
              setFormModal({ mode: "CREATE" });
            }}
            className="rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700"
          >
            + {ui("operations.createUser")}
          </button>
        </div>
      </div>

      <div tabIndex={0} className="overflow-x-auto rounded-[var(--radius-xl)] border border-border bg-surface shadow-[var(--shadow-card)]">
        <table className="min-w-full divide-y divide-border text-left text-xs">
          <thead className="bg-surface-subtle font-semibold uppercase text-ink-subtle">
            <tr>
              <th scope="col" className="px-4 py-3">{ui("operations.user")}</th>
              <th scope="col" className="px-4 py-3">{ui("operations.business")}</th>
              <th scope="col" className="px-4 py-3">{ui("operations.role")}</th>
              <th scope="col" className="px-4 py-3">{ui("operations.status")}</th>
              <th scope="col" className="px-4 py-3">{ui("operations.registered")}</th>
              <th scope="col" className="px-4 py-3 text-right">{ui("common.actions")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {loading && users.length === 0 ? (
              Array.from({ length: 5 }).map((_, idx) => (
                <tr key={idx}>
                  <td colSpan={6} className="px-4 py-3">
                    <Skeleton className="h-5 w-full" />
                  </td>
                </tr>
              ))
            ) : users.length === 0 ? (
              <tr><td colSpan={6} className="px-4 py-8 text-center text-ink-subtle">No users found.</td></tr>
            ) : (
              users.map((u) => (
                <tr key={u.id} className="hover:bg-surface-muted">
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-bold text-ink">{u.fullName}</span>
                      {u.emailVerified === true ? (
                        <span className="rounded-full bg-success-50 px-2 py-0.5 text-[10px] font-semibold text-success">
                          Verified
                        </span>
                      ) : u.emailVerified === false ? (
                        <span className="rounded-full bg-warning-50 px-2 py-0.5 text-[10px] font-semibold text-warning">
                          Unverified
                        </span>
                      ) : null}
                      {u.authProviders?.includes("google.com") ? (
                        <span className="rounded-full border border-border px-2 py-0.5 text-[10px] font-semibold text-ink-muted">
                          Google
                        </span>
                      ) : null}
                    </div>
                    <div className="text-ink-subtle">{u.email || "—"} &bull; {u.phone || "—"}</div>
                  </td>
                  <td className="px-4 py-3 text-ink-muted">
                    {(u.associatedBusinesses || []).length === 0 ? (
                      "Platform"
                    ) : (
                      <div className="space-y-1">
                        {u.ownedBusinessCount > 0 ? (
                          <div className="text-[10px] font-semibold uppercase tracking-wide text-primary">
                            {u.ownedBusinessCount} Owned Business{u.ownedBusinessCount === 1 ? "" : "es"}
                          </div>
                        ) : null}
                        <div className="flex flex-wrap gap-1">
                          {u.associatedBusinesses.map((b) => (
                            <span
                              key={`${b.businessId}-${b.relation}`}
                              className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-border bg-surface-subtle px-2 py-0.5 text-[11px] text-ink"
                            >
                              <span className="font-medium">{b.businessName}</span>
                              {b.verificationStatus ? (
                                <span
                                  className={`rounded-full px-1.5 py-0.5 text-[9px] font-bold ${
                                    b.verificationStatus === "APPROVED"
                                      ? "bg-success-50 text-success"
                                      : b.verificationStatus === "PENDING"
                                      ? "bg-warning-50 text-warning"
                                      : "bg-danger-50 text-danger"
                                  }`}
                                >
                                  {b.status || b.verificationStatus}
                                </span>
                              ) : null}
                              {b.businessType ? (
                                <span className="text-[10px] text-ink-subtle">&bull; {b.businessType}</span>
                              ) : null}
                              {b.planCode ? (
                                <span className="text-[10px] font-mono text-ink-subtle">[{b.planCode}]</span>
                              ) : null}
                              <span className="text-[10px] text-ink-subtle">({b.relation})</span>
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span className="font-mono font-semibold text-brand-700">{u.primaryRole}</span>
                    {u.customerProfiles?.length > 0 ? (
                      <div className="mt-0.5 text-[11px] text-ink-subtle">
                        {u.totalOrders || 0} orders &bull; {Number(u.totalSpent || 0).toLocaleString()}
                      </div>
                    ) : null}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2.5 py-0.5 font-semibold ${u.isActive ? "bg-success-50 text-success" : "bg-danger-50 text-danger"}`}>
                      {u.isActive ? ui("statuses.ACTIVE") : "DEACTIVATED"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-ink-subtle">
                    <div>{new Date(u.createdAt).toLocaleDateString(uiLanguage.locale)}</div>
                    {u.lastLoginAt ? (
                      <div className="text-[10px] text-ink-subtle">
                        Last login: {new Date(u.lastLoginAt).toLocaleDateString(uiLanguage.locale)}
                      </div>
                    ) : null}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex flex-wrap justify-end gap-1.5">
                      {u.isOwner ? (
                        <Link
                          href={`/admin/users/${u.id}`}
                          className="rounded-lg border border-primary/40 bg-primary/5 px-2 py-1 font-semibold text-primary hover:bg-primary/10"
                        >
                          Portfolio
                        </Link>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => setDetailUser(u)}
                        className="rounded-lg border border-border px-2 py-1 font-semibold hover:bg-surface-subtle"
                      >
                        Activity
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setFormState({ fullName: u.fullName, email: u.email || "", phone: u.phone || "" });
                          setFormModal({ mode: "EDIT", userId: u.id });
                        }}
                        className="rounded-lg border border-border px-2 py-1 font-semibold hover:bg-surface-subtle"
                      >
                        {ui("common.edit")}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmModal({ action: "RESET_PASSWORD", user: u })}
                        className="rounded-lg border border-border px-2 py-1 font-semibold hover:bg-surface-subtle"
                      >
                        {ui("operations.resetPassword")}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmModal({ action: "FORCE_LOGOUT", user: u })}
                        className="rounded-lg border border-border-strong px-2 py-1 font-semibold text-warning hover:bg-warning-50"
                      >
                        Force Logout
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmModal({ action: u.isActive ? "DEACTIVATE" : "ACTIVATE", user: u })}
                        className="rounded-lg border border-danger-200 px-2 py-1 font-semibold text-danger hover:bg-danger-50"
                      >
                        {u.isActive ? ui("announcements.deactivate") : "Activate"}
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between text-xs text-ink-muted">
        <span>{ui("common.showingOf", { count: users.length, total: total })} {ui("navigation.items.users")}</span>
        <div className="flex gap-2">
          <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="rounded-lg border border-border px-3 py-1 disabled:opacity-50">{ui("common.previous")}</button>
          <span>{ui("common.pageOf", { page: page, total: totalPages })}</span>
          <button type="button" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="rounded-lg border border-border px-3 py-1 disabled:opacity-50">{ui("common.next")}</button>
        </div>
      </div>

      {detailUser ? (
        <ModalDialog labelledBy="AdminUsersClient-detail-title" onDismiss={() => setDetailUser(null)} className="vv-dialog w-full max-w-lg rounded-[var(--radius-xl)] border border-border bg-surface p-5 shadow-[var(--shadow-elevated)] sm:p-6">
          <h3 className="text-lg font-bold text-ink" id="AdminUsersClient-detail-title">
            {detailUser.fullName}
          </h3>
          <p className="mt-0.5 text-xs text-ink-muted">
            {detailUser.email || "No email"} &bull; {detailUser.phone || "No phone"}
          </p>
          <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl border border-border bg-surface-subtle p-3 text-xs">
            <div>
              <span className="block text-[10px] font-semibold uppercase text-ink-subtle">Role</span>
              <span className="font-mono font-semibold text-ink">{detailUser.primaryRole}</span>
            </div>
            <div>
              <span className="block text-[10px] font-semibold uppercase text-ink-subtle">Email Verification</span>
              <span className="font-semibold text-ink">
                {detailUser.emailVerified === true ? "Verified" : detailUser.emailVerified === false ? "Unverified" : "Unknown"}
              </span>
            </div>
            <div>
              <span className="block text-[10px] font-semibold uppercase text-ink-subtle">Registered</span>
              <span className="text-ink">{new Date(detailUser.createdAt).toLocaleString()}</span>
            </div>
            <div>
              <span className="block text-[10px] font-semibold uppercase text-ink-subtle">Last Activity</span>
              <span className="text-ink">
                {detailUser.lastPurchaseAt
                  ? `Order ${new Date(detailUser.lastPurchaseAt).toLocaleDateString()}`
                  : detailUser.lastLoginAt
                    ? `Login ${new Date(detailUser.lastLoginAt).toLocaleDateString()}`
                    : "—"}
              </span>
            </div>
          </div>

          <div className="mt-4 space-y-2">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-ink-subtle">
              Associated Businesses ({detailUser.associatedBusinesses?.length || 0})
            </h4>
            {(detailUser.customerProfiles || []).length > 0 ? (
              <div className="space-y-2">
                {detailUser.customerProfiles.map((cp) => (
                  <div key={cp.id} className="flex items-center justify-between rounded-xl border border-border px-3 py-2 text-xs">
                    <div>
                      <div className="font-semibold text-ink">{cp.businessName}</div>
                      <div className="text-[11px] text-ink-subtle">
                        {cp.segment} &bull; {cp.loyaltyTier} ({cp.loyaltyPoints} pts)
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-mono font-semibold text-ink">{cp.totalOrders} orders</div>
                      <div className="text-[11px] text-ink-subtle">
                        Spent: {Number(cp.totalSpent || 0).toLocaleString()}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-ink-muted">
                {detailUser.businesses?.length
                  ? detailUser.businesses.map((b) => b.businessName).join(", ")
                  : "Platform-level account with no storefront purchases yet."}
              </p>
            )}
          </div>

          <div className="mt-5 flex justify-end">
            <button type="button" onClick={() => setDetailUser(null)} className="rounded-xl border border-border px-4 py-2 text-xs font-semibold">
              Close
            </button>
          </div>
        </ModalDialog>
      ) : null}

      {formModal ? (
        <ModalDialog labelledBy="AdminUsersClient-title-1" onDismiss={() => setFormModal(null)} className="vv-dialog w-full max-w-md rounded-[var(--radius-xl)] border border-border bg-surface p-5 shadow-[var(--shadow-elevated)] sm:p-6">
          <h3 className="text-lg font-bold text-ink" id="AdminUsersClient-title-1">{formModal.mode === "CREATE" ? ui("operations.createUser") : "Edit User"}</h3>
          <form onSubmit={handleSaveUser} className="mt-4 space-y-3">
            <div>
              <label className="block min-w-0">
                <span className="block text-xs font-semibold text-ink-muted">{ui("operations.fullName")} *</span>
                <input required value={formState.fullName} onChange={(e) => setFormState((p) => ({ ...p, fullName: e.target.value }))} className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm" />
              </label>
            </div>
            {formModal.mode === "CREATE" ? (
              <>
                <div>
                  <label className="block min-w-0">
                    <span className="block text-xs font-semibold text-ink-muted">{ui("landing.public.email")} *</span>
                    <input type="email" required value={formState.email} onChange={(e) => setFormState((p) => ({ ...p, email: e.target.value }))} className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm" />
                  </label>
                </div>
                <div>
                  <label className="block min-w-0">
                    <span className="block text-xs font-semibold text-ink-muted">Assign Business (Optional)</span>
                    <select value={formState.businessId} onChange={(e) => setFormState((p) => ({ ...p, businessId: e.target.value }))} className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm">
                      <option value="">None</option>
                      {businesses.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                    </select>
                  </label>
                </div>
                <div>
                  <label className="block min-w-0">
                    <span className="block text-xs font-semibold text-ink-muted">{ui("operations.role")}</span>
                    <select value={formState.roleCode} onChange={(e) => setFormState((p) => ({ ...p, roleCode: e.target.value }))} className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm">
                      <option value="BUSINESS_OWNER">{ui("roles.BUSINESS_OWNER")}</option>
                      <option value="BUSINESS_ADMIN">{ui("roles.BUSINESS_ADMIN")}</option>
                      <option value="BRANCH_MANAGER">{ui("roles.BRANCH_MANAGER")}</option>
                      <option value="CASHIER">{ui("roles.CASHIER")}</option>
                      <option value="SALES_STAFF">{ui("roles.SALES_STAFF")}</option>
                      <option value="EMPLOYEE">{ui("roles.EMPLOYEE")}</option>
                    </select>
                  </label>
                </div>
              </>
            ) : null}
            <div>
              <label className="block min-w-0">
                <span className="block text-xs font-semibold text-ink-muted">{ui("landing.public.phone")} *</span>
                <input required value={formState.phone} onChange={(e) => setFormState((p) => ({ ...p, phone: e.target.value }))} className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm" />
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setFormModal(null)} className="rounded-xl border border-border px-4 py-2 text-xs font-semibold">{ui("common.cancel")}</button>
              <button type="submit" disabled={saving} className="rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white">{saving ? ui("common.saving") : ui("common.save")}</button>
            </div>
          </form>
        </ModalDialog>
      ) : null}

      {confirmModal ? (
        <ModalDialog labelledBy="AdminUsersClient-title-2" onDismiss={() => setConfirmModal(null)} className="vv-dialog w-full max-w-md rounded-[var(--radius-xl)] border border-border bg-surface p-5 shadow-[var(--shadow-elevated)] sm:p-6">
          <h3 className="text-lg font-bold text-ink" id="AdminUsersClient-title-2">
            {ui("common.confirm")} {confirmModal.action.replace(/_/g, " ")}: {confirmModal.user.fullName}
          </h3>
          <p className="mt-2 text-xs text-ink-muted">
            Are you sure you want to perform this administrative action? This will be recorded in the audit log.
          </p>
          <div className="mt-5 flex justify-end gap-2">
            <button type="button" onClick={() => setConfirmModal(null)} className="rounded-xl border border-border px-4 py-2 text-xs font-semibold">{ui("common.cancel")}</button>
            <button type="button" disabled={saving} onClick={handleConfirmSecurityOrStatus} className="rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white">
              {saving ? ui("common.processing") : ui("common.confirm")}
            </button>
          </div>
        </ModalDialog>
      ) : null}
    </div>
  );
}
