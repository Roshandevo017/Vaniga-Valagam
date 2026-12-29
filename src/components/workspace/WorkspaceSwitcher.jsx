"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { USER_ROLES } from "@/lib/auth/rbac";
import { WorkspaceSwitcherMenu } from "./WorkspaceSwitcherMenu";
import { useAuth } from "@/components/providers/AuthProvider";
import { useTranslation } from "@/components/providers/LanguageProvider";

export function WorkspaceSwitcher({ session, onSwitched }) {
  const router = useRouter();
  const { refreshSession } = useAuth();
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [switching, setSwitching] = useState(false);
  const [error, setError] = useState("");
  const [businesses, setBusinesses] = useState(session.authorizedBusinesses || []);
  const [pendingApplications, setPendingApplications] = useState([]);
  const [activeWorkspace, setActiveWorkspace] = useState(null);
  const isSuperAdmin = Boolean(session.hasSuperAdminAccess);
  const isOwner = session.user?.role === USER_ROLES.BUSINESS_OWNER;
  const canCreateBusiness = Boolean(
    !isSuperAdmin && !session.impersonation?.active && isOwner
  );
  const canSwitch =
    isSuperAdmin ||
    canCreateBusiness ||
    (session.authorizedBusinesses || []).length > 1;

  async function handleToggle() {
    if (!canSwitch) return;
    setOpen(true);
    if (loading) return;
    setLoading(true);
    setError("");
    setActiveWorkspace(null);
    try {
      const res = await fetch("/api/v1/workspace", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || t("navigation.workspace.loadError"));
      }
      setBusinesses(json.data.businesses || []);
      setPendingApplications(json.data.pendingApplications || []);
      setActiveWorkspace(json.data.activeWorkspace || null);
    } catch (err) {
      setError(err.message || t("navigation.workspace.loadError"));
    } finally {
      setLoading(false);
    }
  }

  async function handleSwitch(payload) {
    setSwitching(true);
    setError("");
    try {
      const res = await fetch("/api/v1/workspace/switch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || t("navigation.workspace.switchError"));
      }
      setOpen(false);
      onSwitched?.();
      await refreshSession();
      router.push(json.data.redirectTo || "/dashboard");
      router.refresh();
    } catch (err) {
      setError(err.message || t("navigation.workspace.switchError"));
    } finally {
      setSwitching(false);
    }
  }

  function handleAddBusiness() {
    setOpen(false);
    onSwitched?.();
    router.push("/dashboard/business/new");
  }

  // Normal user with no business
  if (!isSuperAdmin && !session.business) {
    return (
      <div className="border-t border-border/80 px-3.5 py-2.5">
        <div className="rounded-xl border border-border bg-warning-50 px-3 py-2 text-xs font-medium text-warning">
          {t("navigation.workspace.unassigned")}
        </div>
      </div>
    );
  }

  // Hide only for non-owner users assigned to a single business.
  if (!canSwitch) return null;

  return (
    <div className="shrink-0 border-t border-border p-3">
      {open && (
        <WorkspaceSwitcherMenu
          loading={loading}
          switching={switching}
          error={error}
          isSuperAdmin={isSuperAdmin}
          canCreateBusiness={canCreateBusiness}
          activeWorkspace={activeWorkspace || (
            isSuperAdmin && !session.impersonation?.active
              ? { type: "SUPER_ADMIN" }
              : { type: "BUSINESS", id: session.business?.id }
          )}
          businesses={businesses}
          pendingApplications={pendingApplications}
          onSelectSuperAdmin={() => handleSwitch({ type: "SUPER_ADMIN" })}
          onSelectBusiness={(biz) =>
            handleSwitch({
              type: "BUSINESS",
              businessId: biz.id,
              reason: isSuperAdmin ? "Workspace Switcher inspection" : undefined,
            })
          }
          onAddBusiness={handleAddBusiness}
          onClose={() => { if (!switching) setOpen(false); }}
        />
      )}

      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={t("navigation.workspace.switcherTitle")}
        disabled={switching}
        onClick={handleToggle}
        className="flex min-h-11 w-full items-center justify-between gap-2 rounded-control border border-border-strong bg-surface px-3 py-2 text-left text-sm transition-colors hover:bg-surface-subtle"
      >
        <span className="truncate font-medium">
          {session.business?.name && !isSuperAdmin
            ? session.business.name
            : t("navigation.workspace.switcherTitle")}
        </span>
        <svg
          className={`h-4 w-4 shrink-0 text-ink-subtle transition-transform duration-150 ${
            open ? "rotate-180" : ""
          }`}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M18 15l-6-6-6 6" />
        </svg>
      </button>
    </div>
  );
}
