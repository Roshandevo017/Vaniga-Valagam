"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Building2,
  CheckCircle2,
  CreditCard,
  Download,
  History,
  Link2,
  Link2Off,
  Monitor,
  Plus,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Wallet,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ImageUploadField } from "@/components/ui/ImageUploadField";
import { useFlash } from "@/components/providers/FlashNotificationProvider";

const METHOD_DEFS = [
  { key: "CASH", label: "Cash", desc: "Standard counter cash collection" },
  { key: "UPI", label: "UPI", desc: "Dynamic gateway QR or static merchant UPI QR" },
  { key: "DEBIT_CARD", label: "Debit Card", desc: "EDC terminal push or standalone card machine" },
  { key: "CREDIT_CARD", label: "Credit Card", desc: "EDC terminal push or standalone card machine" },
  { key: "BANK_TRANSFER", label: "Bank Transfer", desc: "NEFT / IMPS / RTGS manual reference recording" },
  { key: "SPLIT", label: "Split Payment", desc: "Combine multiple payment methods on one bill" },
  { key: "PARTIAL", label: "Partial Payment", desc: "Accept partial amount and track remaining balance" },
];

const PROVIDER_STATUS_TONES = {
  AVAILABLE: "neutral",
  IMPLEMENTED: "success",
  ADAPTER_READY_UNVERIFIED: "warning",
  HARDWARE_REQUIRED_UNVERIFIED: "warning",
  DEV_ONLY: "brand",
};

const CONNECTION_TONES = {
  VERIFIED: "success",
  SANDBOX_SIMULATED: "brand",
  PENDING_VERIFICATION: "warning",
  DISCONNECTED: "neutral",
  AUTH_FAILED: "danger",
  NETWORK_ERROR: "danger",
  KEY_ENV_MISMATCH: "danger",
  UNVERIFIED_EXTERNAL_API: "warning",
  MISSING_CREDENTIALS: "warning",
};

