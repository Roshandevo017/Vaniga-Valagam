"use client";

import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { ErrorState } from "@/components/ui/EmptyState";
import { ModalDialog } from "@/components/ui/ModalDialog";
import { CardSkeleton } from "@/components/ui/LoadingState";
import { useFlash } from "@/components/providers/FlashNotificationProvider";
import { AdminKpiCard, AdminPageFrame, AdminTableShell, formatDateShort, formatMoney } from "@/components/admin/AdminSharedUi";
import { fetchJsonWithTimeout, isAbortError, useLatestRequest } from "@/lib/utils/asyncRequest";
import { Percent, Plus, RefreshCw } from "lucide-react";

export function AdminTaxesClient() {
  const flash = useFlash();
  const { beginRequest, isCurrent } = useLatestRequest();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ label: "Standard GST", taxCode: "GST", ratePercent: "18", hsnSacCode: "998314", effectiveFrom: "", isActive: true });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const { requestId, signal } = beginRequest();
    setLoading(true);
    setError("");
    try {
      const { res, json } = await fetchJsonWithTimeout("/api/v1/admin/taxes", { signal });
      if (!isCurrent(requestId)) return;
      if (!res.ok || !json?.success) throw new Error(json?.error?.message || "Failed to load tax settings.");
      setData(json.data);
    } catch (err) {
      if (isAbortError(err) || !isCurrent(requestId)) return;
      setError(err.message || "Failed to load tax settings.");
    } finally {
      if (isCurrent(requestId)) setLoading(false);
    }
  }, [beginRequest, isCurrent]);

  useEffect(() => {
    load();
  }, [load]);

  const handleAdd = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { res, json } = await fetchJsonWithTimeout("/api/v1/admin/taxes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, ratePercent: Number(form.ratePercent) }),
      });
      if (!res.ok || !json?.success) throw new Error(json?.error?.message || "Failed to save tax rule.");
      setData(json.data);
      setModalOpen(false);
      flash.success("Prospective tax rule saved.");
    } catch (err) {
      flash.error(err.message || "Failed to save tax rule.");
    } finally {
      setSaving(false);
    }
  };

  if (loading && !data) return <AdminPageFrame><CardSkeleton count={3} /></AdminPageFrame>;
  if (error && !data) return <ErrorState title="Unable to load tax configuration" message={error} onRetry={load} />;

  const s = data?.summary || {};
  const env = data?.envGstConfig || {};

  return (
    <AdminPageFrame>
      <div className="grid gap-4 sm:grid-cols-3">
        <AdminKpiCard label="Active Tax Rate" value={s.activeRate !== null && s.activeRate !== undefined ? `${s.activeRate}%` : "Not Set"} icon={Percent} tone="primary" />
        <AdminKpiCard label="Total Tax on Invoices" value={formatMoney(s.totalTaxCollected)} subtitle={`${s.totalInvoices || 0} historical invoice(s)`} tone="success" />
        <AdminKpiCard label="Platform GSTIN" value={env.gstin || "Unconfigured"} subtitle={env.legalName || "Set PLATFORM_GSTIN in env"} />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-card border border-brand-200 bg-brand-50/70 px-4 py-3 text-xs text-ink">
        <span>{data?.note}</span>
        <div className="flex gap-2">
          <button type="button" onClick={load} className="inline-flex items-center gap-1 rounded-control border border-border bg-surface px-3 py-1.5 font-semibold"><RefreshCw className="size-3.5" /> Refresh</button>
          <button type="button" onClick={() => setModalOpen(true)} className="inline-flex items-center gap-1 rounded-control bg-primary px-3 py-1.5 font-semibold text-on-primary"><Plus className="size-3.5" /> Add Tax Rule</button>
        </div>
      </div>

      <AdminTableShell>
        <table className="w-full text-left text-xs">
          <thead className="border-b border-border bg-surface-muted/70 text-[11px] font-semibold uppercase text-ink-muted">
            <tr>
              <th className="px-3 py-3">Rule</th>
              <th className="px-3 py-3">Rate</th>
              <th className="px-3 py-3">SAC/HSN</th>
              <th className="px-3 py-3">Effective From</th>
              <th className="px-3 py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {(data?.rates || []).length === 0 ? (
              <tr><td colSpan={5} className="px-4 py-6 text-center text-ink-muted">Using environment default ({env.gstRate ?? "N/A"}% GST). Add a rule to schedule future tax updates.</td></tr>
            ) : (data?.rates || []).map((r) => (
              <tr key={r.id}>
                <td className="px-3 py-3 font-semibold text-ink">{r.label} ({r.taxCode})</td>
                <td className="px-3 py-3 font-mono font-bold text-primary">{r.ratePercent}%</td>
                <td className="px-3 py-3 font-mono text-ink-muted">{r.hsnSacCode || "-"}</td>
                <td className="px-3 py-3 text-ink-muted">{formatDateShort(r.effectiveFrom)}</td>
                <td className="px-3 py-3"><Badge tone={r.isActive ? "success" : "neutral"}>{r.isActive ? "ACTIVE" : "ARCHIVED"}</Badge></td>
              </tr>
            ))}
          </tbody>
        </table>
      </AdminTableShell>

      <h3 className="font-display text-sm font-bold text-ink">Historical Invoice Tax Breakdown (Immutable)</h3>
      <AdminTableShell>
        <table className="w-full text-left text-xs">
          <thead className="border-b border-border bg-surface-muted/70 text-[11px] font-semibold uppercase text-ink-muted">
            <tr>
              <th className="px-3 py-3">Invoice</th>
              <th className="px-3 py-3">Buyer</th>
              <th className="px-3 py-3">Subtotal</th>
              <th className="px-3 py-3">Tax</th>
              <th className="px-3 py-3">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {(data?.invoices || []).length === 0 ? (
              <tr><td colSpan={5} className="px-4 py-6 text-center text-ink-muted">No billing invoices issued yet.</td></tr>
            ) : (data?.invoices || []).map((inv) => (
              <tr key={inv.id}>
                <td className="px-3 py-3 font-mono font-semibold text-ink">{inv.invoiceNumber}</td>
                <td className="px-3 py-3 text-ink">{inv.buyerName} <span className="text-[11px] text-ink-muted">({inv.buyerGstin})</span></td>
                <td className="px-3 py-3 font-mono text-ink-muted">{formatMoney(inv.subtotalAmount, inv.currency)}</td>
                <td className="px-3 py-3 font-mono text-ink">{formatMoney(inv.taxAmount, inv.currency)} ({inv.taxRate ?? 0}%)</td>
                <td className="px-3 py-3 font-mono font-bold text-ink">{formatMoney(inv.totalAmount, inv.currency)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </AdminTableShell>

      {modalOpen ? (
        <ModalDialog label="Add Tax Rule" onDismiss={() => setModalOpen(false)} className="m-auto w-full max-w-md rounded-card border border-border bg-surface p-6 text-ink shadow-xl backdrop:bg-black/50">
          <h2 className="font-display text-base font-bold">Add Prospective Tax Rate</h2>
          <form onSubmit={handleAdd} className="mt-4 space-y-3 text-xs">
            <input required value={form.label} onChange={(e) => setForm((f) => ({ ...f, label: e.target.value }))} placeholder="Label (e.g. Standard GST)" className="w-full rounded-control border border-border bg-porcelain px-3 py-2" />
            <div className="grid grid-cols-2 gap-2">
              <input required value={form.taxCode} onChange={(e) => setForm((f) => ({ ...f, taxCode: e.target.value }))} placeholder="Code (GST)" className="rounded-control border border-border bg-porcelain px-3 py-2" />
              <input required type="number" step="0.01" min="0" max="100" value={form.ratePercent} onChange={(e) => setForm((f) => ({ ...f, ratePercent: e.target.value }))} placeholder="Rate %" className="rounded-control border border-border bg-porcelain px-3 py-2" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input value={form.hsnSacCode} onChange={(e) => setForm((f) => ({ ...f, hsnSacCode: e.target.value }))} placeholder="SAC Code" className="rounded-control border border-border bg-porcelain px-3 py-2" />
              <input required type="date" value={form.effectiveFrom} onChange={(e) => setForm((f) => ({ ...f, effectiveFrom: e.target.value }))} className="rounded-control border border-border bg-porcelain px-3 py-2" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setModalOpen(false)} className="rounded-control border border-border px-4 py-2 font-semibold">Cancel</button>
              <button type="submit" disabled={saving} className="rounded-control bg-primary px-4 py-2 font-semibold text-on-primary">{saving ? "Saving..." : "Save Rule"}</button>
            </div>
          </form>
        </ModalDialog>
      ) : null}
    </AdminPageFrame>
  );
}
