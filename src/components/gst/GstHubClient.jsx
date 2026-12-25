"use client";

import { useTranslation } from "@/components/providers/LanguageProvider";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { useSyncedFlash } from "@/components/providers/FlashNotificationProvider";
import { CardSkeleton, InlineLoadingBar, Spinner, TableSkeleton } from "@/components/ui/LoadingState";
import { ChartCard, MultiSeriesBarChart } from "@/components/ui/Charts";
import { fetchJsonWithTimeout, isAbortError, useLatestRequest } from "@/lib/utils/asyncRequest";

const GST_NAV_ITEMS = [
  { key: "overview", label: "Overview", href: "/dashboard/gst" },
  { key: "registrations", label: "GSTINs & Branches", href: "/dashboard/gst/registrations" },
  { key: "hsn-sac", label: "HSN / SAC", href: "/dashboard/gst/hsn-sac" },
  { key: "tax-rates", label: "Tax Rates", href: "/dashboard/gst/tax-rates" },
  { key: "place-of-supply", label: "Place of Supply", href: "/dashboard/gst/place-of-supply" },
  { key: "sales-register", label: "Sales Register", href: "/dashboard/gst/sales-register" },
  { key: "purchase-register", label: "Purchase Register", href: "/dashboard/gst/purchase-register" },
  { key: "itc", label: "ITC Ledger", href: "/dashboard/gst/itc" },
  { key: "reconciliation", label: "GSTR-2B Match", href: "/dashboard/gst/reconciliation" },
  { key: "returns", label: "GSTR-1 / 3B", href: "/dashboard/gst/returns" },
  { key: "einvoice", label: "E-Invoice", href: "/dashboard/gst/einvoice" },
  { key: "eway-bill", label: "E-Way Bill", href: "/dashboard/gst/eway-bill" },
  { key: "reports", label: "GST Reports", href: "/dashboard/gst/reports" },
];

