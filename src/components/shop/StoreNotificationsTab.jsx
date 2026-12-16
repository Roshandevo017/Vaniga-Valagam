"use client";

import { useCallback, useEffect, useState } from "react";
import { useFlash } from "@/components/providers/FlashNotificationProvider";
import { Badge } from "@/components/ui/Badge";
import {
  normalizeNotificationConfig,
  NOTIFICATION_CHANNELS,
  NOTIFICATION_EVENTS,
} from "@/lib/shop/notifications";

export default function StoreNotificationsTab({ permissions, onNavigateTab }) {
  const flash = useFlash();
  const canManage = Boolean(permissions?.canManageSettings);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [hasStore, setHasStore] = useState(true);
  const [config, setConfig] = useState(() => normalizeNotificationConfig({}));
  const [logs, setLogs] = useState([]);
  const [selectedEventId, setSelectedEventId] = useState(NOTIFICATION_EVENTS[0].id);

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/v1/shop/notifications", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || "Failed to load notifications.");
      }
      setHasStore(Boolean(json.data?.hasStore));
      setConfig(json.data?.notificationConfig || normalizeNotificationConfig({}));
      setLogs(json.data?.deliveryLogs || []);
    } catch (err) {
      setError(err.message || "Unable to load notification management.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const res = await fetch("/api/v1/shop/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notificationConfig: config }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || "Failed to save notification settings.");
      }
      setConfig(json.data?.notificationConfig || config);
      flash.success("Storefront notification templates & preferences saved.");
    } catch (err) {
      const msg = err.message || "Unable to save notification settings.";
      setError(msg);
      flash.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleTestOrRetry = async (payload) => {
    try {
      const res = await fetch("/api/v1/shop/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || "Failed to dispatch notification.");
      }
      setLogs(json.data?.deliveryLogs || []);
      flash.info("Simulated notification dispatch recorded.");
    } catch (err) {
      flash.error(err.message || "Unable to dispatch notification.");
    }
  };

  if (loading) {
    return <div className="h-48 animate-pulse rounded-[var(--radius-xl)] border border-border bg-surface" />;
  }

  if (!hasStore) {
    return (
      <div className="rounded-[var(--radius-xl)] border border-border bg-surface p-6 text-center shadow-[var(--shadow-card)]">
        <h2 className="text-base font-semibold text-ink">Create Your Online Store First</h2>
        <p className="mt-1 text-xs text-ink-muted">
          Configure your online store before customizing notification templates.
        </p>
        {onNavigateTab ? (
          <button
            type="button"
            onClick={() => onNavigateTab("settings")}
            className="mt-4 rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700"
          >
            Go to Store Configuration
          </button>
        ) : null}
      </div>
    );
  }

  const activeEventDef =
    NOTIFICATION_EVENTS.find((e) => e.id === selectedEventId) || NOTIFICATION_EVENTS[0];
  const activeEventCfg = config.events[selectedEventId] || {};

  return (
    <div className="space-y-6">
      <div className="rounded-[var(--radius-xl)] border border-border bg-surface p-5 shadow-[var(--shadow-card)]">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-base font-semibold text-ink">Storefront Notification Management</h2>
          <Badge tone="neutral">Simulated Channel Adapters</Badge>
        </div>
        <p className="mt-1 text-xs text-ink-muted">
          Configure Email, SMS, and WhatsApp templates for all 9 storefront lifecycle events, retry limits, and delivery logs. External messages are simulated unless a provider is configured.
        </p>
      </div>

      {error ? (
        <div role="alert" className="rounded-xl border border-danger-200 bg-danger-50 px-4 py-3 text-xs text-danger dark:bg-danger-50/40">
          {error}
        </div>
      ) : null}

      <form onSubmit={handleSave} className="space-y-6">
        {/* Channel Preferences */}
        <section className="rounded-[var(--radius-xl)] border border-border bg-surface p-5 shadow-[var(--shadow-card)]">
          <h3 className="mb-3 text-sm font-semibold text-ink">Channel Preferences &amp; Retry Policy</h3>
          <div className="flex flex-wrap items-center gap-6">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-ink">
              <input
                type="checkbox"
                disabled={!canManage}
                checked={config.preferences.emailEnabled}
                onChange={(e) =>
                  setConfig((p) => ({
                    ...p,
                    preferences: { ...p.preferences, emailEnabled: e.target.checked },
                  }))
                }
                className="h-4 w-4 accent-brand-600"
              />
              <span>Email Channel</span>
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-ink">
              <input
                type="checkbox"
                disabled={!canManage}
                checked={config.preferences.smsEnabled}
                onChange={(e) =>
                  setConfig((p) => ({
                    ...p,
                    preferences: { ...p.preferences, smsEnabled: e.target.checked },
                  }))
                }
                className="h-4 w-4 accent-brand-600"
              />
              <span>SMS Channel</span>
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-ink">
              <input
                type="checkbox"
                disabled={!canManage}
                checked={config.preferences.whatsappEnabled}
                onChange={(e) =>
                  setConfig((p) => ({
                    ...p,
                    preferences: { ...p.preferences, whatsappEnabled: e.target.checked },
                  }))
                }
                className="h-4 w-4 accent-brand-600"
              />
              <span>WhatsApp Channel</span>
            </label>
            <label className="inline-flex items-center gap-2 text-xs text-ink">
              <span>Max Retries:</span>
              <input
                type="number"
                min="0"
                max="5"
                disabled={!canManage}
                value={config.preferences.maxRetries}
                onChange={(e) =>
                  setConfig((p) => ({
                    ...p,
                    preferences: { ...p.preferences, maxRetries: Number(e.target.value || 0) },
                  }))
                }
                className="w-16 rounded-lg border border-border bg-background px-2 py-1 text-xs text-ink"
              />
            </label>
          </div>
        </section>

        {/* Event Template Editor */}
        <section className="grid gap-5 rounded-[var(--radius-xl)] border border-border bg-surface p-5 shadow-[var(--shadow-card)] lg:grid-cols-12">
          <div className="space-y-1.5 lg:col-span-4">
            <p className="mb-2 text-xs font-semibold text-ink-muted">Lifecycle Events</p>
            {NOTIFICATION_EVENTS.map((ev) => {
              const cfg = config.events[ev.id];
              return (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => setSelectedEventId(ev.id)}
                  className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-medium transition ${
                    selectedEventId === ev.id
                      ? "bg-brand-600 text-white"
                      : "bg-background text-ink hover:bg-surface-muted"
                  }`}
                >
                  <span>{ev.label}</span>
                  <span className="text-[10px] opacity-80">
                    {cfg?.isEnabled ? "On" : "Off"}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="space-y-4 lg:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
              <h3 className="text-sm font-semibold text-ink">{activeEventDef.label} Template</h3>
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-ink">
                <input
                  type="checkbox"
                  disabled={!canManage}
                  checked={Boolean(activeEventCfg.isEnabled)}
                  onChange={(e) =>
                    setConfig((p) => ({
                      ...p,
                      events: {
                        ...p.events,
                        [selectedEventId]: { ...activeEventCfg, isEnabled: e.target.checked },
                      },
                    }))
                  }
                  className="h-4 w-4 accent-brand-600"
                />
                <span>Event Enabled</span>
              </label>
            </div>

            <div className="flex flex-wrap gap-4">
              {NOTIFICATION_CHANNELS.map((ch) => (
                <label key={ch.id} className="inline-flex cursor-pointer items-center gap-2 text-xs text-ink">
                  <input
                    type="checkbox"
                    disabled={!canManage}
                    checked={Boolean(activeEventCfg.channels?.[ch.id])}
                    onChange={(e) =>
                      setConfig((p) => ({
                        ...p,
                        events: {
                          ...p.events,
                          [selectedEventId]: {
                            ...activeEventCfg,
                            channels: {
                              ...activeEventCfg.channels,
                              [ch.id]: e.target.checked,
                            },
                          },
                        },
                      }))
                    }
                    className="h-4 w-4 accent-brand-600"
                  />
                  <span>{ch.label}</span>
                </label>
              ))}
            </div>

            <label className="block">
              <span className="block text-xs font-semibold text-ink-muted">Subject (Email)</span>
              <input
                type="text"
                maxLength={160}
                disabled={!canManage}
                value={activeEventCfg.subject || ""}
                onChange={(e) =>
                  setConfig((p) => ({
                    ...p,
                    events: {
                      ...p.events,
                      [selectedEventId]: { ...activeEventCfg, subject: e.target.value },
                    },
                  }))
                }
                className="mt-1.5 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-ink"
              />
            </label>

            <label className="block">
              <span className="block text-xs font-semibold text-ink-muted">
                Message Template (supports {"{{orderNumber}}"}, {"{{customerName}}"}, {"{{shopName}}"}, {"{{amount}}"}, {"{{status}}"})
              </span>
              <textarea
                rows={4}
                maxLength={1000}
                disabled={!canManage}
                value={activeEventCfg.templateBody || ""}
                onChange={(e) =>
                  setConfig((p) => ({
                    ...p,
                    events: {
                      ...p.events,
                      [selectedEventId]: { ...activeEventCfg, templateBody: e.target.value },
                    },
                  }))
                }
                className="mt-1.5 w-full rounded-xl border border-border bg-background px-3 py-2 font-mono text-xs text-ink"
              />
            </label>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() =>
                  handleTestOrRetry({
                    eventId: selectedEventId,
                    channel: "EMAIL",
                    recipient: "customer@example.com",
                  })
                }
                className="rounded-xl border border-border bg-background px-3.5 py-2 text-xs font-semibold text-ink hover:bg-surface-muted"
              >
                Simulate Test Dispatch
              </button>
              {canManage ? (
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-brand-600 px-5 py-2 text-xs font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
                >
                  {saving ? "Saving..." : "Save Notification Settings"}
                </button>
              ) : null}
            </div>
          </div>
        </section>
      </form>

      {/* Delivery Status & Retry Log */}
      <section className="space-y-3 rounded-[var(--radius-xl)] border border-border bg-surface p-5 shadow-[var(--shadow-card)]">
        <h3 className="text-sm font-semibold text-ink">Delivery Status &amp; Retry Log</h3>
        {logs.length === 0 ? (
          <p className="text-xs text-ink-muted">
            No notification dispatches recorded yet. Use &quot;Simulate Test Dispatch&quot; above to test a template.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-border text-left text-xs">
              <thead className="text-ink-muted">
                <tr>
                  <th scope="col" className="py-2 pr-3 font-semibold">Event &amp; Channel</th>
                  <th scope="col" className="py-2 px-3 font-semibold">Recipient</th>
                  <th scope="col" className="py-2 px-3 font-semibold">Status</th>
                  <th scope="col" className="py-2 px-3 font-semibold">Retries</th>
                  <th scope="col" className="py-2 pl-3 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {logs.map((log) => (
                  <tr key={log.id}>
                    <td className="py-2 pr-3">
                      <div className="font-semibold text-ink">{log.eventId}</div>
                      <div className="text-[11px] text-ink-muted">{log.channel}</div>
                    </td>
                    <td className="py-2 px-3 text-ink-muted">{log.recipient}</td>
                    <td className="py-2 px-3">
                      <Badge tone={log.status === "FAILED" ? "danger" : "brand"}>
                        {log.status}
                      </Badge>
                    </td>
                    <td className="py-2 px-3 text-ink">{log.retryCount || 0}</td>
                    <td className="py-2 pl-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleTestOrRetry({ retryLogId: log.id })}
                        className="rounded-lg border border-border px-2.5 py-1 text-[11px] font-semibold text-ink hover:bg-surface-muted"
                      >
                        Retry
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
