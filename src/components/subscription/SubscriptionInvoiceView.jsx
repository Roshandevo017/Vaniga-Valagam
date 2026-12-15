"use client";

import { useTranslation } from "@/components/providers/LanguageProvider";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ScrollableBody, useBodyScrollLock, useInvoiceFocus } from "@/components/ui/OverlayShell";

function fmtMoney(val, currency = "INR") {
  const num = Number(val || 0);
  const symbol = currency === "INR" ? "₹" : `${currency} `;
  return `${symbol}${num.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function fmtDate(iso) {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso).slice(0, 10);
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

/**
 * Reusable A4 print-ready Subscription Invoice / Receipt modal & sheet.
 * Used by both Business Dashboard (/dashboard/subscription) and Super Admin (/admin/billing).
 */
export function SubscriptionInvoiceView({
  invoiceDoc,
  pdfHref,
  onClose,
}) {
  const { t: ui, translateStatus: localStatus } = useTranslation();
  useBodyScrollLock(Boolean(invoiceDoc));

  const invoiceRef = useInvoiceFocus(Boolean(invoiceDoc), onClose);

  if (!invoiceDoc) return null;

  const isInterState = invoiceDoc.supplyType === "INTER_STATE";
  const hasGst = invoiceDoc.taxRate !== null && invoiceDoc.taxAmount !== null;

  return (
    <div
      ref={invoiceRef}
      role="dialog"
      aria-modal="true"
      aria-label={invoiceDoc.documentTitle || "Subscription Invoice"}
      className="vv-invoice-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 backdrop-blur-xs sm:p-5 print:static print:block print:bg-white print:p-0"
      onClick={onClose}
    >
      <div
        className="vv-invoice-modal-shell flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-2xl print:max-h-none print:max-w-none print:overflow-visible print:rounded-none print:border-0 print:shadow-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Toolbar (hidden when printing) */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-surface-muted/60 px-5 py-3.5 print:hidden">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={invoiceDoc.isPaid ? "success" : "warning"}>
              {invoiceDoc.isPaid ? "PAID / VERIFIED" : `${invoiceDoc.paymentStatus} — NOT PAID`}
            </Badge>
            {invoiceDoc.isTestMode ? (
              <Badge tone="warning">TEST / SIMULATED</Badge>
            ) : null}
            <span className="text-xs font-semibold text-ink-muted">
              {invoiceDoc.invoiceNumber || "Receipt Preview"}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => window.print()}>
              Print A4
            </Button>
            {pdfHref ? (
              <a
                href={pdfHref}
                className="inline-flex min-h-9 items-center justify-center rounded-full bg-brand-600 px-4 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-brand-700"
              >
                {ui("common.downloadPdf")}
              </a>
            ) : null}
            <button
              type="button"
              onClick={onClose}
              className="rounded-full border border-border bg-surface px-3.5 py-1.5 text-xs font-semibold text-ink-muted hover:bg-surface-subtle"
            >
              {ui("common.close")}
            </button>
          </div>
        </div>

        {/* Scrollable A4 Sheet */}
        <ScrollableBody
          tabIndex={0}
          resetKey={invoiceDoc.transactionId}
          className="overflow-x-auto bg-surface-muted p-3 sm:p-6 print:overflow-visible print:bg-white print:p-0"
        >
          <article className="vv-invoice-sheet relative mx-auto w-full min-w-[680px] max-w-[794px] print:min-w-0 rounded-xl border border-border bg-white p-6 text-slate-900 shadow-sm sm:p-8 print:max-w-none print:rounded-none print:border-0 print:p-0 print:shadow-none">
            {invoiceDoc.isTestMode ? (
              <div className="mb-5 rounded-xl border-2 border-dashed border-amber-400 bg-amber-50 px-4 py-2.5 text-center text-xs font-extrabold tracking-wide text-amber-900 uppercase">
                TEST / SIMULATED INVOICE — NOT VALID FOR STATUTORY TAX OR REVENUE REPORTING
              </div>
            ) : null}

            {invoiceDoc.configurationWarning ? (
              <div className="mb-5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs text-amber-900 print:border-amber-400">
                {invoiceDoc.configurationWarning}
              </div>
            ) : null}

            {/* Header: Company / Seller Profile + Invoice Metadata */}
            <header className="flex flex-col justify-between gap-6 border-b border-slate-200 pb-6 sm:flex-row">
              <div className="flex items-start gap-3.5">
                {invoiceDoc.sellerLogoUrl ? (
                  <img
                    src={invoiceDoc.sellerLogoUrl}
                    alt={invoiceDoc.sellerLegalName || "Platform Logo"}
                    className="h-12 w-12 rounded-xl border border-slate-200 object-contain p-1"
                  />
                ) : (
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-sm font-extrabold text-white">
                    VV
                  </div>
                )}
                <div className="space-y-0.5 text-xs text-slate-600">
                  <p className="text-base font-extrabold text-slate-900">
                    {invoiceDoc.sellerLegalName || "Vaniga Valagam Platform"}
                  </p>
                  <p>{invoiceDoc.sellerAddress || "Platform legal address not configured"}</p>
                  <p>
                    GSTIN:{" "}
                    <span className="font-mono font-semibold text-slate-900">
                      {invoiceDoc.sellerGstin || "Not configured"}
                    </span>
                    {invoiceDoc.sellerState ? ` • State: ${invoiceDoc.sellerState}` : ""}
                  </p>
                  {invoiceDoc.sellerPhone || invoiceDoc.sellerEmail ? (
                    <p>
                      {invoiceDoc.sellerPhone ? `Ph: ${invoiceDoc.sellerPhone}` : ""}
                      {invoiceDoc.sellerPhone && invoiceDoc.sellerEmail ? " • " : ""}
                      {invoiceDoc.sellerEmail ? `Email: ${invoiceDoc.sellerEmail}` : ""}
                    </p>
                  ) : null}
                </div>
              </div>

              <div className="text-left sm:text-right">
                <p className="text-[11px] font-bold tracking-wider text-brand-700 uppercase">
                  {invoiceDoc.isPaid ? "Subscription Billing" : ui("operations.paymentStatus")}
                </p>
                <h1 className="mt-0.5 text-xl font-extrabold text-slate-900">
                  {invoiceDoc.documentTitle}
                </h1>
                <dl className="mt-2 space-y-1 text-xs text-slate-600">
                  <div className="flex justify-between gap-4 sm:justify-end">
                    <dt className="font-semibold">Invoice No:</dt>
                    <dd className="font-mono font-bold text-slate-900">
                      {invoiceDoc.invoiceNumber || "N/A (Unpaid)"}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4 sm:justify-end">
                    <dt className="font-semibold">Issue Date:</dt>
                    <dd>{fmtDate(invoiceDoc.issuedAt || invoiceDoc.paymentDate)}</dd>
                  </div>
                  <div className="flex justify-between gap-4 sm:justify-end">
                    <dt className="font-semibold">Payment Ref:</dt>
                    <dd className="font-mono">{invoiceDoc.paymentReference}</dd>
                  </div>
                  <div className="flex justify-between gap-4 sm:justify-end">
                    <dt className="font-semibold">Method / Status:</dt>
                    <dd className="font-semibold text-slate-900">
                      {invoiceDoc.paymentMethod} • {localStatus(invoiceDoc.paymentStatus)}
                    </dd>
                  </div>
                </dl>
              </div>
            </header>

            {/* Billed To & Supply Details */}
            <section className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs">
                <p className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                  Billed To (Customer Business)
                </p>
                <p className="mt-1.5 text-sm font-bold text-slate-900">{invoiceDoc.buyerName}</p>
                <p className="mt-0.5 text-slate-600">
                  {invoiceDoc.buyerAddress || "Billing address not provided"}
                </p>
                <p className="mt-1 text-slate-600">
                  GSTIN:{" "}
                  <span className="font-mono font-semibold text-slate-900">
                    {invoiceDoc.buyerGstin || "Unregistered / Not provided"}
                  </span>
                </p>
                {invoiceDoc.buyerEmail || invoiceDoc.buyerPhone ? (
                  <p className="mt-0.5 text-slate-600">
                    {invoiceDoc.buyerEmail || ""}
                    {invoiceDoc.buyerEmail && invoiceDoc.buyerPhone ? " • " : ""}
                    {invoiceDoc.buyerPhone || ""}
                  </p>
                ) : null}
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs">
                <p className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                  Tax &amp; Supply Details
                </p>
                <dl className="mt-1.5 space-y-1 text-slate-600">
                  <div className="flex justify-between gap-2">
                    <dt>Place of Supply:</dt>
                    <dd className="font-semibold text-slate-900">
                      {invoiceDoc.placeOfSupply || invoiceDoc.buyerState || "Not specified"}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt>Supply Type:</dt>
                    <dd className="font-semibold text-slate-900">
                      {invoiceDoc.supplyType
                        ? isInterState
                          ? "Inter-State (IGST)"
                          : "Intra-State (CGST + SGST)"
                        : "Tax Not Applied"}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt>SAC / HSN:</dt>
                    <dd className="font-mono text-slate-900">{invoiceDoc.sacCode || "-"}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt>{ui("billing.transactionId")}:</dt>
                    <dd className="font-mono text-[11px] text-slate-900">
                      {invoiceDoc.transactionId}
                    </dd>
                  </div>
                </dl>
              </div>
            </section>

            {/* Line Items Table (supports multi-page print with repeated thead) */}
            <section className="mt-6 overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="table-header-group bg-slate-100 text-[11px] font-bold tracking-wider text-slate-600 uppercase">
                  <tr>
                    <th scope="col" className="border border-slate-200 px-3 py-2.5">#</th>
                    <th scope="col" className="border border-slate-200 px-3 py-2.5">Plan &amp; Description</th>
                    <th scope="col" className="border border-slate-200 px-3 py-2.5 text-center">{ui("operations.quantity")}</th>
                    <th scope="col" className="border border-slate-200 px-3 py-2.5 text-right">{ui("operations.taxableValue")}</th>
                    <th scope="col" className="border border-slate-200 px-3 py-2.5 text-right">GST</th>
                    <th scope="col" className="border border-slate-200 px-3 py-2.5 text-right">{ui("operations.total")}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="break-inside-avoid">
                    <td className="border border-slate-200 px-3 py-3 align-top font-semibold">1</td>
                    <td className="border border-slate-200 px-3 py-3 align-top">
                      <p className="font-bold text-slate-900">{invoiceDoc.planLabel}</p>
                      <p className="mt-0.5 text-[11px] text-slate-600">
                        {ui("operations.billingCycle")}: {invoiceDoc.billingCycle || "SUBSCRIPTION"}
                        {invoiceDoc.sacCode ? ` • SAC: ${invoiceDoc.sacCode}` : ""}
                      </p>
                    </td>
                    <td className="border border-slate-200 px-3 py-3 text-center align-top">1</td>
                    <td className="border border-slate-200 px-3 py-3 text-right align-top font-mono">
                      {fmtMoney(invoiceDoc.subtotalAmount, invoiceDoc.currency)}
                    </td>
                    <td className="border border-slate-200 px-3 py-3 text-right align-top font-mono">
                      {hasGst
                        ? `${fmtMoney(invoiceDoc.taxAmount, invoiceDoc.currency)} (${invoiceDoc.taxRate}%)`
                        : "N/A"}
                    </td>
                    <td className="border border-slate-200 px-3 py-3 text-right align-top font-mono font-bold text-slate-900">
                      {fmtMoney(invoiceDoc.totalAmount, invoiceDoc.currency)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </section>

            {/* Totals & Amount in Words */}
            <section className="mt-6 grid gap-6 break-inside-avoid sm:grid-cols-2">
              <div className="space-y-3 text-xs">
                <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5">
                  <p className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                    Amount in Words
                  </p>
                  <p className="mt-1 font-semibold text-slate-900">
                    {invoiceDoc.amountInWords || "-"}
                  </p>
                </div>
                <div className="text-[11px] text-slate-600">
                  <p className="font-bold text-slate-800">Terms &amp; Conditions</p>
                  <ul className="mt-1 list-disc space-y-0.5 pl-4">
                    <li>Subscription charges are billed per selected billing cycle.</li>
                    <li>This is a system-generated document linked to the verified transaction record.</li>
                    {invoiceDoc.isTestMode ? (
                      <li className="font-semibold text-amber-800">
                        Simulated test invoice; no real payment was collected.
                      </li>
                    ) : null}
                  </ul>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 p-4 text-xs">
                <dl className="space-y-2">
                  <div className="flex justify-between">
                    <dt className="text-slate-600">Taxable / Subtotal</dt>
                    <dd className="font-mono font-semibold text-slate-900">
                      {fmtMoney(invoiceDoc.subtotalAmount, invoiceDoc.currency)}
                    </dd>
                  </div>
                  {Number(invoiceDoc.discountAmount || 0) > 0 ? (
                    <div className="flex justify-between">
                      <dt className="text-slate-600">{ui("operations.discount")}</dt>
                      <dd className="font-mono text-emerald-700">
                        -{fmtMoney(invoiceDoc.discountAmount, invoiceDoc.currency)}
                      </dd>
                    </div>
                  ) : null}
                  {hasGst ? (
                    isInterState ? (
                      <div className="flex justify-between">
                        <dt className="text-slate-600">IGST ({invoiceDoc.igstRate}%)</dt>
                        <dd className="font-mono font-semibold text-slate-900">
                          {fmtMoney(invoiceDoc.igstAmount, invoiceDoc.currency)}
                        </dd>
                      </div>
                    ) : (
                      <>
                        <div className="flex justify-between">
                          <dt className="text-slate-600">CGST ({invoiceDoc.cgstRate}%)</dt>
                          <dd className="font-mono font-semibold text-slate-900">
                            {fmtMoney(invoiceDoc.cgstAmount, invoiceDoc.currency)}
                          </dd>
                        </div>
                        <div className="flex justify-between">
                          <dt className="text-slate-600">SGST ({invoiceDoc.sgstRate}%)</dt>
                          <dd className="font-mono font-semibold text-slate-900">
                            {fmtMoney(invoiceDoc.sgstAmount, invoiceDoc.currency)}
                          </dd>
                        </div>
                      </>
                    )
                  ) : (
                    <div className="flex justify-between">
                      <dt className="text-slate-600">GST</dt>
                      <dd className="text-slate-500">Not applied</dd>
                    </div>
                  )}
                  {Number(invoiceDoc.roundingAdjustment || 0) !== 0 ? (
                    <div className="flex justify-between">
                      <dt className="text-slate-600">Rounding Adjustment</dt>
                      <dd className="font-mono text-slate-900">
                        {fmtMoney(invoiceDoc.roundingAdjustment, invoiceDoc.currency)}
                      </dd>
                    </div>
                  ) : null}
                  <div className="flex justify-between border-t border-slate-200 pt-2.5 text-sm font-extrabold text-slate-900">
                    <dt>{ui("operations.grandTotal")}</dt>
                    <dd className="font-mono">
                      {fmtMoney(invoiceDoc.totalAmount, invoiceDoc.currency)}
                    </dd>
                  </div>
                </dl>
              </div>
            </section>

            {/* Footer / Authorized Signatory */}
            <footer className="mt-8 flex flex-col justify-between gap-4 border-t border-slate-200 pt-5 text-xs text-slate-600 break-inside-avoid sm:flex-row sm:items-end">
              <div>
                <p className="font-semibold text-slate-800">Vaniga Valagam Billing</p>
                <p>For billing queries, raise a ticket under Dashboard &rarr; Support.</p>
              </div>
              <div className="text-left sm:text-right">
                <p className="font-bold text-slate-900">
                  For {invoiceDoc.sellerLegalName || "Vaniga Valagam"}
                </p>
                <p className="mt-5 text-[11px] text-slate-500">Authorized Signatory (Digital)</p>
              </div>
            </footer>
          </article>
        </ScrollableBody>
      </div>
    </div>
  );
}