export function GstHubClient({ initialSection = "overview" }) {
  const { currentLanguage: uiLanguage, formatDecimal, t: ui, translateStatus: localStatus } = useTranslation();
  const [report, setReport] = useState(null);
  const [hsnData, setHsnData] = useState({ hsnSacList: [], rateList: [] });
  const [complianceRecords, setComplianceRecords] = useState([]);
  const [canManage, setCanManage] = useState(false);

  const [branchFilter, setBranchFilter] = useState("all");
  const [gstinFilter, setGstinFilter] = useState("ALL");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const [hsnForm, setHsnForm] = useState({
    code: "",
    description: "",
    itemType: "GOODS",
    defaultClassification: "TAXABLE",
  });
  const [rateForm, setRateForm] = useState({
    hsnSacCode: "",
    taxClassification: "TAXABLE",
    igstRate: "18",
    cessRate: "0",
    isReverseCharge: false,
    effectiveFrom: new Date().toISOString().slice(0, 10),
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  useSyncedFlash(error, feedback);
  const { beginRequest, isCurrent } = useLatestRequest();

  const loadAll = useCallback(async () => {
    const { requestId, signal } = beginRequest();
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      if (branchFilter !== "all") params.set("branchId", branchFilter);
      if (gstinFilter !== "ALL") params.set("gstin", gstinFilter);
      if (fromDate) params.set("fromDate", fromDate);
      if (toDate) params.set("toDate", toDate);

      const needsHsn = initialSection === "hsn-sac" || initialSection === "tax-rates";
      const needsCompliance = ["overview", "returns", "einvoice", "eway-bill", "reconciliation"].includes(initialSection);

      const [repOut, hsnOut, compOut] = await Promise.all([
        fetchJsonWithTimeout(`/api/v1/gst/reports?${params.toString()}`, { signal }),
        needsHsn ? fetchJsonWithTimeout("/api/v1/gst/hsn-rates", { signal }) : Promise.resolve(null),
        needsCompliance ? fetchJsonWithTimeout("/api/v1/gst/compliance", { signal }) : Promise.resolve(null),
      ]);
      if (!isCurrent(requestId)) return;

      const { res: repRes, json: repJson } = repOut;
      if (!repRes.ok || !repJson?.success) {
        setError(repJson?.error?.message || "Unable to load GST reports.");
        return;
      }
      setReport(repJson.data.report);
      setCanManage(Boolean(repJson.data.canManage));
      if (hsnOut?.res?.ok && hsnOut?.json?.success) setHsnData(hsnOut.json.data);
      if (compOut?.res?.ok && compOut?.json?.success) setComplianceRecords(compOut.json.data.records || []);
    } catch (err) {
      if (isAbortError(err) || !isCurrent(requestId)) return;
      setError(err.message || "Network error while loading GST compliance hub.");
    } finally {
      if (isCurrent(requestId)) {
        setLoading(false);
      }
    }
  }, [initialSection, branchFilter, gstinFilter, fromDate, toDate, beginRequest, isCurrent]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function handleAddHsn(e) {
    e.preventDefault();
    setSaving(true);
    setError("");
    setFeedback("");
    try {
      const res = await fetch("/api/v1/gst/hsn-rates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "HSN_SAC", ...hsnForm }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json?.error?.message || "Unable to save HSN/SAC.");
        return;
      }
      setFeedback(`HSN/SAC ${hsnForm.code} saved.`);
      setHsnForm({ code: "", description: "", itemType: "GOODS", defaultClassification: "TAXABLE" });
      await loadAll();
    } catch {
      setError("Network error saving HSN/SAC.");
    } finally {
      setSaving(false);
    }
  }

  async function handleAddRate(e) {
    e.preventDefault();
    setSaving(true);
    setError("");
    setFeedback("");
    try {
      const res = await fetch("/api/v1/gst/hsn-rates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "RATE_SLAB",
          ...rateForm,
          igstRate: Number(rateForm.igstRate || 0),
          cessRate: Number(rateForm.cessRate || 0),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json?.error?.message || "Unable to save rate slab.");
        return;
      }
      setFeedback(`Effective GST rate saved for HSN/SAC ${rateForm.hsnSacCode}.`);
      await loadAll();
    } catch {
      setError("Network error saving GST rate slab.");
    } finally {
      setSaving(false);
    }
  }

  async function handleItcAction(id, patch) {
    setError("");
    setFeedback("");
    try {
      const res = await fetch("/api/v1/gst/itc", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, ...patch }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json?.error?.message || "Unable to update ITC status.");
        return;
      }
      setFeedback("ITC entry updated.");
      await loadAll();
    } catch {
      setError("Network error updating ITC entry.");
    }
  }

  async function handlePrepareCompliance(recordType) {
    const gstin =
      gstinFilter !== "ALL"
        ? gstinFilter
        : report?.registrations?.find((r) => r.isDefault)?.gstin ||
          report?.registrations?.[0]?.gstin ||
          "";
    if (!gstin) {
      setError("Configure at least one active business GSTIN before preparing compliance filings.");
      return;
    }
    setSaving(true);
    setError("");
    setFeedback("");
    try {
      const res = await fetch("/api/v1/gst/compliance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recordType,
          gstin,
          periodKey: `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, "0")}`,
          payload:
            recordType === "GSTR1"
              ? { salesCount: report?.outputSummary?.invoiceCount || 0, hsnSummary: report?.hsnSummary || [] }
              : { output: report?.outputSummary, itc: report?.itcSummary, netPayable3B: report?.netPayable3B },
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json?.error?.message || `Unable to prepare ${recordType}.`);
        return;
      }
      setFeedback(`${recordType} prepared (${json.data.status}).`);
      await loadAll();
    } catch {
      setError(`Network error preparing ${recordType}.`);
    } finally {
      setSaving(false);
    }
  }

  function exportSalesCsv() {
    if (!report?.salesRegister?.length) {
      setError("No sales records available to export.");
      return;
    }
    const headers = [
      "Invoice #",
      "Date",
      "Supplier GSTIN",
      "Place of Supply",
      "Supply Type",
      "Taxable Value",
      "CGST",
      "SGST",
      "IGST",
      "Cess",
      "Total",
    ];
    const rows = report.salesRegister.map((s) => [
      s.invoiceNumber,
      s.soldAt,
      s.supplierGstin || "",
      s.placeOfSupplyState || "",
      s.supplyType,
      Number(s.taxableAmount || 0).toFixed(2),
      Number(s.cgstAmount || 0).toFixed(2),
      Number(s.sgstAmount || 0).toFixed(2),
      Number(s.igstAmount || 0).toFixed(2),
      Number(s.cessAmount || 0).toFixed(2),
      Number(s.totalAmount || 0).toFixed(2),
    ]);
    const csv = [headers, ...rows].map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `vaniga-gst-register-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const out = report?.outputSummary || {};
  const itc = report?.itcSummary || {};
  const net3b = report?.netPayable3B || {};

  return (
    <div className="space-y-6">
      {/* Sub-navigation across all GST compliance routes */}
      <div className="flex flex-wrap gap-1.5 rounded-2xl border border-border bg-surface p-2 shadow-xs">
        {GST_NAV_ITEMS.map((item) => (
          <Link
            key={item.key}
            href={item.href}
            className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
              initialSection === item.key
                ? "bg-brand-600 text-white shadow-xs"
                : "text-ink-muted hover:bg-surface-muted hover:text-ink"
            }`}
          >
            {item.label}
          </Link>
        ))}
      </div>

      {/* Filters */}
      <div className="vv-filters rounded-card border border-border bg-surface p-4 shadow-card">
        <select aria-label={ui("navigation.workspace.allBranches")}
          value={branchFilter}
          onChange={(e) => setBranchFilter(e.target.value)}
          className="rounded-xl border border-border bg-surface px-3 py-2 text-xs text-ink"
        >
          <option value="all">{ui("navigation.workspace.allBranches")}</option>
          {(report?.branches || []).map((b) => (
            <option key={b.id} value={b.id}>
              {b.code} · {b.name}
            </option>
          ))}
        </select>
        <select
          value={gstinFilter}
          onChange={(e) => setGstinFilter(e.target.value)}
          className="rounded-xl border border-border bg-surface px-3 py-2 font-mono text-xs text-ink"
        >
          <option value="ALL">All Business GSTINs</option>
          {(report?.registrations || []).map((r) => (
            <option key={r.id} value={r.gstin}>
              {r.gstin} ({r.state})
            </option>
          ))}
        </select>
        <input
          type="date"
          value={fromDate}
          onChange={(e) => setFromDate(e.target.value)}
          className="rounded-xl border border-border bg-surface px-3 py-2 text-xs text-ink"
        />
        <input
          type="date"
          value={toDate}
          onChange={(e) => setToDate(e.target.value)}
          className="rounded-xl border border-border bg-surface px-3 py-2 text-xs text-ink"
        />
        <button
          type="button"
          onClick={exportSalesCsv}
          className="rounded-xl bg-brand-600 px-3 py-2 text-xs font-semibold text-white hover:bg-brand-700"
        >
          Export GST CSV
        </button>
      </div>

      {loading && !report ? (
        <div className="space-y-4">
          <CardSkeleton count={4} />
          <TableSkeleton rows={5} columns={5} />
        </div>
      ) : (
        <>
          {loading ? (
            <div className="flex justify-end">
              <InlineLoadingBar />
            </div>
          ) : null}
          {/* Summary KPIs */}
          <div className="vv-metrics">
            <div className="rounded-2xl border border-border bg-surface p-4 shadow-xs">
              <p className="text-xs font-semibold text-ink-muted">Output Tax Liability</p>
              <p className="mt-1 text-2xl font-extrabold text-ink">
                ₹{formatDecimal(Number(out.totalTaxAmount || 0))}
              </p>
              <p className="mt-1 text-[11px] text-ink-subtle">
                CGST ₹{formatDecimal(Number(out.cgstAmount || 0))} · SGST ₹{formatDecimal(Number(out.sgstAmount || 0))} · IGST ₹{formatDecimal(Number(out.igstAmount || 0))}
              </p>
            </div>
            <div className="rounded-2xl border border-border bg-surface p-4 shadow-xs">
              <p className="text-xs font-semibold text-ink-muted">Eligible Input Tax Credit</p>
              <p className="mt-1 text-2xl font-extrabold text-success">
                ₹{formatDecimal(Number(itc.eligibleCgst || 0) +
                  Number(itc.eligibleSgst || 0) +
                  Number(itc.eligibleIgst || 0))}
              </p>
              <p className="mt-1 text-[11px] text-ink-subtle">
                2B Matched: {itc.gstr2bMatchedCount || 0} · Ineligible/Blocked: {itc.ineligibleCount || 0}
              </p>
            </div>
            <div className="rounded-2xl border border-border bg-surface p-4 shadow-xs">
              <p className="text-xs font-semibold text-ink-muted">Net GSTR-3B Cash Payable</p>
              <p className="mt-1 text-2xl font-extrabold text-brand-700">
                ₹{formatDecimal(Number(net3b.igstPayable || 0) +
                  Number(net3b.cgstPayable || 0) +
                  Number(net3b.sgstPayable || 0) +
                  Number(net3b.cessPayable || 0))}
              </p>
              <p className="mt-1 text-[11px] text-ink-subtle">
                After eligible ITC offset
              </p>
            </div>
            <div className="rounded-2xl border border-border bg-surface p-4 shadow-xs">
              <p className="text-xs font-semibold text-ink-muted">Credit / Debit Notes</p>
              <p className="mt-1 text-2xl font-extrabold text-ink">
                {(report?.notes || []).length}
              </p>
              <p className="mt-1 text-[11px] text-ink-subtle">
                Active GSTINs: {(report?.registrations || []).length}
              </p>
            </div>
          </div>

          {/* GST Visual Tax Breakdown */}
          {(initialSection === "overview" || initialSection === "reports") ? (
            <ChartCard
              title="Output Tax vs. Input Tax Credit (ITC) vs. Net Payable"
              subtitle="CGST, SGST, and IGST position across selected branches and GSTINs"
              height={240}
            >
              <MultiSeriesBarChart
                data={[
                  {
                    label: "CGST",
                    output: Number(out.cgstAmount || 0),
                    itc: Number(itc.eligibleCgst || 0),
                    payable: Number(net3b.cgstPayable || 0),
                  },
                  {
                    label: "SGST",
                    output: Number(out.sgstAmount || 0),
                    itc: Number(itc.eligibleSgst || 0),
                    payable: Number(net3b.sgstPayable || 0),
                  },
                  {
                    label: "IGST",
                    output: Number(out.igstAmount || 0),
                    itc: Number(itc.eligibleIgst || 0),
                    payable: Number(net3b.igstPayable || 0),
                  },
                ]}
                xKey="label"
                series={[
                  { key: "output", name: "Output Tax", color: "#236B50" },
                  { key: "itc", name: "Eligible ITC", color: "#A7BDAA" },
                  { key: "payable", name: "Net Cash Payable", color: "#E5A64B" },
                ]}
                valueFormatter={(v) => `₹${formatDecimal(Number(v || 0))}`}
                height={240}
              />
            </ChartCard>
          ) : null}

          {/* Registrations & Branch Mappings */}
          {(initialSection === "overview" || initialSection === "registrations") ? (
            <div className="rounded-2xl border border-border bg-surface p-5 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-ink">Business GSTINs &amp; Branch Mapping</h2>
                <div className="flex gap-2">
                  <Link href="/dashboard/business" className="text-xs font-semibold text-brand-700 hover:underline">
                    Manage GSTINs &rarr;
                  </Link>
                  <Link href="/dashboard/branch" className="text-xs font-semibold text-brand-700 hover:underline">
                    Map Branches &rarr;
                  </Link>
                </div>
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                {(report?.branches || []).map((b) => {
                  const reg = (report?.registrations || []).find((r) => r.id === b.gstRegistrationId);
                  return (
                    <div key={b.id} className="rounded-xl border border-border bg-surface-muted/40 p-3 text-xs">
                      <div className="flex items-center justify-between font-bold text-ink">
                        <span>{b.code} · {b.name} ({b.state})</span>
                        <Badge tone={reg ? "success" : "neutral"}>{reg ? reg.registrationType : "Unmapped"}</Badge>
                      </div>
                      <div className="mt-1 font-mono text-ink-muted">
                        GSTIN: {reg ? `${reg.gstin} (${reg.state})` : "No GSTIN mapped"}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}

          {/* HSN/SAC & Effective-Dated Tax Rates */}
          {(initialSection === "hsn-sac" || initialSection === "tax-rates") ? (
            <div className="grid gap-6 lg:grid-cols-2">
              {canManage ? (
                <form onSubmit={handleAddHsn} className="space-y-3 rounded-2xl border border-border bg-surface p-5 shadow-xs">
                  <h3 className="text-sm font-bold text-ink">Add HSN / SAC Master</h3>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <input aria-label="HSN/SAC (4-8 digits)"
                      type="text"
                      required
                      value={hsnForm.code}
                      onChange={(e) => setHsnForm({ ...hsnForm, code: e.target.value.replace(/[^0-9]/g, "") })}
                      placeholder="HSN/SAC (4-8 digits)"
                      className="rounded-xl border border-border bg-surface px-3 py-2 font-mono text-xs text-ink"
                    />
                    <select
                      value={hsnForm.itemType}
                      onChange={(e) => setHsnForm({ ...hsnForm, itemType: e.target.value })}
                      className="rounded-xl border border-border bg-surface px-3 py-2 text-xs text-ink"
                    >
                      <option value="GOODS">Goods (HSN)</option>
                      <option value="SERVICES">Services (SAC)</option>
                    </select>
                  </div>
                  <input aria-label={ui("operations.description")}
                    type="text"
                    required
                    value={hsnForm.description}
                    onChange={(e) => setHsnForm({ ...hsnForm, description: e.target.value })}
                    placeholder={ui("operations.description")}
                    className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-ink"
                  />
                  <button type="submit" disabled={saving} className="rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white">
                    Save HSN/SAC
                  </button>
                </form>
              ) : null}

              {canManage ? (
                <form onSubmit={handleAddRate} className="space-y-3 rounded-2xl border border-border bg-surface p-5 shadow-xs">
                  <h3 className="text-sm font-bold text-ink">Add Effective-Dated GST Rate Slab</h3>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <input aria-label="HSN/SAC Code"
                      type="text"
                      required
                      value={rateForm.hsnSacCode}
                      onChange={(e) => setRateForm({ ...rateForm, hsnSacCode: e.target.value.replace(/[^0-9]/g, "") })}
                      placeholder="HSN/SAC Code"
                      className="rounded-xl border border-border bg-surface px-3 py-2 font-mono text-xs text-ink"
                    />
                    <input
                      type="number"
                      step="0.01"
                      min={0}
                      max={100}
                      value={rateForm.igstRate}
                      onChange={(e) => setRateForm({ ...rateForm, igstRate: e.target.value })}
                      placeholder="GST % (e.g. 18)"
                      className="rounded-xl border border-border bg-surface px-3 py-2 text-xs text-ink"
                    />
                    <input
                      type="date"
                      value={rateForm.effectiveFrom}
                      onChange={(e) => setRateForm({ ...rateForm, effectiveFrom: e.target.value })}
                      className="rounded-xl border border-border bg-surface px-3 py-2 text-xs text-ink"
                    />
                  </div>
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-ink">
                    <input
                      type="checkbox"
                      checked={rateForm.isReverseCharge}
                      onChange={(e) => setRateForm({ ...rateForm, isReverseCharge: e.target.checked })}
                    />
                    Reverse Charge Mechanism (RCM) Applicable
                  </label>
                  <div>
                    <button type="submit" disabled={saving} className="rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white">
                      Save Rate Slab
                    </button>
                  </div>
                </form>
              ) : null}

              <div className="rounded-2xl border border-border bg-surface p-5 shadow-xs lg:col-span-2">
                <h3 className="mb-3 text-sm font-bold text-ink">
                  Configured HSN/SAC ({hsnData.hsnSacList.length}) &amp; Effective Rates ({hsnData.rateList.length})
                </h3>
                <div tabIndex={0} className="overflow-x-auto text-xs">
                  <table className="min-w-full divide-y divide-border text-left">
                    <thead className="text-ink-muted uppercase">
                      <tr>
                        <th scope="col" className="py-2 pr-3">HSN/SAC</th>
                        <th scope="col" className="py-2 pr-3">CGST</th>
                        <th scope="col" className="py-2 pr-3">SGST</th>
                        <th scope="col" className="py-2 pr-3">IGST</th>
                        <th scope="col" className="py-2 pr-3">Cess</th>
                        <th scope="col" className="py-2 pr-3">RCM</th>
                        <th scope="col" className="py-2">Effective From</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/60">
                      {hsnData.rateList.map((r) => (
                        <tr key={r.id}>
                          <td className="py-2 pr-3 font-mono font-semibold">{r.hsnSacCode}</td>
                          <td className="py-2 pr-3">{r.cgstRate}%</td>
                          <td className="py-2 pr-3">{r.sgstRate}%</td>
                          <td className="py-2 pr-3">{r.igstRate}%</td>
                          <td className="py-2 pr-3">{r.cessRate}%</td>
                          <td className="py-2 pr-3">{r.isReverseCharge ? ui("common.yes") : ui("common.no")}</td>
                          <td className="py-2">{new Date(r.effectiveFrom).toLocaleDateString(uiLanguage.locale)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ) : null}

          {/* Place of Supply Rules Reference */}
          {initialSection === "place-of-supply" ? (
            <div className="rounded-2xl border border-border bg-surface p-5 shadow-xs space-y-2 text-xs">
              <h2 className="text-base font-bold text-ink">Statutory Indian GST Place-of-Supply Rules</h2>
              <ul className="list-disc space-y-1 pl-5 text-ink-muted">
                <li><strong>Over the Counter (Sec 10(1)(c))</strong>: Place of Supply is the supplying branch state where goods are handed over.</li>
                <li><strong>Delivery / Dispatch (Sec 10(1)(a))</strong>: Place of Supply is the destination state where movement of goods terminates.</li>
                <li><strong>Bill-To / Ship-To (Sec 10(1)(b))</strong>: When delivered on direction of a 3rd party, Place of Supply is the 3rd party&apos;s Bill-To state.</li>
                <li><strong>Export / SEZ (Sec 16 IGST Act)</strong>: Inter-state zero-rated under LUT/Bond or with IGST payment upon valid documentation.</li>
                <li><strong>Distinct-Person Supplies (Sec 25(4))</strong>: Stock transfers between branches carrying separate GSTINs attract IGST/CGST+SGST.</li>
                <li><strong>Services (Sec 12 IGST Act)</strong>: Supports general recipient location (12(2)), immovable property (12(3)), and performance location (12(4)).</li>
              </ul>
            </div>
          ) : null}

          {/* Sales Register & State-Wise / HSN Summary */}
          {(initialSection === "overview" || initialSection === "sales-register" || initialSection === "reports") ? (
            <div className="rounded-2xl border border-border bg-surface p-5 shadow-xs">
              <h2 className="mb-3 text-base font-bold text-ink">Sales GST Register ({(report?.salesRegister || []).length})</h2>
              <div tabIndex={0} className="overflow-x-auto text-xs">
                <table className="min-w-full divide-y divide-border text-left">
                  <thead className="text-ink-muted uppercase">
                    <tr>
                      <th scope="col" className="py-2 pr-3">{ui("operations.invoice")}</th>
                      <th scope="col" className="py-2 pr-3">Supplier GSTIN</th>
                      <th scope="col" className="py-2 pr-3">Place of Supply</th>
                      <th scope="col" className="py-2 pr-3">{ui("operations.type")}</th>
                      <th scope="col" className="py-2 pr-3 text-right">{ui("operations.taxable")}</th>
                      <th scope="col" className="py-2 pr-3 text-right">CGST</th>
                      <th scope="col" className="py-2 pr-3 text-right">SGST</th>
                      <th scope="col" className="py-2 pr-3 text-right">IGST</th>
                      <th scope="col" className="py-2 text-right">{ui("operations.total")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {(report?.salesRegister || []).slice(0, 25).map((s) => (
                      <tr key={s.id}>
                        <td className="py-2 pr-3 font-mono font-semibold">{s.invoiceNumber}</td>
                        <td className="py-2 pr-3 font-mono">{s.supplierGstin || "—"}</td>
                        <td className="py-2 pr-3">{s.placeOfSupplyState || "—"}</td>
                        <td className="py-2 pr-3">{s.supplyType}</td>
                        <td className="py-2 pr-3 text-right">{formatDecimal(Number(s.taxableAmount || 0))}</td>
                        <td className="py-2 pr-3 text-right">{formatDecimal(Number(s.cgstAmount || 0))}</td>
                        <td className="py-2 pr-3 text-right">{formatDecimal(Number(s.sgstAmount || 0))}</td>
                        <td className="py-2 pr-3 text-right">{formatDecimal(Number(s.igstAmount || 0))}</td>
                        <td className="py-2 text-right font-semibold">{formatDecimal(Number(s.totalAmount || 0))}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}

          {/* Purchase Register, ITC Ledger & GSTR-2B Reconciliation */}
          {(initialSection === "purchase-register" || initialSection === "itc" || initialSection === "reconciliation") ? (
            <div className="rounded-2xl border border-border bg-surface p-5 shadow-xs">
              <h2 className="mb-3 text-base font-bold text-ink">
                Input Tax Credit (ITC) &amp; GSTR-2B Reconciliation ({(report?.itcEntries || []).length})
              </h2>
              <div tabIndex={0} className="overflow-x-auto text-xs">
                <table className="min-w-full divide-y divide-border text-left">
                  <thead className="text-ink-muted uppercase">
                    <tr>
                      <th scope="col" className="py-2 pr-3">{ui("operations.invoice")}</th>
                      <th scope="col" className="py-2 pr-3">Supplier GSTIN</th>
                      <th scope="col" className="py-2 pr-3">{ui("operations.period")}</th>
                      <th scope="col" className="py-2 pr-3 text-right">{ui("operations.taxable")}</th>
                      <th scope="col" className="py-2 pr-3 text-right">ITC (C+S+I)</th>
                      <th scope="col" className="py-2 pr-3">Eligibility</th>
                      <th scope="col" className="py-2 pr-3">GSTR-2B</th>
                      {canManage ? <th scope="col" className="py-2 text-right">{ui("common.actions")}</th> : null}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {(report?.itcEntries || []).map((e) => (
                      <tr key={e.id}>
                        <td className="py-2 pr-3 font-mono font-semibold">{e.invoiceNumber}</td>
                        <td className="py-2 pr-3 font-mono">{e.supplierGstin || "Missing"}</td>
                        <td className="py-2 pr-3">{e.itcPeriod}</td>
                        <td className="py-2 pr-3 text-right">{formatDecimal(Number(e.taxableAmount || 0))}</td>
                        <td className="py-2 pr-3 text-right">
                          {formatDecimal(Number(e.cgstAmount || 0) + Number(e.sgstAmount || 0) + Number(e.igstAmount || 0))}
                        </td>
                        <td className="py-2 pr-3">
                          <Badge tone={e.eligibilityStatus === "ELIGIBLE" ? "success" : "warning"}>
                            {e.eligibilityStatus}
                          </Badge>
                        </td>
                        <td className="py-2 pr-3">{e.gstr2bStatus}</td>
                        {canManage ? (
                          <td className="py-2 text-right space-x-1">
                            <button
                              type="button"
                              onClick={() => handleItcAction(e.id, { gstr2bStatus: "MATCHED" })}
                              className="rounded-lg border border-border px-2 py-1 hover:bg-surface-muted"
                            >
                              Mark 2B Matched
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleItcAction(e.id, {
                                  eligibilityStatus: "BLOCKED",
                                  blockedReason: "Sec 17(5) blocked credit",
                                })
                              }
                              className="rounded-lg border border-border px-2 py-1 text-danger-600 hover:bg-surface-muted"
                            >
                              Block ITC
                            </button>
                          </td>
                        ) : null}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}

          {/* GSTR-1 / GSTR-3B / E-Invoice / E-Way Bill GSP Compliance Queue */}
          {(initialSection === "returns" || initialSection === "einvoice" || initialSection === "eway-bill") ? (
            <div className="rounded-2xl border border-border bg-surface p-5 shadow-xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-ink">
                    Authorized GSTN / GSP Compliance Preparation ({initialSection.toUpperCase()})
                  </h2>
                  <p className="text-xs text-ink-muted">
                    Validates payloads idempotently and queues for authorized GSP transmission (GST_GSP_API_URL).
                  </p>
                </div>
                {canManage ? (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() =>
                        handlePrepareCompliance(
                          initialSection === "einvoice"
                            ? "EINVOICE"
                            : initialSection === "eway-bill"
                              ? "EWAY_BILL"
                              : "GSTR1"
                        )
                      }
                      className="rounded-xl bg-brand-600 px-3.5 py-2 text-xs font-semibold text-white"
                    >
                      Prepare {initialSection === "einvoice" ? "E-Invoice" : initialSection === "eway-bill" ? "E-Way Bill" : "GSTR-1"}
                    </button>
                    {initialSection === "returns" ? (
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => handlePrepareCompliance("GSTR3B")}
                        className="rounded-xl border border-border px-3.5 py-2 text-xs font-semibold text-ink"
                      >
                        Prepare GSTR-3B
                      </button>
                    ) : null}
                  </div>
                ) : null}
              </div>

              <div tabIndex={0} className="overflow-x-auto text-xs">
                <table className="min-w-full divide-y divide-border text-left">
                  <thead className="text-ink-muted uppercase">
                    <tr>
                      <th scope="col" className="py-2 pr-3">{ui("operations.type")}</th>
                      <th scope="col" className="py-2 pr-3">GSTIN</th>
                      <th scope="col" className="py-2 pr-3">{ui("operations.period")}</th>
                      <th scope="col" className="py-2 pr-3">{ui("operations.status")}</th>
                      <th scope="col" className="py-2">{ui("operations.notes")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {complianceRecords.map((rec) => (
                      <tr key={rec.id}>
                        <td className="py-2 pr-3 font-semibold">{rec.recordType}</td>
                        <td className="py-2 pr-3 font-mono">{rec.gstin}</td>
                        <td className="py-2 pr-3">{rec.periodKey || "—"}</td>
                        <td className="py-2 pr-3">
                          <Badge tone={rec.status === "SUBMITTED" ? "success" : "neutral"}>
                            {localStatus(rec.status)}
                          </Badge>
                        </td>
                        <td className="py-2 text-ink-muted">{rec.errorMessage || "Ready"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
