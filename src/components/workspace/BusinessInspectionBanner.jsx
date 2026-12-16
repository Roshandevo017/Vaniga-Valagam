"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslation } from "@/components/providers/LanguageProvider";
import { useAuth } from "@/components/providers/AuthProvider";

export function BusinessInspectionBanner({ impersonation }) {
  const router = useRouter();
  const { t } = useTranslation();
  const { refreshSession } = useAuth();
  const [exiting, setExiting] = useState(false);

  if (!impersonation?.active) return null;

  async function handleExit() {
    setExiting(true);
    try {
      const res = await fetch("/api/v1/workspace/switch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "SUPER_ADMIN" }),
      });
      if (res.ok) {
        await refreshSession();
        router.push("/admin");
        router.refresh();
      }
    } finally {
      setExiting(false);
    }
  }

  return (
    <div
      role="status"
      className="flex flex-wrap items-center justify-between gap-3 border-b border-[#124C3C] bg-[#0C2922] px-4 py-2.5 text-sm font-medium text-[#FAF9F6] sm:px-6 lg:px-8"
    >
      <div className="flex min-w-0 items-center gap-2.5 [overflow-wrap:anywhere]">
        <span className="h-2 w-2 shrink-0 rounded-full bg-[#CBE88B]" />
        <span>
          {t("navigation.workspace.viewingAsSuperAdmin", "Viewing Business as Super Admin")} &mdash;{" "}
          <strong className="font-bold text-[#CBE88B]">{impersonation.businessName}</strong>
        </span>
      </div>
      <button
        type="button"
        disabled={exiting}
        onClick={handleExit}
        className="min-h-9 rounded-control bg-[#CBE88B] px-3.5 py-1.5 text-xs font-bold text-[#0C2922] transition-colors hover:bg-[#d9f1a4] disabled:opacity-60"
      >
        {exiting ? t("common.loading", "Restoring...") : t("navigation.workspace.backToSuperAdmin", "Back to Super Admin")}
      </button>
    </div>
  );
}
