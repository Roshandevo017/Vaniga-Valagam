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
      className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-semibold text-amber-950 sm:px-6 lg:px-8"
    >
      <div className="flex items-center gap-2">
        <span className="h-2 w-2 shrink-0 rounded-full bg-amber-600" />
        <span>
          {t("navigation.workspace.viewingAsSuperAdmin", "Viewing Business as Super Admin")} &mdash;{" "}
          <strong className="font-bold">{impersonation.businessName}</strong>
        </span>
      </div>
      <button
        type="button"
        disabled={exiting}
        onClick={handleExit}
        className="rounded-lg bg-amber-900 px-3 py-1 text-xs font-bold text-white transition-colors hover:bg-amber-800 disabled:opacity-60"
      >
        {exiting ? t("common.loading", "Restoring...") : t("navigation.workspace.backToSuperAdmin", "Back to Super Admin")}
      </button>
    </div>
  );
}