function fmtMoney(val) {
  return `₹${Number(val || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function PaymentConfigurationPanel() {
  const flash = useFlash();
  const [subTab, setSubTab] = useState("methods");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [canManage, setCanManage] = useState(false);
  const [providers, setProviders] = useState([]);
  const [config, setConfig] = useState({
    processingMode: "MANUAL",
    enabledMethods: {
      CASH: true,
      UPI: true,
      DEBIT_CARD: true,
      CREDIT_CARD: true,
      BANK_TRANSFER: true,
      SPLIT: true,
      PARTIAL: true,
    },
    qrExpirySeconds: 300,
    staticUpi: { upiId: "", payeeName: "", qrImageUrl: "" },
    merchant: {
      provider: "NONE",
      environment: "TEST",
      merchantId: "",
      keyId: "",
      keySecret: "",
      webhookSecret: "",
      hasKeySecret: false,
      keySecretMasked: "",
      hasWebhookSecret: false,
      webhookSecretMasked: "",
      connectionStatus: "DISCONNECTED",
      lastTestStatus: null,
      lastTestMessage: null,
      lastSyncedAt: null,
      isConnected: false,
    },
  });
  const [secretDraft, setSecretDraft] = useState({
    keySecret: "",
    webhookSecret: "",
    clearKeySecret: false,
    clearWebhookSecret: false,
  });

  // Branch config state
  const [branches, setBranches] = useState([]);
  const [selectedBranchId, setSelectedBranchId] = useState("");
  const [branchCfg, setBranchCfg] = useState(null);
  const [branchSaving, setBranchSaving] = useState(false);
  const [newCounter, setNewCounter] = useState({ name: "", code: "" });
  const [newTerminal, setNewTerminal] = useState({
    terminalId: "",
    label: "",
    provider: "PINELABS",
    counterId: "",
  });

  // Reconciliation state
  const [reconLoading, setReconLoading] = useState(false);
  const [recon, setRecon] = useState(null);
  const [reconFilters, setReconFilters] = useState({
    fromDate: "",
    toDate: "",
    branchId: "all",
    method: "ALL",
  });

  const loadConfig = useCallback(async () => {
    setLoading(true);
    try {
      const [cfgRes, brRes] = await Promise.all([
        fetch("/api/v1/business/payment-config", { cache: "no-store" }),
        fetch("/api/v1/branches", { cache: "no-store" }),
      ]);
      const cfgJson = await cfgRes.json();
      if (cfgRes.ok && cfgJson.success) {
        setConfig(cfgJson.data.config);
        setProviders(cfgJson.data.providers || []);
        setCanManage(Boolean(cfgJson.data.canManage));
      }
      const brJson = await brRes.json();
      if (brRes.ok && brJson.success) {
        const list = brJson.data?.branches || brJson.data || [];
        setBranches(Array.isArray(list) ? list : []);
        if (Array.isArray(list) && list.length > 0 && !selectedBranchId) {
          setSelectedBranchId(list[0].id);
        }
      }
    } catch {
      flash.error("Unable to load payment configuration.");
    } finally {
      setLoading(false);
    }
  }, [flash, selectedBranchId]);

  useEffect(() => {
    loadConfig();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadBranchCfg = useCallback(async (branchId) => {
    if (!branchId) return;
    try {
      const res = await fetch(`/api/v1/branches/${branchId}/payment-config`, { cache: "no-store" });
      const json = await res.json();
      if (res.ok && json.success) {
        setBranchCfg(json.data.config);
      }
    } catch {
      setBranchCfg(null);
    }
  }, []);

  useEffect(() => {
    if (subTab === "branches" && selectedBranchId) {
      loadBranchCfg(selectedBranchId);
    }
  }, [subTab, selectedBranchId, loadBranchCfg]);

  const loadReconciliation = useCallback(async () => {
    setReconLoading(true);
    try {
      const params = new URLSearchParams();
      if (reconFilters.fromDate) params.set("fromDate", reconFilters.fromDate);
      if (reconFilters.toDate) params.set("toDate", reconFilters.toDate);
      if (reconFilters.branchId) params.set("branchId", reconFilters.branchId);
      if (reconFilters.method) params.set("method", reconFilters.method);
      const res = await fetch(`/api/v1/pos/payments/reconciliation?${params.toString()}`, { cache: "no-store" });
      const json = await res.json();
      if (res.ok && json.success) {
        setRecon(json.data.report);
      }
    } catch {
      flash.error("Unable to load reconciliation report.");
    } finally {
      setReconLoading(false);
    }
  }, [reconFilters, flash]);

  useEffect(() => {
    if (subTab === "history") {
      loadReconciliation();
    }
  }, [subTab, loadReconciliation]);

  const handleSaveBusinessConfig = async (e) => {
    if (e) e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        processingMode: config.processingMode,
        enabledMethods: config.enabledMethods,
        qrExpirySeconds: Number(config.qrExpirySeconds || 300),
        staticUpi: config.staticUpi,
        merchant: {
          provider: config.merchant.provider,
          environment: config.merchant.environment,
          merchantId: config.merchant.merchantId,
          keyId: config.merchant.keyId,
          ...(secretDraft.keySecret.trim() ? { keySecret: secretDraft.keySecret.trim() } : {}),
          ...(secretDraft.webhookSecret.trim() ? { webhookSecret: secretDraft.webhookSecret.trim() } : {}),
          clearKeySecret: secretDraft.clearKeySecret,
          clearWebhookSecret: secretDraft.clearWebhookSecret,
        },
      };
      const res = await fetch("/api/v1/business/payment-config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || "Failed to save payment configuration.");
      }
      setConfig(json.data.config);
      setSecretDraft({ keySecret: "", webhookSecret: "", clearKeySecret: false, clearWebhookSecret: false });
      flash.success("Business payment configuration saved.");
    } catch (err) {
      flash.error(err.message || "Unable to save payment configuration.");
    } finally {
      setSaving(false);
    }
  };

  const handleTestConnection = async () => {
    setTesting(true);
    try {
      const res = await fetch("/api/v1/business/payment-config/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || "Connection test failed.");
      }
      const tr = json.data.testResult;
      if (tr.ok) {
        flash.success(tr.message || "Merchant connection verified.");
      } else {
        flash.error(tr.message || "Merchant connection could not be verified.");
      }
      await loadConfig();
    } catch (err) {
      flash.error(err.message || "Connection test failed.");
    } finally {
      setTesting(false);
    }
  };

  const handleDisconnect = async () => {
    if (!window.confirm("Disconnect merchant account and revert to Manual Mode? Your sales history is unaffected.")) return;
    setSaving(true);
    try {
      const res = await fetch("/api/v1/business/payment-config/disconnect", { method: "DELETE" });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || "Failed to disconnect merchant.");
      }
      setConfig(json.data.config);
      setSecretDraft({ keySecret: "", webhookSecret: "", clearKeySecret: false, clearWebhookSecret: false });
      flash.success("Merchant disconnected. Manual payment mode remains active.");
    } catch (err) {
      flash.error(err.message || "Unable to disconnect merchant.");
    } finally {
      setSaving(false);
    }
  };

  const handleSaveBranchConfig = async () => {
    if (!selectedBranchId || !branchCfg) return;
    setBranchSaving(true);
    try {
      const res = await fetch(`/api/v1/branches/${selectedBranchId}/payment-config`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(branchCfg),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || "Failed to save branch payment config.");
      }
      setBranchCfg(json.data.config);
      flash.success("Branch payment configuration saved.");
    } catch (err) {
      flash.error(err.message || "Unable to save branch payment config.");
    } finally {
      setBranchSaving(false);
    }
  };

  const addCounter = () => {
    if (!newCounter.name.trim()) return;
    const id = `ctr-${Date.now().toString(36)}`;
    setBranchCfg((prev) => ({
      ...prev,
      counters: [
        ...(prev.counters || []),
        {
          id,
          name: newCounter.name.trim(),
          code: (newCounter.code || `C${(prev.counters || []).length + 1}`).trim().toUpperCase(),
          isActive: true,
        },
      ],
    }));
    setNewCounter({ name: "", code: "" });
  };

  const addTerminal = () => {
    if (!newTerminal.terminalId.trim()) return;
    const id = `trm-${Date.now().toString(36)}`;
    setBranchCfg((prev) => ({
      ...prev,
      terminals: [
        ...(prev.terminals || []),
        {
          id,
          terminalId: newTerminal.terminalId.trim(),
          label: newTerminal.label.trim() || newTerminal.terminalId.trim(),
          provider: newTerminal.provider,
          counterId: newTerminal.counterId || null,
          status: newTerminal.provider === "MOCK_SANDBOX" ? "SANDBOX" : "UNVERIFIED",
          isActive: true,
        },
      ],
    }));
    setNewTerminal({ terminalId: "", label: "", provider: "PINELABS", counterId: "" });
  };

  const selectedProviderMeta =
    providers.find((p) => p.id === config.merchant?.provider) || providers[0] || null;

  const exportCsv = () => {
    const params = new URLSearchParams({ format: "csv" });
    if (reconFilters.fromDate) params.set("fromDate", reconFilters.fromDate);
    if (reconFilters.toDate) params.set("toDate", reconFilters.toDate);
    if (reconFilters.branchId) params.set("branchId", reconFilters.branchId);
    if (reconFilters.method) params.set("method", reconFilters.method);
    window.open(`/api/v1/pos/payments/reconciliation?${params.toString()}`, "_blank");
  };

  if (loading) {
    return <div className="h-48 animate-pulse rounded-[var(--radius-xl)] border border-border bg-surface" />;
  }

  return (
    <section className="space-y-5 rounded-[var(--radius-xl)] border border-border bg-surface p-5 shadow-[var(--shadow-card)]">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-brand-600">
            Settings → Payment Configuration
          </p>
          <h2 className="mt-0.5 text-lg font-bold text-ink">Retail &amp; POS Payment Configuration</h2>
          <p className="mt-0.5 text-xs text-ink-muted">
            Configure direct-to-merchant retail payments for POS billing counters. Customer payments always settle directly into your own merchant account — never into the platform account.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge tone={config.processingMode === "INTEGRATED" ? "brand" : "neutral"}>
            {config.processingMode === "INTEGRATED" ? "Integrated Mode" : "Manual Mode"}
          </Badge>
          <Badge tone={CONNECTION_TONES[config.merchant?.connectionStatus] || "neutral"}>
            {config.merchant?.connectionStatus || "DISCONNECTED"}
          </Badge>
        </div>
      </div>

      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-1.5 border-b border-border pb-3">
        {[
          { id: "methods", label: "Methods & Modes", Icon: Wallet },
          { id: "merchant", label: "Merchant Account", Icon: Link2 },
          { id: "static_upi", label: "Static UPI QR", Icon: QrCode },
          { id: "branches", label: "Branches & Terminals", Icon: Building2 },
          { id: "history", label: "History & Reconciliation", Icon: History },
        ].map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setSubTab(id)}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
              subTab === id
                ? "bg-brand-600 text-white shadow-xs"
                : "border border-border bg-background text-ink-muted hover:text-ink"
            }`}
          >
            <Icon className="size-3.5" aria-hidden="true" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* TAB 1: METHODS & MODES */}
      {subTab === "methods" && (
        <div className="space-y-5">
          <div className="grid gap-3 md:grid-cols-2">
            <button
              type="button"
              disabled={!canManage}
              onClick={() => setConfig((p) => ({ ...p, processingMode: "MANUAL" }))}
              className={`rounded-xl border p-4 text-left transition ${
                config.processingMode === "MANUAL"
                  ? "border-brand-600 bg-brand-50/60 dark:bg-brand-950/30"
                  : "border-border bg-background hover:border-border-strong"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-ink">Manual Mode</span>
                {config.processingMode === "MANUAL" && <Badge tone="brand">Active</Badge>}
              </div>
              <p className="mt-1 text-xs text-ink-muted">
                No payment gateway required. Customers pay via Cash, Static UPI QR, Bank Transfer, or standalone EDC card machines. Cashiers manually verify and record payments.
              </p>
            </button>

            <button
              type="button"
              disabled={!canManage}
              onClick={() => setConfig((p) => ({ ...p, processingMode: "INTEGRATED" }))}
              className={`rounded-xl border p-4 text-left transition ${
                config.processingMode === "INTEGRATED"
                  ? "border-brand-600 bg-brand-50/60 dark:bg-brand-950/30"
                  : "border-border bg-background hover:border-border-strong"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-ink">Integrated Mode</span>
                {config.processingMode === "INTEGRATED" && <Badge tone="brand">Active</Badge>}
              </div>
              <p className="mt-1 text-xs text-ink-muted">
                Connect your own supported merchant account for dynamic amount-specific UPI QR codes, automated payment verification, and compatible card terminal push. Manual fallback stays available.
              </p>
            </button>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-ink">Enabled POS Payment Methods</h3>
            <div className="mt-2.5 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {METHOD_DEFS.map((m) => (
                <label
                  key={m.key}
                  className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-border bg-background p-3 hover:border-border-strong"
                >
                  <input
                    type="checkbox"
                    disabled={!canManage}
                    checked={Boolean(config.enabledMethods?.[m.key])}
                    onChange={(e) =>
                      setConfig((p) => ({
                        ...p,
                        enabledMethods: { ...p.enabledMethods, [m.key]: e.target.checked },
                      }))
                    }
                    className="mt-0.5 h-4 w-4 accent-brand-600"
                  />
                  <span>
                    <span className="block text-xs font-semibold text-ink">{m.label}</span>
                    <span className="block text-[11px] text-ink-muted">{m.desc}</span>
                  </span>
                </label>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-end justify-between gap-3 rounded-xl border border-border bg-background p-4">
            <label className="text-xs">
              <span className="block font-semibold text-ink">Dynamic QR Expiry Countdown (seconds)</span>
              <input
                type="number"
                min={60}
                max={1800}
                disabled={!canManage}
                value={config.qrExpirySeconds || 300}
                onChange={(e) => setConfig((p) => ({ ...p, qrExpirySeconds: e.target.value }))}
                className="mt-1 w-40 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs text-ink"
              />
            </label>
            {canManage && (
              <Button variant="primary" size="md" disabled={saving} onClick={handleSaveBusinessConfig}>
                {saving ? "Saving..." : "Save Payment Settings"}
              </Button>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: MERCHANT ACCOUNT */}
      {subTab === "merchant" && (
        <div className="space-y-5">
          <div className="rounded-xl border border-border bg-background p-3 text-xs text-ink-muted flex items-start gap-2">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-success" />
            <span>
              Merchant API secrets are encrypted server-side (AES-256-GCM) and never returned to the browser. Retail payments settle directly into your business merchant account.
            </span>
          </div>

          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {providers.map((p) => (
              <button
                key={p.id}
                type="button"
                disabled={!canManage}
                onClick={() =>
                  setConfig((prev) => ({
                    ...prev,
                    merchant: { ...prev.merchant, provider: p.id },
                  }))
                }
                className={`rounded-xl border p-3.5 text-left transition ${
                  config.merchant?.provider === p.id
                    ? "border-brand-600 bg-brand-50/50 dark:bg-brand-950/30"
                    : "border-border bg-background hover:border-border-strong"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="text-xs font-bold text-ink">{p.name}</span>
                  <Badge tone={PROVIDER_STATUS_TONES[p.status] || "neutral"}>{p.status.replace(/_/g, " ")}</Badge>
                </div>
                <p className="mt-1.5 text-[11px] text-ink-muted">{p.onboardingSummary}</p>
              </button>
            ))}
          </div>

          {selectedProviderMeta && (
            <div className="rounded-xl border border-border bg-background p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-ink">{selectedProviderMeta.name} Credentials</h3>
                <div className="flex items-center gap-2">
                  {["TEST", "LIVE"].map((env) => (
                    <button
                      key={env}
                      type="button"
                      disabled={!canManage || selectedProviderMeta.id === "MOCK_SANDBOX"}
                      onClick={() =>
                        setConfig((p) => ({ ...p, merchant: { ...p.merchant, environment: env } }))
                      }
                      className={`rounded-lg px-3 py-1 text-[11px] font-bold border ${
                        config.merchant?.environment === env
                          ? env === "LIVE"
                            ? "border-danger bg-danger-50 text-danger"
                            : "border-brand-600 bg-brand-50 text-brand-700"
                          : "border-border bg-surface text-ink-muted"
                      }`}
                    >
                      {env}
                    </button>
                  ))}
                </div>
              </div>

              {/* Capability flags */}
              <div className="flex flex-wrap gap-2 text-[11px]">
                {Object.entries(selectedProviderMeta.capabilities || {}).map(([cap, ok]) => (
                  <span
                    key={cap}
                    className={`rounded-full px-2.5 py-0.5 font-semibold border ${
                      ok ? "border-success/30 bg-success-50 text-success" : "border-border bg-surface text-ink-muted line-through"
                    }`}
                  >
                    {cap}
                  </span>
                ))}
              </div>

              {selectedProviderMeta.credentialFields?.length > 0 && (
                <div className="grid gap-3 sm:grid-cols-2">
                  {selectedProviderMeta.credentialFields.map((field) => {
                    if (field.secret) {
                      const isKey = field.key === "keySecret";
                      const maskedVal = isKey ? config.merchant.keySecretMasked : config.merchant.webhookSecretMasked;
                      const hasVal = isKey ? config.merchant.hasKeySecret : config.merchant.hasWebhookSecret;
                      return (
                        <label key={field.key} className="block text-xs">
                          <span className="flex items-center justify-between font-semibold text-ink">
                            <span>{field.label}</span>
                            {hasVal && <span className="font-mono text-[10px] text-success">Saved: {maskedVal}</span>}
                          </span>
                          <input
                            type="password"
                            disabled={!canManage}
                            placeholder={hasVal ? "Leave blank to keep existing secret" : field.placeholder}
                            value={secretDraft[field.key] || ""}
                            onChange={(e) =>
                              setSecretDraft((p) => ({ ...p, [field.key]: e.target.value, [`clear${isKey ? "KeySecret" : "WebhookSecret"}`]: false }))
                            }
                            className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2 text-xs text-ink"
                          />
                        </label>
                      );
                    }
                    return (
                      <label key={field.key} className="block text-xs">
                        <span className="block font-semibold text-ink">{field.label}</span>
                        <input
                          type="text"
                          disabled={!canManage}
                          placeholder={field.placeholder}
                          value={config.merchant?.[field.key] || ""}
                          onChange={(e) =>
                            setConfig((p) => ({
                              ...p,
                              merchant: { ...p.merchant, [field.key]: e.target.value },
                            }))
                          }
                          className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2 text-xs text-ink"
                        />
                      </label>
                    );
                  })}
                </div>
              )}

              {config.merchant?.lastTestMessage && (
                <div className="rounded-lg border border-border bg-surface p-3 text-xs">
                  <div className="flex items-center gap-2 font-semibold text-ink">
                    <CheckCircle2 className="size-3.5 text-brand-600" />
                    <span>Last Status: {config.merchant.lastTestStatus || config.merchant.connectionStatus}</span>
                    {config.merchant.lastSyncedAt && (
                      <span className="text-[11px] font-normal text-ink-muted">
                        • Synced {new Date(config.merchant.lastSyncedAt).toLocaleString()}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-ink-muted">{config.merchant.lastTestMessage}</p>
                </div>
              )}

              {canManage && (
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
                  <button
                    type="button"
                    onClick={handleDisconnect}
                    disabled={saving || config.merchant?.provider === "NONE"}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-danger/40 px-3.5 py-2 text-xs font-semibold text-danger hover:bg-danger-50 disabled:opacity-40"
                  >
                    <Link2Off className="size-3.5" />
                    Disconnect Merchant
                  </button>
                  <div className="flex items-center gap-2">
                    <Button variant="secondary" size="md" disabled={testing} onClick={handleTestConnection}>
                      <RefreshCw className={`size-3.5 ${testing ? "animate-spin" : ""}`} />
                      {testing ? "Testing..." : "Test Connection"}
                    </Button>
                    <Button variant="primary" size="md" disabled={saving} onClick={handleSaveBusinessConfig}>
                      {saving ? "Saving..." : "Save Credentials"}
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: STATIC UPI QR */}
      {subTab === "static_upi" && (
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="space-y-3 rounded-xl border border-border bg-background p-4">
            <h3 className="text-sm font-semibold text-ink">Business Static UPI QR</h3>
            <p className="text-xs text-ink-muted">
              Used when no integrated payment gateway is connected (Manual Mode fallback). Cashiers display this QR on the POS screen and manually confirm payment receipt.
            </p>
            <label className="block text-xs">
              <span className="block font-semibold text-ink">Business UPI ID (VPA)</span>
              <input
                type="text"
                disabled={!canManage}
                placeholder="yourstore@upi"
                value={config.staticUpi?.upiId || ""}
                onChange={(e) =>
                  setConfig((p) => ({ ...p, staticUpi: { ...p.staticUpi, upiId: e.target.value } }))
                }
                className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2 text-xs text-ink"
              />
            </label>
            <label className="block text-xs">
              <span className="block font-semibold text-ink">Payee Display Name</span>
              <input
                type="text"
                disabled={!canManage}
                placeholder="Your Retail Store"
                value={config.staticUpi?.payeeName || ""}
                onChange={(e) =>
                  setConfig((p) => ({ ...p, staticUpi: { ...p.staticUpi, payeeName: e.target.value } }))
                }
                className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2 text-xs text-ink"
              />
            </label>
            <ImageUploadField
              label="Merchant UPI QR Image"
              value={config.staticUpi?.qrImageUrl || ""}
              onChange={(url) =>
                setConfig((p) => ({ ...p, staticUpi: { ...p.staticUpi, qrImageUrl: url } }))
              }
              disabled={!canManage}
            />
            {canManage && (
              <div className="pt-2">
                <Button variant="primary" size="md" disabled={saving} onClick={handleSaveBusinessConfig}>
                  {saving ? "Saving..." : "Save Static UPI QR"}
                </Button>
              </div>
            )}
          </div>

          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-background p-6 text-center">
            {config.staticUpi?.qrImageUrl ? (
              <>
                <img
                  src={config.staticUpi.qrImageUrl}
                  alt="Configured Static UPI QR"
                  className="h-52 w-52 rounded-xl border border-border bg-white object-contain p-2"
                />
                <p className="mt-3 text-sm font-bold text-ink">{config.staticUpi.payeeName || "Business Merchant"}</p>
                <p className="font-mono text-xs text-ink-muted">{config.staticUpi.upiId}</p>
              </>
            ) : (
              <div className="space-y-2 text-ink-muted">
                <QrCode className="mx-auto size-12 opacity-40" />
                <p className="text-xs font-medium">No static QR image uploaded yet.</p>
                <p className="text-[11px]">
                  If you enter a UPI ID, the POS can also generate a scannable amount-specific UPI deep-link QR (manual verification).
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: BRANCHES, COUNTERS & TERMINALS */}
      {subTab === "branches" && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="text-xs">
              <span className="block font-semibold text-ink">Select Branch</span>
              <select
                value={selectedBranchId}
                onChange={(e) => setSelectedBranchId(e.target.value)}
                className="mt-1 min-w-56 rounded-lg border border-border bg-background px-3 py-2 text-xs text-ink"
              >
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} ({b.code})
                  </option>
                ))}
              </select>
            </label>
            {branchCfg && canManage && (
              <Button variant="primary" size="md" disabled={branchSaving} onClick={handleSaveBranchConfig}>
                {branchSaving ? "Saving..." : "Save Branch Settings"}
              </Button>
            )}
          </div>

          {branchCfg && (
            <div className="space-y-4">
              <label className="flex items-center gap-2 rounded-xl border border-border bg-background p-3 text-xs font-semibold text-ink">
                <input
                  type="checkbox"
                  checked={Boolean(branchCfg.inheritBusinessConfig)}
                  onChange={(e) =>
                    setBranchCfg((p) => ({ ...p, inheritBusinessConfig: e.target.checked }))
                  }
                  className="h-4 w-4 accent-brand-600"
                />
                Inherit business-level payment mode &amp; merchant account
              </label>

              <div className="grid gap-4 lg:grid-cols-2">
                <div className="space-y-3 rounded-xl border border-border bg-background p-4">
                  <h3 className="text-sm font-semibold text-ink">Branch Static UPI Override</h3>
                  <input
                    type="text"
                    placeholder="Branch UPI ID (optional)"
                    value={branchCfg.staticUpi?.upiId || ""}
                    onChange={(e) =>
                      setBranchCfg((p) => ({
                        ...p,
                        staticUpi: { ...p.staticUpi, upiId: e.target.value },
                      }))
                    }
                    className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-xs text-ink"
                  />
                  <input
                    type="text"
                    placeholder="Branch Payee Name (optional)"
                    value={branchCfg.staticUpi?.payeeName || ""}
                    onChange={(e) =>
                      setBranchCfg((p) => ({
                        ...p,
                        staticUpi: { ...p.staticUpi, payeeName: e.target.value },
                      }))
                    }
                    className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-xs text-ink"
                  />
                </div>

                {/* Counters */}
                <div className="space-y-3 rounded-xl border border-border bg-background p-4">
                  <h3 className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                    <Monitor className="size-4" />
                    Billing Counters
                  </h3>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Counter Name (e.g. Lane 1)"
                      value={newCounter.name}
                      onChange={(e) => setNewCounter((p) => ({ ...p, name: e.target.value }))}
                      className="flex-1 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs text-ink"
                    />
                    <input
                      type="text"
                      placeholder="Code"
                      value={newCounter.code}
                      onChange={(e) => setNewCounter((p) => ({ ...p, code: e.target.value }))}
                      className="w-20 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs text-ink"
                    />
                    <button
                      type="button"
                      onClick={addCounter}
                      className="inline-flex items-center gap-1 rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white"
                    >
                      <Plus className="size-3.5" /> Add
                    </button>
                  </div>
                  <div className="space-y-1.5">
                    {(branchCfg.counters || []).length === 0 ? (
                      <p className="text-[11px] text-ink-muted">No billing counters registered yet.</p>
                    ) : (
                      (branchCfg.counters || []).map((c) => (
                        <div
                          key={c.id}
                          className="flex items-center justify-between rounded-lg border border-border bg-surface px-3 py-1.5 text-xs"
                        >
                          <span className="font-medium text-ink">
                            {c.name} <span className="font-mono text-[10px] text-ink-muted">({c.code})</span>
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setBranchCfg((p) => ({
                                ...p,
                                counters: p.counters.filter((x) => x.id !== c.id),
                              }))
                            }
                            className="text-danger hover:opacity-80"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>

              {/* Card Terminals */}
              <div className="space-y-3 rounded-xl border border-border bg-background p-4">
                <h3 className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                  <CreditCard className="size-4" />
                  Card Terminal Mapping (EDC Machines)
                </h3>
                <div className="grid gap-2 sm:grid-cols-5">
                  <input
                    type="text"
                    placeholder="Terminal ID (TID)"
                    value={newTerminal.terminalId}
                    onChange={(e) => setNewTerminal((p) => ({ ...p, terminalId: e.target.value }))}
                    className="rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs text-ink"
                  />
                  <input
                    type="text"
                    placeholder="Label"
                    value={newTerminal.label}
                    onChange={(e) => setNewTerminal((p) => ({ ...p, label: e.target.value }))}
                    className="rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs text-ink"
                  />
                  <select
                    value={newTerminal.provider}
                    onChange={(e) => setNewTerminal((p) => ({ ...p, provider: e.target.value }))}
                    className="rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs text-ink"
                  >
                    <option value="PINELABS">Pine Labs</option>
                    <option value="PAYTM">Paytm EDC</option>
                    <option value="MOCK_SANDBOX">Mock Sandbox</option>
                    <option value="NONE">Standalone Manual</option>
                  </select>
                  <select
                    value={newTerminal.counterId}
                    onChange={(e) => setNewTerminal((p) => ({ ...p, counterId: e.target.value }))}
                    className="rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs text-ink"
                  >
                    <option value="">Any Counter</option>
                    {(branchCfg.counters || []).map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={addTerminal}
                    className="inline-flex items-center justify-center gap-1 rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    <Plus className="size-3.5" /> Register Terminal
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-border text-xs">
                    <thead className="text-ink-muted">
                      <tr>
                        <th className="py-2 text-left font-semibold">Terminal ID</th>
                        <th className="py-2 text-left font-semibold">Label</th>
                        <th className="py-2 text-left font-semibold">Provider</th>
                        <th className="py-2 text-left font-semibold">Counter</th>
                        <th className="py-2 text-left font-semibold">Status</th>
                        <th className="py-2 text-right font-semibold">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {(branchCfg.terminals || []).length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-4 text-center text-ink-muted">
                            No card terminals registered for this branch.
                          </td>
                        </tr>
                      ) : (
                        (branchCfg.terminals || []).map((t) => {
                          const ctr = (branchCfg.counters || []).find((c) => c.id === t.counterId);
                          return (
                            <tr key={t.id}>
                              <td className="py-2 font-mono text-ink">{t.terminalId}</td>
                              <td className="py-2 text-ink">{t.label}</td>
                              <td className="py-2 text-ink-muted">{t.provider}</td>
                              <td className="py-2 text-ink-muted">{ctr ? ctr.name : "Unassigned"}</td>
                              <td className="py-2">
                                <Badge tone={t.status === "CONNECTED" ? "success" : t.status === "SANDBOX" ? "brand" : "warning"}>
                                  {t.status}
                                </Badge>
                              </td>
                              <td className="py-2 text-right">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setBranchCfg((p) => ({
                                      ...p,
                                      terminals: p.terminals.filter((x) => x.id !== t.id),
                                    }))
                                  }
                                  className="text-danger"
                                >
                                  <Trash2 className="size-3.5" />
                                </button>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 5: HISTORY & RECONCILIATION */}
      {subTab === "history" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-2 rounded-xl border border-border bg-background p-3">
            <div className="flex flex-wrap items-end gap-2">
              <label className="text-[11px] font-semibold text-ink-muted">
                From
                <input
                  type="date"
                  value={reconFilters.fromDate}
                  onChange={(e) => setReconFilters((p) => ({ ...p, fromDate: e.target.value }))}
                  className="mt-1 block rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs text-ink"
                />
              </label>
              <label className="text-[11px] font-semibold text-ink-muted">
                To
                <input
                  type="date"
                  value={reconFilters.toDate}
                  onChange={(e) => setReconFilters((p) => ({ ...p, toDate: e.target.value }))}
                  className="mt-1 block rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs text-ink"
                />
              </label>
              <label className="text-[11px] font-semibold text-ink-muted">
                Branch
                <select
                  value={reconFilters.branchId}
                  onChange={(e) => setReconFilters((p) => ({ ...p, branchId: e.target.value }))}
                  className="mt-1 block rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs text-ink"
                >
                  <option value="all">All Branches</option>
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-[11px] font-semibold text-ink-muted">
                Method
                <select
                  value={reconFilters.method}
                  onChange={(e) => setReconFilters((p) => ({ ...p, method: e.target.value }))}
                  className="mt-1 block rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs text-ink"
                >
                  <option value="ALL">All Methods</option>
                  <option value="CASH">Cash</option>
                  <option value="UPI">UPI</option>
                  <option value="DEBIT_CARD">Debit Card</option>
                  <option value="CREDIT_CARD">Credit Card</option>
                  <option value="CARD">Card (Legacy)</option>
                  <option value="BANK_TRANSFER">Bank Transfer</option>
                </select>
              </label>
              <Button variant="secondary" size="sm" onClick={loadReconciliation}>
                <RefreshCw className={`size-3.5 ${reconLoading ? "animate-spin" : ""}`} /> Apply
              </Button>
            </div>
            <Button variant="secondary" size="sm" onClick={exportCsv}>
              <Download className="size-3.5" /> Export CSV
            </Button>
          </div>

          {reconLoading ? (
            <div className="h-32 animate-pulse rounded-xl bg-surface-muted" />
          ) : recon ? (
            <>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-xl border border-border bg-background p-3.5">
                  <p className="text-[11px] font-semibold text-ink-muted">Total Collected</p>
                  <p className="mt-1 text-xl font-bold text-ink">{fmtMoney(recon.summary.totalCollected)}</p>
                  <p className="mt-0.5 text-[10px] text-ink-muted">
                    Cash {fmtMoney(recon.summary.cash)} • UPI {fmtMoney(recon.summary.upi)}
                  </p>
                </div>
                <div className="rounded-xl border border-border bg-background p-3.5">
                  <p className="text-[11px] font-semibold text-ink-muted">Provider-Verified vs Manual</p>
                  <p className="mt-1 text-sm font-bold text-success">{fmtMoney(recon.summary.providerVerifiedAmount)} Verified</p>
                  <p className="text-xs font-semibold text-ink-muted">{fmtMoney(recon.summary.manualConfirmedAmount)} Manual</p>
                </div>
                <div className="rounded-xl border border-border bg-background p-3.5">
                  <p className="text-[11px] font-semibold text-ink-muted">Refunds &amp; Exceptions</p>
                  <p className="mt-1 text-xl font-bold text-danger">{fmtMoney(recon.summary.refundedAmount)}</p>
                  <p className="text-[10px] text-ink-muted">
                    Pending: {recon.summary.pendingCount} • Failed: {recon.summary.failedCount}
                  </p>
                </div>
                <div className="rounded-xl border border-border bg-background p-3.5">
                  <p className="text-[11px] font-semibold text-ink-muted">Reconciliation Mismatches</p>
                  <p className={`mt-1 text-xl font-bold ${recon.summary.mismatchCount > 0 ? "text-danger" : "text-success"}`}>
                    {recon.summary.mismatchCount}
                  </p>
                  <p className="text-[10px] text-ink-muted">Sale vs Payment rows check</p>
                </div>
              </div>

              <div className="overflow-x-auto rounded-xl border border-border">
                <table className="min-w-full divide-y divide-border text-xs">
                  <thead className="bg-surface-muted text-ink-muted">
                    <tr>
                      <th className="px-3 py-2 text-left font-semibold">Invoice</th>
                      <th className="px-3 py-2 text-left font-semibold">Branch</th>
                      <th className="px-3 py-2 text-left font-semibold">Method</th>
                      <th className="px-3 py-2 text-right font-semibold">Amount</th>
                      <th className="px-3 py-2 text-left font-semibold">Reference</th>
                      <th className="px-3 py-2 text-left font-semibold">Verification</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border bg-surface">
                    {(recon.transactions || []).length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-3 py-6 text-center text-ink-muted">
                          No payment records match the selected filters.
                        </td>
                      </tr>
                    ) : (
                      (recon.transactions || []).slice(0, 50).map((tx) => (
                        <tr key={tx.id}>
                          <td className="px-3 py-2 font-semibold text-ink">{tx.invoiceNumber || tx.saleNumber}</td>
                          <td className="px-3 py-2 text-ink-muted">{tx.branchName}</td>
                          <td className="px-3 py-2 text-ink">{tx.paymentMethod}</td>
                          <td className="px-3 py-2 text-right font-mono font-semibold text-ink">{fmtMoney(tx.amount)}</td>
                          <td className="px-3 py-2 font-mono text-[11px] text-ink-muted">{tx.referenceNumber || "—"}</td>
                          <td className="px-3 py-2">
                            <Badge
                              tone={
                                tx.confirmationType === "PROVIDER_VERIFIED"
                                  ? "success"
                                  : tx.confirmationType === "SIMULATED_DEV"
                                  ? "brand"
                                  : "warning"
                              }
                            >
                              {tx.confirmationType === "PROVIDER_VERIFIED"
                                ? "Verified"
                                : tx.confirmationType === "SIMULATED_DEV"
                                ? "Sandbox"
                                : "Manual"}
                            </Badge>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </>
          ) : null}
        </div>
      )}
    </section>
  );
}
