"use client";

import { useEffect } from "react";
import { createPortal } from "react-dom";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ScrollableBody, useBodyScrollLock } from "@/components/ui/OverlayShell";
import {
  amountToIndianWords,
  formatIndianCurrency,
  formatPosInvoiceDate,
  getPosInvoiceData,
} from "@/lib/pos/invoiceData";

export function PosGstInvoiceView({ detail, business, onClose }) {
  useBodyScrollLock(Boolean(detail));

  useEffect(() => {
    if (!detail) return;
    const onKey = (event) => {
      if (event.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [detail, onClose]);

  if (!detail?.sale || typeof document === "undefined") return null;

  const invoice = getPosInvoiceData(detail, business);
  const { sale, snapshot, items, currency } = invoice;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Tax Invoice ${sale.invoiceNumber || sale.saleNumber}`}
      className="vv-invoice-modal-backdrop vv-pos-invoice-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 backdrop-blur-xs sm:p-5 print:static print:block print:bg-white print:p-0"
      onClick={onClose}
    >
      <div
        className="vv-pos-invoice-modal-shell flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-2xl print:max-h-none print:max-w-none print:overflow-visible print:rounded-none print:border-0 print:shadow-none"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-surface-muted/60 px-5 py-3.5 print:hidden">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={sale.status === "COMPLETED" ? "success" : "warning"}>{sale.status}</Badge>
            <span className="font-mono text-xs font-bold text-ink">
              {sale.invoiceNumber || sale.saleNumber}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => window.print()}>
              Print A4
            </Button>
            <a
              href={`/api/v1/sales/${sale.id}/invoice?format=pdf`}
              className="inline-flex min-h-9 items-center justify-center rounded-full bg-brand-600 px-4 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-brand-700"
            >
              Download PDF
            </a>
            <button
              type="button"
              onClick={onClose}
              className="rounded-full border border-border bg-surface px-3.5 py-1.5 text-xs font-semibold text-ink-muted hover:bg-surface-subtle"
            >
              Close
            </button>
          </div>
        </div>

        <ScrollableBody
          resetKey={sale.id}
          className="vv-pos-invoice-scroll-body bg-zinc-100/70 p-4 dark:bg-zinc-950/60 sm:p-6 print:overflow-visible print:bg-white print:p-0"
        >
          <article className="vv-invoice-sheet vv-pos-invoice-sheet mx-auto w-full max-w-[794px] rounded-xl border border-border bg-white p-6 text-slate-900 shadow-sm sm:p-8 print:max-w-none print:rounded-none print:border-0 print:p-0 print:shadow-none">
            <header className="vv-pos-invoice-header flex items-center justify-between gap-4 border-b border-slate-200 pb-3">
              <div className="flex min-w-0 items-center gap-3">
                {invoice.seller.logoUrl ? (
                  <img
                    src={invoice.seller.logoUrl}
                    alt={`${invoice.seller.name} logo`}
                    className="h-10 w-10 shrink-0 rounded-lg border border-slate-200 object-contain p-1"
                  />
                ) : (
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-600 text-xs font-extrabold text-white">
                    {invoice.seller.name.slice(0, 2).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0 text-[11px] leading-tight text-slate-600">
                  <h1 className="truncate text-sm font-extrabold text-slate-900">{invoice.seller.name}</h1>
                  <p className="truncate">
                    {invoice.seller.branchCode ? `${invoice.seller.branchCode} · ` : ""}
                    {invoice.seller.branchName}
                    {invoice.seller.branchAddress ? ` · ${invoice.seller.branchAddress}` : ""}
                  </p>
                  <p className="truncate">
                    GSTIN: <strong className="font-mono text-slate-900">{invoice.seller.gstin}</strong>
                    {invoice.seller.phone ? ` · ${invoice.seller.phone}` : ""}
                    {invoice.seller.email ? ` · ${invoice.seller.email}` : ""}
                  </p>
                  {invoice.seller.address ? <p className="truncate">{invoice.seller.address}</p> : null}
                </div>
              </div>
              <div className="shrink-0 text-right">
                <p className="text-[10px] font-bold tracking-wider text-brand-700 uppercase">Tax Invoice</p>
                <p className="font-mono text-sm font-extrabold text-slate-900">
                  {sale.invoiceNumber || sale.saleNumber}
                </p>
                <p className="text-[11px] text-slate-600">
                  {formatPosInvoiceDate(sale.createdAt || sale.soldAt)}
                </p>
              </div>
            </header>

            <section className="vv-pos-invoice-address-grid mt-3 grid grid-cols-2 gap-3 text-[11px] leading-tight">
              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-2.5">
                <h2 className="text-[9px] font-bold tracking-wider text-slate-500 uppercase">Bill To</h2>
                <p className="mt-1 font-bold text-slate-900">{invoice.buyer.name}</p>
                {invoice.buyer.address ? <p className="mt-0.5 text-slate-600">{invoice.buyer.address}</p> : null}
                <p className="mt-0.5 text-slate-600">
                  {[invoice.buyer.phone, invoice.buyer.email].filter(Boolean).join(" · ") || " "}
                </p>
                {invoice.buyer.gstin ? (
                  <p className="font-mono text-slate-700">GSTIN: {invoice.buyer.gstin}</p>
                ) : null}
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-2.5">
                <h2 className="text-[9px] font-bold tracking-wider text-slate-500 uppercase">Ship To</h2>
                <p className="mt-1 font-bold text-slate-900">{invoice.buyer.name}</p>
                <p className="mt-0.5 text-slate-600">{invoice.shipping.address}</p>
                {invoice.shipping.state ? (
                  <p className="mt-0.5 text-slate-600">State: {invoice.shipping.state}</p>
                ) : null}
              </div>
            </section>

            <p className="mt-2 text-[10px] leading-tight text-slate-600">
              Place of Supply: <strong className="text-slate-900">{invoice.placeOfSupply}</strong>
              {" · "}
              {invoice.supplyType === "INTER_STATE" ? "Inter-State / IGST" : "Intra-State / CGST + SGST"}
              {" · "}
              {invoice.transactionType}
            </p>

            <section className="vv-pos-invoice-items mt-3 overflow-x-auto">
              <table className="vv-pos-invoice-table w-full border-collapse text-left text-[10px] leading-tight">
                <thead className="table-header-group bg-slate-100 text-[9px] font-bold tracking-wide text-slate-600 uppercase">
                  <tr>
                    <th className="border border-slate-200 px-1.5 py-1.5">Description</th>
                    <th className="border border-slate-200 px-1.5 py-1.5">HSN/SAC</th>
                    <th className="border border-slate-200 px-1.5 py-1.5 text-right">Qty</th>
                    <th className="border border-slate-200 px-1.5 py-1.5 text-right">Unit Price</th>
                    <th className="border border-slate-200 px-1.5 py-1.5 text-right">Taxable</th>
                    <th className="border border-slate-200 px-1.5 py-1.5 text-right">Tax Rate</th>
                    <th className="border border-slate-200 px-1.5 py-1.5 text-right">Tax Amount</th>
                    <th className="border border-slate-200 px-1.5 py-1.5 text-right">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => (
                    <tr key={item.id} className="vv-pos-invoice-item-row">
                      <td className="border border-slate-200 px-1.5 py-1">
                        <span className="font-semibold text-slate-900">{item.product?.name || "Item"}</span>
                        {item.quantityReturned > 0 ? ` (-${item.quantityReturned} returned)` : ""}
                      </td>
                      <td className="border border-slate-200 px-1.5 py-1 font-mono">{item.hsnCode || "—"}</td>
                      <td className="border border-slate-200 px-1.5 py-1 text-right">{item.quantity}</td>
                      <td className="border border-slate-200 px-1.5 py-1 text-right font-mono">
                        {formatIndianCurrency(item.unitPrice, currency)}
                      </td>
                      <td className="border border-slate-200 px-1.5 py-1 text-right font-mono">
                        {formatIndianCurrency(item.taxableValue ?? item.lineTotal, currency)}
                      </td>
                      <td className="border border-slate-200 px-1.5 py-1 text-right">{Number(item.taxRate || 0)}%</td>
                      <td className="border border-slate-200 px-1.5 py-1 text-right font-mono">
                        {formatIndianCurrency(item.taxAmount, currency)}
                      </td>
                      <td className="border border-slate-200 px-1.5 py-1 text-right font-mono font-bold">
                        {formatIndianCurrency(item.lineTotal, currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>

            <section className="vv-pos-invoice-totals mt-3 grid grid-cols-[1fr_auto] gap-3 text-[10px] leading-tight">
              <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50/70 p-2.5">
                <div>
                  <h2 className="text-[9px] font-bold tracking-wider text-slate-500 uppercase">Amount in Words</h2>
                  <p className="mt-0.5 font-semibold text-slate-900">{amountToIndianWords(invoice.totalAmount)}</p>
                </div>
                <div>
                  <h2 className="text-[9px] font-bold tracking-wider text-slate-500 uppercase">Payment Details</h2>
                  <p className="mt-0.5 text-slate-700">
                    {invoice.paymentMethod}
                    {invoice.paymentReferences.length
                      ? ` · Ref: ${invoice.paymentReferences.join(", ")}`
                      : ""}
                  </p>
                  {snapshot.exportDocNumber ? (
                    <p className="text-slate-700">Export reference: {snapshot.exportDocNumber}</p>
                  ) : null}
                </div>
              </div>
              <dl className="min-w-[220px] space-y-1 rounded-lg border border-slate-200 p-2.5">
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-600">Subtotal</dt>
                  <dd className="font-mono">{formatIndianCurrency(sale.subtotalAmount, currency)}</dd>
                </div>
                {Number(sale.discountAmount || 0) > 0 ? (
                  <div className="flex justify-between gap-4 text-emerald-700">
                    <dt>Discount</dt>
                    <dd className="font-mono">−{formatIndianCurrency(sale.discountAmount, currency)}</dd>
                  </div>
                ) : null}
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-600">Taxable Amount</dt>
                  <dd className="font-mono">
                    {formatIndianCurrency(sale.taxableAmount ?? snapshot.taxableAmount, currency)}
                  </dd>
                </div>
                {invoice.supplyType === "INTER_STATE" ? (
                  <div className="flex justify-between gap-4">
                    <dt className="text-slate-600">IGST</dt>
                    <dd className="font-mono">
                      {formatIndianCurrency(sale.igstAmount ?? sale.taxAmount, currency)}
                    </dd>
                  </div>
                ) : (
                  <>
                    <div className="flex justify-between gap-4">
                      <dt className="text-slate-600">CGST</dt>
                      <dd className="font-mono">{formatIndianCurrency(sale.cgstAmount, currency)}</dd>
                    </div>
                    <div className="flex justify-between gap-4">
                      <dt className="text-slate-600">SGST</dt>
                      <dd className="font-mono">{formatIndianCurrency(sale.sgstAmount, currency)}</dd>
                    </div>
                  </>
                )}
                {invoice.roundingAdjustment !== 0 ? (
                  <div className="flex justify-between gap-4">
                    <dt className="text-slate-600">Rounding</dt>
                    <dd className="font-mono">{formatIndianCurrency(invoice.roundingAdjustment, currency)}</dd>
                  </div>
                ) : null}
                <div className="flex justify-between gap-4 border-t border-slate-300 pt-1.5 text-xs font-extrabold text-slate-900">
                  <dt>Grand Total</dt>
                  <dd className="font-mono">{formatIndianCurrency(invoice.totalAmount, currency)}</dd>
                </div>
                <div className="flex justify-between gap-4 text-slate-700">
                  <dt>Amount Paid</dt>
                  <dd className="font-mono">{formatIndianCurrency(invoice.paidAmount, currency)}</dd>
                </div>
                {invoice.balanceDue > 0 ? (
                  <div className="flex justify-between gap-4 font-semibold text-rose-700">
                    <dt>Balance Due</dt>
                    <dd className="font-mono">{formatIndianCurrency(invoice.balanceDue, currency)}</dd>
                  </div>
                ) : null}
              </dl>
            </section>

            <footer className="mt-3 flex items-center justify-between border-t border-slate-200 pt-2 text-[9px] text-slate-500">
              <span>Thank you for your business.</span>
              <span className="font-semibold text-slate-800">Authorized Signatory</span>
            </footer>
          </article>
        </ScrollableBody>
      </div>
    </div>,
    document.body
  );
}
