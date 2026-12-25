"use client";

import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { EmptyState, ErrorState } from "@/components/ui/EmptyState";
import { ModalDialog } from "@/components/ui/ModalDialog";
import { TableSkeleton } from "@/components/ui/LoadingState";
import { useFlash } from "@/components/providers/FlashNotificationProvider";
import { AdminKpiCard, AdminPageFrame, AdminTableShell, formatDateTimeShort, formatMoney } from "@/components/admin/AdminSharedUi";
import { fetchJsonWithTimeout, isAbortError, useLatestRequest } from "@/lib/utils/asyncRequest";
import { Plus, RefreshCw, RotateCcw } from "lucide-react";

const TONE = { PENDING: "warning", APPROVED: "aqua", PROCESSED: "success", REJECTED: "danger", FAILED: "danger" };

export function AdminRefundsClient() {
  const flash = useFlash();
  const { beginRequest, isCurrent } = useLatestRequest();
  const [data, setData] = useState(null);
  const [status, setStatus] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({ paymentId: "", refundAmount: "", reason: "" });
  const [reviewModal, setReviewModal] = useState(null);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const { requestId, signal } = beginRequest();
    setLoading(true);
    setError("");
    try {
      const { res, json } = await fetchJsonWithTimeout(`/api/v1/admin/refunds?status=${status}`, { signal });
      if (!isCurrent(requestId)) return;
      if (!res.ok || !json?.success) throw new Error(json?.error?.message || "Failed to load refunds.");
      setData(json.data);
    } catch (err) {
      if (isAbortError(err) || !isCurrent(requestId)) return;
      setError(err.message || "Failed to load refunds.");
    } finally {
      if (isCurrent(requestId)) setLoading(false);
    }
  }, [beginRequest, isCurrent, status]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { res, json } = await fetchJsonWithTimeout("/api/v1/admin/refunds", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, refundAmount: Number(form.refundAmount) }),
      });
      if (!res.ok || !json?.success) throw new Error(json?.error?.message || "Unable to create refund request.");
      setData(json.data);
      setCreateOpen(false);
      setForm({ paymentId: "", refundAmount: "", reason: "" });
      flash.success("Refund request logged for review.");
    } catch (err) {
      flash.error(err.message || "Unable to create refund request.");
    } finally {
      setSaving(false);
    }
  };

  const handleReview = async (e) => {
    e.preventDefault();
    if (!reviewModal) return;
    setSaving(true);
    try {
      const { res, json } = await fetchJsonWithTimeout(`/api/v1/admin/refunds/${reviewModal.refund.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision: reviewModal.decision, note }),
      });
      if (!res.ok || !json?.success) throw new Error(json?.error?.message || "Unable to update refund.");
      setData(json.data);
      setReviewModal(null);
      setNote("");
      flash.success(`Refund ${reviewModal.decision.toLowerCase()}d.`);
    } catch (err) {
      flash.error(err.message || "Unable to update refund.");
    } finally {
      setSaving(false);
    }
  };

  const c = data?.counts || {};
  const refunds = data?.refunds || [];

  return (
    <AdminPageFrame>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <AdminKpiCard label="Total Requests" value={c.total || 0} icon={RotateCcw} />
        <AdminKpiCard label="Pending Review" value={c.pending || 0} tone="warning" />
        <AdminKpiCard label="Approved" value={c.approved || 0} tone="primary" />
        <AdminKpiCard label="Processed / Rejected" value={`${c.processed || 0} / ${c.rejected || 0}`} />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-card border border-border bg-surface p-4 shadow-card">
        <div className="flex flex-wrap gap-1.5">
          {["ALL", "PENDING", "APPROVED", "PROCESSED", "REJECTED"].map((st) => (
            <button key={st} type="button" onClick={() => setStatus(st)} className={`rounded-control px-3 py-1.5 text-xs font-semibold ${status === st ? "bg-primary text-on-primary" : "bg-surface-muted text-ink-muted"}`}>{st}</button>
          ))}
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={load} className="inline-flex items-center gap-1 rounded-control border border-border bg-surface-muted px-3 py-1.5 text-xs font-semibold"><RefreshCw className="size-3.5" /> Refresh</button>
          <button type="button" onClick={() => setCreateOpen(true)} className="inline-flex items-center gap-1 rounded-control bg-primary px-3 py-1.5 text-xs font-semibold text-on-primary"><Plus className="size-3.5" /> Log Refund Request</button>
        </div>
      </div>

      {loading && !data ? (
        <TableSkeleton rows={5} columns={5} />
      ) : error ? (
        <ErrorState title="Unable to load refunds" message={error} onRetry={load} />
      ) : refunds.length === 0 ? (
        <EmptyState icon={RotateCcw} title="No refund requests" description="No subscription refund requests exist for the selected status." />
      ) : (
        <AdminTableShell>
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border bg-surface-muted/70 text-[11px] font-semibold uppercase text-ink-muted">
              <tr>
                <th className="px-3 py-3">Business / Txn</th>
                <th className="px-3 py-3">Amount</th>
                <th className="px-3 py-3">Reason</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {refunds.map((r) => (
                <tr key={r.id}>
                  <td className="px-3 py-3">
                    <div className="font-semibold text-ink">{r.business?.name || "-"}</div>
                    <div className="font-mono text-[11px] text-ink-muted">{r.paymentId.slice(0, 8)}... &bull; {formatDateTimeShort(r.createdAt)}</div>
                  </td>
                  <td className="px-3 py-3 font-mono font-semibold text-ink">{formatMoney(r.refundAmount, r.currency)}</td>
                  <td className="max-w-xs px-3 py-3 text-ink-muted">{r.reason}</td>
                  <td className="px-3 py-3"><Badge tone={TONE[r.status] || "neutral"}>{r.status}</Badge></td>
                  <td className="px-3 py-3 text-right">
                    <div className="inline-flex flex-wrap gap-1.5 justify-end">
                      {r.status === "PENDING" ? (
                        <>
                          <button type="button" onClick={() => { setNote(""); setReviewModal({ refund: r, decision: "APPROVE" }); }} className="rounded-control border border-success/30 px-2.5 py-1 font-semibold text-success">Approve</button>
                          <button type="button" onClick={() => { setNote(""); setReviewModal({ refund: r, decision: "REJECT" }); }} className="rounded-control border border-danger/30 px-2.5 py-1 font-semibold text-danger">Reject</button>
                        </>
                      ) : r.status === "APPROVED" ? (
                        <button type="button" onClick={() => { setNote(""); setReviewModal({ refund: r, decision: "PROCESS" }); }} className="rounded-control border border-primary/40 px-2.5 py-1 font-semibold text-primary">{r.gatewayProvider === "MOCK_SANDBOX" ? "Simulate Refund" : "Dispatch Gateway"}</button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </AdminTableShell>
      )}

      {createOpen ? (
        <ModalDialog label="Create Refund Request" onDismiss={() => setCreateOpen(false)} className="m-auto w-full max-w-md rounded-card border border-border bg-surface p-6 text-ink shadow-xl backdrop:bg-black/50">
          <h2 className="font-display text-base font-bold">New Refund Request</h2>
          <form onSubmit={handleCreate} className="mt-4 space-y-3 text-xs">
            <div>
              <label className="font-semibold text-ink-muted">Verified Payment</label>
              <select required value={form.paymentId} onChange={(e) => setForm((f) => ({ ...f, paymentId: e.target.value }))} className="mt-1 w-full rounded-control border border-border bg-porcelain px-3 py-2">
                <option value="">Select eligible payment...</option>
                {(data?.eligiblePayments || []).map((p) => (
                  <option key={p.id} value={p.id}>{p.businessName} — {formatMoney(p.amount, p.currency)} ({p.provider})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="font-semibold text-ink-muted">Refund Amount</label>
              <input type="number" step="0.01" min="0.01" required value={form.refundAmount} onChange={(e) => setForm((f) => ({ ...f, refundAmount: e.target.value }))} className="mt-1 w-full rounded-control border border-border bg-porcelain px-3 py-2" />
            </div>
            <div>
              <label className="font-semibold text-ink-muted">Reason</label>
              <textarea rows={2} required value={form.reason} onChange={(e) => setForm((f) => ({ ...f, reason: e.target.value }))} className="mt-1 w-full rounded-control border border-border bg-porcelain px-3 py-2" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setCreateOpen(false)} className="rounded-control border border-border px-4 py-2 font-semibold">Cancel</button>
              <button type="submit" disabled={saving} className="rounded-control bg-primary px-4 py-2 font-semibold text-on-primary">{saving ? "Saving..." : "Submit Request"}</button>
            </div>
          </form>
        </ModalDialog>
      ) : null}

      {reviewModal ? (
        <ModalDialog label="Review Refund" onDismiss={() => setReviewModal(null)} className="m-auto w-full max-w-md rounded-card border border-border bg-surface p-6 text-ink shadow-xl backdrop:bg-black/50">
          <h2 className="font-display text-base font-bold">Confirm Refund Action: {reviewModal.decision}</h2>
          <p className="mt-1 text-xs text-ink-muted">
            {reviewModal.decision === "PROCESS"
              ? reviewModal.refund.gatewayProvider === "MOCK_SANDBOX"
                ? "Simulate this sandbox refund? No money will be transferred."
                : "Refund dispatch requires an active live payment gateway integration."
              : `Update refund of ${formatMoney(reviewModal.refund.refundAmount, reviewModal.refund.currency)}.`}
          </p>
          <form onSubmit={handleReview} className="mt-4 space-y-3 text-xs">
            <input type="text" required={reviewModal.decision === "REJECT"} value={note} onChange={(e) => setNote(e.target.value)} placeholder={reviewModal.decision === "REJECT" ? "Rejection reason (required)" : "Optional review note"} className="w-full rounded-control border border-border bg-porcelain px-3 py-2" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setReviewModal(null)} className="rounded-control border border-border px-4 py-2 font-semibold">Cancel</button>
              <button type="submit" disabled={saving} className="rounded-control bg-primary px-4 py-2 font-semibold text-on-primary">{saving ? "Saving..." : "Confirm"}</button>
            </div>
          </form>
        </ModalDialog>
      ) : null}
    </AdminPageFrame>
  );
}
