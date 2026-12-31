"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import QRCode from "qrcode";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  CreditCard,
  Plus,
  QrCode,
  RefreshCw,
  Trash2,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";

const STATE_TONES = {
  PENDING: "warning",
  PROCESSING: "brand",
  SUCCESS: "success",
  FAILED: "danger",
  CANCELLED: "neutral",
  EXPIRED: "danger",
  PARTIAL: "warning",
  REFUNDED: "neutral",
};

const STORAGE_KEY_PREFIX = "vv_pos_active_intent_";

function fmtMoney(v) {
  return `₹${Number(v || 0).toFixed(2)}`;
}

export function PosPaymentPanel({
  branchId,
  totalAmount = 0,
  paymentMethod = "CASH",
  splitPayments = [],
  onSplitPaymentsChange,
  allowPartial = false,
  onAllowPartialChange,
  onVerifiedIntent,
  onReferenceChange,
}) {
  const [effConfig, setEffConfig] = useState(null);
  const [loadingCfg, setLoadingCfg] = useState(false);
  const [activeIntent, setActiveIntent] = useState(null);
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [errMsg, setErrMsg] = useState("");
  const [manualRef, setManualRef] = useState("");
  const [selectedTerminalId, setSelectedTerminalId] = useState("");
  const [splitMode, setSplitMode] = useState(false);
  const [remainingSec, setRemainingSec] = useState(0);
  const pollRef = useRef(null);

  const storageKey = branchId ? `${STORAGE_KEY_PREFIX}${branchId}` : "";

  // Load effective branch payment configuration
  useEffect(() => {
    if (!branchId) return;
    let active = true;
    setLoadingCfg(true);
    fetch(`/api/v1/business/payment-config?branchId=${encodeURIComponent(branchId)}`, {
      cache: "no-store",
    })
      .then((r) => r.json())
      .then((json) => {
        if (!active) return;
        if (json?.success && json.data?.effective) {
          setEffConfig(json.data.effective);
          const firstTerm = (json.data.effective.terminals || []).find((t) => t.isActive);
          if (firstTerm) setSelectedTerminalId(firstTerm.terminalId);
        }
      })
      .catch(() => null)
      .finally(() => {
        if (active) setLoadingCfg(false);
      });
    return () => {
      active = false;
    };
  }, [branchId]);

  // Recover active intent after page refresh
  useEffect(() => {
    if (!storageKey || activeIntent) return;
    try {
      const savedId = window.sessionStorage.getItem(storageKey);
      if (!savedId) return;
      fetch(`/api/v1/pos/payments/intents/${encodeURIComponent(savedId)}`, { cache: "no-store" })
        .then((r) => r.json())
        .then((json) => {
          if (json?.success && json.data?.intent) {
            const it = json.data.intent;
            if (["PENDING", "PROCESSING", "SUCCESS"].includes(it.state)) {
              setActiveIntent(it);
            } else {
              window.sessionStorage.removeItem(storageKey);
            }
          }
        })
        .catch(() => null);
    } catch {
      // ignore storage errors
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storageKey]);

  // Render QR image from qrPayload or qrImageUrl
  useEffect(() => {
    let active = true;
    if (!activeIntent) {
      setQrDataUrl("");
      return;
    }
    if (activeIntent.qrImageUrl) {
      setQrDataUrl(activeIntent.qrImageUrl);
      return;
    }
    if (activeIntent.qrPayload) {
      QRCode.toDataURL(activeIntent.qrPayload, { width: 220, margin: 1 })
        .then((url) => {
          if (active) setQrDataUrl(url);
        })
        .catch(() => {
          if (active) setQrDataUrl("");
        });
    } else {
      setQrDataUrl("");
    }
    return () => {
      active = false;
    };
  }, [activeIntent]);

  // Expiry countdown ticker
  useEffect(() => {
    if (!activeIntent?.expiresAt || !["PENDING", "PROCESSING"].includes(activeIntent.state)) {
      setRemainingSec(0);
      return;
    }
    const tick = () => {
      const diff = Math.max(0, Math.floor((new Date(activeIntent.expiresAt).getTime() - Date.now()) / 1000));
      setRemainingSec(diff);
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [activeIntent]);

  // Poll provider verification for dynamic QR / terminal intents
  const checkStatus = useCallback(async (intentId) => {
    try {
      const res = await fetch(`/api/v1/pos/payments/intents/${encodeURIComponent(intentId)}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (json?.success && json.data?.intent) {
        const next = json.data.intent;
        setActiveIntent(next);
        if (next.state === "SUCCESS") {
          if (storageKey) window.sessionStorage.removeItem(storageKey);
          if (onVerifiedIntent) onVerifiedIntent(next);
          if (onReferenceChange) onReferenceChange(next.providerPaymentId || next.txnRef);
        }
      }
    } catch {
      // network interruption — keep polling gracefully
    }
  }, [onVerifiedIntent, onReferenceChange, storageKey]);

  useEffect(() => {
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
    if (
      activeIntent &&
      ["DYNAMIC_UPI_QR", "CARD_TERMINAL"].includes(activeIntent.flowType) &&
      ["PENDING", "PROCESSING"].includes(activeIntent.state)
    ) {
      pollRef.current = setInterval(() => {
        checkStatus(activeIntent.id);
      }, 3000);
    }
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [activeIntent, checkStatus]);

  const initiateIntent = async (mode, overrideMethod = paymentMethod, overrideAmount = totalAmount) => {
    if (!branchId || overrideAmount <= 0) return;
    setBusy(true);
    setErrMsg("");
    try {
      const res = await fetch("/api/v1/pos/payments/intents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          branchId,
          method: overrideMethod,
          amount: Number(overrideAmount),
          mode,
          terminalId: selectedTerminalId || null,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || "Unable to initiate payment request.");
      }
      const it = json.data.intent;
      setActiveIntent(it);
      if (storageKey) {
        try {
          window.sessionStorage.setItem(storageKey, it.id);
        } catch {
          // ignore
        }
      }
    } catch (err) {
      setErrMsg(err.message || "Payment initiation failed.");
    } finally {
      setBusy(false);
    }
  };

  const performIntentAction = async (action, extra = {}) => {
    if (!activeIntent) return;
    setBusy(true);
    setErrMsg("");
    try {
      const res = await fetch(`/api/v1/pos/payments/intents/${encodeURIComponent(activeIntent.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...extra }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || `Action ${action} failed.`);
      }
      const next = json.data.intent;
      setActiveIntent(next);
      if (next.state === "SUCCESS") {
        if (storageKey) window.sessionStorage.removeItem(storageKey);
        if (onVerifiedIntent) onVerifiedIntent(next);
        if (onReferenceChange) onReferenceChange(next.providerPaymentId || next.txnRef);
      } else if (["CANCELLED", "EXPIRED"].includes(next.state) && storageKey) {
        window.sessionStorage.removeItem(storageKey);
      }
    } catch (err) {
      setErrMsg(err.message || "Action failed.");
    } finally {
      setBusy(false);
    }
  };

  const splitTotal = useMemo(
    () => (splitPayments || []).reduce((s, r) => s + Number(r.amount || 0), 0),
    [splitPayments]
  );
  const splitRemaining = Math.max(0, Number(totalAmount || 0) - splitTotal);

  const addSplitRow = () => {
    if (!onSplitPaymentsChange) return;
    onSplitPaymentsChange([
      ...(splitPayments || []),
      { method: "CASH", amount: splitRemaining > 0 ? splitRemaining.toFixed(2) : "", referenceNumber: "" },
    ]);
  };

  const updateSplitRow = (idx, patch) => {
    if (!onSplitPaymentsChange) return;
    onSplitPaymentsChange(splitPayments.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
  };

  const removeSplitRow = (idx) => {
    if (!onSplitPaymentsChange) return;
    onSplitPaymentsChange(splitPayments.filter((_, i) => i !== idx));
  };

  const isUpi = paymentMethod === "UPI";
  const isCard = paymentMethod === "CARD" || paymentMethod === "DEBIT_CARD" || paymentMethod === "CREDIT_CARD";
  const isIntegrated = effConfig?.processingMode === "INTEGRATED" && effConfig?.merchant?.provider !== "NONE";
  const canSplit = effConfig?.enabledMethods?.SPLIT !== false;
  const canPartial = effConfig?.enabledMethods?.PARTIAL !== false;

  return (
    <div className="space-y-2.5 rounded-xl border border-border bg-surface-subtle p-3 text-xs">
      {/* Status header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge tone={isIntegrated ? "brand" : "neutral"}>
            {loadingCfg ? "Loading..." : isIntegrated ? `${effConfig.merchant.provider} (${effConfig.merchant.environment})` : "Manual Mode"}
          </Badge>
          {effConfig?.merchantSource === "BRANCH_OVERRIDE" && (
            <Badge tone="brand">Branch Override</Badge>
          )}
        </div>
        {canSplit && onSplitPaymentsChange && (
          <button
            type="button"
            onClick={() => {
              const next = !splitMode;
              setSplitMode(next);
              if (next && (!splitPayments || splitPayments.length === 0)) {
                onSplitPaymentsChange([
                  { method: "CASH", amount: "", referenceNumber: "" },
                  { method: "UPI", amount: "", referenceNumber: "" },
                ]);
              } else if (!next) {
                onSplitPaymentsChange([]);
              }
            }}
            className="text-[11px] font-semibold text-brand-600 hover:underline"
          >
            {splitMode ? "Use Single Payment" : "+ Split / Partial Payment"}
          </button>
        )}
      </div>

      {errMsg && (
        <div className="flex items-start gap-1.5 rounded-lg border border-danger/40 bg-danger-50/70 px-2.5 py-2 text-[11px] text-danger">
          <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
          <span>{errMsg}</span>
        </div>
      )}

      {/* Split & Partial Builder */}
      {splitMode && onSplitPaymentsChange && (
        <div className="space-y-2 rounded-lg border border-border bg-surface p-2.5">
          <div className="flex items-center justify-between text-[11px] font-semibold text-ink">
            <span>Split Payment Breakdown</span>
            <span className={splitRemaining > 0.01 ? "text-warning" : "text-success"}>
              Remaining: {fmtMoney(splitRemaining)}
            </span>
          </div>
          {(splitPayments || []).map((row, idx) => (
            <div key={idx} className="grid grid-cols-12 gap-1.5 items-center">
              <select
                value={row.method}
                onChange={(e) => updateSplitRow(idx, { method: e.target.value })}
                className="col-span-4 rounded-lg border border-border bg-background px-2 py-1 text-[11px] text-ink"
              >
                <option value="CASH">Cash</option>
                <option value="UPI">UPI</option>
                <option value="DEBIT_CARD">Debit Card</option>
                <option value="CREDIT_CARD">Credit Card</option>
                <option value="BANK_TRANSFER">Bank Transfer</option>
              </select>
              <input
                type="number"
                min="0"
                step="0.01"
                placeholder="Amount"
                value={row.amount}
                onChange={(e) => updateSplitRow(idx, { amount: e.target.value })}
                className="col-span-4 rounded-lg border border-border bg-background px-2 py-1 text-[11px] text-ink"
              />
              <input
                type="text"
                placeholder="Ref #"
                value={row.referenceNumber || ""}
                onChange={(e) => updateSplitRow(idx, { referenceNumber: e.target.value })}
                className="col-span-3 rounded-lg border border-border bg-background px-2 py-1 text-[11px] text-ink"
              />
              <button
                type="button"
                onClick={() => removeSplitRow(idx)}
                className="col-span-1 flex justify-center text-danger"
                aria-label="Remove split row"
              >
                <Trash2 className="size-3.5" />
              </button>
            </div>
          ))}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={addSplitRow}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand-600 hover:underline"
            >
              <Plus className="size-3" /> Add Payment Line
            </button>
            {canPartial && onAllowPartialChange && (
              <label className="inline-flex items-center gap-1.5 text-[11px] text-ink-muted">
                <input
                  type="checkbox"
                  checked={Boolean(allowPartial)}
                  onChange={(e) => onAllowPartialChange(e.target.checked)}
                />
                Allow Partial Payment
              </label>
            )}
          </div>
        </div>
      )}

      {/* UPI Dynamic / Static QR Controls */}
      {!splitMode && isUpi && totalAmount > 0 && !activeIntent && (
        <div className="flex flex-wrap gap-2">
          {isIntegrated && (
            <button
              type="button"
              disabled={busy}
              onClick={() => initiateIntent("DYNAMIC_QR", "UPI", totalAmount)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
            >
              <QrCode className="size-3.5" />
              {busy ? "Generating..." : `Generate Dynamic QR (${fmtMoney(totalAmount)})`}
            </button>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={() => initiateIntent("STATIC_QR", "UPI", totalAmount)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-1.5 text-[11px] font-semibold text-ink hover:bg-surface-muted disabled:opacity-50"
          >
            <QrCode className="size-3.5" />
            Show Static Merchant UPI QR
          </button>
        </div>
      )}

      {/* Card Terminal Controls */}
      {!splitMode && isCard && totalAmount > 0 && !activeIntent && (
        <div className="flex flex-wrap items-center gap-2">
          {(effConfig?.terminals || []).length > 0 && (
            <select
              value={selectedTerminalId}
              onChange={(e) => setSelectedTerminalId(e.target.value)}
              className="rounded-lg border border-border bg-surface px-2.5 py-1.5 text-[11px] text-ink"
            >
              {(effConfig.terminals || []).map((t) => (
                <option key={t.id} value={t.terminalId}>
                  {t.label} ({t.terminalId})
                </option>
              ))}
            </select>
          )}
          {isIntegrated && effConfig?.capabilities?.cardTerminal && (
            <button
              type="button"
              disabled={busy}
              onClick={() => initiateIntent("TERMINAL", paymentMethod, totalAmount)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
            >
              <CreditCard className="size-3.5" />
              {busy ? "Sending..." : `Send to Card Terminal`}
            </button>
          )}
          <span className="text-[11px] text-ink-muted">
            Or swipe on standalone EDC machine &amp; enter Ref # below.
          </span>
        </div>
      )}

      {/* Active Payment Intent Display */}
      {activeIntent && (
        <div className="space-y-2.5 rounded-xl border border-border bg-surface p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Badge tone={STATE_TONES[activeIntent.state] || "neutral"}>{activeIntent.state}</Badge>
              {activeIntent.confirmationType && (
                <Badge tone={activeIntent.confirmationType === "PROVIDER_VERIFIED" ? "success" : activeIntent.confirmationType === "SIMULATED_DEV" ? "brand" : "warning"}>
                  {activeIntent.confirmationType.replace(/_/g, " ")}
                </Badge>
              )}
              {activeIntent.isSimulated && <Badge tone="warning">DEV SANDBOX</Badge>}
            </div>
            <span className="font-mono text-[10px] text-ink-muted">{activeIntent.txnRef}</span>
          </div>

          {qrDataUrl && ["PENDING", "PROCESSING"].includes(activeIntent.state) && (
            <div className="flex flex-col items-center py-2">
              <img
                src={qrDataUrl}
                alt="Payment QR Code"
                className="h-44 w-44 rounded-lg border border-border bg-white p-1.5 object-contain"
              />
              <p className="mt-1.5 text-sm font-bold text-ink">{fmtMoney(activeIntent.amount)}</p>
              {activeIntent.staticUpiId && (
                <p className="font-mono text-[10px] text-ink-muted">{activeIntent.staticUpiId}</p>
              )}
              {remainingSec > 0 && (
                <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-warning">
                  <Clock className="size-3" /> Expires in {Math.floor(remainingSec / 60)}:{String(remainingSec % 60).padStart(2, "0")}
                </p>
              )}
            </div>
          )}

          {activeIntent.state === "SUCCESS" && (
            <div className="flex items-center gap-2 rounded-lg bg-success-50/70 px-3 py-2 text-[11px] text-success">
              <CheckCircle2 className="size-4 shrink-0" />
              <span>
                Payment confirmed ({activeIntent.confirmationType?.replace(/_/g, " ") || "CONFIRMED"}) — Ref:{" "}
                <strong className="font-mono">{activeIntent.providerPaymentId || activeIntent.txnRef}</strong>
                {activeIntent.latePayment ? " (Late payment after QR expiry)" : ""}
              </span>
            </div>
          )}

          {activeIntent.failureReason && (
            <div className="flex items-center gap-2 rounded-lg bg-danger-50/70 px-3 py-2 text-[11px] text-danger">
              <XCircle className="size-4 shrink-0" />
              <span>{activeIntent.failureReason}</span>
            </div>
          )}

          {/* Controls */}
          <div className="flex flex-wrap items-center gap-1.5 border-t border-border pt-2">
            {activeIntent.flowType === "STATIC_UPI_QR" && activeIntent.state === "PENDING" && (
              <>
                <input
                  type="text"
                  placeholder="UTR / Ref # (optional)"
                  value={manualRef}
                  onChange={(e) => setManualRef(e.target.value)}
                  className="w-36 rounded-lg border border-border bg-background px-2 py-1 text-[11px] text-ink"
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => performIntentAction("MANUAL_CONFIRM", { referenceNumber: manualRef })}
                  className="rounded-lg bg-success px-2.5 py-1 text-[11px] font-semibold text-white hover:opacity-90"
                >
                  Confirm Received (Manual)
                </button>
              </>
            )}

            {activeIntent.isSimulated && ["PENDING", "PROCESSING"].includes(activeIntent.state) && (
              <button
                type="button"
                disabled={busy}
                onClick={() => performIntentAction("SIMULATE_SANDBOX", { outcome: "SUCCESS" })}
                className="rounded-lg bg-brand-600 px-2.5 py-1 text-[11px] font-semibold text-white"
              >
                Simulate Sandbox Success
              </button>
            )}

            {["PENDING", "PROCESSING"].includes(activeIntent.state) && (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => checkStatus(activeIntent.id)}
                  className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1 text-[11px] font-semibold text-ink"
                >
                  <RefreshCw className="size-3" /> Check Status
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => performIntentAction("CANCEL")}
                  className="rounded-lg border border-danger/40 px-2.5 py-1 text-[11px] font-semibold text-danger"
                >
                  Cancel
                </button>
              </>
            )}

            {["FAILED", "EXPIRED", "CANCELLED"].includes(activeIntent.state) && (
              <button
                type="button"
                disabled={busy}
                onClick={() => performIntentAction("REGENERATE")}
                className="inline-flex items-center gap-1 rounded-lg bg-brand-600 px-2.5 py-1 text-[11px] font-semibold text-white"
              >
                <RefreshCw className="size-3" /> Regenerate / Retry
              </button>
            )}

            {activeIntent.state === "SUCCESS" && (
              <button
                type="button"
                onClick={() => setActiveIntent(null)}
                className="text-[11px] font-semibold text-ink-muted hover:underline"
              >
                Dismiss
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
