"use client";

import { useEffect } from "react";
import { useFlash } from "@/components/providers/FlashNotificationProvider";

const TYPE_MAP = {
  INFO: "info",
  SUCCESS: "success",
  WARNING: "warning",
  CRITICAL: "error",
};

const ANNOUNCEMENT_DURATION_MS = 3000;

/**
 * Fetches active Super Admin announcements for the current business
 * and dispatches them through the global flash notification provider
 * (auto-dismissing after 3000ms, never rendering inline).
 */
export function DashboardAnnouncementBanners({ businessId }) {
  const flash = useFlash();

  useEffect(() => {
    if (!businessId) return;
    let cancelled = false;

    async function loadAndDispatch() {
      try {
        const res = await fetch("/api/v1/announcements/active", { cache: "no-store" });
        if (!res.ok || cancelled) return;
        const json = await res.json();
        const list = json?.success && Array.isArray(json.data?.announcements)
          ? json.data.announcements
          : [];

        for (const a of list) {
          if (cancelled || !a?.id) continue;
          const storageKey = `vv_ann_shown:${businessId}:${a.id}`;
          try {
            if (window.sessionStorage.getItem(storageKey)) continue;
            window.sessionStorage.setItem(storageKey, "1");
          } catch {
            // ignore storage errors
          }

          const mappedType =
            TYPE_MAP[String(a.announcementType || "INFO").toUpperCase()] || "info";

          flash.notify({
            type: mappedType,
            title: a.title,
            message: a.message,
            duration: ANNOUNCEMENT_DURATION_MS,
            dedupeKey: `announcement:${businessId}:${a.id}`,
            dismissible: a.isDismissible !== false,
          });

          if (a.isDismissible !== false) {
            fetch(`/api/v1/announcements/${a.id}/dismiss`, {
              method: "POST",
            }).catch(() => null);
          }
        }
      } catch {
        // Non-blocking announcement fetch
      }
    }

    loadAndDispatch();
    return () => {
      cancelled = true;
    };
  }, [businessId, flash]);

  return null;
}
