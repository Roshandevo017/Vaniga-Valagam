"use client";

import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { ErrorState } from "@/components/ui/EmptyState";
import { CardSkeleton, TableSkeleton } from "@/components/ui/LoadingState";
import { useFlash } from "@/components/providers/FlashNotificationProvider";
import { AdminKpiCard, AdminPageFrame, AdminTableShell, formatDateTimeShort } from "@/components/admin/AdminSharedUi";
import { Activity, RefreshCw, RotateCcw, Save, ShieldCheck } from "lucide-react";

const TONE = {
  HEALTHY: "success",
  CONFIGURED: "success",
  CONFIG_REQUIRED: "warning",
  DEGRADED: "warning",
  UNREACHABLE: "danger",
  SENT: "info",
  DELIVERED: "success",
  READ: "success",
  FAILED: "danger",
  RETRYING: "warning",
  APPROVED: "success",
  PENDING: "warning",
  REJECTED: "danger",
  NOT_SUBMITTED: "neutral",
  OPTED_OUT: "neutral",
  PLAN_RESTRICTED: "danger",
};

export function AdminMessagingClient() {
  const flash = useFlash();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [data, setData] = useState(null);
  const [cfg, setCfg] = useState(null);
  const [secrets, setSecrets] = useState({ waAccessToken: "", waAppSecret: "", waVerifyToken: "", smsApiKey: "" });
  const [saving, setSaving] = useState(false);
  const [busyAction, setBusyAction] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/v1/admin/messaging", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json?.success) throw new Error(json?.error?.message || "Failed to load messaging console.");
      setData(json.data);
      setCfg(json.data.globalConfig);
    } catch (err) {
      setError(err.message || "Failed to load messaging console.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function saveGlobalConfig(e) {
    e.preventDefault();
    if (!cfg) return;
    setSaving(true);
    try {
      const payload = {
        ...cfg,
        whatsapp: {
          ...cfg.whatsapp,
          ...(secrets.waAccessToken ? { accessToken: secrets.waAccessToken } : {}),
          ...(secrets.waAppSecret ? { appSecret: secrets.waAppSecret } : {}),
          ...(secrets.waVerifyToken ? { webhookVerifyToken: secrets.waVerifyToken } : {}),
        },
        sms: {
          ...cfg.sms,
          ...(secrets.smsApiKey ? { apiKey: secrets.smsApiKey } : {}),
        },
      };
      const res = await fetch("/api/v1/admin/messaging", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) throw new Error(json?.error?.message || "Failed to save global config.");
      setSecrets({ waAccessToken: "", waAppSecret: "", waVerifyToken: "", smsApiKey: "" });
      flash.success("Global WhatsApp & SMS provider settings saved securely.");
      await load();
    } catch (err) {
      flash.error(err.message || "Save failed.");
    } finally {
      setSaving(false);
    }
  }

  async function runAction(action) {
    setBusyAction(action);
    try {
      const res = await fetch("/api/v1/admin/messaging/actions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) throw new Error(json?.error?.message || `Action ${action} failed.`);
      if (action === "HEALTH_CHECK") {
        flash.info(`Health — WA: ${json.data.whatsapp.status} | SMS: ${json.data.sms.status}`);
      } else if (action === "SYNC_META_TEMPLATES") {
        flash.success(`Synced ${json.data.syncedCount} WhatsApp template(s).`);
      } else if (action === "PROCESS_RETRY_QUEUE") {
        flash.success(`Retry queue processed: ${json.data.succeeded}/${json.data.processed} succeeded.`);
      }
      await load();
    } catch (err) {
      flash.error(err.message || "Action failed.");
    } finally {
      setBusyAction("");
    }
  }

  if (loading && !data) {
    return (
      <AdminPageFrame>
        <CardSkeleton count={4} />
        <TableSkeleton rows={5} columns={5} />
      </AdminPageFrame>
    );
  }

  if (error && !data) {
    return <ErrorState title="Messaging Console Error" message={error} onRetry={load} />;
  }

  const stats = data?.stats || {};
  const tplSummary = data?.templateApprovalSummary || {};

  return (
    <AdminPageFrame>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Badge tone={TONE[data?.providerHealth?.whatsapp?.status] || "neutral"}>
            WhatsApp: {data?.providerHealth?.whatsapp?.status || "CONFIG_REQUIRED"}
          </Badge>
          <Badge tone={TONE[data?.providerHealth?.sms?.status] || "neutral"}>
            SMS: {data?.providerHealth?.sms?.status || "CONFIG_REQUIRED"}
          </Badge>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busyAction === "HEALTH_CHECK"}
            onClick={() => runAction("HEALTH_CHECK")}
            className="inline-flex items-center gap-1 rounded-control border border-border px-3 py-1.5 text-xs font-semibold hover:bg-surface-subtle"
          >
            <Activity className="size-3.5" /> Health Check
          </button>
          <button
            type="button"
            disabled={busyAction === "SYNC_META_TEMPLATES"}
            onClick={() => runAction("SYNC_META_TEMPLATES")}
            className="inline-flex items-center gap-1 rounded-control border border-border px-3 py-1.5 text-xs font-semibold hover:bg-surface-subtle"
          >
            <RefreshCw className="size-3.5" /> Sync Meta Templates
          </button>
          <button
            type="button"
            disabled={busyAction === "PROCESS_RETRY_QUEUE"}
            onClick={() => runAction("PROCESS_RETRY_QUEUE")}
            className="inline-flex items-center gap-1 rounded-control border border-border px-3 py-1.5 text-xs font-semibold hover:bg-surface-subtle"
          >
            <RotateCcw className="size-3.5" /> Run Retry Queue
          </button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <AdminKpiCard label="Total Platform Messages" value={stats.total ?? 0} helper={`${stats.whatsappCount ?? 0} WA • ${stats.smsCount ?? 0} SMS`} />
        <AdminKpiCard label="Delivery Rate" value={`${stats.deliveryRatePercent ?? 0}%`} helper={`${(stats.sent ?? 0) + (stats.delivered ?? 0) + (stats.read ?? 0)} delivered/sent`} />
        <AdminKpiCard label="Failures & Unconfigured" value={(stats.failed ?? 0) + (stats.configRequired ?? 0)} helper={`${stats.failed ?? 0} failed • ${stats.configRequired ?? 0} config req.`} />
        <AdminKpiCard label="Templates Approved" value={`${tplSummary.approved ?? 0}/${tplSummary.total ?? 0}`} helper={`${tplSummary.pending ?? 0} pending • ${tplSummary.rejected ?? 0} rejected`} />
      </div>

      {cfg && (
        <form onSubmit={saveGlobalConfig} className="rounded-card border border-border bg-surface p-5 shadow-card space-y-4 text-xs">
          <div className="flex items-center gap-2 font-display text-sm font-bold text-ink">
            <ShieldCheck className="size-4 text-primary" /> Global Provider Configuration (Encrypted at Rest)
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <label className="inline-flex items-center gap-2 font-semibold sm:col-span-2 lg:col-span-3">
              <input
                type="checkbox"
                checked={Boolean(cfg.whatsapp?.enabled)}
                onChange={(e) => setCfg((p) => ({ ...p, whatsapp: { ...p.whatsapp, enabled: e.target.checked } }))}
              />
              Enable Global WhatsApp Cloud API
            </label>
            <input
              placeholder="WABA ID"
              value={cfg.whatsapp?.wabaId || ""}
              onChange={(e) => setCfg((p) => ({ ...p, whatsapp: { ...p.whatsapp, wabaId: e.target.value } }))}
              className="rounded-control border border-border bg-porcelain px-3 py-2"
            />
            <input
              placeholder="Phone Number ID"
              value={cfg.whatsapp?.phoneNumberId || ""}
              onChange={(e) => setCfg((p) => ({ ...p, whatsapp: { ...p.whatsapp, phoneNumberId: e.target.value } }))}
              className="rounded-control border border-border bg-porcelain px-3 py-2"
            />
            <input
              placeholder="API Version (v21.0)"
              value={cfg.whatsapp?.apiVersion || "v21.0"}
              onChange={(e) => setCfg((p) => ({ ...p, whatsapp: { ...p.whatsapp, apiVersion: e.target.value } }))}
              className="rounded-control border border-border bg-porcelain px-3 py-2"
            />
            <input
              type="password"
              placeholder={cfg.whatsapp?.hasAccessToken ? `Access Token (${cfg.whatsapp.accessTokenMasked})` : "Permanent Access Token"}
              value={secrets.waAccessToken}
              onChange={(e) => setSecrets((p) => ({ ...p, waAccessToken: e.target.value }))}
              className="rounded-control border border-border bg-porcelain px-3 py-2"
            />
            <input
              type="password"
              placeholder={cfg.whatsapp?.hasAppSecret ? `App Secret (${cfg.whatsapp.appSecretMasked})` : "Meta App Secret"}
              value={secrets.waAppSecret}
              onChange={(e) => setSecrets((p) => ({ ...p, waAppSecret: e.target.value }))}
              className="rounded-control border border-border bg-porcelain px-3 py-2"
            />
            <input
              type="password"
              placeholder={cfg.whatsapp?.hasWebhookVerifyToken ? `Verify Token (${cfg.whatsapp.webhookVerifyTokenMasked})` : "Webhook Verify Token"}
              value={secrets.waVerifyToken}
              onChange={(e) => setSecrets((p) => ({ ...p, waVerifyToken: e.target.value }))}
              className="rounded-control border border-border bg-porcelain px-3 py-2"
            />

            <label className="inline-flex items-center gap-2 font-semibold sm:col-span-2 lg:col-span-3 pt-2 border-t border-border">
              <input
                type="checkbox"
                checked={Boolean(cfg.sms?.enabled)}
                onChange={(e) => setCfg((p) => ({ ...p, sms: { ...p.sms, enabled: e.target.checked } }))}
              />
              Enable Global SMS Provider
            </label>
            <select
              value={cfg.sms?.provider || "NONE"}
              onChange={(e) => setCfg((p) => ({ ...p, sms: { ...p.sms, provider: e.target.value } }))}
              className="rounded-control border border-border bg-porcelain px-3 py-2"
            >
              <option value="NONE">NONE</option>
              <option value="TWILIO">Twilio</option>
              <option value="MSG91">MSG91</option>
              <option value="GENERIC_HTTP">Generic HTTPS</option>
            </select>
            <input
              placeholder="Sender ID / From Number"
              value={cfg.sms?.senderId || cfg.sms?.fromNumber || ""}
              onChange={(e) => setCfg((p) => ({ ...p, sms: { ...p.sms, senderId: e.target.value, fromNumber: e.target.value } }))}
              className="rounded-control border border-border bg-porcelain px-3 py-2"
            />
            <input
              type="password"
              placeholder={cfg.sms?.hasApiKey ? `API Key (${cfg.sms.apiKeyMasked})` : "SMS API Key / Auth Token"}
              value={secrets.smsApiKey}
              onChange={(e) => setSecrets((p) => ({ ...p, smsApiKey: e.target.value }))}
              className="rounded-control border border-border bg-porcelain px-3 py-2"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-control bg-primary px-4 py-2 font-semibold text-on-primary disabled:opacity-60"
          >
            <Save className="size-3.5" /> {saving ? "Saving..." : "Save Global Config"}
          </button>
        </form>
      )}

      <AdminTableShell title="Business-Wise Integration Status">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-border bg-surface-subtle text-ink-muted">
            <tr>
              <th className="px-4 py-2.5">Business</th>
              <th className="px-4 py-2.5">Plan</th>
              <th className="px-4 py-2.5">WhatsApp</th>
              <th className="px-4 py-2.5">SMS</th>
              <th className="px-4 py-2.5">Volume</th>
              <th className="px-4 py-2.5">Failed / Config Req.</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {(data?.businessStatuses || []).map((b) => (
              <tr key={b.businessId}>
                <td className="px-4 py-2.5 font-semibold">{b.businessName}</td>
                <td className="px-4 py-2.5 font-mono text-[11px]">{b.planCode}</td>
                <td className="px-4 py-2.5"><Badge tone={b.whatsappEnabled ? "success" : "neutral"}>{b.whatsappEnabled ? `ON (${b.whatsappMode})` : "OFF"}</Badge></td>
                <td className="px-4 py-2.5"><Badge tone={b.smsEnabled ? "success" : "neutral"}>{b.smsEnabled ? `ON (${b.smsMode})` : "OFF"}</Badge></td>
                <td className="px-4 py-2.5">{b.totalMessages}</td>
                <td className="px-4 py-2.5">{b.failed} / {b.configRequired}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </AdminTableShell>

      <AdminTableShell title="Recent Platform Delivery & Failure Reports">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-border bg-surface-subtle text-ink-muted">
            <tr>
              <th className="px-4 py-2.5">Time</th>
              <th className="px-4 py-2.5">Business</th>
              <th className="px-4 py-2.5">Channel</th>
              <th className="px-4 py-2.5">Event</th>
              <th className="px-4 py-2.5">Status</th>
              <th className="px-4 py-2.5">Summary</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {(data?.recentLogs || []).length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-center text-ink-muted">No delivery logs recorded yet.</td>
              </tr>
            ) : (
              (data?.recentLogs || []).map((l) => (
                <tr key={l.id}>
                  <td className="px-4 py-2.5 whitespace-nowrap text-ink-muted">{formatDateTimeShort(l.createdAt)}</td>
                  <td className="px-4 py-2.5 font-medium">{l.businessName || "-"}</td>
                  <td className="px-4 py-2.5"><Badge tone="info">{l.channel}</Badge></td>
                  <td className="px-4 py-2.5">{l.eventKey}</td>
                  <td className="px-4 py-2.5"><Badge tone={TONE[l.status] || "neutral"}>{l.status}</Badge></td>
                  <td className="px-4 py-2.5 max-w-[300px] truncate text-ink-muted">{l.summary}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </AdminTableShell>
    </AdminPageFrame>
  );
}
