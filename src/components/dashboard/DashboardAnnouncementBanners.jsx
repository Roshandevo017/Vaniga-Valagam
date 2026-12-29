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
const ANNOUNCEMENT_DEDUPE_WINDOW_MS = 60_000;
const recentAnnouncementFetch = new Map();
const inFlightAnnouncementFetch = new Map();
const sentDismissKeys = new Set();

function fetchActiveAnnouncementsOnce(businessId) {
  const lastAt = recentAnnouncementFetch.get(businessId) || 0;
  if (Date.now() - lastAt < ANNOUNCEMENT_DEDUPE_WINDOW_MS) {
    return Promise.resolve(null);
  }
  if (inFlightAnnouncementFetch.has(businessId)) {
    return inFlightAnnouncementFetch.get(businessId);
  }
  const p = fetch("/api/v1/announcements/active", { cache: "no-store" })
    .then(async (res) => {
      if (!res.ok) return null;
      const json = await res.json().catch(() => null);
      recentAnnouncementFetch.set(businessId, Date.now());
      return json?.success && Array.isArray(json.data?.announcements)
        ? json.data.announcements
        : [];
    })
    .catch(() => null)
    .finally(() => {
      inFlightAnnouncementFetch.delete(businessId);
    });
  inFlightAnnouncementFetch.set(businessId, p);
  return p;
}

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
        const list = await fetchActiveAnnouncementsOnce(businessId);
        if (!Array.isArray(list) || cancelled) return;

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
            const dismissKey = `${businessId}:${a.id}`;
            if (!sentDismissKeys.has(dismissKey)) {
              sentDismissKeys.add(dismissKey);
              fetch(`/api/v1/announcements/${a.id}/dismiss`, {
                method: "POST",
              }).catch(() => {
                sentDismissKeys.delete(dismissKey);
              });
            }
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
