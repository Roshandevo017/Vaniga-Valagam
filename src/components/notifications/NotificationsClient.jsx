"use client";

import dynamic from "next/dynamic";
import { useTranslation } from "@/components/providers/LanguageProvider";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSyncedFlash } from "@/components/providers/FlashNotificationProvider";
import { TableSkeleton } from "@/components/ui/LoadingState";
import { fetchJsonWithTimeout, isAbortError, useLatestRequest } from "@/lib/utils/asyncRequest";

const StoreNotificationsTab = dynamic(
  () => import("@/components/shop/StoreNotificationsTab"),
  { loading: () => <TableSkeleton rows={4} /> }
);
const MessagingEngineTab = dynamic(
  () => import("@/components/notifications/MessagingEngineTab"),
  { loading: () => <TableSkeleton rows={5} /> }
);

const TYPE_LABELS = {
  LOW_STOCK: { label: "Low Stock", cls: "bg-danger-50 text-danger" },
  PURCHASE: { label: "Purchase", cls: "bg-warning-50 text-warning" },
  SALE: { label: "Sale", cls: "bg-success-50 text-success" },
  EMPLOYEE: { label: "Employee", cls: "bg-success-50 text-success" },
  BUSINESS: { label: "Business", cls: "bg-surface-subtle text-ink-muted" },
};

const PREF_ITEMS = [
  {
    type: "LOW_STOCK",
    field: "inAppLowStock",
    title: "Low-Stock Alerts",
    desc: "Notify when product stock falls to or below its configured reorder level.",
  },
  {
    type: "PURCHASE",
    field: "inAppPurchases",
    title: "Purchase Updates",
    desc: "Notify when purchase orders are created or updated in authorized branches.",
  },
  {
    type: "SALE",
    field: "inAppSales",
    title: "Sales Notifications",
    desc: "Notify when POS sales are completed in authorized branches.",
  },
  {
    type: "EMPLOYEE",
    field: "inAppEmployees",
    title: "Employee Updates",
    desc: "Notify when employees are added or updated in your scope.",
  },
  {
    type: "BUSINESS",
    field: "inAppBusiness",
    title: "Business Notifications",
    desc: "Notify when business profile or configuration updates occur.",
  },
];

