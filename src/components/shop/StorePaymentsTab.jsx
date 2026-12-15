"use client";

import { useCallback, useEffect, useState } from "react";
import { useFlash } from "@/components/providers/FlashNotificationProvider";
import { useTranslation } from "@/components/providers/LanguageProvider";
import { Badge } from "@/components/ui/Badge";
import {
  MOCK_PAYMENT_OUTCOMES,
  normalizePaymentConfig,
  PAYMENT_STATUS_OPTIONS,
  processMockPayment,
} from "@/lib/shop/payments";

const PAYMENT_STATUS_TONES = {
  PAID: "success",
  PENDING: "warning",
  FAILED: "danger",
  REFUNDED: "neutral",
  PARTIALLY_REFUNDED: "brand",
};

export default function StorePaymentsTab({
  shop,
  permissions,
  onShopUpdated,
  onNavigateTab,
}) {
  const flash = useFlash();
  const { formatCurrency } = useTranslation();
  const canManageSettings = Boolean(permissions?.canManageSettings);
  const canManageOrders = Boolean(permissions?.canManagePayments || permissions?.canApproveRefunds);
  const hasStore = Boolean(shop?.id);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [config, setConfig] = useState(() => normalizePaymentConfig(shop?.paymentConfig));
  const [summary, setSummary] = useState({
    totalOrders: 0,
    paidAmount: 0,
    pendingCount: 0,
    failedCount: 0,
    refundedAmount: 0,
  });
  const [transactions, setTransactions] = useState([]);
  const [statusFilter, setStatusFilter] = useState("ALL");

  // Mock simulator state
  const [simOutcome, setSimOutcome] = useState("SUCCESS");
  const [simAmount, setSimAmount] = useState("499");
  const [simResult, setSimResult] = useState(null);

  const loadPayments = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/v1/shop/payments", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || "Failed to load payment data.");
      }
      setConfig(json.data?.paymentConfig || normalizePaymentConfig({}));
      setSummary(json.data?.summary || {});
      setTransactions(json.data?.transactions || []);
    } catch (err) {
      setError(err.message || "Unable to load payment management.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPayments();
  }, [loadPayments]);

  const handleSaveConfig = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const res = await fetch("/api/v1/shop/payments", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          paymentConfig: {
            ...config,
            cod: {
              ...config.cod,
              maxOrderAmount:
                config.cod.maxOrderAmount !== null && config.cod.maxOrderAmount !== ""
                  ? Number(config.cod.maxOrderAmount)
                  : null,
            },
          },
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || "Failed to save payment configuration.");
      }
      flash.success("Storefront payment configuration saved.");
      await loadPayments();
      if (onShopUpdated) await onShopUpdated();
    } catch (err) {
      const msg = err.message || "Unable to save payment configuration.";
      setError(msg);
      flash.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateOrderPayment = async (saleOrderId, paymentStatus) => {
    setError("");
    try {
      const res = await fetch(`/api/v1/shop/payments/${saleOrderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paymentStatus }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || "Failed to update payment status.");
      }
      flash.success(`Payment status updated to ${paymentStatus}.`);
      await loadPayments();
    } catch (err) {
      const msg = err.message || "Unable to update payment status.";
      setError(msg);
      flash.error(msg);
    }
  };

  const handleRunMockSimulation = () => {
    const res = processMockPayment({
      outcome: simOutcome,
      amount: Number(simAmount || 0),
    });
    setSimResult(res);
  };

  if (!hasStore) {
    return (
      <div className="rounded-[var(--radius-xl)] border border-border bg-surface p-6 text-center shadow-[var(--shadow-card)]">
        <h2 className="text-base font-semibold text-ink">Create Your Online Store First</h2>
        <p className="mt-1 text-xs text-ink-muted">
          Configure your online store before managing Cash on Delivery, mock online payments, and transaction history.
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

  const filteredTx = transactions.filter((t) =>
    statusFilter === "ALL" ? true : t.paymentStatus === statusFilter
  );

  return (
    <div className="space-y-6">
      {/* Development Mock Notice */}
      <div className="rounded-[var(--radius-xl)] border border-border-strong bg-warning-50/70 p-4 text-xs text-ink dark:bg-warning-50/20">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="warning">Mock Payment Mode (Development)</Badge>
          <span className="font-semibold">
            Simulated payments only — no real bank, card, or UPI gateway transactions occur.
          </span>
        </div>
        <p className="mt-1 text-ink-muted">
          Transactions generated by the mock online method are prefixed with <code className="font-mono">MOCK-DEV-</code> and isolated from real banking. The provider interface is ready for future gateway integration.
        </p>
      </div>

      {error ? (
        <div role="alert" className="rounded-xl border border-danger-200 bg-danger-50 px-4 py-3 text-xs text-danger dark:bg-danger-50/40">
          {error}
        </div>
      ) : null}

      {/* Summary KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-[var(--radius-xl)] border border-border bg-surface p-4 shadow-[var(--shadow-card)]">
          <p className="text-xs font-semibold text-ink-muted">Collected (Paid)</p>
          <p className="mt-1.5 text-2xl font-bold text-ink">{formatCurrency(summary.paidAmount)}</p>
        </div>
        <div className="rounded-[var(--radius-xl)] border border-border bg-surface p-4 shadow-[var(--shadow-card)]">
          <p className="text-xs font-semibold text-ink-muted">Pending Payments</p>
          <p className="mt-1.5 text-2xl font-bold text-ink">{summary.pendingCount}</p>
        </div>
        <div className="rounded-[var(--radius-xl)] border border-border bg-surface p-4 shadow-[var(--shadow-card)]">
          <p className="text-xs font-semibold text-ink-muted">Failed Payments</p>
          <p className="mt-1.5 text-2xl font-bold text-ink">{summary.failedCount}</p>
        </div>
        <div className="rounded-[var(--radius-xl)] border border-border bg-surface p-4 shadow-[var(--shadow-card)]">
          <p className="text-xs font-semibold text-ink-muted">Total Refunded</p>
          <p className="mt-1.5 text-2xl font-bold text-ink">{formatCurrency(summary.refundedAmount)}</p>
        </div>
      </div>

      {/* Business Payment Configuration */}
      <form
        onSubmit={handleSaveConfig}
        className="space-y-5 rounded-[var(--radius-xl)] border border-border bg-surface p-5 shadow-[var(--shadow-card)]"
      >
        <h2 className="text-base font-semibold text-ink">Business-Level Payment Configuration</h2>

        <div className="grid gap-5 lg:grid-cols-2">
          {/* COD */}
          <div className="space-y-3 rounded-xl border border-border bg-background p-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-ink">Cash on Delivery (COD)</h3>
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-ink">
                <input
                  type="checkbox"
                  disabled={!canManageSettings}
                  checked={config.cod.isEnabled}
                  onChange={(e) =>
                    setConfig((p) => ({
                      ...p,
                      cod: { ...p.cod, isEnabled: e.target.checked },
                    }))
                  }
                  className="h-4 w-4 accent-brand-600"
                />
                <span>Enabled</span>
              </label>
            </div>
            <label className="block">
              <span className="block text-[11px] font-semibold text-ink-muted">Display Label</span>
              <input
                type="text"
                maxLength={60}
                disabled={!canManageSettings}
                value={config.cod.label}
                onChange={(e) =>
                  setConfig((p) => ({ ...p, cod: { ...p.cod, label: e.target.value } }))
                }
                className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-1.5 text-xs text-ink"
              />
            </label>
            <label className="block">
              <span className="block text-[11px] font-semibold text-ink-muted">
                Max COD Order Amount (₹, optional)
              </span>
              <input
                type="number"
                min="0"
                step="0.01"
                placeholder="No limit"
                disabled={!canManageSettings}
                value={config.cod.maxOrderAmount ?? ""}
                onChange={(e) =>
                  setConfig((p) => ({
                    ...p,
                    cod: {
                      ...p.cod,
                      maxOrderAmount: e.target.value === "" ? null : e.target.value,
                    },
                  }))
                }
                className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-1.5 text-xs text-ink"
              />
            </label>
            <label className="block">
              <span className="block text-[11px] font-semibold text-ink-muted">Customer Instructions</span>
              <input
                type="text"
                maxLength={200}
                disabled={!canManageSettings}
                value={config.cod.instructions}
                onChange={(e) =>
                  setConfig((p) => ({
                    ...p,
                    cod: { ...p.cod, instructions: e.target.value },
                  }))
                }
                className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-1.5 text-xs text-ink"
              />
            </label>
          </div>

          {/* Mock Online Payment */}
          <div className="space-y-3 rounded-xl border border-border bg-background p-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-ink">Mock Online Payment (Dev Sandbox)</h3>
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-ink">
                <input
                  type="checkbox"
                  disabled={!canManageSettings}
                  checked={config.mockOnline.isEnabled}
                  onChange={(e) =>
                    setConfig((p) => ({
                      ...p,
                      mockOnline: { ...p.mockOnline, isEnabled: e.target.checked },
                    }))
                  }
                  className="h-4 w-4 accent-brand-600"
                />
                <span>Enabled</span>
              </label>
            </div>
            <label className="block">
              <span className="block text-[11px] font-semibold text-ink-muted">Display Label</span>
              <input
                type="text"
                maxLength={80}
                disabled={!canManageSettings}
                value={config.mockOnline.label}
                onChange={(e) =>
                  setConfig((p) => ({
                    ...p,
                    mockOnline: { ...p.mockOnline, label: e.target.value },
                  }))
                }
                className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-1.5 text-xs text-ink"
              />
            </label>
            <label className="block">
              <span className="block text-[11px] font-semibold text-ink-muted">
                Default Simulated Outcome
              </span>
              <select
                disabled={!canManageSettings}
                value={config.mockOnline.defaultOutcome}
                onChange={(e) =>
                  setConfig((p) => ({
                    ...p,
                    mockOnline: { ...p.mockOnline, defaultOutcome: e.target.value },
                  }))
                }
                className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-1.5 text-xs text-ink"
              >
                {MOCK_PAYMENT_OUTCOMES.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2 pt-1 text-xs text-ink">
              <input
                type="checkbox"
                disabled={!canManageSettings}
                checked={config.mockOnline.allowOutcomeSelection}
                onChange={(e) =>
                  setConfig((p) => ({
                    ...p,
                    mockOnline: {
                      ...p.mockOnline,
                      allowOutcomeSelection: e.target.checked,
                    },
                  }))
                }
                className="h-4 w-4 accent-brand-600"
              />
              <span>Allow selecting Success / Pending / Failed during checkout testing</span>
            </label>
          </div>
        </div>

        {canManageSettings ? (
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-brand-600 px-5 py-2 text-xs font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save Payment Configuration"}
            </button>
          </div>
        ) : null}
      </form>

      {/* Mock Payment Outcome Simulator */}
      <section className="space-y-3 rounded-[var(--radius-xl)] border border-border bg-surface p-5 shadow-[var(--shadow-card)]">
        <h3 className="text-sm font-semibold text-ink">Mock Payment Simulator (Development)</h3>
        <div className="flex flex-wrap items-end gap-3">
          <label className="block text-xs">
            <span className="block font-semibold text-ink-muted">Simulated Outcome</span>
            <select
              value={simOutcome}
              onChange={(e) => setSimOutcome(e.target.value)}
              className="mt-1 rounded-xl border border-border bg-background px-3 py-2 text-xs text-ink"
            >
              {MOCK_PAYMENT_OUTCOMES.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs">
            <span className="block font-semibold text-ink-muted">Test Amount (₹)</span>
            <input
              type="number"
              min="0"
              value={simAmount}
              onChange={(e) => setSimAmount(e.target.value)}
              className="mt-1 rounded-xl border border-border bg-background px-3 py-2 text-xs text-ink"
            />
          </label>
          <button
            type="button"
            onClick={handleRunMockSimulation}
            className="rounded-xl border border-border bg-background px-4 py-2 text-xs font-semibold text-ink hover:bg-surface-muted"
          >
            Simulate Mock Transaction
          </button>
        </div>
        {simResult ? (
          <div className="rounded-xl border border-border bg-background p-3 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={PAYMENT_STATUS_TONES[simResult.paymentStatus] || "neutral"}>
                {simResult.paymentStatus}
              </Badge>
              <Badge tone="warning">MOCK (DEV ONLY)</Badge>
              <code className="font-mono text-[11px] text-ink">{simResult.referenceNumber}</code>
            </div>
            <p className="mt-1 text-ink-muted">{simResult.message || simResult.error}</p>
          </div>
        ) : null}
      </section>

      {/* Payment Transaction History */}
      <section className="space-y-3 rounded-[var(--radius-xl)] border border-border bg-surface p-5 shadow-[var(--shadow-card)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-ink">Payment Transaction History</h3>
            <p className="text-xs text-ink-muted">
              Manage online order payment statuses and track refunds.
            </p>
          </div>
          <select
            aria-label="Filter by payment status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-border bg-background px-3 py-1.5 text-xs text-ink"
          >
            <option value="ALL">All Payment Statuses</option>
            {PAYMENT_STATUS_OPTIONS.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <div className="h-32 animate-pulse rounded-xl bg-surface-muted" />
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-border text-left text-xs">
              <thead className="bg-surface-muted text-ink-muted">
                <tr>
                  <th scope="col" className="px-4 py-2.5 font-semibold">Order &amp; Reference</th>
                  <th scope="col" className="px-4 py-2.5 font-semibold">Method</th>
                  <th scope="col" className="px-4 py-2.5 font-semibold">Amount</th>
                  <th scope="col" className="px-4 py-2.5 font-semibold">Payment Status</th>
                  <th scope="col" className="px-4 py-2.5 font-semibold">Refund Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredTx.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-ink-muted">
                      No online payment transactions found.
                    </td>
                  </tr>
                ) : (
                  filteredTx.map((tx) => (
                    <tr key={tx.saleOrderId}>
                      <td className="px-4 py-2.5">
                        <div className="font-semibold text-ink">{tx.orderNumber}</div>
                        <div className="font-mono text-[11px] text-ink-muted">
                          {tx.referenceNumber || "No reference"}
                        </div>
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-medium text-ink">{tx.paymentMethod}</span>
                          {tx.isMock ? <Badge tone="warning">MOCK</Badge> : null}
                        </div>
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="font-semibold text-ink">{formatCurrency(tx.totalAmount)}</div>
                        {tx.refundedAmount > 0 ? (
                          <div className="text-[11px] text-danger">
                            Refunded: {formatCurrency(tx.refundedAmount)}
                          </div>
                        ) : null}
                      </td>
                      <td className="px-4 py-2.5">
                        <select
                          aria-label={`Payment status for ${tx.orderNumber}`}
                          disabled={!canManageOrders}
                          value={tx.paymentStatus}
                          onChange={(e) =>
                            handleUpdateOrderPayment(tx.saleOrderId, e.target.value)
                          }
                          className="rounded-lg border border-border bg-background px-2.5 py-1 text-xs text-ink"
                        >
                          {PAYMENT_STATUS_OPTIONS.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-2.5">
                        <Badge tone={tx.refundStatus === "PROCESSED" ? "brand" : "neutral"}>
                          {tx.refundStatus}
                        </Badge>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
