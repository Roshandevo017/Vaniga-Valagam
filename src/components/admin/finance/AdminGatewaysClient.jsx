"use client";

import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { ErrorState } from "@/components/ui/EmptyState";
import { CardSkeleton } from "@/components/ui/LoadingState";
import { useFlash } from "@/components/providers/FlashNotificationProvider";
import { AdminPageFrame } from "@/components/admin/AdminSharedUi";
import { fetchJsonWithTimeout, isAbortError, useLatestRequest } from "@/lib/utils/asyncRequest";
import { Lock, Power, RefreshCw, ShieldCheck } from "lucide-react";

export function AdminGatewaysClient() {
  const flash = useFlash();
  const { beginRequest, isCurrent } = useLatestRequest();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const { requestId, signal } = beginRequest();
    setLoading(true);
    setError("");
    try {
      const { res, json } = await fetchJsonWithTimeout("/api/v1/admin/gateways", { signal });
      if (!isCurrent(requestId)) return;
      if (!res.ok || !json?.success) throw new Error(json?.error?.message || "Failed to load gateways.");
      setData(json.data);
    } catch (err) {
      if (isAbortError(err) || !isCurrent(requestId)) return;
      setError(err.message || "Failed to load gateways.");
    } finally {
      if (isCurrent(requestId)) setLoading(false);
    }
  }, [beginRequest, isCurrent]);

  useEffect(() => {
    load();
  }, [load]);

  const toggleGateway = async (gw) => {
    setSavingId(gw.id);
    try {
      const { res, json } = await fetchJsonWithTimeout("/api/v1/admin/gateways", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ gatewayId: gw.id, isActive: !gw.isActive }),
      });
      if (!res.ok || !json?.success) throw new Error(json?.error?.message || "Unable to update gateway.");
      setData(json.data);
      flash.success(`${gw.name} ${!gw.isActive ? "enabled" : "disabled"}.`);
    } catch (err) {
      flash.error(err.message || "Unable to update gateway.");
    } finally {
      setSavingId(null);
    }
  };

  if (loading && !data) return <AdminPageFrame><CardSkeleton count={3} /></AdminPageFrame>;
  if (error && !data) return <ErrorState title="Unable to load gateways" message={error} onRetry={load} />;

  return (
    <AdminPageFrame>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-brand-200 bg-brand-50/70 p-4 text-xs text-ink">
        <div className="flex items-center gap-2">
          <Lock className="size-4 shrink-0 text-primary" />
          <span>{data?.securityNotice}</span>
        </div>
        <button type="button" onClick={load} className="inline-flex items-center gap-1 rounded-control border border-border bg-surface px-3 py-1.5 font-semibold">
          <RefreshCw className="size-3.5" /> Refresh Status
        </button>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {(data?.gateways || []).map((gw) => (
          <div key={gw.id} className="flex flex-col justify-between rounded-card border border-border bg-surface p-5 shadow-card">
            <div>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-display text-base font-bold text-ink">{gw.displayLabel}</h3>
                  <p className="font-mono text-[11px] text-ink-muted">{gw.id} &bull; {gw.mode}</p>
                </div>
                <Badge tone={gw.connectionStatus === "CONNECTED" ? "success" : gw.envConfigured ? "warning" : "neutral"}>
                  {gw.connectionStatus.replace(/_/g, " ")}
                </Badge>
              </div>
              <p className="mt-3 text-xs leading-relaxed text-ink-muted">{gw.description}</p>
              <div className="mt-4 space-y-1.5 rounded-control border border-border bg-porcelain p-3 text-[11px]">
                <div className="font-semibold text-ink">Required Server Env Keys</div>
                <div className="flex flex-wrap gap-1 font-mono text-ink-muted">
                  {gw.requiredEnvKeys.map((k) => (
                    <span key={k} className="rounded bg-surface-muted px-1.5 py-0.5">{k}</span>
                  ))}
                </div>
                <div className="pt-1 flex items-center gap-1.5 text-ink-muted">
                  <ShieldCheck className="size-3.5" />
                  <span>Refund API Support: {gw.supportsRefunds ? "Available" : "Unavailable"}</span>
                </div>
              </div>
            </div>

            <div className="mt-5 flex items-center justify-between border-t border-border pt-3">
              <Badge tone={gw.isActive ? "emerald" : "neutral"}>{gw.isActive ? "ACTIVE" : "INACTIVE"}</Badge>
              <button
                type="button"
                disabled={savingId === gw.id || (!gw.isActive && !gw.envConfigured)}
                onClick={() => toggleGateway(gw)}
                className="inline-flex items-center gap-1.5 rounded-control border border-border bg-porcelain px-3 py-1.5 text-xs font-semibold text-ink hover:border-primary disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Power className="size-3.5" />
                {savingId === gw.id ? "Saving..." : gw.isActive ? "Deactivate" : "Activate"}
              </button>
            </div>
          </div>
        ))}
      </div>
    </AdminPageFrame>
  );
}
