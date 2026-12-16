"use client";

import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { useTranslation } from "@/components/providers/LanguageProvider";
import { useFlash } from "@/components/providers/FlashNotificationProvider";
import { Skeleton } from "@/components/ui/LoadingState";
import { SubscriptionInvoiceView } from "@/components/subscription/SubscriptionInvoiceView";
import { fetchJsonWithTimeout, isAbortError, useLatestRequest } from "@/lib/utils/asyncRequest";

const STATUS_TONE = {
  VERIFIED: "success",
  PENDING: "warning",
  FAILED: "danger",
  REFUNDED: "neutral",
  CANCELLED: "neutral",
};

function formatCurrency(val, currency = "INR") {
  const num = Number(val || 0);
  const symbol = currency === "INR" ? "₹" : `${currency} `;
  return `${symbol}${num.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatDateTime(val) {
  if (!val) return "-";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function AdminBillingClient() {
  const { t: ui } = useTranslation();
  const { t, translateStatus, formatCurrency, formatDate } = useTranslation();
  const flash = useFlash();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("ALL");
  const [method, setMethod] = useState("ALL");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [sort, setSort] = useState("date_desc");
  const [page, setPage] = useState(1);

  const [invoiceDoc, setInvoiceDoc] = useState(null);
  const [invoiceLoading, setInvoiceLoading] = useState(false);
  const [invoiceError, setInvoiceError] = useState("");
  const { beginRequest, isCurrent } = useLatestRequest();

  const loadBilling = useCallback(async () => {
    const { requestId, signal } = beginRequest();
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("q", search.trim());
      if (status !== "ALL") params.set("status", status);
      if (method !== "ALL") params.set("method", method);
      if (fromDate) params.set("fromDate", fromDate);
      if (toDate) params.set("toDate", toDate);
      params.set("sort", sort);
      params.set("page", String(page));
      params.set("pageSize", "15");

      const { res, json } = await fetchJsonWithTimeout(
        `/api/v1/admin/billing?${params.toString()}`,
        { signal }
      );
      if (!isCurrent(requestId)) return;
      if (!res.ok || !json?.success) {
        const msg = json?.error?.message || "Failed to load billing transactions.";
        setError(msg);
        flash.error(msg, { title: "Billing Load Failed" });
      } else {
        setData(json.data);
      }
    } catch (err) {
      if (isAbortError(err) || !isCurrent(requestId)) return;
      const msg = err.message || "Network error while loading billing transactions.";
      setError(msg);
      flash.error(msg, {
        title: "Connection Error",
        action: { label: "Retry", onClick: () => loadBilling() },
      });
    } finally {
      if (isCurrent(requestId)) {
        setLoading(false);
      }
    }
  }, [search, status, method, fromDate, toDate, sort, page, beginRequest, isCurrent, flash]);

  useEffect(() => {
    loadBilling();
  }, [loadBilling]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") setInvoiceDoc(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  async function handleViewInvoice(paymentId) {
    setInvoiceLoading(true);
    setInvoiceError("");
    try {
      const res = await fetch(`/api/v1/admin/billing/${paymentId}/invoice`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json.success) {
        const msg = json?.error?.message || "Unable to load invoice document.";
        setInvoiceError(msg);
        flash.error(msg, { title: "Invoice Error" });
      } else {
        setInvoiceDoc(json.data);
        flash.success(
          json.data.isPaid ? "Invoice document ready." : "Payment status receipt loaded.",
          { title: json.data.invoiceNumber || "Receipt Ready" }
        );
        loadBilling();
      }
    } catch {
      const msg = "Network error while generating invoice.";
      setInvoiceError(msg);
      flash.error(msg, { title: "Invoice Error" });
    } finally {
      setInvoiceLoading(false);
    }
  }

  function handleExportCsv() {
    const rows = data?.allFilteredTransactions || [];
    if (!rows.length) return;
    const headers = [
      "Transaction ID",
      "Business Name",
      "Business Email",
      "Subscription Plan",
      "Payment Date",
      "Amount",
      "Currency",
      "Payment Method",
      "Payment Reference",
      "Payment Status",
      "Invoice Number",
    ];
    const escape = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const csvLines = [
      headers.map(escape).join(","),
      ...rows.map((r) =>
        [
          r.id,
          r.businessName,
          r.businessEmail,
          r.planLabel,
          r.paymentDate,
          r.amount,
          r.currency,
          r.paymentMethod,
          r.paymentReference,
          r.status,
          r.invoiceNumber || "",
        ]
          .map(escape)
          .join(",")
      ),
    ];
    const blob = new Blob([csvLines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `vaniga-billing-transactions-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const summary = data?.summary || {
    totalVerifiedRevenue: 0,
    verifiedCount: 0,
    pendingAmount: 0,
    pendingCount: 0,
    failedAmount: 0,
    failedCount: 0,
    refundedCount: 0,
    cancelledCount: 0,
    totalTransactions: 0,
    currency: "INR",
  };
  const gstConfig = data?.gstConfig;
  const transactions = data?.transactions || [];
  const total = data?.total || 0;
  const pageSize = data?.pageSize || 15;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="space-y-6">
      {gstConfig && !gstConfig.configured ? (
        <div className="rounded-2xl border border-border-strong bg-warning-50 px-4 py-3 text-xs text-warning">
          <p className="font-bold">{ui("billing.gstMissingWarning")}</p>
          <p className="mt-0.5">
            Missing environment configuration: <span className="font-mono">{gstConfig.missingFields.join(", ")}</span>.
            Verified payments will issue payment receipts without fabricated GSTINs or tax splits until configured.
          </p>
        </div>
      ) : null}

      {/* Summary Cards */}
      <div className="vv-metrics">
        <Card className="p-5">
          <p className="text-xs font-bold uppercase tracking-wider text-ink-subtle">
            {t("billing.totalVerifiedRevenue", "Total Verified Revenue")}
          </p>
          <p className="mt-2 text-2xl font-extrabold text-success">
            {formatCurrency(summary.totalVerifiedRevenue, summary.currency)}
          </p>
          <p className="mt-1 text-xs text-ink-muted">
            {summary.verifiedCount} {translateStatus("VERIFIED")}
            {summary.simulatedCount > 0
              ? ` • ${summary.simulatedCount} TEST/SIMULATED excluded`
              : ""}
          </p>
        </Card>

        <Card className="p-5">
          <p className="text-xs font-bold uppercase tracking-wider text-ink-subtle">
            {t("billing.pendingPayments", "Pending Payments")}
          </p>
          <p className="mt-2 text-2xl font-extrabold text-warning">
            {formatCurrency(summary.pendingAmount, summary.currency)}
          </p>
          <p className="mt-1 text-xs text-ink-muted">
            {summary.pendingCount} {translateStatus("PENDING")}
          </p>
        </Card>

        <Card className="p-5">
          <p className="text-xs font-bold uppercase tracking-wider text-ink-subtle">
            {t("billing.failedPayments", "Failed Payments")}
          </p>
          <p className="mt-2 text-2xl font-extrabold text-danger">
            {formatCurrency(summary.failedAmount, summary.currency)}
          </p>
          <p className="mt-1 text-xs text-ink-muted">
            {summary.failedCount} {translateStatus("FAILED")}
          </p>
        </Card>

        <Card className="p-5">
          <p className="text-xs font-bold uppercase tracking-wider text-ink-subtle">
            {t("billing.totalTransactions", "Total Transactions")}
          </p>
          <p className="mt-2 text-2xl font-extrabold text-ink">{summary.totalTransactions}</p>
          <p className="mt-1 text-xs text-ink-muted">
            {summary.verifiedCount} {translateStatus("VERIFIED")} • {summary.pendingCount} {translateStatus("PENDING")} • {summary.failedCount} {translateStatus("FAILED")}
          </p>
        </Card>
      </div>

      {/* Filters & Actions */}
      <Card className="p-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-[220px] flex-1">
            <label className="block min-w-0">
              <span className="mb-1 block text-xs font-semibold text-ink-muted">{ui("common.search")}</span>
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Transaction ID, business, email, reference..."
                className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-brand-500 focus:outline-none"
              />
            </label>
          </div>

          <div>
            <label className="block min-w-0">
              <span className="mb-1 block text-xs font-semibold text-ink-muted">{ui("operations.status")}</span>
              <select
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value);
                  setPage(1);
                }}
                className="rounded-xl border border-border bg-surface px-3 py-2 text-sm text-ink"
              >
                <option value="ALL">{ui("operations.allStatuses")}</option>
                <option value="VERIFIED">{ui("statuses.VERIFIED")}</option>
                <option value="PENDING">{ui("statuses.PENDING")}</option>
                <option value="FAILED">{ui("statuses.FAILED")}</option>
                <option value="REFUNDED">{ui("statuses.REFUNDED")}</option>
                <option value="CANCELLED">{ui("statuses.CANCELLED")}</option>
              </select>
            </label>
          </div>

          <div>
            <label className="block min-w-0">
              <span className="mb-1 block text-xs font-semibold text-ink-muted">{ui("operations.method")}</span>
              <select
                value={method}
                onChange={(e) => {
                  setMethod(e.target.value);
                  setPage(1);
                }}
                className="rounded-xl border border-border bg-surface px-3 py-2 text-sm text-ink"
              >
                <option value="ALL">All Methods</option>
                {(data?.paymentMethods || []).map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div>
            <label className="block min-w-0">
              <span className="mb-1 block text-xs font-semibold text-ink-muted">{ui("forms.fromDate")}</span>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => {
                  setFromDate(e.target.value);
                  setPage(1);
                }}
                className="rounded-xl border border-border bg-surface px-3 py-2 text-sm text-ink"
              />
            </label>
          </div>

          <div>
            <label className="block min-w-0">
              <span className="mb-1 block text-xs font-semibold text-ink-muted">{ui("forms.toDate")}</span>
              <input
                type="date"
                value={toDate}
                onChange={(e) => {
                  setToDate(e.target.value);
                  setPage(1);
                }}
                className="rounded-xl border border-border bg-surface px-3 py-2 text-sm text-ink"
              />
            </label>
          </div>

          <div>
            <label className="block min-w-0">
              <span className="mb-1 block text-xs font-semibold text-ink-muted">{ui("forms.sort")}</span>
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value)}
                className="rounded-xl border border-border bg-surface px-3 py-2 text-sm text-ink"
              >
                <option value="date_desc">Date: Newest</option>
                <option value="date_asc">Date: Oldest</option>
                <option value="amount_desc">Amount: High to Low</option>
                <option value="amount_asc">Amount: Low to High</option>
              </select>
            </label>
          </div>

          <Button type="button" variant="outline" size="sm" onClick={handleExportCsv} disabled={!total}>
            {ui("common.exportCsv")}
          </Button>
        </div>
      </Card>

      {/* Transactions Table */}
      <Card className="overflow-hidden">
        <div tabIndex={0} className="overflow-x-auto">
          <table className="min-w-full divide-y divide-border text-left text-xs">
            <thead className="bg-surface-muted/70 text-[11px] font-bold uppercase tracking-wider text-ink-subtle">
              <tr>
                <th scope="col" className="px-4 py-3">{ui("billing.transactionId")}</th>
                <th scope="col" className="px-4 py-3">{ui("operations.business")}</th>
                <th scope="col" className="px-4 py-3">{ui("operations.plan")}</th>
                <th scope="col" className="px-4 py-3">{ui("billing.paymentDate")}</th>
                <th scope="col" className="px-4 py-3">{ui("operations.amount")}</th>
                <th scope="col" className="px-4 py-3">{ui("billing.paymentMethod")}</th>
                <th scope="col" className="px-4 py-3">{ui("operations.status")}</th>
                <th scope="col" className="px-4 py-3 text-right">Invoice Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border bg-surface">
              {loading && transactions.length === 0 ? (
                Array.from({ length: 5 }).map((_, idx) => (
                  <tr key={idx}>
                    <td colSpan={8} className="px-4 py-3">
                      <Skeleton className="h-5 w-full" />
                    </td>
                  </tr>
                ))
              ) : transactions.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-sm text-ink-muted">
                    No transactions found matching your filters.
                  </td>
                </tr>
              ) : (
                transactions.map((t) => (
                  <tr key={t.id} className="hover:bg-surface-muted/40">
                    <td className="px-4 py-3 font-mono text-[11px] text-ink">
                      <div>{String(t.id || "").slice(0, 8)}...</div>
                      {t.invoiceNumber ? (
                        <div className="mt-0.5 text-[10px] font-semibold text-brand-700">{t.invoiceNumber}</div>
                      ) : null}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-ink">{t.businessName}</div>
                      <div className="text-[11px] text-ink-muted">{t.businessEmail}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-ink">{t.planLabel}</div>
                      <div className="text-[11px] text-ink-muted">{t.billingCycle}</div>
                    </td>
                    <td className="px-4 py-3 text-ink-muted">{formatDate(t.paymentDate)}</td>
                    <td className="px-4 py-3 font-bold text-ink">{formatCurrency(t.amount, t.currency)}</td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-ink">{t.paymentMethod}</div>
                      <div className="font-mono text-[11px] text-ink-muted">{t.paymentReference}</div>
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={STATUS_TONE[t.status] || "neutral"}>{translateStatus(t.status)}</Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={invoiceLoading}
                          onClick={() => handleViewInvoice(t.id)}
                        >
                          {t.eligibleForGstInvoice ? ui("billing.viewInvoice") : ui("billing.statusReceipt")}
                        </Button>
                        <a
                          href={`/api/v1/admin/billing/${t.id}/invoice?format=pdf`}
                          className="inline-flex items-center rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs font-semibold text-ink hover:bg-surface-muted"
                        >
                          PDF
                        </a>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-3 text-xs text-ink-muted">
          <span>
            {ui("common.showingOf", { count: transactions.length, total: total })} transactions ({ui("common.pageOf", { page: page, total: totalPages })})
          </span>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              {ui("common.previous")}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              {ui("common.next")}
            </Button>
          </div>
        </div>
      </Card>

      {/* Printable Invoice / Receipt Modal */}
      <SubscriptionInvoiceView
        invoiceDoc={invoiceDoc}
        pdfHref={
          invoiceDoc
            ? `/api/v1/admin/billing/${invoiceDoc.transactionId}/invoice?format=pdf`
            : null
        }
        onClose={() => setInvoiceDoc(null)}
      />
    </div>
  );
}
