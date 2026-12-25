"use client";

import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { EmptyState, ErrorState } from "@/components/ui/EmptyState";
import { ModalDialog } from "@/components/ui/ModalDialog";
import { TableSkeleton } from "@/components/ui/LoadingState";
import { AdminKpiCard, AdminPageFrame, AdminTableShell, formatDateTimeShort, formatMoney } from "@/components/admin/AdminSharedUi";
import { fetchJsonWithTimeout, isAbortError, useLatestRequest } from "@/lib/utils/asyncRequest";
import { Eye, Receipt, RefreshCw, Search } from "lucide-react";

const TONE = { VERIFIED: "success", PENDING: "warning", FAILED: "danger", REFUNDED: "neutral", CANCELLED: "neutral" };

export function AdminTransactionsClient() {
  const { beginRequest, isCurrent } = useLatestRequest();
  const [data, setData] = useState(null);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("ALL");
  const [method, setMethod] = useState("ALL");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const { requestId, signal } = beginRequest();
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ page: String(page), pageSize: "15", status, method });
      if (search.trim()) params.set("q", search.trim());
      if (fromDate) params.set("fromDate", fromDate);
      if (toDate) params.set("toDate", toDate);
      const { res, json } = await fetchJsonWithTimeout(`/api/v1/admin/transactions?${params}`, { signal });
      if (!isCurrent(requestId)) return;
      if (!res.ok || !json?.success) throw new Error(json?.error?.message || "Failed to load transactions.");
      setData(json.data);
    } catch (err) {
      if (isAbortError(err) || !isCurrent(requestId)) return;
      setError(err.message || "Failed to load transactions.");
    } finally {
      if (isCurrent(requestId)) setLoading(false);
    }
  }, [beginRequest, isCurrent, page, status, method, search, fromDate, toDate]);

  useEffect(() => {
    load();
  }, [load]);

  const s = data?.summary || {};
  const txns = data?.transactions || [];
  const totalPages = Math.max(1, Math.ceil((data?.total || 0) / 15));

  return (
    <AdminPageFrame>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <AdminKpiCard label="Verified Revenue" value={formatMoney(s.totalVerifiedRevenue, s.currency)} subtitle={`${s.verifiedCount || 0} verified`} tone="success" />
        <AdminKpiCard label="Pending" value={s.pendingCount || 0} tone="warning" />
        <AdminKpiCard label="Failed" value={s.failedCount || 0} tone="danger" />
        <AdminKpiCard label="Refunded / Sandbox" value={`${s.refundedCount || 0} / ${s.simulatedCount || 0}`} />
      </div>

      <div className="grid gap-2.5 rounded-card border border-border bg-surface p-4 shadow-card sm:grid-cols-2 lg:grid-cols-6">
        <div className="relative lg:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-muted" />
          <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search txn ID, business, invoice..." className="w-full rounded-control border border-border bg-porcelain py-2 pl-9 pr-3 text-xs text-ink" />
        </div>
        <select aria-label="Transaction status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="rounded-control border border-border bg-porcelain px-3 py-2 text-xs text-ink">
          <option value="ALL">All Statuses</option>
          <option value="VERIFIED">Successful</option>
          <option value="PENDING">Pending</option>
          <option value="FAILED">Failed</option>
          <option value="REFUNDED">Refunded</option>
        </select>
        <select aria-label="Payment method" value={method} onChange={(e) => { setMethod(e.target.value); setPage(1); }} className="rounded-control border border-border bg-porcelain px-3 py-2 text-xs text-ink">
          <option value="ALL">All Gateways</option>
          {(data?.methods || []).map((m) => <option key={m} value={m}>{m}</option>)}
        </select>
        <input aria-label="Start date" type="date" value={fromDate} onChange={(e) => { setFromDate(e.target.value); setPage(1); }} className="rounded-control border border-border bg-porcelain px-2.5 py-2 text-xs text-ink" />
        <div className="flex gap-2">
          <input aria-label="End date" type="date" value={toDate} onChange={(e) => { setToDate(e.target.value); setPage(1); }} className="min-w-0 flex-1 rounded-control border border-border bg-porcelain px-2.5 py-2 text-xs text-ink" />
          <button aria-label="Refresh transactions" type="button" onClick={load} className="rounded-control border border-border bg-surface-muted px-2.5 text-ink"><RefreshCw className="size-3.5" /></button>
        </div>
      </div>

      {loading && !data ? (
        <TableSkeleton rows={6} columns={6} />
      ) : error ? (
        <ErrorState title="Unable to load transactions" message={error} onRetry={load} />
      ) : txns.length === 0 ? (
        <EmptyState icon={Receipt} title="No transactions found" description="No subscription payments match your current filters." />
      ) : (
        <AdminTableShell>
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border bg-surface-muted/70 text-[11px] font-semibold uppercase text-ink-muted">
              <tr>
                <th className="px-3 py-3">Transaction / ID</th>
                <th className="px-3 py-3">Business</th>
                <th className="px-3 py-3">Amount</th>
                <th className="hidden md:table-cell px-3 py-3">Method</th>
                <th className="hidden lg:table-cell px-3 py-3">Date</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {txns.map((tx) => (
                <tr key={tx.id} className="hover:bg-surface-muted/30">
                  <td className="px-3 py-3">
                    <div className="font-mono font-semibold text-ink truncate max-w-[160px]" title={tx.transactionId}>{tx.transactionId}</div>
                    <div className="text-[11px] text-ink-muted">{tx.planLabel} &bull; {tx.billingCycle}</div>
                  </td>
                  <td className="px-3 py-3">
                    <div className="font-semibold text-ink">{tx.businessName}</div>
                    <div className="text-[11px] text-ink-muted">{tx.invoiceNumber || "No invoice yet"}</div>
                  </td>
                  <td className="px-3 py-3 font-mono font-semibold text-ink">{formatMoney(tx.amount, tx.currency)}</td>
                  <td className="hidden md:table-cell px-3 py-3">
                    <Badge tone={tx.isSimulated ? "amber" : "neutral"}>{tx.paymentMethod}</Badge>
                  </td>
                  <td className="hidden lg:table-cell px-3 py-3 text-ink-muted">{formatDateTimeShort(tx.date)}</td>
                  <td className="px-3 py-3"><Badge tone={TONE[tx.status] || "neutral"}>{tx.status}</Badge></td>
                  <td className="px-3 py-3 text-right">
                    <button type="button" onClick={() => setSelected(tx)} className="inline-flex items-center gap-1 rounded-control border border-border px-2.5 py-1 font-semibold text-ink hover:border-primary">
                      <Eye className="size-3.5" /> View
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {totalPages > 1 ? (
            <div className="flex items-center justify-between border-t border-border px-4 py-3 text-xs text-ink-muted">
              <span>Page {page} of {totalPages} ({data.total} txns)</span>
              <div className="flex gap-2">
                <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="rounded-control border border-border px-3 py-1 disabled:opacity-40">Prev</button>
                <button disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="rounded-control border border-border px-3 py-1 disabled:opacity-40">Next</button>
              </div>
            </div>
          ) : null}
        </AdminTableShell>
      )}

      {selected ? (
        <ModalDialog label="Transaction Details" onDismiss={() => setSelected(null)} className="m-auto w-full max-w-lg rounded-card border border-border bg-surface p-6 text-ink shadow-xl backdrop:bg-black/50">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold">Transaction Details</h2>
            <Badge tone={TONE[selected.status] || "neutral"}>{selected.status}</Badge>
          </div>
          <div className="mt-4 space-y-2 rounded-card border border-border bg-porcelain p-4 text-xs">
            <div><span className="text-ink-muted">Record ID:</span> <span className="font-mono">{selected.id}</span></div>
            <div><span className="text-ink-muted">Gateway Ref:</span> <span className="font-mono">{selected.transactionId}</span></div>
            <div><span className="text-ink-muted">Business:</span> <strong>{selected.businessName}</strong> ({selected.businessEmail})</div>
            <div><span className="text-ink-muted">Plan:</span> {selected.planLabel} ({selected.billingCycle})</div>
            <div><span className="text-ink-muted">Amount:</span> <strong>{formatMoney(selected.amount, selected.currency)}</strong></div>
            <div><span className="text-ink-muted">Method:</span> {selected.paymentMethod}{selected.isSimulated ? " (Sandbox)" : ""}</div>
            <div><span className="text-ink-muted">Invoice:</span> {selected.invoiceNumber || "Not issued"}</div>
            <div><span className="text-ink-muted">Refunded:</span> {formatMoney(selected.refundedAmount, selected.currency)}</div>
            <div><span className="text-ink-muted">Date:</span> {formatDateTimeShort(selected.date)}</div>
          </div>
          <div className="mt-5 flex justify-end">
            <button type="button" onClick={() => setSelected(null)} className="rounded-control border border-border px-4 py-2 text-xs font-semibold">Close</button>
          </div>
        </ModalDialog>
      ) : null}
    </AdminPageFrame>
  );
}
