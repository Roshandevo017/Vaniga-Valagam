"use client";

import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { ErrorState } from "@/components/ui/EmptyState";
import { CardSkeleton, TableSkeleton } from "@/components/ui/LoadingState";
import { AdminKpiCard, AdminPageFrame, AdminTableShell, formatDateTimeShort } from "@/components/admin/AdminSharedUi";
import { useFlash } from "@/components/providers/FlashNotificationProvider";
import { Save } from "lucide-react";

export function AdminAiClient() {
  const flash = useFlash();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [data, setData] = useState(null);
  const [cfg, setCfg] = useState(null);
  const [apiKeyDraft, setApiKeyDraft] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/v1/admin/ai", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json?.success) throw new Error(json?.error?.message || "Failed to load AI monitor.");
      setData(json.data);
      setCfg(json.data.config);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function save(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/v1/admin/ai", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...cfg,
          ...(apiKeyDraft ? { apiKey: apiKeyDraft } : {}),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) throw new Error(json?.error?.message || "Failed to save AI config.");
      setApiKeyDraft("");
      flash.success("AI provider configuration saved securely.");
      await load();
    } catch (err) {
      flash.error(err.message);
    } finally {
      setSaving(false);
    }
  }

  if (loading && !data) {
    return (
      <AdminPageFrame>
        <CardSkeleton count={4} />
        <TableSkeleton rows={4} columns={4} />
      </AdminPageFrame>
    );
  }
  if (error && !data) return <ErrorState title="AI Monitor Error" message={error} onRetry={load} />;

  const t = data?.totals || {};
  return (
    <AdminPageFrame>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <AdminKpiCard label="Total AI Queries" value={t.totalQueries ?? 0} helper={`${t.llmQueries ?? 0} live LLM`} />
        <AdminKpiCard label="Total Tokens Used" value={t.totalTokens ?? 0} />
        <AdminKpiCard label="Provider Failures" value={t.failures ?? 0} />
        <AdminKpiCard label="Provider Status" value={data?.status?.configured ? data.status.provider : "DATA ENGINE"} />
      </div>

      {cfg && (
        <form onSubmit={save} className="rounded-card border border-border bg-surface p-5 shadow-card space-y-3 text-xs">
          <div className="font-display text-sm font-bold text-ink">AI Provider Configuration (Encrypted at Rest)</div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="inline-flex items-center gap-2 sm:col-span-2 lg:col-span-4 font-semibold">
              <input type="checkbox" checked={Boolean(cfg.enabled)} onChange={(e) => setCfg((p) => ({ ...p, enabled: e.target.checked }))} />
              Enable External AI Provider (LLM)
            </label>
            <select value={cfg.provider || "NONE"} onChange={(e) => setCfg((p) => ({ ...p, provider: e.target.value }))} className="rounded-control border border-border bg-porcelain px-3 py-2">
              <option value="NONE">NONE (Data Engine Only)</option>
              <option value="GEMINI">Google Gemini API</option>
              <option value="OPENAI_COMPATIBLE">OpenAI-Compatible API</option>
            </select>
            <input placeholder="Model (e.g. gemini-2.0-flash)" value={cfg.model || ""} onChange={(e) => setCfg((p) => ({ ...p, model: e.target.value }))} className="rounded-control border border-border bg-porcelain px-3 py-2" />
            <input type="password" placeholder={cfg.hasApiKey ? `Key saved (${cfg.apiKeyMasked})` : "API Key"} value={apiKeyDraft} onChange={(e) => setApiKeyDraft(e.target.value)} className="rounded-control border border-border bg-porcelain px-3 py-2" />
            <input placeholder="Rate Limit / hr" type="number" min="5" max="1000" value={cfg.rateLimitPerHour ?? 60} onChange={(e) => setCfg((p) => ({ ...p, rateLimitPerHour: Number(e.target.value) }))} className="rounded-control border border-border bg-porcelain px-3 py-2" />
            {cfg.provider === "OPENAI_COMPATIBLE" && (
              <input placeholder="Endpoint URL" value={cfg.apiUrl || ""} onChange={(e) => setCfg((p) => ({ ...p, apiUrl: e.target.value }))} className="sm:col-span-2 lg:col-span-4 rounded-control border border-border bg-porcelain px-3 py-2" />
            )}
          </div>
          <button type="submit" disabled={saving} className="inline-flex items-center gap-1.5 rounded-control bg-primary px-4 py-2 font-semibold text-on-primary">
            <Save className="size-3.5" /> {saving ? "Saving..." : "Save AI Config"}
          </button>
        </form>
      )}

      <AdminTableShell title="Recent AI Usage & Failure Logs">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-border bg-surface-subtle text-ink-muted">
            <tr><th className="px-4 py-2.5">Time</th><th className="px-4 py-2.5">Business</th><th className="px-4 py-2.5">Mode</th><th className="px-4 py-2.5">Tokens</th><th className="px-4 py-2.5">Status</th></tr>
          </thead>
          <tbody className="divide-y divide-border">
            {(data?.recentLogs || []).length === 0 ? (
              <tr><td colSpan={5} className="px-4 py-6 text-center text-ink-muted">No AI queries logged yet.</td></tr>
            ) : (
              (data?.recentLogs || []).map((l) => (
                <tr key={l.id}>
                  <td className="px-4 py-2.5 text-ink-muted whitespace-nowrap">{formatDateTimeShort(l.createdAt)}</td>
                  <td className="px-4 py-2.5 font-medium">{l.businessName}</td>
                  <td className="px-4 py-2.5 font-mono text-[11px]">{l.mode}</td>
                  <td className="px-4 py-2.5">{l.totalTokens}</td>
                  <td className="px-4 py-2.5"><Badge tone={l.result === "SUCCESS" ? "success" : l.result === "FAILED" ? "danger" : "neutral"}>{l.result}</Badge></td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </AdminTableShell>
    </AdminPageFrame>
  );
}
