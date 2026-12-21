"use client";

import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { ErrorState } from "@/components/ui/EmptyState";
import { CardSkeleton, TableSkeleton } from "@/components/ui/LoadingState";
import { useFlash } from "@/components/providers/FlashNotificationProvider";
import {
  Activity,
  AlertTriangle,
  Bell,
  CheckCircle2,
  FileText,
  MessageSquare,
  RefreshCw,
  RotateCcw,
  Save,
  Send,
  Settings2,
  ShieldAlert,
  Smartphone,
} from "lucide-react";

const STATUS_TONE = {
  SENT: "info",
  DELIVERED: "success",
  READ: "success",
  FAILED: "danger",
  RETRYING: "warning",
  CONFIG_REQUIRED: "warning",
  OPTED_OUT: "neutral",
  SKIPPED_DISABLED: "neutral",
  PLAN_RESTRICTED: "danger",
  APPROVED: "success",
  PENDING: "warning",
  REJECTED: "danger",
  PAUSED: "warning",
  NOT_SUBMITTED: "neutral",
  HEALTHY: "success",
  CONFIGURED: "success",
  DEGRADED: "warning",
  UNREACHABLE: "danger",
};

const SUB_TABS = [
  { id: "OVERVIEW", label: "Overview & Analytics", icon: Activity },
  { id: "EVENTS", label: "Events & Channels", icon: Bell },
  { id: "CONFIG", label: "Provider Config", icon: Settings2 },
  { id: "TEMPLATES", label: "Templates", icon: FileText },
  { id: "LOGS", label: "Delivery History", icon: MessageSquare },
  { id: "ACTIONS", label: "Quick Dispatch", icon: Send },
];

