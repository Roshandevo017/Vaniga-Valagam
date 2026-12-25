"use client";

import { useTranslation } from "@/components/providers/LanguageProvider";
import { ModalDialog } from "@/components/ui/ModalDialog";
import { useCallback, useEffect, useState } from "react";
import { useFlash } from "@/components/providers/FlashNotificationProvider";
import { TableSkeleton } from "@/components/ui/LoadingState";
import { fetchJsonWithTimeout, isAbortError, useLatestRequest } from "@/lib/utils/asyncRequest";

const permissionLabels = {
  isVisible: "Show or hide", canView: "Can view", canCreate: "Can create",
  canEdit: "Can edit", canDelete: "Can delete",
};

export function AdminRolesClient() {
  const { t: ui } = useTranslation();
  const flash = useFlash();
  const [roles, setRoles] = useState([]);
  const [modules, setModules] = useState([]);
  const [selectedRoleCode, setSelectedRoleCode] = useState("BUSINESS_OWNER");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [newRoleModal, setNewRoleModal] = useState(false);
  const [newRoleForm, setNewRoleForm] = useState({ roleCode: "", roleName: "", description: "" });
  const { beginRequest, isCurrent } = useLatestRequest();

  const loadRoles = useCallback(async () => {
    const { requestId, signal } = beginRequest();
    setLoading(true);
    setError("");
    try {
      const { res, json } = await fetchJsonWithTimeout("/api/v1/admin/roles", { signal });
      if (!isCurrent(requestId)) return;
      if (!res.ok || !json?.success) {
        throw new Error(json?.error?.message || "Failed to load roles.");
      }
      setRoles(json.data.roles || []);
      setModules(json.data.modules || []);
    } catch (err) {
      if (isAbortError(err) || !isCurrent(requestId)) return;
      const errMsg = err.message || "Failed to load roles.";
      setError(errMsg);
      flash.error(errMsg, {
        title: "Roles Load Failed",
        action: { label: "Retry", onClick: () => loadRoles() },
      });
    } finally {
      if (isCurrent(requestId)) {
        setLoading(false);
      }
    }
  }, [beginRequest, isCurrent, flash]);

  useEffect(() => {
    loadRoles();
  }, [loadRoles]);

  const currentRole = roles.find((r) => r.roleCode === selectedRoleCode) || roles[0];

  function toggleCell(modCode, field) {
    if (!currentRole || modCode === "SUPER_ADMIN") return;
    setRoles((prev) =>
      prev.map((r) => {
        if (r.roleCode !== currentRole.roleCode) return r;
        const mod = r.modules[modCode] || { isVisible: false, canView: false, canCreate: false, canEdit: false, canDelete: false };
        return {
          ...r,
          modules: {
            ...r.modules,
            [modCode]: { ...mod, [field]: !mod[field] },
          },
        };
      })
    );
  }

  async function handleSaveMatrix() {
    if (!currentRole) return;
    setSaving(true);
    setError("");
    setFeedback("");
    try {
      const res = await fetch("/api/v1/admin/roles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(currentRole),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || "Failed to save permissions.");
      }
      setRoles(json.data.roles || []);
      const okMsg = `Saved module visibility & CRUD permissions for ${currentRole.roleName}.`;
      setFeedback(okMsg);
      flash.success(okMsg, { title: "Permissions Saved" });
    } catch (err) {
      const errMsg = err.message || "Failed to save permissions.";
      setError(errMsg);
      flash.error(errMsg, { title: "Save Failed" });
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateRole(e) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const res = await fetch("/api/v1/admin/roles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...newRoleForm,
          modules: {},
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || "Failed to create role.");
      }
      setRoles(json.data.roles || []);
      setSelectedRoleCode(newRoleForm.roleCode.toUpperCase().replace(/[^A-Z0-9_]+/g, "_"));
      setNewRoleModal(false);
      setNewRoleForm({ roleCode: "", roleName: "", description: "" });
      setFeedback("Custom role created.");
      flash.success("Custom role created.", { title: "Role Created" });
    } catch (err) {
      const errMsg = err.message || "Failed to create role.";
      setError(errMsg);
      flash.error(errMsg, { title: "Role Create Failed" });
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteRole(roleCode) {
    if (!window.confirm(`Delete custom role ${roleCode}?`)) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/v1/admin/roles?roleCode=${encodeURIComponent(roleCode)}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || "Failed to delete role.");
      }
      setRoles(json.data.roles || []);
      setSelectedRoleCode("BUSINESS_OWNER");
      const okMsg = `Deleted role ${roleCode}.`;
      setFeedback(okMsg);
      flash.success(okMsg, { title: "Role Deleted" });
    } catch (err) {
      const errMsg = err.message || "Failed to delete role.";
      setError(errMsg);
      flash.error(errMsg, { title: "Role Delete Failed" });
    } finally {
      setSaving(false);
    }
  }

  if (loading && roles.length === 0) {
    return <TableSkeleton rows={6} columns={5} />;
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {roles.map((r) => (
            <button
              key={r.roleCode}
              type="button"
              onClick={() => setSelectedRoleCode(r.roleCode)}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                currentRole?.roleCode === r.roleCode
                  ? "bg-brand-600 text-white"
                  : "border border-border bg-surface text-ink-muted hover:bg-brand-50"
              }`}
            >
              {r.roleName}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setNewRoleModal(true)}
          className="rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700"
        >
          + {ui("operations.createRole")}
        </button>
      </div>

      {currentRole ? (
        <div tabIndex={0} className="overflow-x-auto rounded-[var(--radius-xl)] border border-border bg-surface shadow-[var(--shadow-card)]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4">
            <div>
              <h2 className="text-base font-bold text-ink">{currentRole.roleName} ({currentRole.roleCode})</h2>
              <p className="text-xs text-ink-subtle">
                Control sidebar module visibility and server-enforced CRUD permissions.
              </p>
            </div>
            <div className="flex gap-2">
              {!currentRole.isSystem ? (
                <button
                  type="button"
                  onClick={() => handleDeleteRole(currentRole.roleCode)}
                  className="rounded-xl border border-danger-200 px-3 py-2 text-xs font-semibold text-danger hover:bg-danger-50"
                >
                  Delete Role
                </button>
              ) : null}
              <button
                type="button"
                disabled={saving}
                onClick={handleSaveMatrix}
                className="rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
              >
                {saving ? ui("common.saving") : "Save Permissions"}
              </button>
            </div>
          </div>

          <table className="min-w-full divide-y divide-border text-left text-xs">
            <thead className="bg-surface-subtle font-semibold uppercase text-ink-subtle">
              <tr>
                <th scope="col" className="px-4 py-3">{ui("operations.module")}</th>
                <th scope="col" className="px-4 py-3 text-center">Show / Hide</th>
                <th scope="col" className="px-4 py-3 text-center">Can View</th>
                <th scope="col" className="px-4 py-3 text-center">Can Create</th>
                <th scope="col" className="px-4 py-3 text-center">Can Edit</th>
                <th scope="col" className="px-4 py-3 text-center">Can Delete</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {modules.map((mod) => {
                const perm = currentRole.modules?.[mod.code] || {
                  isVisible: false,
                  canView: false,
                  canCreate: false,
                  canEdit: false,
                  canDelete: false,
                };
                const locked = mod.code === "SUPER_ADMIN";
                return (
                  <tr key={mod.code}>
                    <td className="px-4 py-3 font-semibold text-ink">{mod.label}</td>
                    {["isVisible", "canView", "canCreate", "canEdit", "canDelete"].map((field) => (
                      <td key={field} className="px-4 py-3 text-center">
                        <input
                          type="checkbox"
                          aria-label={`${mod.label}: ${permissionLabels[field]}`}
                          disabled={locked}
                          checked={Boolean(perm[field])}
                          onChange={() => toggleCell(mod.code, field)}
                          className="h-4 w-4 rounded border-border"
                        />
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : null}

      {newRoleModal ? (
        <ModalDialog labelledBy="AdminRolesClient-title-1" onDismiss={() => setNewRoleModal(false)} className="vv-dialog w-full max-w-md rounded-[var(--radius-xl)] border border-border bg-surface p-5 shadow-[var(--shadow-elevated)] sm:p-6">
          <h3 className="text-lg font-bold text-ink" id="AdminRolesClient-title-1">Create Custom Role</h3>
          <form onSubmit={handleCreateRole} className="mt-4 space-y-3">
            <div>
              <label className="block min-w-0">
                <span className="block text-xs font-semibold text-ink-muted">Role Name *</span>
                <input required value={newRoleForm.roleName} onChange={(e) => setNewRoleForm((p) => ({ ...p, roleName: e.target.value }))} className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm" />
              </label>
            </div>
            <div>
              <label className="block min-w-0">
                <span className="block text-xs font-semibold text-ink-muted">Role Code *</span>
                <input required value={newRoleForm.roleCode} onChange={(e) => setNewRoleForm((p) => ({ ...p, roleCode: e.target.value.toUpperCase() }))} placeholder="AUDITOR" className="mt-1 w-full rounded-xl border border-border px-3 py-2 font-mono text-sm uppercase" />
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setNewRoleModal(false)} className="rounded-xl border border-border px-4 py-2 text-xs font-semibold">{ui("common.cancel")}</button>
              <button type="submit" disabled={saving} className="rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white">{ui("common.create")}</button>
            </div>
          </form>
        </ModalDialog>
      ) : null}
    </div>
  );
}
