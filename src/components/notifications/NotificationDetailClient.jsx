"use client";

import { useTranslation } from "@/components/providers/LanguageProvider";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSyncedFlash } from "@/components/providers/FlashNotificationProvider";
import { Skeleton } from "@/components/ui/LoadingState";

export function NotificationDetailClient({ notificationId }) {
  const { currentLanguage: uiLanguage, t: ui } = useTranslation();
  const [notification, setNotification] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updating, setUpdating] = useState(false);
  useSyncedFlash(error);

  const loadDetail = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/v1/notifications/${notificationId}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || "Failed to load notification.");
      }
      const item = json.data.notification;
      setNotification(item);

      if (!item.isRead) {
        await fetch(`/api/v1/notifications/${notificationId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ isRead: true }),
        }).then(async (r) => {
          const j = await r.json().catch(() => null);
          if (r.ok && j?.success) setNotification(j.data.notification);
        });
      }
    } catch (err) {
      setError(err.message || "Failed to load notification.");
    } finally {
      setLoading(false);
    }
  }, [notificationId]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  async function handleToggleRead() {
    if (!notification) return;
    setUpdating(true);
    try {
      const res = await fetch(`/api/v1/notifications/${notification.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isRead: !notification.isRead }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setNotification(json.data.notification);
      }
    } finally {
      setUpdating(false);
    }
  }

  if (loading) {
    return (
      <div className="rounded-2xl border border-border bg-surface p-6 space-y-3">
        <Skeleton className="h-5 w-52" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-3/4" />
      </div>
    );
  }

  if (error || !notification) {
    return (
      <div className="space-y-3">
        <Link
          href="/dashboard/notifications"
          className="inline-block text-sm font-semibold text-brand-700 hover:underline"
        >
          &larr; Back to Notification Center
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/dashboard/notifications"
          className="text-sm font-semibold text-brand-700 hover:underline"
        >
          &larr; Back to Notification Center
        </Link>
        <button
          type="button"
          disabled={updating}
          onClick={handleToggleRead}
          className="rounded-xl border border-border-strong bg-white px-4 py-2 text-sm font-semibold text-ink-muted hover:bg-surface-subtle disabled:opacity-60"
        >
          {notification.isRead ? "Mark as Unread" : "Mark as Read"}
        </button>
      </div>

      <div className="rounded-2xl border border-border-strong bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-strong pb-4">
          <div>
            <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-semibold text-brand-700">
              {notification.type}
            </span>
            <h2 className="mt-2 text-xl font-bold text-ink">
              {notification.title}
            </h2>
          </div>
          <span
            className={`rounded-full px-3 py-1 text-xs font-semibold ${
              notification.isRead
                ? "bg-surface-subtle text-ink-muted"
                : "bg-success-50 text-success"
            }`}
          >
            {notification.isRead ? ui("operations.read") : ui("operations.unread")}
          </span>
        </div>

        <p className="mt-4 text-sm leading-relaxed text-ink-muted">
          {notification.message}
        </p>

        <dl className="mt-6 grid gap-4 border-t border-border-strong pt-4 text-xs sm:grid-cols-3">
          <div>
            <dt className="font-semibold uppercase text-ink-muted">Created At</dt>
            <dd className="mt-1 text-ink">
              {new Date(notification.createdAt).toLocaleString(uiLanguage.locale)}
            </dd>
          </div>
          <div>
            <dt className="font-semibold uppercase text-ink-muted">{ui("dashboard.branchFilter")}</dt>
            <dd className="mt-1 text-ink">
              {notification.branch?.name || "All Authorized Branches"}
            </dd>
          </div>
          <div>
            <dt className="font-semibold uppercase text-ink-muted">Read At</dt>
            <dd className="mt-1 text-ink">
              {notification.readAt
                ? new Date(notification.readAt).toLocaleString()
                : ui("operations.unread")}
            </dd>
          </div>
        </dl>

        {notification.actionUrl ? (
          <div className="mt-6">
            <Link
              href={notification.actionUrl}
              className="inline-flex rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
            >
              Open Related Module &rarr;
            </Link>
          </div>
        ) : null}
      </div>
    </div>
  );
}
