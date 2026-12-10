"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { WorkspaceSwitcherMenu } from "./WorkspaceSwitcherMenu";
import { useAuth } from "@/components/providers/AuthProvider";

export function WorkspaceSwitcher({ session }) {
  const router = useRouter();
  const { refreshSession } = useAuth();
  const containerRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [switching, setSwitching] = useState(false);
  const [error, setError] = useState("");
  const [businesses, setBusinesses] = useState(session.authorizedBusinesses || []);
  const [activeWorkspace, setActiveWorkspace] = useState(
    session.impersonation?.active
      ? {
          type: "BUSINESS",
          id: session.business?.id,
          name: session.business?.name,
        }
      : session.hasSuperAdminAccess
      ? { type: "SUPER_ADMIN", id: "SUPER_ADMIN", name: "Super Admin Console" }
      : session.business
      ? { type: "BUSINESS", id: session.business.id, name: session.business.name }
      : null
  );

  const isSuperAdmin = Boolean(session.hasSuperAdminAccess);
  const canSwitch = isSuperAdmin || (session.authorizedBusinesses || []).length > 1;

  useEffect(() => {
    setActiveWorkspace(
      session.impersonation?.active
        ? {
            type: "BUSINESS",
            id: session.business?.id,
            name: session.business?.name,
          }
        : session.hasSuperAdminAccess
        ? { type: "SUPER_ADMIN", id: "SUPER_ADMIN", name: "Super Admin Console" }
        : session.business
        ? { type: "BUSINESS", id: session.business.id, name: session.business.name }
        : null
    );
  }, [session]);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [open]);

  async function handleToggle() {
    if (!canSwitch) return;
    const nextOpen = !open;
    setOpen(nextOpen);
    if (nextOpen) {
      setLoading(true);
      setError("");
      try {
        const res = await fetch("/api/v1/workspace", { cache: "no-store" });
        const json = await res.json();
        if (!res.ok || !json.success) {
          throw new Error(json?.error?.message || "Unable to load workspaces.");
        }
        setBusinesses(json.data.businesses || []);
        if (json.data.activeWorkspace) {
          setActiveWorkspace(json.data.activeWorkspace);
        }
      } catch (err) {
        setError(err.message || "Unable to load workspaces.");
      } finally {
        setLoading(false);
      }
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
        throw new Error(json?.error?.message || "Unable to switch workspace.");
      }
      setOpen(false);
      await refreshSession();
      router.push(json.data.redirectTo || "/dashboard");
      router.refresh();
    } catch (err) {
      setError(err.message || "Unable to switch workspace.");
    } finally {
      setSwitching(false);
    }
  }

  // Normal user with no business
  if (!isSuperAdmin && !session.business) {
    return (
      <div className="border-t border-border/80 px-3.5 py-2.5">
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-medium text-amber-800">
          No active business workspace assigned.
        </div>
      </div>
    );
  }

  // Normal user with a single assigned business -> static display without dropdown
  if (!canSwitch) {
    return (
      <div className="border-t border-border/80 px-3.5 py-2.5">
        <div className="flex items-center justify-between gap-2 rounded-xl border border-border bg-surface-muted px-3 py-2">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-wider text-ink-subtle">
              Workspace
            </p>
            <p className="truncate text-xs font-bold text-ink">
              {activeWorkspace?.name || session.business?.name}
            </p>
          </div>
          <span className="h-2 w-2 shrink-0 rounded-full bg-success-600" />
        </div>
      </div>
    );
  }

  return (
    <div ref={containerRef} className="relative border-t border-border/80 px-3.5 py-2.5">
      <WorkspaceSwitcherMenu
        isOpen={open}
        loading={loading}
        switching={switching}
        error={error}
        isSuperAdmin={isSuperAdmin}
        activeWorkspace={activeWorkspace}
        businesses={businesses}
        onSelectSuperAdmin={() => handleSwitch({ type: "SUPER_ADMIN" })}
        onSelectBusiness={(biz) =>
          handleSwitch({
            type: "BUSINESS",
            businessId: biz.id,
            reason: "Workspace Switcher inspection",
          })
        }
        onClose={() => setOpen(false)}
      />

      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label="Switch workspace"
        onClick={handleToggle}
        className="flex w-full items-center justify-between gap-2 rounded-xl border border-border bg-surface-muted px-3 py-2 text-left transition-colors hover:border-brand-200 hover:bg-brand-50/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
      >
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-wider text-ink-subtle">
            Workspace Switcher
          </p>
          <p className="truncate text-xs font-bold text-ink">
            {activeWorkspace?.name || "Select Workspace"}
          </p>
        </div>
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
