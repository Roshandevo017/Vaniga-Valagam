"use client";

import { useCallback, useEffect, useState } from "react";
import { EmptyState, ErrorState } from "@/components/ui/EmptyState";
import { TableSkeleton } from "@/components/ui/LoadingState";
import { AdminKpiCard, AdminPageFrame, AdminTableShell, exportCsvFile, formatDateTimeShort, formatMoney } from "@/components/admin/AdminSharedUi";
import { fetchJsonWithTimeout, isAbortError, useLatestRequest } from "@/lib/utils/asyncRequest";
import { Download, FileBarChart2, RefreshCw } from "lucide-react";

export function AdminFinancialReportsClient() {
  const { beginRequest, isCurrent } = useLatestRequest();
  const [reportType, setReportType] = useState("REVENUE");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const { requestId, signal } = beginRequest();
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ reportType });
      if (fromDate) params.set("fromDate", fromDate);
      if (toDate) params.set("toDate", toDate);
      const { res, json } = await fetchJsonWithTimeout(`/api/v1/admin/financial-reports?${params}`, { signal });
      if (!isCurrent(requestId)) return;
      if (!res.ok || !json?.success) throw new Error(json?.error?.message || "Failed to generate report.");
      setData(json.data);
    } catch (err) {
      if (isAbortError(err) || !isCurrent(requestId)) return;
      setError(err.message || "Failed to generate report.");
    } finally {
      if (isCurrent(requestId)) setLoading(false);
    }
  }, [beginRequest, isCurrent, reportType, fromDate, toDate]);

  useEffect(() => {
    load();
  }, [load]);

  const rows = data?.rows || [];
  const columns = rows.length > 0 ? Object.keys(rows[0]) : [];
  const download = () => {
    if (!rows.length) return;
    exportCsvFile(
      `financial-${reportType.toLowerCase()}-report.csv`,
      columns,
      rows.map((r) => columns.map((c) => r[c] ?? ""))
    );
  };

  const s = data?.summary || {};

  return (
    <AdminPageFrame>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-border bg-surface p-4 shadow-card">
        <div className="flex flex-wrap gap-1.5">
          {["REVENUE", "PAYMENT", "REFUND", "TAX"].map((t) => (
            <button key={t} type="button" onClick={() => setReportType(t)} className={`rounded-control px-3 py-1.5 text-xs font-semibold ${reportType === t ? "bg-primary text-on-primary" : "bg-surface-muted text-ink-muted"}`}>
              {t}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <input aria-label="Start date" type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="rounded-control border border-border bg-porcelain px-2.5 py-1.5" />
          <span className="text-ink-muted">to</span>
          <input aria-label="End date" type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="rounded-control border border-border bg-porcelain px-2.5 py-1.5" />
          <button type="button" onClick={load} className="inline-flex items-center gap-1 rounded-control border border-border bg-surface-muted px-3 py-1.5 font-semibold"><RefreshCw className="size-3.5" /> Run</button>
          <button type="button" onClick={download} disabled={!rows.length} className="inline-flex items-center gap-1 rounded-control bg-primary px-3 py-1.5 font-semibold text-on-primary disabled:opacity-40"><Download className="size-3.5" /> Export CSV</button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <AdminKpiCard label="Total Records" value={s.totalRecords || 0} icon={FileBarChart2} />
        <AdminKpiCard label={reportType === "TAX" ? "Total Tax Collected" : "Report Total"} value={formatMoney(reportType === "TAX" ? s.totalTax : s.totalAmount, s.currency)} tone="primary" />
        <AdminKpiCard label="Date Window" value={fromDate || toDate ? `${fromDate || "Start"} → ${toDate || "Today"}` : "All Time"} />
      </div>

      {loading && !data ? (
        <TableSkeleton rows={5} columns={5} />
      ) : error ? (
        <ErrorState title="Report Generation Failed" message={error} onRetry={load} />
      ) : rows.length === 0 ? (
        <EmptyState icon={FileBarChart2} title="No financial records" description="No records matched the selected report type and date range." />
      ) : (
        <AdminTableShell>
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border bg-surface-muted/70 text-[11px] font-semibold uppercase text-ink-muted">
              <tr>{columns.map((c) => <th key={c} className="px-3 py-3">{c}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((r, i) => (
                <tr key={r.id || r.invoiceNumber || i}>
                  {columns.map((c) => (
                    <td key={c} className="px-3 py-2.5 text-ink">
                      {c === "date" ? formatDateTimeShort(r[c]) : ["amount", "subtotal", "taxAmount", "totalAmount"].includes(c) ? formatMoney(r[c], s.currency) : String(r[c] ?? "-")}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </AdminTableShell>
      )}
    </AdminPageFrame>
  );
}