export function NotificationsClient() {
  const router = useRouter();
  const { currentLanguage: uiLanguage, t: ui } = useTranslation();
  const [activeTab, setActiveTab] = useState("LIST");
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  useSyncedFlash(error, feedback);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const [preferences, setPreferences] = useState(null);
  const [allowedTypes, setAllowedTypes] = useState([]);
  const [savingPrefs, setSavingPrefs] = useState(false);
  const { beginRequest, isCurrent } = useLatestRequest();

  const loadData = useCallback(async () => {
    const { requestId, signal } = beginRequest();
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("q", search.trim());
      if (typeFilter !== "ALL") params.set("type", typeFilter);
      if (statusFilter !== "ALL") params.set("status", statusFilter);

      const [notifOut, prefOut] = await Promise.all([
        fetchJsonWithTimeout(`/api/v1/notifications?${params.toString()}`, { signal }),
        fetchJsonWithTimeout("/api/v1/notifications/preferences", { signal }),
      ]);
      if (!isCurrent(requestId)) return;

      const { res: notifRes, json: notifJson } = notifOut;
      const { res: prefRes, json: prefJson } = prefOut;

      if (!notifRes.ok || !notifJson?.success) {
        throw new Error(notifJson?.error?.message || "Failed to load notifications.");
      }
      if (!prefRes.ok || !prefJson?.success) {
        throw new Error(prefJson?.error?.message || "Failed to load notification preferences.");
      }

      setNotifications(notifJson.data.notifications || []);
      setUnreadCount(notifJson.data.unreadCount ?? 0);
      setPreferences(prefJson.data.preferences || null);
      setAllowedTypes(prefJson.data.allowedTypes || []);
    } catch (err) {
      if (isAbortError(err) || !isCurrent(requestId)) return;
      setError(err.message || "Failed to load notifications.");
    } finally {
      if (isCurrent(requestId)) {
        setLoading(false);
      }
    }
  }, [search, typeFilter, statusFilter, beginRequest, isCurrent]);

  const hasMountedRef = useRef(false);
  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      loadData();
      return;
    }
    const timer = setTimeout(() => {
      loadData();
    }, 200);
    return () => clearTimeout(timer);
  }, [loadData]);

  async function handleToggleRead(n) {
    setError("");
    setFeedback("");
    try {
      const res = await fetch(`/api/v1/notifications/${n.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isRead: !n.isRead }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || "Failed to update notification.");
      }
      await loadData();
    } catch (err) {
      setError(err.message || "Failed to update notification.");
    }
  }

  async function handleMarkAllRead() {
    setError("");
    setFeedback("");
    try {
      const res = await fetch("/api/v1/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "MARK_ALL_READ" }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || "Failed to mark all as read.");
      }
      setFeedback(`Marked ${json.data.updatedCount} notification(s) as read.`);
      await loadData();
    } catch (err) {
      setError(err.message || "Failed to mark all as read.");
    }
  }

  async function handleSavePreferences(e) {
    e.preventDefault();
    if (!preferences) return;
    setSavingPrefs(true);
    setError("");
    setFeedback("");
    try {
      const payload = {};
      for (const item of PREF_ITEMS) {
        if (allowedTypes.includes(item.type)) {
          payload[item.field] = Boolean(preferences[item.field]);
        }
      }
      const res = await fetch("/api/v1/notifications/preferences", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || "Failed to save preferences.");
      }
      setPreferences(json.data.preferences);
      setFeedback("Notification preferences saved.");
    } catch (err) {
      setError(err.message || "Failed to save preferences.");
    } finally {
      setSavingPrefs(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex max-w-full flex-wrap items-center gap-2 rounded-xl border border-border-strong bg-white p-1">
          <button aria-pressed={activeTab === "LIST"}
            type="button"
            onClick={() => setActiveTab("LIST")}
            className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
              activeTab === "LIST"
                ? "bg-brand-600 text-white"
                : "text-ink-muted hover:bg-surface-subtle"
            }`}
          >
            Notification Center ({unreadCount} {ui("operations.unread")})
          </button>
          <button aria-pressed={activeTab === "PREFS"}
            type="button"
            onClick={() => setActiveTab("PREFS")}
            className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
              activeTab === "PREFS"
                ? "bg-brand-600 text-white"
                : "text-ink-muted hover:bg-surface-subtle"
            }`}
          >
            {ui("operations.preferences")}
          </button>
          <button aria-pressed={activeTab === "STORE_NOTIFICATIONS"}
            type="button"
            onClick={() => setActiveTab("STORE_NOTIFICATIONS")}
            className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
              activeTab === "STORE_NOTIFICATIONS"
                ? "bg-brand-600 text-white"
                : "text-ink-muted hover:bg-surface-subtle"
            }`}
          >
            Storefront Notifications
          </button>
          <button aria-pressed={activeTab === "MESSAGING_ENGINE"}
            type="button"
            onClick={() => setActiveTab("MESSAGING_ENGINE")}
            className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
              activeTab === "MESSAGING_ENGINE"
                ? "bg-brand-600 text-white"
                : "text-ink-muted hover:bg-surface-subtle"
            }`}
          >
            WhatsApp &amp; SMS Engine
          </button>
        </div>

        {activeTab === "LIST" && unreadCount > 0 ? (
          <button
            type="button"
            onClick={handleMarkAllRead}
            className="rounded-xl border border-border-strong bg-white px-4 py-2 text-sm font-semibold text-ink-muted hover:bg-surface-subtle"
          >
            {ui("notifications.markAllRead")}
          </button>
        ) : null}
      </div>

      {activeTab === "MESSAGING_ENGINE" ? (
        <MessagingEngineTab />
      ) : activeTab === "STORE_NOTIFICATIONS" ? (
        <StoreNotificationsTab
          permissions={{ canManageSettings: true, canRead: true }}
          onNavigateTab={() => router.push("/dashboard/shop")}
        />
      ) : activeTab === "LIST" ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-border-strong bg-white p-4">
            <input aria-label="Search notifications..."
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search notifications..."
              className="min-w-[220px] flex-1 rounded-xl border border-border-strong px-3 py-2 text-sm"
            />
            <select aria-label={ui("operations.allTypes")}
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="rounded-xl border border-border-strong px-3 py-2 text-sm"
            >
              <option value="ALL">{ui("operations.allTypes")}</option>
              <option value="LOW_STOCK">{ui("operations.lowStock")}</option>
              <option value="PURCHASE">Purchase</option>
              <option value="SALE">Sale</option>
              <option value="EMPLOYEE">{ui("roles.EMPLOYEE")}</option>
              <option value="BUSINESS">{ui("operations.business")}</option>
            </select>
            <select aria-label={ui("operations.allStatuses")}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-xl border border-border-strong px-3 py-2 text-sm"
            >
              <option value="ALL">{ui("operations.allStatuses")}</option>
              <option value="UNREAD">{ui("operations.unread")}</option>
              <option value="READ">{ui("operations.read")}</option>
            </select>
          </div>

          <div className="divide-y divide-slate-100 rounded-2xl border border-border-strong bg-white shadow-sm">
            {loading && notifications.length === 0 ? (
              <div className="p-4">
                <TableSkeleton rows={4} columns={3} />
              </div>
            ) : notifications.length === 0 ? (
              <div className="p-8 text-center text-sm text-ink-muted">
                No notifications found.
              </div>
            ) : (
              notifications.map((n) => {
                const badge = TYPE_LABELS[n.type] || {
                  label: n.type,
                  cls: "bg-surface-subtle text-ink-muted",
                };
                return (
                  <div
                    key={n.id}
                    className={`flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center ${
                      n.isRead ? "bg-white" : "bg-brand-50/40"
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {!n.isRead ? (
                          <span className="h-2 w-2 rounded-full bg-brand-600" />
                        ) : null}
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${badge.cls}`}
                        >
                          {badge.label}
                        </span>
                        {n.branch?.name ? (
                          <span className="text-xs text-ink-muted">
                            {n.branch.name}
                          </span>
                        ) : null}
                        <span className="text-xs text-ink-muted">
                          {new Date(n.createdAt).toLocaleString(uiLanguage.locale)}
                        </span>
                      </div>
                      <Link
                        href={`/dashboard/notifications/${n.id}`}
                        className="block text-sm font-bold text-ink hover:text-brand-700 hover:underline"
                      >
                        {n.title}
                      </Link>
                      <p className="text-xs text-ink-muted">{n.message}</p>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <Link
                        href={`/dashboard/notifications/${n.id}`}
                        className="rounded-lg border border-border-strong px-3 py-1.5 text-xs font-semibold text-ink-muted hover:bg-surface-subtle"
                      >
                        {ui("common.view")}
                      </Link>
                      <button
                        type="button"
                        onClick={() => handleToggleRead(n)}
                        className="rounded-lg border border-border-strong px-3 py-1.5 text-xs font-semibold text-ink-muted hover:bg-surface-subtle"
                      >
                        {n.isRead ? "Mark Unread" : "Mark Read"}
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      ) : (
        <form
          onSubmit={handleSavePreferences}
          className="space-y-4 rounded-2xl border border-border-strong bg-white p-6 shadow-sm"
        >
          <div>
            <h2 className="text-base font-semibold text-ink">
              In-App Notification Preferences
            </h2>
            <p className="mt-1 text-xs text-ink-muted">
              Available notification categories respect your assigned role and branch access.
            </p>
          </div>

          <div className="divide-y divide-slate-100">
            {PREF_ITEMS.filter((item) => allowedTypes.includes(item.type)).map((item) => (
              <label
                key={item.field}
                className="flex cursor-pointer items-center justify-between gap-4 py-3.5"
              >
                <div>
                  <div className="text-sm font-semibold text-ink">{item.title}</div>
                  <div className="text-xs text-ink-muted">{item.desc}</div>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(preferences?.[item.field])}
                  onChange={(e) =>
                    setPreferences((prev) => ({
                      ...prev,
                      [item.field]: e.target.checked,
                    }))
                  }
                  className="h-4 w-4 rounded border-border-strong"
                />
              </label>
            ))}
          </div>

          <button
            type="submit"
            disabled={savingPrefs || !preferences}
            className="rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
          >
            {savingPrefs ? ui("common.saving") : "Save Preferences"}
          </button>
        </form>
      )}
    </div>
  );
}
