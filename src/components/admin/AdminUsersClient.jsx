"use client";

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
  const [businessFilter, setBusinessFilter] = useState("ALL");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const [formModal, setFormModal] = useState(null);
  const [formState, setFormState] = useState({ fullName: "", email: "", phone: "", businessId: "", roleCode: "EMPLOYEE" });
  const [confirmModal, setConfirmModal] = useState(null);
  const [saving, setSaving] = useState(false);
  const { beginRequest, isCurrent } = useLatestRequest();

  const loadUsers = useCallback(async () => {
    const { requestId, signal } = beginRequest();
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
      if (search.trim()) params.set("q", search.trim());
      if (businessFilter !== "ALL") params.set("businessId", businessFilter);
      if (roleFilter !== "ALL") params.set("roleCode", roleFilter);
      if (statusFilter !== "ALL") params.set("status", statusFilter);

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
  }, [page, search, businessFilter, roleFilter, statusFilter, beginRequest, isCurrent, flash]);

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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <input
            value={search}
            onChange={(e) => { setPage(1); setSearch(e.target.value); }}
            placeholder="Search name, email, phone..."
            className="w-60 rounded-xl border border-border bg-surface px-3 py-2 text-xs"
          />
          <select value={businessFilter} onChange={(e) => { setPage(1); setBusinessFilter(e.target.value); }} className="rounded-xl border border-border bg-surface px-3 py-2 text-xs">
            <option value="ALL">All Businesses</option>
            {businesses.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
          <select value={roleFilter} onChange={(e) => { setPage(1); setRoleFilter(e.target.value); }} className="rounded-xl border border-border bg-surface px-3 py-2 text-xs">
            <option value="ALL">All Roles</option>
            <option value="SUPER_ADMIN">SUPER_ADMIN</option>
            <option value="BUSINESS_OWNER">BUSINESS_OWNER</option>
            <option value="BUSINESS_ADMIN">BUSINESS_ADMIN</option>
            <option value="BRANCH_MANAGER">BRANCH_MANAGER</option>
            <option value="CASHIER">CASHIER</option>
            <option value="SALES_STAFF">SALES_STAFF</option>
            <option value="EMPLOYEE">EMPLOYEE</option>
          </select>
          <select value={statusFilter} onChange={(e) => { setPage(1); setStatusFilter(e.target.value); }} className="rounded-xl border border-border bg-surface px-3 py-2 text-xs">
            <option value="ALL">All Statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Deactivated</option>
          </select>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() =>
              downloadCsv(
                "users.csv",
                ["Name", "Email", "Phone", "Business", "Role", "Status", "Registered"],
                allMatching.map((u) => [
                  u.fullName,
                  u.email || "",
                  u.phone || "",
                  u.businesses.map((b) => b.businessName).join("; "),
                  u.primaryRole,
                  u.isActive ? "ACTIVE" : "DEACTIVATED",
                  new Date(u.createdAt).toLocaleDateString(),
                ])
              )
            }
            className="rounded-xl border border-border bg-surface px-3 py-2 text-xs font-semibold"
          >
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => {
              setFormState({ fullName: "", email: "", phone: "", businessId: "", roleCode: "EMPLOYEE" });
              setFormModal({ mode: "CREATE" });
            }}
            className="rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700"
          >
            + Create User
          </button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-border bg-surface shadow-xs">
        <table className="min-w-full divide-y divide-border text-left text-xs">
          <thead className="bg-surface-subtle font-semibold uppercase text-ink-subtle">
            <tr>
              <th className="px-4 py-3">User</th>
              <th className="px-4 py-3">Business</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Registered</th>
              <th className="px-4 py-3 text-right">Actions</th>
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
                    <div className="font-bold text-ink">{u.fullName}</div>
                    <div className="text-ink-subtle">{u.email || "-"} &bull; {u.phone || "-"}</div>
                  </td>
                  <td className="px-4 py-3 text-ink-muted">
                    {u.businesses.length === 0 ? "Platform" : u.businesses.map((b) => b.businessName).join(", ")}
                  </td>
                  <td className="px-4 py-3 font-mono font-semibold text-brand-700">{u.primaryRole}</td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2.5 py-0.5 font-semibold ${u.isActive ? "bg-emerald-100 text-emerald-700" : "bg-rose-100 text-rose-700"}`}>
                      {u.isActive ? "ACTIVE" : "DEACTIVATED"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-ink-subtle">{new Date(u.createdAt).toLocaleDateString()}</td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex flex-wrap justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setFormState({ fullName: u.fullName, email: u.email || "", phone: u.phone || "" });
                          setFormModal({ mode: "EDIT", userId: u.id });
                        }}
                        className="rounded-lg border border-border px-2 py-1 font-semibold hover:bg-surface-subtle"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmModal({ action: "RESET_PASSWORD", user: u })}
                        className="rounded-lg border border-border px-2 py-1 font-semibold hover:bg-surface-subtle"
                      >
                        Reset Password
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmModal({ action: "FORCE_LOGOUT", user: u })}
                        className="rounded-lg border border-amber-200 px-2 py-1 font-semibold text-amber-800 hover:bg-amber-50"
                      >
                        Force Logout
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmModal({ action: u.isActive ? "DEACTIVATE" : "ACTIVATE", user: u })}
                        className="rounded-lg border border-rose-200 px-2 py-1 font-semibold text-rose-700 hover:bg-rose-50"
                      >
                        {u.isActive ? "Deactivate" : "Activate"}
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
        <span>Showing {users.length} of {total} users</span>
        <div className="flex gap-2">
          <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="rounded-lg border border-border px-3 py-1 disabled:opacity-50">Previous</button>
          <span>Page {page} of {totalPages}</span>
          <button type="button" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="rounded-lg border border-border px-3 py-1 disabled:opacity-50">Next</button>
        </div>
      </div>

      {formModal ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-surface p-6 shadow-xl">
            <h3 className="text-lg font-bold text-ink">{formModal.mode === "CREATE" ? "Create User" : "Edit User"}</h3>
            <form onSubmit={handleSaveUser} className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-semibold text-ink-muted">Full Name *</label>
                <input required value={formState.fullName} onChange={(e) => setFormState((p) => ({ ...p, fullName: e.target.value }))} className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm" />
              </div>
              {formModal.mode === "CREATE" ? (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-ink-muted">Email *</label>
                    <input type="email" required value={formState.email} onChange={(e) => setFormState((p) => ({ ...p, email: e.target.value }))} className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-ink-muted">Assign Business (Optional)</label>
                    <select value={formState.businessId} onChange={(e) => setFormState((p) => ({ ...p, businessId: e.target.value }))} className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm">
                      <option value="">None</option>
                      {businesses.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-ink-muted">Role</label>
                    <select value={formState.roleCode} onChange={(e) => setFormState((p) => ({ ...p, roleCode: e.target.value }))} className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm">
                      <option value="BUSINESS_OWNER">Business Owner</option>
                      <option value="BUSINESS_ADMIN">Business Admin</option>
                      <option value="BRANCH_MANAGER">Branch Manager</option>
                      <option value="CASHIER">Cashier</option>
                      <option value="SALES_STAFF">Sales Staff</option>
                      <option value="EMPLOYEE">Employee</option>
                    </select>
                  </div>
                </>
              ) : null}
              <div>
                <label className="block text-xs font-semibold text-ink-muted">Phone *</label>
                <input required value={formState.phone} onChange={(e) => setFormState((p) => ({ ...p, phone: e.target.value }))} className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setFormModal(null)} className="rounded-xl border border-border px-4 py-2 text-xs font-semibold">Cancel</button>
                <button type="submit" disabled={saving} className="rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white">{saving ? "Saving..." : "Save"}</button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {confirmModal ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-surface p-6 shadow-xl">
            <h3 className="text-lg font-bold text-ink">
              Confirm {confirmModal.action.replace(/_/g, " ")}: {confirmModal.user.fullName}
            </h3>
            <p className="mt-2 text-xs text-ink-muted">
              Are you sure you want to perform this administrative action? This will be recorded in the audit log.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setConfirmModal(null)} className="rounded-xl border border-border px-4 py-2 text-xs font-semibold">Cancel</button>
              <button type="button" disabled={saving} onClick={handleConfirmSecurityOrStatus} className="rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white">
                {saving ? "Processing..." : "Confirm"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