export default function MessagingEngineTab() {
  const flash = useFlash();
  const [subTab, setSubTab] = useState("OVERVIEW");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [data, setData] = useState(null);

  const [configDraft, setConfigDraft] = useState(null);
  const [secretDraft, setSecretDraft] = useState({
    waAccessToken: "",
    waAppSecret: "",
    waVerifyToken: "",
    smsApiKey: "",
  });

  const [templateForm, setTemplateForm] = useState({
    channel: "WHATSAPP",
    eventKey: "ORDER_CONFIRMATION",
    name: "",
    metaTemplateName: "",
    language: "en_US",
    category: "UTILITY",
    dltTemplateId: "",
    bodyText: "",
  });
  const [savingTemplate, setSavingTemplate] = useState(false);
  const [syncingMeta, setSyncingMeta] = useState(false);

  const [logFilters, setLogFilters] = useState({
    channel: "ALL",
    status: "ALL",
    eventKey: "ALL",
    q: "",
  });
  const [logs, setLogs] = useState([]);
  const [retryingId, setRetryingId] = useState(null);

  const [quickDispatch, setQuickDispatch] = useState({
    action: "EVENT",
    eventKey: "CREDIT_PAYMENT_REMINDER",
    recipientPhone: "",
    recipientName: "",
    customerId: "",
    dueAmount: "",
    dueDate: "",
    note: "",
    invoiceUrl: "",
    invoiceNumber: "",
    orderNumber: "",
    amount: "",
  });
  const [dispatching, setDispatching] = useState(false);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/v1/notifications/messaging", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        throw new Error(json?.error?.message || "Failed to load WhatsApp & SMS Engine.");
      }
      setData(json.data);
      setConfigDraft(json.data.config);
      setLogs(json.data.logs || []);
    } catch (err) {
      setError(err.message || "Unable to load messaging engine.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const loadFilteredLogs = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (logFilters.channel !== "ALL") params.set("channel", logFilters.channel);
      if (logFilters.status !== "ALL") params.set("status", logFilters.status);
      if (logFilters.eventKey !== "ALL") params.set("eventKey", logFilters.eventKey);
      if (logFilters.q.trim()) params.set("q", logFilters.q.trim());
      const res = await fetch(`/api/v1/notifications/messaging/logs?${params.toString()}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (res.ok && json?.success) setLogs(json.data.logs || []);
    } catch {
      // keep existing logs on transient error
    }
  }, [logFilters]);

  useEffect(() => {
    if (subTab === "LOGS") loadFilteredLogs();
  }, [subTab, loadFilteredLogs]);

  async function handleSaveConfig(e) {
    if (e?.preventDefault) e.preventDefault();
    if (!configDraft) return;
    setSaving(true);
    try {
      const payload = {
        ...configDraft,
        whatsapp: {
          ...configDraft.whatsapp,
          ...(secretDraft.waAccessToken ? { accessToken: secretDraft.waAccessToken } : {}),
          ...(secretDraft.waAppSecret ? { appSecret: secretDraft.waAppSecret } : {}),
          ...(secretDraft.waVerifyToken ? { webhookVerifyToken: secretDraft.waVerifyToken } : {}),
        },
        sms: {
          ...configDraft.sms,
          ...(secretDraft.smsApiKey ? { apiKey: secretDraft.smsApiKey } : {}),
        },
      };
      const res = await fetch("/api/v1/notifications/messaging", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        throw new Error(json?.error?.message || "Failed to save configuration.");
      }
      setSecretDraft({ waAccessToken: "", waAppSecret: "", waVerifyToken: "", smsApiKey: "" });
      flash.success("WhatsApp & SMS configuration saved.");
      await loadOverview();
    } catch (err) {
      flash.error(err.message || "Unable to save configuration.");
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveTemplate(e) {
    e.preventDefault();
    setSavingTemplate(true);
    try {
      const res = await fetch("/api/v1/notifications/messaging/templates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(templateForm),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        throw new Error(json?.error?.message || "Failed to save template.");
      }
      flash.success("Messaging template saved.");
      await loadOverview();
    } catch (err) {
      flash.error(err.message || "Unable to save template.");
    } finally {
      setSavingTemplate(false);
    }
  }

  async function handleSyncMeta() {
    setSyncingMeta(true);
    try {
      const res = await fetch("/api/v1/notifications/messaging/templates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "SYNC_META" }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        throw new Error(json?.error?.message || "Meta template sync failed.");
      }
      flash.success(`Synced ${json.data.syncedCount} template(s) from Meta.`);
      await loadOverview();
    } catch (err) {
      flash.error(err.message || "Unable to sync Meta templates.");
    } finally {
      setSyncingMeta(false);
    }
  }

  async function handleRetry(dispatchId) {
    setRetryingId(dispatchId);
    try {
      const res = await fetch(`/api/v1/notifications/messaging/logs/${dispatchId}/retry`, {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        throw new Error(json?.error?.message || "Retry failed.");
      }
      flash.info(`Retry finished with status: ${json.data.status}`);
      await loadFilteredLogs();
      await loadOverview();
    } catch (err) {
      flash.error(err.message || "Retry failed.");
    } finally {
      setRetryingId(null);
    }
  }

  async function handleQuickAction(payload) {
    setDispatching(true);
    try {
      const res = await fetch("/api/v1/notifications/messaging/dispatch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        throw new Error(json?.error?.message || "Dispatch request failed.");
      }
      const firstStatus = json.data?.results?.[0]?.status;
      if (firstStatus === "CONFIG_REQUIRED") {
        flash.error("Provider credentials are not configured yet (recorded as CONFIG_REQUIRED).");
      } else if (firstStatus === "OPTED_OUT") {
        flash.error("Blocked: customer consent/opt-out preference prevented dispatch.");
      } else if (firstStatus === "PLAN_RESTRICTED") {
        flash.error("Blocked: your subscription plan does not include this channel.");
      } else {
        flash.success("Notification dispatch processed. Check Delivery History for live status.");
      }
      await loadOverview();
    } catch (err) {
      flash.error(err.message || "Unable to execute dispatch.");
    } finally {
      setDispatching(false);
    }
  }

  if (loading && !data) {
    return (
      <div className="space-y-4">
        <CardSkeleton count={4} />
        <TableSkeleton rows={4} columns={4} />
      </div>
    );
  }

  if (error && !data) {
    return <ErrorState title="Messaging Engine Unavailable" message={error} onRetry={loadOverview} />;
  }

  const stats = data?.stats || {};
  const status = data?.status || {};
  const entitlements = data?.entitlements || {};
  const canManage = Boolean(data?.permissions?.canManage);
  const allTemplates = [...(data?.templates || []), ...(data?.templateDefaults || [])];

  return (
    <div className="space-y-5">
      {/* Honest configuration & plan status banners */}
      {(!status.whatsappConfigured || !status.smsConfigured) && (
        <div className="flex flex-wrap items-start gap-3 rounded-2xl border border-warning/30 bg-warning-50/70 p-4 text-xs text-ink">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" />
          <div className="space-y-1">
            <div className="font-semibold">Provider Configuration Required</div>
            <p className="text-ink-muted">
              {!status.whatsappConfigured ? "WhatsApp Cloud API credentials are missing or disabled. " : ""}
              {!status.smsConfigured ? "SMS provider credentials are missing or disabled. " : ""}
              No fake delivery statuses are ever generated — messages record as <code className="font-mono">CONFIG_REQUIRED</code> until live credentials are configured.
            </p>
          </div>
        </div>
      )}

      {(!entitlements.WHATSAPP?.allowed || !entitlements.SMS?.allowed) && (
        <div className="flex flex-wrap items-start gap-3 rounded-2xl border border-danger/30 bg-danger-50/70 p-4 text-xs text-ink">
          <ShieldAlert className="mt-0.5 size-4 shrink-0 text-danger" />
          <div>
            <span className="font-semibold">Subscription Permission Notice: </span>
            {!entitlements.WHATSAPP?.allowed && (
              <span>WhatsApp notifications are not enabled on your {entitlements.WHATSAPP?.planCode} plan. </span>
            )}
            {!entitlements.SMS?.allowed && (
              <span>SMS notifications are not enabled on your {entitlements.SMS?.planCode} plan.</span>
            )}
          </div>
        </div>
      )}

      {/* Sub-navigation */}
      <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-border bg-surface p-1.5">
        {SUB_TABS.map((t) => {
          const Icon = t.icon;
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                active
                  ? "bg-brand-600 text-white shadow-sm"
                  : "text-ink-muted hover:bg-surface-subtle hover:text-ink"
              }`}
            >
              <Icon className="size-3.5" />
              {t.label}
            </button>
          );
        })}
        <button
          type="button"
          onClick={loadOverview}
          className="ml-auto inline-flex items-center gap-1 rounded-xl border border-border px-3 py-1.5 text-xs font-semibold text-ink-muted hover:bg-surface-subtle"
        >
          <RefreshCw className="size-3.5" /> Refresh
        </button>
      </div>

      {/* OVERVIEW */}
      {subTab === "OVERVIEW" && (
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard label="Total Dispatches" value={stats.total ?? 0} sub={`${stats.whatsappCount ?? 0} WA • ${stats.smsCount ?? 0} SMS`} />
            <KpiCard label="Sent / Delivered / Read" value={(stats.sent ?? 0) + (stats.delivered ?? 0) + (stats.read ?? 0)} sub={`${stats.deliveryRatePercent ?? 0}% delivery rate`} tone="success" />
            <KpiCard label="Failed / Retrying" value={(stats.failed ?? 0) + (stats.retrying ?? 0)} sub={`${stats.retrying ?? 0} queued for retry`} tone="danger" />
            <KpiCard label="Config Required / Blocked" value={(stats.configRequired ?? 0) + (stats.optedOut ?? 0) + (stats.planRestricted ?? 0)} sub={`${stats.optedOut ?? 0} opted out • ${stats.configRequired ?? 0} unconfigured`} tone="warning" />
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-border bg-surface p-5 shadow-card">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 font-semibold text-ink">
                  <MessageSquare className="size-4 text-brand-600" /> WhatsApp Business Cloud API
                </div>
                <Badge tone={STATUS_TONE[data?.providerHealth?.whatsapp?.status] || "neutral"}>
                  {data?.providerHealth?.whatsapp?.status || "CONFIG_REQUIRED"}
                </Badge>
              </div>
              <p className="mt-2 text-xs text-ink-muted">
                Source: <strong>{status.whatsappSource || "GLOBAL"}</strong> • Plan Access:{" "}
                <strong>{entitlements.WHATSAPP?.allowed ? "ENABLED" : "RESTRICTED"}</strong>
              </p>
              {data?.providerHealth?.whatsapp?.verifiedName && (
                <p className="mt-1 text-xs text-success flex items-center gap-1">
                  <CheckCircle2 className="size-3.5" /> {data.providerHealth.whatsapp.verifiedName} ({data.providerHealth.whatsapp.displayPhoneNumber})
                </p>
              )}
              {data?.providerHealth?.whatsapp?.message && (
                <p className="mt-1 text-xs text-ink-muted">{data.providerHealth.whatsapp.message}</p>
              )}
            </div>

            <div className="rounded-2xl border border-border bg-surface p-5 shadow-card">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 font-semibold text-ink">
                  <Smartphone className="size-4 text-brand-600" /> SMS Notification Gateway
                </div>
                <Badge tone={STATUS_TONE[data?.providerHealth?.sms?.status] || "neutral"}>
                  {data?.providerHealth?.sms?.status || "CONFIG_REQUIRED"}
                </Badge>
              </div>
              <p className="mt-2 text-xs text-ink-muted">
                Provider: <strong>{data?.providerHealth?.sms?.provider || "NONE"}</strong> • Source:{" "}
                <strong>{status.smsSource || "GLOBAL"}</strong> • Plan Access:{" "}
                <strong>{entitlements.SMS?.allowed ? "ENABLED" : "RESTRICTED"}</strong>
              </p>
              <p className="mt-1 text-xs text-ink-muted">{data?.providerHealth?.sms?.message}</p>
            </div>
          </div>
        </div>
      )}

      {/* EVENTS & CHANNELS MATRIX */}
      {subTab === "EVENTS" && configDraft && (
        <div className="rounded-2xl border border-border bg-surface p-5 shadow-card space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-ink">Notification Event Controls</h3>
              <p className="text-xs text-ink-muted">Enable or disable individual business and customer notification events and choose channels.</p>
            </div>
            {canManage && (
              <button
                type="button"
                disabled={saving}
                onClick={handleSaveConfig}
                className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
              >
                <Save className="size-3.5" /> {saving ? "Saving..." : "Save Event Rules"}
              </button>
            )}
          </div>
          <div className="divide-y divide-border overflow-x-auto">
            {(data?.events || []).map((ev) => {
              const evCfg = configDraft.events?.[ev.key] || {
                isEnabled: ev.defaultEnabled,
                channels: ev.defaultChannels,
              };
              const updateEv = (patch) =>
                setConfigDraft((prev) => ({
                  ...prev,
                  events: {
                    ...prev.events,
                    [ev.key]: {
                      ...evCfg,
                      ...patch,
                      channels: { ...evCfg.channels, ...(patch.channels || {}) },
                    },
                  },
                }));
              return (
                <div key={ev.key} className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs">
                  <div className="min-w-[240px] flex-1">
                    <div className="flex items-center gap-2 font-semibold text-ink">
                      {ev.label}
                      <Badge tone={ev.audience === "CUSTOMER" ? "info" : "neutral"}>{ev.audience}</Badge>
                      {ev.requiresMarketingConsent && <Badge tone="warning">CONSENT REQUIRED</Badge>}
                    </div>
                    <p className="mt-0.5 text-ink-muted">{ev.description}</p>
                  </div>
                  <div className="flex items-center gap-4">
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        disabled={!canManage}
                        checked={Boolean(evCfg.isEnabled)}
                        onChange={(e) => updateEv({ isEnabled: e.target.checked })}
                      />
                      Enabled
                    </label>
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        disabled={!canManage}
                        checked={Boolean(evCfg.channels?.WHATSAPP)}
                        onChange={(e) => updateEv({ channels: { WHATSAPP: e.target.checked } })}
                      />
                      WhatsApp
                    </label>
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        disabled={!canManage}
                        checked={Boolean(evCfg.channels?.SMS)}
                        onChange={(e) => updateEv({ channels: { SMS: e.target.checked } })}
                      />
                      SMS
                    </label>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* PROVIDER CONFIGURATION */}
      {subTab === "CONFIG" && configDraft && (
        <form onSubmit={handleSaveConfig} className="space-y-5">
          <div className="rounded-2xl border border-border bg-surface p-5 shadow-card space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-ink">WhatsApp Business Cloud API</h3>
              <label className="inline-flex items-center gap-2 text-xs font-medium">
                <input
                  type="checkbox"
                  disabled={!canManage}
                  checked={Boolean(configDraft.whatsapp?.enabled)}
                  onChange={(e) =>
                    setConfigDraft((p) => ({ ...p, whatsapp: { ...p.whatsapp, enabled: e.target.checked } }))
                  }
                />
                Enable WhatsApp
              </label>
            </div>
            <label className="inline-flex items-center gap-2 text-xs text-ink-muted">
              <input
                type="checkbox"
                disabled={!canManage}
                checked={Boolean(configDraft.whatsapp?.useGlobalCredentials)}
                onChange={(e) =>
                  setConfigDraft((p) => ({
                    ...p,
                    whatsapp: { ...p.whatsapp, useGlobalCredentials: e.target.checked },
                  }))
                }
              />
              Use platform global WhatsApp credentials (managed by Super Admin)
            </label>
            {!configDraft.whatsapp?.useGlobalCredentials && (
              <div className="grid gap-3 sm:grid-cols-2 text-xs">
                <input
                  placeholder="Phone Number ID"
                  value={configDraft.whatsapp?.phoneNumberId || ""}
                  onChange={(e) => setConfigDraft((p) => ({ ...p, whatsapp: { ...p.whatsapp, phoneNumberId: e.target.value } }))}
                  className="rounded-xl border border-border bg-porcelain px-3 py-2"
                />
                <input
                  placeholder="WhatsApp Business Account (WABA) ID"
                  value={configDraft.whatsapp?.wabaId || ""}
                  onChange={(e) => setConfigDraft((p) => ({ ...p, whatsapp: { ...p.whatsapp, wabaId: e.target.value } }))}
                  className="rounded-xl border border-border bg-porcelain px-3 py-2"
                />
                <input
                  type="password"
                  placeholder={configDraft.whatsapp?.hasAccessToken ? `Access Token saved (${configDraft.whatsapp.accessTokenMasked})` : "Permanent Access Token"}
                  value={secretDraft.waAccessToken}
                  onChange={(e) => setSecretDraft((p) => ({ ...p, waAccessToken: e.target.value }))}
                  className="rounded-xl border border-border bg-porcelain px-3 py-2"
                />
                <input
                  type="password"
                  placeholder={configDraft.whatsapp?.hasAppSecret ? `App Secret saved (${configDraft.whatsapp.appSecretMasked})` : "Meta App Secret (webhook HMAC)"}
                  value={secretDraft.waAppSecret}
                  onChange={(e) => setSecretDraft((p) => ({ ...p, waAppSecret: e.target.value }))}
                  className="rounded-xl border border-border bg-porcelain px-3 py-2"
                />
                <input
                  type="password"
                  placeholder={configDraft.whatsapp?.hasWebhookVerifyToken ? `Verify Token saved (${configDraft.whatsapp.webhookVerifyTokenMasked})` : "Webhook Verify Token"}
                  value={secretDraft.waVerifyToken}
                  onChange={(e) => setSecretDraft((p) => ({ ...p, waVerifyToken: e.target.value }))}
                  className="rounded-xl border border-border bg-porcelain px-3 py-2"
                />
                <input
                  placeholder="Graph API Version (e.g. v21.0)"
                  value={configDraft.whatsapp?.apiVersion || "v21.0"}
                  onChange={(e) => setConfigDraft((p) => ({ ...p, whatsapp: { ...p.whatsapp, apiVersion: e.target.value } }))}
                  className="rounded-xl border border-border bg-porcelain px-3 py-2"
                />
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-border bg-surface p-5 shadow-card space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-ink">SMS Provider Configuration</h3>
              <label className="inline-flex items-center gap-2 text-xs font-medium">
                <input
                  type="checkbox"
                  disabled={!canManage}
                  checked={Boolean(configDraft.sms?.enabled)}
                  onChange={(e) =>
                    setConfigDraft((p) => ({ ...p, sms: { ...p.sms, enabled: e.target.checked } }))
                  }
                />
                Enable SMS
              </label>
            </div>
            <label className="inline-flex items-center gap-2 text-xs text-ink-muted">
              <input
                type="checkbox"
                disabled={!canManage}
                checked={Boolean(configDraft.sms?.useGlobalCredentials)}
                onChange={(e) =>
                  setConfigDraft((p) => ({ ...p, sms: { ...p.sms, useGlobalCredentials: e.target.checked } }))
                }
              />
              Use platform global SMS provider credentials
            </label>
            {!configDraft.sms?.useGlobalCredentials && (
              <div className="grid gap-3 sm:grid-cols-2 text-xs">
                <select
                  value={configDraft.sms?.provider || "NONE"}
                  onChange={(e) => setConfigDraft((p) => ({ ...p, sms: { ...p.sms, provider: e.target.value } }))}
                  className="rounded-xl border border-border bg-porcelain px-3 py-2"
                >
                  <option value="NONE">Select SMS Provider</option>
                  <option value="TWILIO">Twilio REST API</option>
                  <option value="MSG91">MSG91 (India DLT)</option>
                  <option value="GENERIC_HTTP">Generic HTTPS Gateway</option>
                </select>
                <input
                  placeholder="Sender ID / From Number"
                  value={configDraft.sms?.senderId || configDraft.sms?.fromNumber || ""}
                  onChange={(e) =>
                    setConfigDraft((p) => ({
                      ...p,
                      sms: { ...p.sms, senderId: e.target.value, fromNumber: e.target.value },
                    }))
                  }
                  className="rounded-xl border border-border bg-porcelain px-3 py-2"
                />
                <input
                  placeholder="Account SID (Twilio) / Optional"
                  value={configDraft.sms?.accountSid || ""}
                  onChange={(e) => setConfigDraft((p) => ({ ...p, sms: { ...p.sms, accountSid: e.target.value } }))}
                  className="rounded-xl border border-border bg-porcelain px-3 py-2"
                />
                <input
                  type="password"
                  placeholder={configDraft.sms?.hasApiKey ? `API Key saved (${configDraft.sms.apiKeyMasked})` : "SMS API Key / Auth Token"}
                  value={secretDraft.smsApiKey}
                  onChange={(e) => setSecretDraft((p) => ({ ...p, smsApiKey: e.target.value }))}
                  className="rounded-xl border border-border bg-porcelain px-3 py-2"
                />
                {configDraft.sms?.provider === "GENERIC_HTTP" && (
                  <input
                    placeholder="HTTPS Gateway Endpoint URL"
                    value={configDraft.sms?.apiUrl || ""}
                    onChange={(e) => setConfigDraft((p) => ({ ...p, sms: { ...p.sms, apiUrl: e.target.value } }))}
                    className="sm:col-span-2 rounded-xl border border-border bg-porcelain px-3 py-2"
                  />
                )}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-border bg-surface p-5 shadow-card space-y-3 text-xs">
            <h3 className="text-sm font-semibold text-ink">Alerts, Daily Summary & Retry Settings</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                placeholder="Low-stock & employee alert phones (comma-separated E.164)"
                value={(configDraft.preferences?.alertPhones || []).join(", ")}
                onChange={(e) =>
                  setConfigDraft((p) => ({
                    ...p,
                    preferences: {
                      ...p.preferences,
                      alertPhones: e.target.value.split(",").map((s) => s.trim()).filter(Boolean),
                    },
                  }))
                }
                className="rounded-xl border border-border bg-porcelain px-3 py-2"
              />
              <input
                placeholder="Daily sales summary phones (comma-separated E.164)"
                value={(configDraft.preferences?.dailySummaryPhones || []).join(", ")}
                onChange={(e) =>
                  setConfigDraft((p) => ({
                    ...p,
                    preferences: {
                      ...p.preferences,
                      dailySummaryPhones: e.target.value.split(",").map((s) => s.trim()).filter(Boolean),
                    },
                  }))
                }
                className="rounded-xl border border-border bg-porcelain px-3 py-2"
              />
              <input
                type="number"
                min="0"
                max="5"
                placeholder="Max Retries"
                value={configDraft.preferences?.maxRetries ?? 3}
                onChange={(e) =>
                  setConfigDraft((p) => ({
                    ...p,
                    preferences: { ...p.preferences, maxRetries: Number(e.target.value) },
                  }))
                }
                className="rounded-xl border border-border bg-porcelain px-3 py-2"
              />
              <input
                type="number"
                min="1"
                max="72"
                placeholder="Reservation Expiry Lead Hours"
                value={configDraft.preferences?.reservationExpiryLeadHours ?? 6}
                onChange={(e) =>
                  setConfigDraft((p) => ({
                    ...p,
                    preferences: { ...p.preferences, reservationExpiryLeadHours: Number(e.target.value) },
                  }))
                }
                className="rounded-xl border border-border bg-porcelain px-3 py-2"
              />
            </div>
            {canManage && (
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
              >
                <Save className="size-3.5" /> {saving ? "Saving..." : "Save Configuration"}
              </button>
            )}
          </div>
        </form>
      )}

      {/* TEMPLATES */}
      {subTab === "TEMPLATES" && (
        <div className="space-y-5">
          {canManage && (
            <form onSubmit={handleSaveTemplate} className="rounded-2xl border border-border bg-surface p-5 shadow-card space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-ink">Create / Edit Template</h3>
                <button
                  type="button"
                  disabled={syncingMeta}
                  onClick={handleSyncMeta}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-border px-3 py-1.5 font-semibold hover:bg-surface-subtle disabled:opacity-60"
                >
                  <RefreshCw className={`size-3.5 ${syncingMeta ? "animate-spin" : ""}`} /> Sync Meta Approval Status
                </button>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <select
                  value={templateForm.channel}
                  onChange={(e) => setTemplateForm((p) => ({ ...p, channel: e.target.value }))}
                  className="rounded-xl border border-border bg-porcelain px-3 py-2"
                >
                  <option value="WHATSAPP">WhatsApp</option>
                  <option value="SMS">SMS</option>
                </select>
                <select
                  value={templateForm.eventKey}
                  onChange={(e) => setTemplateForm((p) => ({ ...p, eventKey: e.target.value }))}
                  className="rounded-xl border border-border bg-porcelain px-3 py-2"
                >
                  {(data?.events || []).map((ev) => (
                    <option key={ev.key} value={ev.key}>{ev.label}</option>
                  ))}
                </select>
                <select
                  value={templateForm.category}
                  onChange={(e) => setTemplateForm((p) => ({ ...p, category: e.target.value }))}
                  className="rounded-xl border border-border bg-porcelain px-3 py-2"
                >
                  <option value="UTILITY">UTILITY</option>
                  <option value="MARKETING">MARKETING</option>
                  <option value="AUTHENTICATION">AUTHENTICATION</option>
                </select>
                <input
                  placeholder="Template Display Name"
                  value={templateForm.name}
                  onChange={(e) => setTemplateForm((p) => ({ ...p, name: e.target.value }))}
                  className="rounded-xl border border-border bg-porcelain px-3 py-2"
                />
                <input
                  placeholder="Meta Template Name (snake_case)"
                  value={templateForm.metaTemplateName}
                  onChange={(e) => setTemplateForm((p) => ({ ...p, metaTemplateName: e.target.value }))}
                  className="rounded-xl border border-border bg-porcelain px-3 py-2"
                />
                <input
                  placeholder="Language / DLT Template ID"
                  value={templateForm.channel === "SMS" ? templateForm.dltTemplateId : templateForm.language}
                  onChange={(e) =>
                    setTemplateForm((p) =>
                      templateForm.channel === "SMS"
                        ? { ...p, dltTemplateId: e.target.value }
                        : { ...p, language: e.target.value }
                    )
                  }
                  className="rounded-xl border border-border bg-porcelain px-3 py-2"
                />
              </div>
              <textarea
                rows={3}
                required
                placeholder="Template body using {{customerName}}, {{orderNumber}}, {{amount}}, {{businessName}}..."
                value={templateForm.bodyText}
                onChange={(e) => setTemplateForm((p) => ({ ...p, bodyText: e.target.value }))}
                className="w-full rounded-xl border border-border bg-porcelain px-3 py-2"
              />
              <button
                type="submit"
                disabled={savingTemplate}
                className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
              >
                <Save className="size-3.5" /> {savingTemplate ? "Saving..." : "Save Template"}
              </button>
            </form>
          )}

          <div className="overflow-x-auto rounded-2xl border border-border bg-surface shadow-card">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-surface-subtle text-ink-muted">
                <tr>
                  <th className="px-4 py-3">Template</th>
                  <th className="px-4 py-3">Channel</th>
                  <th className="px-4 py-3">Event</th>
                  <th className="px-4 py-3">Approval</th>
                  <th className="px-4 py-3">Scope</th>
                  <th className="px-4 py-3">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {allTemplates.map((t, idx) => (
                  <tr key={t.id || `${t.templateKey}-${idx}`}>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-ink">{t.name}</div>
                      <div className="font-mono text-[11px] text-ink-muted">{t.metaTemplateName || t.templateKey}</div>
                    </td>
                    <td className="px-4 py-3"><Badge tone="info">{t.channel}</Badge></td>
                    <td className="px-4 py-3 text-ink-muted">{t.eventKey}</td>
                    <td className="px-4 py-3">
                      <Badge tone={STATUS_TONE[t.approvalStatus] || "neutral"}>{t.approvalStatus}</Badge>
                    </td>
                    <td className="px-4 py-3 text-ink-muted">{t.scope}</td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() =>
                          setTemplateForm({
                            channel: t.channel,
                            eventKey: t.eventKey || "ORDER_CONFIRMATION",
                            name: t.name,
                            metaTemplateName: t.metaTemplateName || "",
                            language: t.language || "en_US",
                            category: t.category || "UTILITY",
                            dltTemplateId: t.dltTemplateId || "",
                            bodyText: t.bodyText || "",
                          })
                        }
                        className="rounded-lg border border-border px-2.5 py-1 font-semibold hover:bg-surface-subtle"
                      >
                        Edit
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* DELIVERY HISTORY */}
      {subTab === "LOGS" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-border bg-surface p-3 text-xs">
            <input
              placeholder="Search recipient, event, message ID..."
              value={logFilters.q}
              onChange={(e) => setLogFilters((p) => ({ ...p, q: e.target.value }))}
              className="min-w-[200px] flex-1 rounded-xl border border-border bg-porcelain px-3 py-2"
            />
            <select
              value={logFilters.channel}
              onChange={(e) => setLogFilters((p) => ({ ...p, channel: e.target.value }))}
              className="rounded-xl border border-border bg-porcelain px-3 py-2"
            >
              <option value="ALL">All Channels</option>
              <option value="WHATSAPP">WhatsApp</option>
              <option value="SMS">SMS</option>
            </select>
            <select
              value={logFilters.status}
              onChange={(e) => setLogFilters((p) => ({ ...p, status: e.target.value }))}
              className="rounded-xl border border-border bg-porcelain px-3 py-2"
            >
              <option value="ALL">All Statuses</option>
              <option value="SENT">SENT</option>
              <option value="DELIVERED">DELIVERED</option>
              <option value="READ">READ</option>
              <option value="FAILED">FAILED</option>
              <option value="RETRYING">RETRYING</option>
              <option value="CONFIG_REQUIRED">CONFIG_REQUIRED</option>
              <option value="OPTED_OUT">OPTED_OUT</option>
              <option value="PLAN_RESTRICTED">PLAN_RESTRICTED</option>
            </select>
            <button
              type="button"
              disabled={dispatching}
              onClick={() => handleQuickAction({ action: "PROCESS_RETRY_QUEUE" })}
              className="inline-flex items-center gap-1 rounded-xl border border-border px-3 py-2 font-semibold hover:bg-surface-subtle"
            >
              <RotateCcw className="size-3.5" /> Process Retry Queue
            </button>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-border bg-surface shadow-card">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-surface-subtle text-ink-muted">
                <tr>
                  <th className="px-4 py-3">Time</th>
                  <th className="px-4 py-3">Channel</th>
                  <th className="px-4 py-3">Event</th>
                  <th className="px-4 py-3">Recipient</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Attempts</th>
                  <th className="px-4 py-3">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {logs.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-ink-muted">
                      No WhatsApp or SMS delivery records yet.
                    </td>
                  </tr>
                ) : (
                  logs.map((l) => (
                    <tr key={l.id}>
                      <td className="px-4 py-3 text-ink-muted whitespace-nowrap">
                        {new Date(l.createdAt).toLocaleString()}
                      </td>
                      <td className="px-4 py-3"><Badge tone="info">{l.channel}</Badge></td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-ink">{l.eventKey}</div>
                        {l.errorMessage && (
                          <div className="text-[11px] text-danger max-w-[240px] truncate">{l.errorMessage}</div>
                        )}
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px]">{l.recipientMasked || "-"}</td>
                      <td className="px-4 py-3">
                        <Badge tone={STATUS_TONE[l.status] || "neutral"}>{l.status}</Badge>
                      </td>
                      <td className="px-4 py-3 text-ink-muted">{l.attempts}/{l.maxRetries}</td>
                      <td className="px-4 py-3">
                        {["FAILED", "RETRYING", "CONFIG_REQUIRED"].includes(l.status) && (
                          <button
                            type="button"
                            disabled={retryingId === l.id}
                            onClick={() => handleRetry(l.id)}
                            className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1 font-semibold hover:bg-surface-subtle disabled:opacity-50"
                          >
                            <RotateCcw className="size-3" /> {retryingId === l.id ? "..." : "Retry"}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* QUICK DISPATCH */}
      {subTab === "ACTIONS" && (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-border bg-surface p-5 shadow-card space-y-3 text-xs">
            <h3 className="text-sm font-semibold text-ink">Operational Automations</h3>
            <p className="text-ink-muted">Trigger real database-backed summaries and reservation reminders on demand.</p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={dispatching}
                onClick={() => handleQuickAction({ action: "DAILY_SALES_SUMMARY" })}
                className="rounded-xl bg-brand-600 px-4 py-2 font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
              >
                Send Daily Sales Summary
              </button>
              <button
                type="button"
                disabled={dispatching}
                onClick={() => handleQuickAction({ action: "RESERVATION_EXPIRY_REMINDERS" })}
                className="rounded-xl border border-border px-4 py-2 font-semibold hover:bg-surface-subtle disabled:opacity-60"
              >
                Send Reservation Expiry Reminders
              </button>
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleQuickAction({
                action: "EVENT",
                eventKey: quickDispatch.eventKey,
                recipientPhone: quickDispatch.recipientPhone,
                recipientName: quickDispatch.recipientName,
                documentUrl: quickDispatch.eventKey === "INVOICE_PDF" ? quickDispatch.invoiceUrl || null : null,
                variables: {
                  orderNumber: quickDispatch.orderNumber || "INV-001",
                  invoiceNumber: quickDispatch.invoiceNumber || "INV-001",
                  invoiceUrl: quickDispatch.invoiceUrl || "",
                  amount: quickDispatch.amount || "₹0.00",
                  dueAmount: quickDispatch.dueAmount || "₹0.00",
                  dueDate: quickDispatch.dueDate || "Today",
                  note: quickDispatch.note || "",
                },
              });
            }}
            className="rounded-2xl border border-border bg-surface p-5 shadow-card space-y-3 text-xs"
          >
            <h3 className="text-sm font-semibold text-ink">Send Notification / Invoice PDF / Reminder</h3>
            <select
              value={quickDispatch.eventKey}
              onChange={(e) => setQuickDispatch((p) => ({ ...p, eventKey: e.target.value }))}
              className="w-full rounded-xl border border-border bg-porcelain px-3 py-2"
            >
              <option value="INVOICE_PDF">Invoice PDF Sharing</option>
              <option value="CREDIT_PAYMENT_REMINDER">Credit / Khata Payment Reminder</option>
              <option value="PROMOTIONAL">Promotional Offer (Consent Checked)</option>
              <option value="ORDER_CONFIRMATION">Order Confirmation</option>
              <option value="PAYMENT_CONFIRMATION">Payment Confirmation</option>
            </select>
            <div className="grid gap-2 sm:grid-cols-2">
              <input
                required
                placeholder="Recipient Phone (+91...)"
                value={quickDispatch.recipientPhone}
                onChange={(e) => setQuickDispatch((p) => ({ ...p, recipientPhone: e.target.value }))}
                className="rounded-xl border border-border bg-porcelain px-3 py-2"
              />
              <input
                placeholder="Recipient Name"
                value={quickDispatch.recipientName}
                onChange={(e) => setQuickDispatch((p) => ({ ...p, recipientName: e.target.value }))}
                className="rounded-xl border border-border bg-porcelain px-3 py-2"
              />
              <input
                placeholder="Amount / Due Amount"
                value={quickDispatch.eventKey === "CREDIT_PAYMENT_REMINDER" ? quickDispatch.dueAmount : quickDispatch.amount}
                onChange={(e) =>
                  setQuickDispatch((p) =>
                    p.eventKey === "CREDIT_PAYMENT_REMINDER"
                      ? { ...p, dueAmount: e.target.value }
                      : { ...p, amount: e.target.value }
                  )
                }
                className="rounded-xl border border-border bg-porcelain px-3 py-2"
              />
              <input
                placeholder={quickDispatch.eventKey === "INVOICE_PDF" ? "Public PDF URL" : "Note / Reference"}
                value={quickDispatch.eventKey === "INVOICE_PDF" ? quickDispatch.invoiceUrl : quickDispatch.note}
                onChange={(e) =>
                  setQuickDispatch((p) =>
                    p.eventKey === "INVOICE_PDF"
                      ? { ...p, invoiceUrl: e.target.value }
                      : { ...p, note: e.target.value }
                  )
                }
                className="rounded-xl border border-border bg-porcelain px-3 py-2"
              />
            </div>
            <button
              type="submit"
              disabled={dispatching}
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
            >
              <Send className="size-3.5" /> {dispatching ? "Sending..." : "Dispatch Notification"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

function KpiCard({ label, value, sub, tone = "neutral" }) {
  const valueCls =
    tone === "success"
      ? "text-success"
      : tone === "danger"
      ? "text-danger"
      : tone === "warning"
      ? "text-warning"
      : "text-ink";
  return (
    <div className="rounded-2xl border border-border bg-surface p-4 shadow-card">
      <div className="text-[11px] font-medium uppercase tracking-wide text-ink-muted">{label}</div>
      <div className={`mt-1 font-display text-2xl font-bold ${valueCls}`}>{value}</div>
      <div className="mt-0.5 text-xs text-ink-muted">{sub}</div>
    </div>
  );
}
