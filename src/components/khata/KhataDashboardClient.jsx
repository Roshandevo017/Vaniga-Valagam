"use client";

import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { ErrorState } from "@/components/ui/EmptyState";
import { CardSkeleton, TableSkeleton } from "@/components/ui/LoadingState";
import { useFlash } from "@/components/providers/FlashNotificationProvider";
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Bell,
  BookOpen,
  Download,
  FileSpreadsheet,
  RefreshCw,
  RotateCcw,
  Save,
  Settings2,
  X,
} from "lucide-react";

function money(val) {
  return `₹${Number(val || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function KhataDashboardClient() {
  const flash = useFlash();
  const [tab, setTab] = useState("ACCOUNTS");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [data, setData] = useState(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("ALL");

  const [selectedCustomerId, setSelectedCustomerId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const [payForm, setPayForm] = useState({ amount: "", paymentMethod: "CASH", referenceNumber: "", note: "", isAdvance: false });
  const [limitForm, setLimitForm] = useState({ isEnabled: true, creditLimit: "10000", dueDays: "30", notes: "" });
  const [adjForm, setAdjForm] = useState({ direction: "CREDIT", amount: "", note: "" });
  const [reverseState, setReverseState] = useState({ entryId: null, reason: "" });
  const [settingsDraft, setSettingsDraft] = useState(null);
  const [busy, setBusy] = useState(false);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/v1/khata", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json?.success) throw new Error(json?.error?.message || "Unable to load Digital Khata.");
      setData(json.data);
      setSettingsDraft(json.data.settings);
    } catch (err) {
      setError(err.message || "Unable to load Digital Khata.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const loadCustomerDetail = useCallback(async (customerId) => {
    if (!customerId) return;
    setSelectedCustomerId(customerId);
    setDetailLoading(true);
    try {
      const res = await fetch(`/api/v1/khata/accounts/${customerId}`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json?.success) throw new Error(json?.error?.message || "Failed to load ledger.");
      setDetail(json.data);
      setLimitForm({
        isEnabled: Boolean(json.data.account?.isEnabled),
        creditLimit: String(json.data.account?.creditLimit ?? 10000),
        dueDays: String(json.data.account?.dueDays ?? 30),
        notes: json.data.account?.notes || "",
      });
    } catch (err) {
      flash.error(err.message || "Unable to open ledger.");
    } finally {
      setDetailLoading(false);
    }
  }, [flash]);

  async function handleSaveAccount(e) {
    e.preventDefault();
    if (!selectedCustomerId) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/v1/khata/accounts/${selectedCustomerId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          isEnabled: limitForm.isEnabled,
          creditLimit: Number(limitForm.creditLimit),
          dueDays: Number(limitForm.dueDays),
          notes: limitForm.notes,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) throw new Error(json?.error?.message || "Failed to save credit account.");
      flash.success("Customer credit account updated.");
      await Promise.all([loadCustomerDetail(selectedCustomerId), loadOverview()]);
    } catch (err) {
      flash.error(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleRecordPayment(e) {
    e.preventDefault();
    if (!selectedCustomerId) return;
    setBusy(true);
    try {
      const res = await fetch("/api/v1/khata/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: payForm.isAdvance ? "ADVANCE" : "PAYMENT",
          customerId: selectedCustomerId,
          amount: Number(payForm.amount),
          paymentMethod: payForm.paymentMethod,
          referenceNumber: payForm.referenceNumber || null,
          note: payForm.note || "",
          idempotencyKey: `ui-pay-${selectedCustomerId}-${Date.now()}`,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) throw new Error(json?.error?.message || "Failed to record payment.");
      flash.success(`Receipt ${json.data.entry.receiptNumber} recorded.`);
      setPayForm({ amount: "", paymentMethod: "CASH", referenceNumber: "", note: "", isAdvance: false });
      await Promise.all([loadCustomerDetail(selectedCustomerId), loadOverview()]);
    } catch (err) {
      flash.error(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleAdjustment(e) {
    e.preventDefault();
    if (!selectedCustomerId) return;
    setBusy(true);
    try {
      const res = await fetch("/api/v1/khata/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "ADJUSTMENT",
          customerId: selectedCustomerId,
          direction: adjForm.direction,
          amount: Number(adjForm.amount),
          note: adjForm.note,
          idempotencyKey: `ui-adj-${selectedCustomerId}-${Date.now()}`,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) throw new Error(json?.error?.message || "Adjustment failed.");
      flash.success("Immutable adjustment entry posted.");
      setAdjForm({ direction: "CREDIT", amount: "", note: "" });
      await Promise.all([loadCustomerDetail(selectedCustomerId), loadOverview()]);
    } catch (err) {
      flash.error(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleReverse(e) {
    e.preventDefault();
    if (!reverseState.entryId) return;
    setBusy(true);
    try {
      const res = await fetch("/api/v1/khata/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "REVERSE",
          entryId: reverseState.entryId,
          reason: reverseState.reason,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) throw new Error(json?.error?.message || "Reversal failed.");
      flash.success("Reversal entry posted (original transaction preserved).");
      setReverseState({ entryId: null, reason: "" });
      await Promise.all([loadCustomerDetail(selectedCustomerId), loadOverview()]);
    } catch (err) {
      flash.error(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleSendReminders() {
    setBusy(true);
    try {
      const res = await fetch("/api/v1/khata/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "SEND_REMINDERS" }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) throw new Error(json?.error?.message || "Reminder scan failed.");
      flash.info(`Checked ${json.data.checkedCount} customers; triggered ${json.data.triggeredCount} reminder(s).`);
    } catch (err) {
      flash.error(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleSingleReminder(customer, amount) {
    setBusy(true);
    try {
      const res = await fetch("/api/v1/notifications/messaging/dispatch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "CREDIT_PAYMENT_REMINDER",
          customerId: customer.customerId || customer.id,
          dueAmount: amount,
          dueDate: customer.nextDueDate ? new Date(customer.nextDueDate).toLocaleDateString("en-IN") : "At earliest convenience",
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) throw new Error(json?.error?.message || "Failed to send reminder.");
      const st = json.data?.results?.[0]?.status;
      flash.info(st === "CONFIG_REQUIRED" ? "Reminder logged as CONFIG_REQUIRED (configure WhatsApp/SMS)." : `Reminder status: ${st || "PROCESSED"}`);
    } catch (err) {
      flash.error(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveSettings(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/v1/khata", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settingsDraft),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) throw new Error(json?.error?.message || "Failed to save settings.");
      flash.success("Khata settings saved.");
      await loadOverview();
    } catch (err) {
      flash.error(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (loading && !data) {
    return (
      <div className="space-y-4">
        <CardSkeleton count={4} />
        <TableSkeleton rows={6} columns={6} />
      </div>
    );
  }

  if (error && !data) {
    return <ErrorState title="Digital Khata Unavailable" message={error} onRetry={loadOverview} />;
  }

  const stats = data?.stats || {};
  const aging = stats.aging || {};
  const perms = data?.permissions || {};
  const customers = (data?.customers || []).filter((c) => {
    const q = search.trim().toLowerCase();
    if (q && ![c.fullName, c.phone, c.email].filter(Boolean).some((v) => String(v).toLowerCase().includes(q))) {
      return false;
    }
    if (filter === "OUTSTANDING") return c.outstandingBalance > 0;
    if (filter === "OVERDUE") return c.isOverdue;
    if (filter === "ENABLED") return c.isEnabled;
    return true;
  });

  return (
    <div className="space-y-5">
      {!data?.entitlement?.allowed && (
        <div className="flex items-start gap-3 rounded-2xl border border-danger/30 bg-danger-50/70 p-4 text-xs text-ink">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-danger" />
          <div>
            <strong>Subscription Plan Notice:</strong> Digital Khata credit sales are restricted on your{" "}
            <code className="font-mono">{data?.entitlement?.planCode}</code> plan. Upgrade or enable{" "}
            <code className="font-mono">KHATA_LEDGER</code> in Super Admin Feature Management.
          </div>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi label="Total Credit Exposure" value={money(stats.totalExposure)} sub={`${stats.activeAccounts ?? 0} active credit account(s)`} />
        <Kpi label="Total Overdue" value={money(stats.totalOverdue)} sub={`${stats.overdueCount ?? 0} overdue customer(s)`} tone="danger" />
        <Kpi label="Advance Credits" value={money(stats.totalAdvance)} sub="Customer advance balances" tone="success" />
        <Kpi label="Immutable Ledger Entries" value={stats.totalEntries ?? 0} sub="Never deleted • reversal-safe" />
      </div>

      {/* Aging Report Strip */}
      <div className="rounded-2xl border border-border bg-surface p-4 shadow-card">
        <div className="text-xs font-semibold text-ink">Receivables Aging Report</div>
        <div className="mt-3 grid gap-3 sm:grid-cols-4 text-xs">
          <AgingBucket label="0–30 Days" value={aging.bucket0to30} />
          <AgingBucket label="31–60 Days" value={aging.bucket31to60} tone="warning" />
          <AgingBucket label="61–90 Days" value={aging.bucket61to90} tone="warning" />
          <AgingBucket label="90+ Days" value={aging.bucket90Plus} tone="danger" />
        </div>
      </div>

      {/* Sub-navigation */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 rounded-2xl border border-border bg-surface p-1">
          <button
            type="button"
            onClick={() => setTab("ACCOUNTS")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold ${tab === "ACCOUNTS" ? "bg-brand-600 text-white" : "text-ink-muted hover:bg-surface-subtle"}`}
          >
            <BookOpen className="size-3.5" /> Customer Accounts
          </button>
          <button
            type="button"
            onClick={() => setTab("SETTINGS")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold ${tab === "SETTINGS" ? "bg-brand-600 text-white" : "text-ink-muted hover:bg-surface-subtle"}`}
          >
            <Settings2 className="size-3.5" /> Rules &amp; Reminders
          </button>
        </div>
        <div className="flex flex-wrap gap-2">
          {perms.canManageLimits && (
            <button
              type="button"
              disabled={busy}
              onClick={handleSendReminders}
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
            >
              <Bell className="size-3.5" /> Send Overdue Reminders
            </button>
          )}
          <button
            type="button"
            onClick={loadOverview}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface px-3 py-2 text-xs font-semibold hover:bg-surface-subtle"
          >
            <RefreshCw className="size-3.5" /> Refresh
          </button>
        </div>
      </div>

      {tab === "ACCOUNTS" ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-border bg-surface p-3 text-xs">
            <input
              placeholder="Search customer name, phone..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="min-w-[220px] flex-1 rounded-xl border border-border bg-porcelain px-3 py-2"
            />
            <select
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              className="rounded-xl border border-border bg-porcelain px-3 py-2"
            >
              <option value="ALL">All Customers</option>
              <option value="OUTSTANDING">With Outstanding Balance</option>
              <option value="OVERDUE">Overdue Only</option>
              <option value="ENABLED">Credit Enabled</option>
            </select>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-border bg-surface shadow-card">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-surface-subtle text-ink-muted">
                <tr>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Credit Limit</th>
                  <th className="px-4 py-3">Outstanding</th>
                  <th className="px-4 py-3">Available</th>
                  <th className="px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {customers.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-ink-muted">No customers match this filter.</td>
                  </tr>
                ) : (
                  customers.map((c) => (
                    <tr key={c.customerId}>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-ink">{c.fullName}</div>
                        <div className="text-[11px] text-ink-muted">{c.phone}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1">
                          <Badge tone={c.isEnabled ? "success" : "neutral"}>{c.isEnabled ? "CREDIT ON" : "OFF"}</Badge>
                          {c.isOverdue && <Badge tone="danger">OVERDUE</Badge>}
                        </div>
                      </td>
                      <td className="px-4 py-3">{money(c.creditLimit)}</td>
                      <td className="px-4 py-3 font-semibold">
                        <span className={c.outstandingBalance > 0 ? "text-danger" : "text-ink"}>{money(c.outstandingBalance)}</span>
                        {c.advanceBalance > 0 && (
                          <div className="text-[11px] text-success">Adv: {money(c.advanceBalance)}</div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-success font-medium">{money(c.availableCredit)}</td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() => loadCustomerDetail(c.customerId)}
                            className="rounded-lg bg-brand-600 px-2.5 py-1 font-semibold text-white hover:bg-brand-700"
                          >
                            Open Ledger
                          </button>
                          {c.outstandingBalance > 0 && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleSingleReminder(c, c.outstandingBalance)}
                              className="rounded-lg border border-border px-2.5 py-1 font-semibold hover:bg-surface-subtle"
                            >
                              Remind
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : settingsDraft ? (
        <form onSubmit={handleSaveSettings} className="rounded-2xl border border-border bg-surface p-5 shadow-card space-y-4 text-xs">
          <h3 className="text-sm font-semibold text-ink">Business Credit &amp; Reminder Schedule</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="inline-flex items-center gap-2 sm:col-span-2 font-semibold">
              <input
                type="checkbox"
                checked={Boolean(settingsDraft.enabled)}
                onChange={(e) => setSettingsDraft((p) => ({ ...p, enabled: e.target.checked }))}
              />
              Enable Digital Khata credit facility for this business
            </label>
            <label>
              Default Credit Limit (₹)
              <input
                type="number"
                min="0"
                value={settingsDraft.defaultCreditLimit}
                onChange={(e) => setSettingsDraft((p) => ({ ...p, defaultCreditLimit: Number(e.target.value) }))}
                className="mt-1 w-full rounded-xl border border-border bg-porcelain px-3 py-2"
              />
            </label>
            <label>
              Default Due Days
              <input
                type="number"
                min="1"
                max="365"
                value={settingsDraft.defaultDueDays}
                onChange={(e) => setSettingsDraft((p) => ({ ...p, defaultDueDays: Number(e.target.value) }))}
                className="mt-1 w-full rounded-xl border border-border bg-porcelain px-3 py-2"
              />
            </label>
            <label>
              Reminder Days Before Due
              <input
                type="number"
                min="0"
                max="60"
                value={settingsDraft.reminderSchedule?.daysBeforeDue ?? 3}
                onChange={(e) =>
                  setSettingsDraft((p) => ({
                    ...p,
                    reminderSchedule: { ...p.reminderSchedule, daysBeforeDue: Number(e.target.value) },
                  }))
                }
                className="mt-1 w-full rounded-xl border border-border bg-porcelain px-3 py-2"
              />
            </label>
            <label>
              Overdue Repeat Interval (days)
              <input
                type="number"
                min="1"
                max="90"
                value={settingsDraft.reminderSchedule?.overdueRepeatDays ?? 7}
                onChange={(e) =>
                  setSettingsDraft((p) => ({
                    ...p,
                    reminderSchedule: { ...p.reminderSchedule, overdueRepeatDays: Number(e.target.value) },
                  }))
                }
                className="mt-1 w-full rounded-xl border border-border bg-porcelain px-3 py-2"
              />
            </label>
            <label className="inline-flex items-center gap-2 sm:col-span-2">
              <input
                type="checkbox"
                checked={Boolean(settingsDraft.allowOverLimitWithApproval)}
                onChange={(e) => setSettingsDraft((p) => ({ ...p, allowOverLimitWithApproval: e.target.checked }))}
              />
              Allow exceeding credit limit with Manager approval
            </label>
            <label className="inline-flex items-center gap-2 sm:col-span-2">
              <input
                type="checkbox"
                checked={Boolean(settingsDraft.reminderSchedule?.sendOnPaymentReceived)}
                onChange={(e) =>
                  setSettingsDraft((p) => ({
                    ...p,
                    reminderSchedule: { ...p.reminderSchedule, sendOnPaymentReceived: e.target.checked },
                  }))
                }
              />
              Send WhatsApp/SMS payment confirmation when Khata repayment is recorded
            </label>
          </div>
          {perms.isOwnerOrAdmin && (
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 font-semibold text-white hover:bg-brand-700"
            >
              <Save className="size-3.5" /> Save Settings
            </button>
          )}
        </form>
      ) : null}

      {/* Customer Ledger Modal / Drawer */}
      {selectedCustomerId && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-[1px]">
          <div className="h-full w-full max-w-3xl overflow-y-auto border-l border-border bg-surface p-5 shadow-2xl space-y-5">
            <div className="flex items-start justify-between gap-3 border-b border-border pb-3">
              <div>
                <h2 className="font-display text-lg font-bold text-ink">{detail?.customer?.fullName || "Customer Ledger"}</h2>
                <p className="text-xs text-ink-muted">{detail?.customer?.phone}</p>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={`/api/v1/khata/accounts/${selectedCustomerId}/statement?format=pdf`}
                  className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 text-xs font-semibold hover:bg-surface-subtle"
                >
                  <Download className="size-3.5" /> PDF
                </a>
                <a
                  href={`/api/v1/khata/accounts/${selectedCustomerId}/statement?format=csv`}
                  className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 text-xs font-semibold hover:bg-surface-subtle"
                >
                  <FileSpreadsheet className="size-3.5" /> Excel CSV
                </a>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCustomerId(null);
                    setDetail(null);
                  }}
                  className="rounded-lg border border-border p-1.5 hover:bg-surface-subtle"
                >
                  <X className="size-4" />
                </button>
              </div>
            </div>

            {detailLoading || !detail ? (
              <TableSkeleton rows={4} columns={4} />
            ) : (
              <>
                <div className="grid gap-3 sm:grid-cols-3 text-xs">
                  <Kpi label="Outstanding" value={money(detail.account?.outstandingBalance)} tone="danger" sub={`Overdue: ${money(detail.account?.overdueAmount)}`} />
                  <Kpi label="Available Credit" value={money(detail.account?.availableCredit)} tone="success" sub={`Limit: ${money(detail.account?.creditLimit)}`} />
                  <Kpi label="Advance Balance" value={money(detail.account?.advanceBalance)} sub={`Due cycle: ${detail.account?.dueDays}d`} />
                </div>

                {/* Record Payment */}
                {perms.canRecordPayment && (
                  <form onSubmit={handleRecordPayment} className="rounded-xl border border-border bg-surface-subtle/50 p-4 space-y-2.5 text-xs">
                    <div className="font-semibold text-ink">Record Repayment / Advance Payment</div>
                    <div className="grid gap-2 sm:grid-cols-3">
                      <input
                        required
                        type="number"
                        step="0.01"
                        min="0.01"
                        placeholder="Amount (₹)"
                        value={payForm.amount}
                        onChange={(e) => setPayForm((p) => ({ ...p, amount: e.target.value }))}
                        className="rounded-lg border border-border bg-surface px-2.5 py-1.5"
                      />
                      <select
                        value={payForm.paymentMethod}
                        onChange={(e) => setPayForm((p) => ({ ...p, paymentMethod: e.target.value }))}
                        className="rounded-lg border border-border bg-surface px-2.5 py-1.5"
                      >
                        <option value="CASH">Cash</option>
                        <option value="UPI">UPI</option>
                        <option value="BANK_TRANSFER">Bank Transfer</option>
                        <option value="CARD">Card</option>
                        <option value="OTHER">Other</option>
                      </select>
                      <input
                        placeholder="Ref # (optional)"
                        value={payForm.referenceNumber}
                        onChange={(e) => setPayForm((p) => ({ ...p, referenceNumber: e.target.value }))}
                        className="rounded-lg border border-border bg-surface px-2.5 py-1.5"
                      />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <input
                        placeholder="Note (optional)"
                        value={payForm.note}
                        onChange={(e) => setPayForm((p) => ({ ...p, note: e.target.value }))}
                        className="min-w-[180px] flex-1 rounded-lg border border-border bg-surface px-2.5 py-1.5"
                      />
                      <label className="inline-flex items-center gap-1.5">
                        <input
                          type="checkbox"
                          checked={payForm.isAdvance}
                          onChange={(e) => setPayForm((p) => ({ ...p, isAdvance: e.target.checked }))}
                        />
                        Advance
                      </label>
                      <button
                        type="submit"
                        disabled={busy}
                        className="rounded-lg bg-brand-600 px-3.5 py-1.5 font-semibold text-white hover:bg-brand-700"
                      >
                        Record Payment
                      </button>
                    </div>
                  </form>
                )}

                {/* Credit Limit & Enable/Disable */}
                {perms.canManageLimits && (
                  <form onSubmit={handleSaveAccount} className="rounded-xl border border-border p-4 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-ink">Credit Account Settings</span>
                      <label className="inline-flex items-center gap-1.5">
                        <input
                          type="checkbox"
                          checked={limitForm.isEnabled}
                          onChange={(e) => setLimitForm((p) => ({ ...p, isEnabled: e.target.checked }))}
                        />
                        Credit Enabled
                      </label>
                    </div>
                    <div className="grid gap-2 sm:grid-cols-3">
                      <input
                        type="number"
                        min="0"
                        placeholder="Credit Limit (₹)"
                        value={limitForm.creditLimit}
                        onChange={(e) => setLimitForm((p) => ({ ...p, creditLimit: e.target.value }))}
                        className="rounded-lg border border-border bg-porcelain px-2.5 py-1.5"
                      />
                      <input
                        type="number"
                        min="1"
                        max="365"
                        placeholder="Due Days"
                        value={limitForm.dueDays}
                        onChange={(e) => setLimitForm((p) => ({ ...p, dueDays: e.target.value }))}
                        className="rounded-lg border border-border bg-porcelain px-2.5 py-1.5"
                      />
                      <button
                        type="submit"
                        disabled={busy}
                        className="rounded-lg border border-border font-semibold hover:bg-surface-subtle"
                      >
                        Update Limit
                      </button>
                    </div>
                  </form>
                )}

                {/* Adjustment */}
                {perms.canReverseOrAdjust && (
                  <form onSubmit={handleAdjustment} className="rounded-xl border border-border p-4 space-y-2 text-xs">
                    <div className="font-semibold text-ink">Manual Debit/Credit Adjustment</div>
                    <div className="grid gap-2 sm:grid-cols-4">
                      <select
                        value={adjForm.direction}
                        onChange={(e) => setAdjForm((p) => ({ ...p, direction: e.target.value }))}
                        className="rounded-lg border border-border bg-porcelain px-2.5 py-1.5"
                      >
                        <option value="CREDIT">Credit (Reduce Due)</option>
                        <option value="DEBIT">Debit (Add Due)</option>
                      </select>
                      <input
                        required
                        type="number"
                        step="0.01"
                        min="0.01"
                        placeholder="Amount"
                        value={adjForm.amount}
                        onChange={(e) => setAdjForm((p) => ({ ...p, amount: e.target.value }))}
                        className="rounded-lg border border-border bg-porcelain px-2.5 py-1.5"
                      />
                      <input
                        required
                        placeholder="Reason note"
                        value={adjForm.note}
                        onChange={(e) => setAdjForm((p) => ({ ...p, note: e.target.value }))}
                        className="rounded-lg border border-border bg-porcelain px-2.5 py-1.5"
                      />
                      <button
                        type="submit"
                        disabled={busy}
                        className="rounded-lg border border-border font-semibold hover:bg-surface-subtle"
                      >
                        Post Adjustment
                      </button>
                    </div>
                  </form>
                )}

                {/* Reversal Form */}
                {reverseState.entryId && (
                  <form onSubmit={handleReverse} className="rounded-xl border border-danger/40 bg-danger-50/50 p-3 flex flex-wrap items-center gap-2 text-xs">
                    <input
                      required
                      placeholder="Reason for reversal..."
                      value={reverseState.reason}
                      onChange={(e) => setReverseState((p) => ({ ...p, reason: e.target.value }))}
                      className="flex-1 rounded-lg border border-border bg-surface px-2.5 py-1.5"
                    />
                    <button type="submit" disabled={busy} className="rounded-lg bg-danger px-3 py-1.5 font-semibold text-white">
                      Confirm Reversal
                    </button>
                    <button type="button" onClick={() => setReverseState({ entryId: null, reason: "" })} className="rounded-lg border border-border px-2.5 py-1.5">
                      Cancel
                    </button>
                  </form>
                )}

                {/* Immutable Ledger Table */}
                <div className="overflow-x-auto rounded-xl border border-border">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-border bg-surface-subtle text-ink-muted">
                      <tr>
                        <th className="px-3 py-2">Date</th>
                        <th className="px-3 py-2">Entry</th>
                        <th className="px-3 py-2">Amount</th>
                        <th className="px-3 py-2">Balance</th>
                        <th className="px-3 py-2">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {(detail.entries || []).length === 0 ? (
                        <tr>
                          <td colSpan={5} className="px-3 py-6 text-center text-ink-muted">No Khata transactions yet.</td>
                        </tr>
                      ) : (
                        (detail.entries || []).map((e) => {
                          const isReversed = (detail.account?.reversedEntryIds || []).includes(e.id);
                          return (
                            <tr key={e.id}>
                              <td className="px-3 py-2 whitespace-nowrap text-ink-muted">{new Date(e.createdAt).toLocaleString("en-IN")}</td>
                              <td className="px-3 py-2">
                                <div className="flex items-center gap-1 font-semibold">
                                  {e.direction === "DEBIT" ? (
                                    <ArrowUpRight className="size-3.5 text-danger" />
                                  ) : (
                                    <ArrowDownLeft className="size-3.5 text-success" />
                                  )}
                                  {e.entryType}
                                  {isReversed && <Badge tone="neutral">REVERSED</Badge>}
                                </div>
                                <div className="text-[11px] text-ink-muted">{e.receiptNumber} • {e.note || e.paymentMethod || ""}</div>
                              </td>
                              <td className={`px-3 py-2 font-semibold ${e.direction === "DEBIT" ? "text-danger" : "text-success"}`}>
                                {e.direction === "DEBIT" ? "+" : "-"}{money(e.amount)}
                              </td>
                              <td className="px-3 py-2 font-medium">{money(e.balanceAfter)}</td>
                              <td className="px-3 py-2">
                                {perms.canReverseOrAdjust && e.entryType !== "REVERSAL" && !isReversed && (
                                  <button
                                    type="button"
                                    onClick={() => setReverseState({ entryId: e.id, reason: "" })}
                                    className="inline-flex items-center gap-1 rounded border border-border px-2 py-0.5 text-[11px] hover:bg-surface-subtle"
                                  >
                                    <RotateCcw className="size-3" /> Reverse
                                  </button>
                                )}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function Kpi({ label, value, sub, tone = "neutral" }) {
  const cls = tone === "danger" ? "text-danger" : tone === "success" ? "text-success" : "text-ink";
  return (
    <div className="rounded-2xl border border-border bg-surface p-4 shadow-card">
      <div className="text-[11px] font-medium uppercase tracking-wide text-ink-muted">{label}</div>
      <div className={`mt-1 font-display text-xl font-bold ${cls}`}>{value}</div>
      {sub && <div className="mt-0.5 text-[11px] text-ink-muted">{sub}</div>}
    </div>
  );
}

function AgingBucket({ label, value, tone = "neutral" }) {
  const cls = tone === "danger" ? "text-danger" : tone === "warning" ? "text-warning" : "text-ink";
  return (
    <div className="rounded-xl border border-border bg-surface-subtle/40 px-3 py-2">
      <div className="text-[11px] text-ink-muted">{label}</div>
      <div className={`font-display text-sm font-bold ${cls}`}>{money(value)}</div>
    </div>
  );
}
