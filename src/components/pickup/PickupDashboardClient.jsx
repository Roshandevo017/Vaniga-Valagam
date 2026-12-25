"use client";

import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { ErrorState } from "@/components/ui/EmptyState";
import { CardSkeleton, TableSkeleton } from "@/components/ui/LoadingState";
import { useFlash } from "@/components/providers/FlashNotificationProvider";
import {
  CheckCircle2,
  Clock,
  RefreshCw,
  Save,
  Settings2,
  ShoppingBag,
  Store,
  XCircle,
} from "lucide-react";

const TONE = {
  PENDING: "warning",
  CONFIRMED: "info",
  READY_FOR_VISIT: "success",
  COMPLETED: "success",
  CANCELLED: "neutral",
  EXPIRED: "danger",
};

export function PickupDashboardClient() {
  const flash = useFlash();
  const [tab, setTab] = useState("QUEUE");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [data, setData] = useState(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [busy, setBusy] = useState(false);

  const [otpModal, setOtpModal] = useState(null);
  const [otpInput, setOtpInput] = useState("");
  const [payMethod, setPayMethod] = useState("CASH");
  const [settingsDraft, setSettingsDraft] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/v1/pickup", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json?.success) throw new Error(json?.error?.message || "Unable to load store reservations.");
      setData(json.data);
      setSettingsDraft(json.data.settings);
    } catch (err) {
      setError(err.message || "Unable to load reservations.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function runAction(payload, successMsg) {
    setBusy(true);
    try {
      const res = await fetch("/api/v1/pickup/actions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) throw new Error(json?.error?.message || "Action failed.");
      flash.success(successMsg || "Reservation updated.");
      setOtpModal(null);
      setOtpInput("");
      await load();
    } catch (err) {
      flash.error(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function saveSettings(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/v1/pickup", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settingsDraft),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) throw new Error(json?.error?.message || "Failed to save settings.");
      flash.success("Store pickup rules saved.");
      await load();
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
        <TableSkeleton rows={5} columns={6} />
      </div>
    );
  }

  if (error && !data) {
    return <ErrorState title="Reservations Unavailable" message={error} onRetry={load} />;
  }

  const c = data?.counts || {};
  const perms = data?.permissions || {};
  const filtered = (data?.reservations || []).filter((r) => {
    if (statusFilter !== "ALL" && r.status !== statusFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return [r.reservationCode, r.customerName, r.customerPhone, r.branchName, ...r.items.map((i) => i.productName)]
      .filter(Boolean)
      .some((v) => String(v).toLowerCase().includes(q));
  });

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-brand-200 bg-brand-50/60 px-4 py-3 text-xs text-ink">
        <strong>In-Store Pickup Only:</strong> Home delivery, courier shipping, AWB, and delivery partners are disabled. Customers visit the selected physical branch to verify OTP/QR and complete POS billing.
      </div>

      <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-6">
        <MiniKpi label="Pending" value={c.PENDING ?? 0} tone="warning" />
        <MiniKpi label="Confirmed" value={c.CONFIRMED ?? 0} tone="info" />
        <MiniKpi label="Ready for Visit" value={c.READY_FOR_VISIT ?? 0} tone="success" />
        <MiniKpi label="Completed" value={c.COMPLETED ?? 0} tone="success" />
        <MiniKpi label="Cancelled" value={c.CANCELLED ?? 0} />
        <MiniKpi label="Expired" value={c.EXPIRED ?? 0} tone="danger" />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 rounded-2xl border border-border bg-surface p-1">
          <button type="button" onClick={() => setTab("QUEUE")} className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold ${tab === "QUEUE" ? "bg-brand-600 text-white" : "text-ink-muted hover:bg-surface-subtle"}`}>
            <Store className="size-3.5" /> Reservations
          </button>
          <button type="button" onClick={() => setTab("BRANCHES")} className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold ${tab === "BRANCHES" ? "bg-brand-600 text-white" : "text-ink-muted hover:bg-surface-subtle"}`}>
            <ShoppingBag className="size-3.5" /> Branch Reports
          </button>
          <button type="button" onClick={() => setTab("SETTINGS")} className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold ${tab === "SETTINGS" ? "bg-brand-600 text-white" : "text-ink-muted hover:bg-surface-subtle"}`}>
            <Settings2 className="size-3.5" /> Rules
          </button>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => runAction({ action: "EXPIRE_SWEEP" }, "Expired reservations checked & stock released.")}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface px-3 py-2 text-xs font-semibold hover:bg-surface-subtle"
          >
            <Clock className="size-3.5" /> Release Expired
          </button>
          <button type="button" onClick={load} className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface px-3 py-2 text-xs font-semibold hover:bg-surface-subtle">
            <RefreshCw className="size-3.5" /> Refresh
          </button>
        </div>
      </div>

      {tab === "QUEUE" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-border bg-surface p-3 text-xs">
            <input
              placeholder="Search reservation ID, customer, product, branch..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="min-w-[220px] flex-1 rounded-xl border border-border bg-porcelain px-3 py-2"
            />
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="rounded-xl border border-border bg-porcelain px-3 py-2">
              <option value="ALL">All Statuses</option>
              <option value="PENDING">Pending</option>
              <option value="CONFIRMED">Confirmed</option>
              <option value="READY_FOR_VISIT">Ready for Visit</option>
              <option value="COMPLETED">Completed</option>
              <option value="CANCELLED">Cancelled</option>
              <option value="EXPIRED">Expired</option>
            </select>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-border bg-surface shadow-card">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-surface-subtle text-ink-muted">
                <tr>
                  <th className="px-4 py-3">Reservation</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Branch</th>
                  <th className="px-4 py-3">Items</th>
                  <th className="px-4 py-3">Status / Expiry</th>
                  <th className="px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.length === 0 ? (
                  <tr><td colSpan={6} className="px-4 py-8 text-center text-ink-muted">No reservations found.</td></tr>
                ) : (
                  filtered.map((r) => (
                    <tr key={r.id}>
                      <td className="px-4 py-3 font-mono font-semibold">{r.reservationCode}</td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-ink">{r.customerName}</div>
                        <div className="text-[11px] text-ink-muted">{r.customerPhone}</div>
                      </td>
                      <td className="px-4 py-3">{r.branchName}</td>
                      <td className="px-4 py-3">
                        {r.items.map((i, idx) => (
                          <div key={idx}>{i.productName} × {i.quantity}</div>
                        ))}
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={TONE[r.status] || "neutral"}>{r.status}</Badge>
                        {r.expiresAt && (
                          <div className="mt-1 text-[11px] text-ink-muted">Exp: {new Date(r.expiresAt).toLocaleString("en-IN")}</div>
                        )}
                        {r.completedSaleNumber && (
                          <div className="text-[11px] text-success">POS: {r.completedSaleNumber}</div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1.5">
                          {r.status === "PENDING" && (
                            <button type="button" disabled={busy} onClick={() => runAction({ action: "APPROVE", reservationId: r.id }, "Reservation confirmed.")} className="rounded-lg bg-brand-600 px-2.5 py-1 font-semibold text-white">
                              Approve
                            </button>
                          )}
                          {r.status === "CONFIRMED" && (
                            <button type="button" disabled={busy} onClick={() => runAction({ action: "MARK_READY", reservationId: r.id }, "Marked ready for visit.")} className="rounded-lg border border-border px-2.5 py-1 font-semibold hover:bg-surface-subtle">
                              Ready
                            </button>
                          )}
                          {["PENDING", "CONFIRMED", "READY_FOR_VISIT"].includes(r.status) && (
                            <>
                              <button type="button" onClick={() => { setOtpModal(r); setOtpInput(""); }} className="inline-flex items-center gap-1 rounded-lg bg-success px-2.5 py-1 font-semibold text-white">
                                <CheckCircle2 className="size-3" /> Complete POS
                              </button>
                              <button type="button" disabled={busy} onClick={() => runAction({ action: "CANCEL", reservationId: r.id, reason: "Cancelled by staff" }, "Reservation cancelled & stock released.")} className="inline-flex items-center gap-1 rounded-lg border border-border px-2 py-1 text-danger hover:bg-danger-50">
                                <XCircle className="size-3" /> Cancel
                              </button>
                            </>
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
      )}

      {tab === "BRANCHES" && (
        <div className="overflow-x-auto rounded-2xl border border-border bg-surface shadow-card">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border bg-surface-subtle text-ink-muted">
              <tr>
                <th className="px-4 py-3">Branch</th>
                <th className="px-4 py-3">Active Holds</th>
                <th className="px-4 py-3">Completed</th>
                <th className="px-4 py-3">Cancelled</th>
                <th className="px-4 py-3">Expired</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {(data?.branchReports || []).length === 0 ? (
                <tr><td colSpan={5} className="px-4 py-8 text-center text-ink-muted">No branch reservation activity yet.</td></tr>
              ) : (
                (data?.branchReports || []).map((b) => (
                  <tr key={b.branchId}>
                    <td className="px-4 py-3 font-semibold">{b.branchName}</td>
                    <td className="px-4 py-3">{b.active}</td>
                    <td className="px-4 py-3 text-success font-medium">{b.completed}</td>
                    <td className="px-4 py-3">{b.cancelled}</td>
                    <td className="px-4 py-3 text-danger">{b.expired}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {tab === "SETTINGS" && settingsDraft && (
        <form onSubmit={saveSettings} className="rounded-2xl border border-border bg-surface p-5 shadow-card space-y-4 text-xs">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="inline-flex items-center gap-2 sm:col-span-2 font-semibold">
              <input type="checkbox" checked={Boolean(settingsDraft.enabled)} onChange={(e) => setSettingsDraft((p) => ({ ...p, enabled: e.target.checked }))} />
              Enable Store Pickup Reservations
            </label>
            <label className="inline-flex items-center gap-2">
              <input type="checkbox" checked={Boolean(settingsDraft.requireManualApproval)} onChange={(e) => setSettingsDraft((p) => ({ ...p, requireManualApproval: e.target.checked }))} />
              Require manual approval before confirming
            </label>
            <label className="inline-flex items-center gap-2">
              <input type="checkbox" checked={Boolean(settingsDraft.allowCustomerCancellation)} onChange={(e) => setSettingsDraft((p) => ({ ...p, allowCustomerCancellation: e.target.checked }))} />
              Allow customer self-cancellation
            </label>
            <label>
              Reservation Duration (hours, max {data?.policy?.maxReservationHours ?? 72})
              <input type="number" min="1" max={data?.policy?.maxReservationHours ?? 72} value={settingsDraft.reservationDurationHours} onChange={(e) => setSettingsDraft((p) => ({ ...p, reservationDurationHours: Number(e.target.value) }))} className="mt-1 w-full rounded-xl border border-border bg-porcelain px-3 py-2" />
            </label>
            <label>
              Max Active Reservations / Customer (max {data?.policy?.maxActivePerCustomer ?? 5})
              <input type="number" min="1" max={data?.policy?.maxActivePerCustomer ?? 5} value={settingsDraft.maxActivePerCustomer} onChange={(e) => setSettingsDraft((p) => ({ ...p, maxActivePerCustomer: Number(e.target.value) }))} className="mt-1 w-full rounded-xl border border-border bg-porcelain px-3 py-2" />
            </label>
            <label className="sm:col-span-2">
              Pickup Instructions
              <textarea rows={2} value={settingsDraft.pickupInstructions} onChange={(e) => setSettingsDraft((p) => ({ ...p, pickupInstructions: e.target.value }))} className="mt-1 w-full rounded-xl border border-border bg-porcelain px-3 py-2" />
            </label>
          </div>
          {perms.isOwnerOrAdmin && (
            <button type="submit" disabled={busy} className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 font-semibold text-white">
              <Save className="size-3.5" /> Save Rules
            </button>
          )}
        </form>
      )}

      {/* Verify OTP & Convert to POS Sale Modal */}
      {otpModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-5 shadow-2xl space-y-3 text-xs">
            <h3 className="font-display text-base font-bold text-ink">Verify OTP &amp; Bill at POS</h3>
            <p className="text-ink-muted">
              Reservation <strong>{otpModal.reservationCode}</strong> for {otpModal.customerName} at {otpModal.branchName}.
            </p>
            <div className="rounded-xl border border-border bg-surface-subtle/50 p-3 space-y-1">
              {otpModal.items.map((i, idx) => (
                <div key={idx} className="flex justify-between">
                  <span>{i.productName} × {i.quantity}</span>
                  <span>₹{(Number(i.unitPrice || 0) * i.quantity).toFixed(2)}</span>
                </div>
              ))}
            </div>
            <input
              placeholder="Enter 6-digit Pickup OTP"
              value={otpInput}
              onChange={(e) => setOtpInput(e.target.value)}
              className="w-full rounded-xl border border-border bg-porcelain px-3 py-2 font-mono"
            />
            <select value={payMethod} onChange={(e) => setPayMethod(e.target.value)} className="w-full rounded-xl border border-border bg-porcelain px-3 py-2">
              <option value="CASH">Cash</option>
              <option value="UPI">UPI</option>
              <option value="CARD">Card</option>
              <option value="BANK_TRANSFER">Bank Transfer</option>
              <option value="CREDIT">Khata / Pay Later</option>
            </select>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setOtpModal(null)} className="rounded-xl border border-border px-4 py-2 font-semibold">Cancel</button>
              <button
                type="button"
                disabled={busy || !otpInput.trim()}
                onClick={() =>
                  runAction(
                    { action: "CONVERT_TO_SALE", reservationId: otpModal.id, otp: otpInput.trim(), paymentMethod: payMethod },
                    "Reservation converted into real POS sale & GST invoice!"
                  )
                }
                className="rounded-xl bg-brand-600 px-4 py-2 font-semibold text-white disabled:opacity-60"
              >
                {busy ? "Billing..." : "Verify & Create POS Sale"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function MiniKpi({ label, value, tone = "neutral" }) {
  const cls = tone === "danger" ? "text-danger" : tone === "warning" ? "text-warning" : tone === "success" ? "text-success" : tone === "info" ? "text-brand-600" : "text-ink";
  return (
    <div className="rounded-2xl border border-border bg-surface p-3.5 shadow-card">
      <div className="text-[11px] font-medium text-ink-muted">{label}</div>
      <div className={`mt-1 font-display text-xl font-bold ${cls}`}>{value}</div>
    </div>
  );
}
