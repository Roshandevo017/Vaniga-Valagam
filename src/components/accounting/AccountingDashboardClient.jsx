"use client";

import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { ErrorState } from "@/components/ui/EmptyState";
import { CardSkeleton, TableSkeleton } from "@/components/ui/LoadingState";
import { useFlash } from "@/components/providers/FlashNotificationProvider";
import { BookOpen, Building2, Calendar, Download, FileSpreadsheet, Landmark, RefreshCw, RotateCcw, Save } from "lucide-react";

function money(v) {
  return `₹${Number(v || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function AccountingDashboardClient() {
  const flash = useFlash();
  const [tab, setTab] = useState("REPORTS");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(false);

  const [coaForm, setCoaForm] = useState({ code: "", name: "", type: "EXPENSE", group: "Indirect Expenses", subgroup: "General" });
  const [journalForm, setJournalForm] = useState({
    entryDate: new Date().toISOString().slice(0, 10),
    narration: "",
    debitCode: "5100",
    creditCode: "1000",
    amount: "",
    submitAsDraft: false,
  });
  const [bankForm, setBankForm] = useState({ name: "", type: "BANK", accountNumberMasked: "", ifscCode: "", openingBalance: "0", statementBalance: "0" });

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/v1/accounting", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json?.success) throw new Error(json?.error?.message || "Failed to load accounting.");
      setData(json.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function post(payload, msg) {
    setBusy(true);
    try {
      const res = await fetch("/api/v1/accounting", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) throw new Error(json?.error?.message || "Operation failed.");
      flash.success(msg);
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
        <TableSkeleton rows={5} columns={5} />
      </div>
    );
  }
  if (error && !data) return <ErrorState title="Accounting Error" message={error} onRetry={load} />;

  const pl = data?.profitAndLoss || {};
  const bs = data?.balanceSheet || {};
  const cf = data?.cashFlow || {};
  const tax = data?.taxSummary || {};
  const tb = data?.trialBalance || {};
  const coa = data?.chartOfAccounts || [];

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-warning/30 bg-warning-50/70 px-4 py-3 text-xs text-ink">
        <strong>Accounting Notice:</strong> {data?.disclaimer}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi label="Net Revenue" value={money(pl.netRevenue)} sub={`Returns: ${money(pl.salesReturns)}`} />
        <Kpi label="Net Profit (Operational)" value={money(pl.netProfit)} tone={pl.netProfit >= 0 ? "success" : "danger"} sub={`Expenses: ${money(pl.operatingExpenses)}`} />
        <Kpi label="Net Operating Cash Flow" value={money(cf.netOperatingCashFlow)} sub={`Inflow: ${money(cf.inflowsFromSales)}`} />
        <Kpi label="Net GST Payable" value={money(tax.netGstPayable)} sub={`Out: ${money(tax.totalOutputGst)} • ITC: ${money(tax.totalInputGstItc)}`} />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-border bg-surface p-1.5">
          {[
            { id: "REPORTS", label: "Financial Reports", icon: BookOpen },
            { id: "JOURNALS", label: "Journal Entries", icon: Landmark },
            { id: "COA", label: "Chart of Accounts", icon: Building2 },
            { id: "BANK", label: "Bank & Cash", icon: Landmark },
            { id: "PERIODS", label: "Periods", icon: Calendar },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button key={t.id} type="button" onClick={() => setTab(t.id)} className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold ${tab === t.id ? "bg-brand-600 text-white" : "text-ink-muted hover:bg-surface-subtle"}`}>
                <Icon className="size-3.5" /> {t.label}
              </button>
            );
          })}
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          <a href="/api/v1/accounting/export?format=tally_xml" className="inline-flex items-center gap-1 rounded-xl border border-border bg-surface px-3 py-2 font-semibold hover:bg-surface-subtle"><Download className="size-3.5" /> Tally XML</a>
          <a href="/api/v1/accounting/export?format=zoho_csv" className="inline-flex items-center gap-1 rounded-xl border border-border bg-surface px-3 py-2 font-semibold hover:bg-surface-subtle"><FileSpreadsheet className="size-3.5" /> Zoho CSV</a>
          <a href="/api/v1/accounting/export?format=json" className="inline-flex items-center gap-1 rounded-xl border border-border bg-surface px-3 py-2 font-semibold hover:bg-surface-subtle"><Download className="size-3.5" /> JSON</a>
          <button type="button" onClick={load} className="inline-flex items-center gap-1 rounded-xl border border-border bg-surface px-3 py-2 font-semibold hover:bg-surface-subtle"><RefreshCw className="size-3.5" /></button>
        </div>
      </div>

      {tab === "REPORTS" && (
        <div className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2 text-xs">
            <div className="rounded-2xl border border-border bg-surface p-5 shadow-card space-y-2">
              <h3 className="text-sm font-semibold text-ink">Profit &amp; Loss Summary</h3>
              <Row label="Gross Sales (Taxable)" value={money(pl.grossSales)} />
              <Row label="Less: Sales Returns" value={money(pl.salesReturns)} />
              <Row label="Net Revenue" value={money(pl.netRevenue)} bold />
              <Row label="Less: Purchases / COGS" value={money(pl.costOfPurchases)} />
              <Row label="Gross Profit" value={money(pl.grossProfit)} bold />
              <Row label="Less: Operating Expenses" value={money(pl.operatingExpenses)} />
              <Row label="Net Profit" value={money(pl.netProfit)} bold />
            </div>
            <div className="rounded-2xl border border-border bg-surface p-5 shadow-card space-y-2">
              <h3 className="text-sm font-semibold text-ink">Balance Sheet Snapshot</h3>
              <Row label="Cash & Bank Equivalents" value={money(bs.assets?.cashAndBank)} />
              <Row label="Accounts Receivable (incl. Khata)" value={money(bs.assets?.receivables)} />
              <Row label="Input GST Credit (ITC)" value={money(bs.assets?.inputGstItc)} />
              <Row label="Total Assets" value={money(bs.assets?.totalAssets)} bold />
              <Row label="Accounts Payable (Suppliers)" value={money(bs.liabilities?.payables)} />
              <Row label="Output GST Payable" value={money(bs.liabilities?.outputGstPayable)} />
              <Row label="Current Period Earnings" value={money(bs.equity?.currentPeriodEarnings)} bold />
            </div>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-border bg-surface shadow-card">
            <div className="px-4 py-3 border-b border-border flex justify-between items-center text-xs">
              <span className="font-semibold text-ink">Trial Balance</span>
              <span className="text-ink-muted">Variance: <strong>{money(tb.variance)}</strong></span>
            </div>
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-surface-subtle text-ink-muted">
                <tr>
                  <th className="px-4 py-2.5">Code</th>
                  <th className="px-4 py-2.5">Account</th>
                  <th className="px-4 py-2.5">Type</th>
                  <th className="px-4 py-2.5 text-right">Debit</th>
                  <th className="px-4 py-2.5 text-right">Credit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {(tb.rows || []).map((r) => (
                  <tr key={r.code}>
                    <td className="px-4 py-2.5 font-mono">{r.code}</td>
                    <td className="px-4 py-2.5 font-medium">{r.name}</td>
                    <td className="px-4 py-2.5"><Badge tone="neutral">{r.type}</Badge></td>
                    <td className="px-4 py-2.5 text-right">{money(r.debit)}</td>
                    <td className="px-4 py-2.5 text-right">{money(r.credit)}</td>
                  </tr>
                ))}
                <tr className="bg-surface-subtle font-bold">
                  <td colSpan={3} className="px-4 py-2.5">Total</td>
                  <td className="px-4 py-2.5 text-right">{money(tb.totalDebit)}</td>
                  <td className="px-4 py-2.5 text-right">{money(tb.totalCredit)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "JOURNALS" && (
        <div className="space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const drAcc = coa.find((a) => a.code === journalForm.debitCode);
              const crAcc = coa.find((a) => a.code === journalForm.creditCode);
              const amt = Number(journalForm.amount);
              post(
                {
                  action: "CREATE_JOURNAL",
                  entryDate: journalForm.entryDate,
                  narration: journalForm.narration,
                  submitAsDraft: journalForm.submitAsDraft,
                  lines: [
                    { accountCode: journalForm.debitCode, accountName: drAcc?.name || journalForm.debitCode, debit: amt, credit: 0 },
                    { accountCode: journalForm.creditCode, accountName: crAcc?.name || journalForm.creditCode, debit: 0, credit: amt },
                  ],
                },
                "Double-entry journal recorded."
              );
              setJournalForm((p) => ({ ...p, narration: "", amount: "" }));
            }}
            className="rounded-2xl border border-border bg-surface p-5 shadow-card grid gap-3 sm:grid-cols-2 lg:grid-cols-5 text-xs"
          >
            <input type="date" value={journalForm.entryDate} onChange={(e) => setJournalForm((p) => ({ ...p, entryDate: e.target.value }))} className="rounded-xl border border-border bg-porcelain px-3 py-2" />
            <select value={journalForm.debitCode} onChange={(e) => setJournalForm((p) => ({ ...p, debitCode: e.target.value }))} className="rounded-xl border border-border bg-porcelain px-3 py-2">
              {coa.map((a) => <option key={a.code} value={a.code}>DR: {a.code} {a.name}</option>)}
            </select>
            <select value={journalForm.creditCode} onChange={(e) => setJournalForm((p) => ({ ...p, creditCode: e.target.value }))} className="rounded-xl border border-border bg-porcelain px-3 py-2">
              {coa.map((a) => <option key={a.code} value={a.code}>CR: {a.code} {a.name}</option>)}
            </select>
            <input required type="number" step="0.01" min="0.01" placeholder="Amount (₹)" value={journalForm.amount} onChange={(e) => setJournalForm((p) => ({ ...p, amount: e.target.value }))} className="rounded-xl border border-border bg-porcelain px-3 py-2" />
            <button type="submit" disabled={busy} className="rounded-xl bg-brand-600 px-4 py-2 font-semibold text-white">Post Journal</button>
            <input required placeholder="Narration / description..." value={journalForm.narration} onChange={(e) => setJournalForm((p) => ({ ...p, narration: e.target.value }))} className="sm:col-span-4 rounded-xl border border-border bg-porcelain px-3 py-2" />
            <label className="inline-flex items-center gap-1.5">
              <input type="checkbox" checked={journalForm.submitAsDraft} onChange={(e) => setJournalForm((p) => ({ ...p, submitAsDraft: e.target.checked }))} />
              Save as Draft
            </label>
          </form>

          <div className="overflow-x-auto rounded-2xl border border-border bg-surface shadow-card">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-surface-subtle text-ink-muted">
                <tr>
                  <th className="px-4 py-2.5">Journal #</th>
                  <th className="px-4 py-2.5">Date</th>
                  <th className="px-4 py-2.5">Narration</th>
                  <th className="px-4 py-2.5">Amount</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {(data?.manualJournals || []).length === 0 ? (
                  <tr><td colSpan={6} className="px-4 py-6 text-center text-ink-muted">No manual journals posted yet.</td></tr>
                ) : (
                  (data?.manualJournals || []).map((j) => (
                    <tr key={j.id}>
                      <td className="px-4 py-2.5 font-mono font-semibold">{j.journalNumber}</td>
                      <td className="px-4 py-2.5 text-ink-muted">{String(j.entryDate || "").slice(0, 10)}</td>
                      <td className="px-4 py-2.5">{j.narration}</td>
                      <td className="px-4 py-2.5 font-semibold">{money(j.totalDebit)}</td>
                      <td className="px-4 py-2.5"><Badge tone={j.status === "POSTED" ? "success" : "warning"}>{j.status}</Badge></td>
                      <td className="px-4 py-2.5 flex gap-1.5">
                        {j.status === "DRAFT" && (
                          <button type="button" onClick={() => post({ action: "APPROVE_JOURNAL", journalId: j.id }, "Journal approved & posted.")} className="rounded border border-border px-2 py-0.5 font-semibold hover:bg-surface-subtle">Approve</button>
                        )}
                        {j.source !== "REVERSAL" && (
                          <button type="button" onClick={() => post({ action: "REVERSE_JOURNAL", journalId: j.id, reason: "Manual reversal" }, "Reversal journal created.")} className="inline-flex items-center gap-1 rounded border border-border px-2 py-0.5 hover:bg-surface-subtle"><RotateCcw className="size-3" /> Reverse</button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "COA" && (
        <div className="space-y-4 text-xs">
          <form onSubmit={(e) => { e.preventDefault(); post({ action: "ADD_ACCOUNT", ...coaForm }, "Account added to Chart of Accounts."); setCoaForm({ code: "", name: "", type: "EXPENSE", group: "Indirect Expenses", subgroup: "General" }); }} className="rounded-2xl border border-border bg-surface p-4 shadow-card grid gap-2 sm:grid-cols-5">
            <input required placeholder="Code (e.g. 5200)" value={coaForm.code} onChange={(e) => setCoaForm((p) => ({ ...p, code: e.target.value }))} className="rounded-xl border border-border bg-porcelain px-3 py-2" />
            <input required placeholder="Account Name" value={coaForm.name} onChange={(e) => setCoaForm((p) => ({ ...p, name: e.target.value }))} className="rounded-xl border border-border bg-porcelain px-3 py-2" />
            <select value={coaForm.type} onChange={(e) => setCoaForm((p) => ({ ...p, type: e.target.value }))} className="rounded-xl border border-border bg-porcelain px-3 py-2">
              {["ASSET", "LIABILITY", "EQUITY", "INCOME", "EXPENSE"].map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
            <input placeholder="Group" value={coaForm.group} onChange={(e) => setCoaForm((p) => ({ ...p, group: e.target.value }))} className="rounded-xl border border-border bg-porcelain px-3 py-2" />
            <button type="submit" disabled={busy} className="rounded-xl bg-brand-600 px-3 py-2 font-semibold text-white">Add Account</button>
          </form>
          <div className="overflow-x-auto rounded-2xl border border-border bg-surface shadow-card">
            <table className="w-full text-left">
              <thead className="border-b border-border bg-surface-subtle text-ink-muted">
                <tr><th className="px-4 py-2.5">Code</th><th className="px-4 py-2.5">Name</th><th className="px-4 py-2.5">Type</th><th className="px-4 py-2.5">Group</th></tr>
              </thead>
              <tbody className="divide-y divide-border">
                {coa.map((a) => (
                  <tr key={a.code}>
                    <td className="px-4 py-2.5 font-mono font-semibold">{a.code}</td>
                    <td className="px-4 py-2.5">{a.name}</td>
                    <td className="px-4 py-2.5"><Badge tone="neutral">{a.type}</Badge></td>
                    <td className="px-4 py-2.5 text-ink-muted">{a.group} / {a.subgroup}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "BANK" && (
        <div className="space-y-4 text-xs">
          <form onSubmit={(e) => { e.preventDefault(); post({ action: "SAVE_BANK_CASH", ...bankForm, openingBalance: Number(bankForm.openingBalance), statementBalance: Number(bankForm.statementBalance), markReconciled: true }, "Bank/Cash account saved & reconciled."); }} className="rounded-2xl border border-border bg-surface p-4 shadow-card grid gap-3 sm:grid-cols-5 sm:items-end">
            <label className="block space-y-1">
              <span className="text-[11px] font-semibold text-ink-muted">Account Name</span>
              <input required placeholder="Account Name" value={bankForm.name} onChange={(e) => setBankForm((p) => ({ ...p, name: e.target.value }))} className="w-full rounded-xl border border-border bg-porcelain px-3 py-2" />
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] font-semibold text-ink-muted">Account Type</span>
              <select value={bankForm.type} onChange={(e) => setBankForm((p) => ({ ...p, type: e.target.value }))} className="w-full rounded-xl border border-border bg-porcelain px-3 py-2">
                <option value="BANK">Bank Account</option>
                <option value="CASH">Cash Drawer</option>
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] font-semibold text-ink-muted">Opening Balance</span>
              <input type="number" step="0.01" placeholder="Opening Balance" value={bankForm.openingBalance} onChange={(e) => setBankForm((p) => ({ ...p, openingBalance: e.target.value }))} className="w-full rounded-xl border border-border bg-porcelain px-3 py-2" />
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] font-semibold text-ink-muted">Statement Balance</span>
              <input type="number" step="0.01" placeholder="Statement Balance" value={bankForm.statementBalance} onChange={(e) => setBankForm((p) => ({ ...p, statementBalance: e.target.value }))} className="w-full rounded-xl border border-border bg-porcelain px-3 py-2" />
            </label>
            <button type="submit" disabled={busy} className="inline-flex h-[38px] items-center justify-center gap-1 rounded-xl bg-brand-600 px-3 py-2 font-semibold text-white"><Save className="size-3.5" /> Save</button>
          </form>
          <div className="grid gap-3 sm:grid-cols-2">
            {(data?.bankCashAccounts || []).map((b) => (
              <div key={b.id} className="rounded-2xl border border-border bg-surface p-4 shadow-card space-y-1">
                <div className="flex justify-between items-center font-semibold"><span>{b.name}</span><Badge tone="info">{b.type}</Badge></div>
                <div className="text-ink-muted">Opening: {money(b.openingBalance)} • Statement: {money(b.statementBalance)}</div>
                {b.lastReconciledAt && <div className="text-[11px] text-success">Last reconciled: {new Date(b.lastReconciledAt).toLocaleString("en-IN")}</div>}
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "PERIODS" && (
        <div className="overflow-x-auto rounded-2xl border border-border bg-surface shadow-card text-xs">
          <table className="w-full text-left">
            <thead className="border-b border-border bg-surface-subtle text-ink-muted">
              <tr><th className="px-4 py-3">Period</th><th className="px-4 py-3">Dates</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Action</th></tr>
            </thead>
            <tbody className="divide-y divide-border">
              {(data?.periods || []).map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-3 font-semibold">{p.name}</td>
                  <td className="px-4 py-3 text-ink-muted">{p.startDate} → {p.endDate}</td>
                  <td className="px-4 py-3"><Badge tone={p.status === "OPEN" ? "success" : "danger"}>{p.status}</Badge></td>
                  <td className="px-4 py-3">
                    <button type="button" onClick={() => post({ action: "UPSERT_PERIOD", ...p, status: p.status === "OPEN" ? "CLOSED" : "OPEN" }, `Period ${p.name} updated.`)} className="rounded-lg border border-border px-2.5 py-1 font-semibold hover:bg-surface-subtle">
                      {p.status === "OPEN" ? "Close Period" : "Reopen Period"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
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

function Row({ label, value, bold = false }) {
  return (
    <div className={`flex justify-between ${bold ? "border-t border-border pt-1.5 font-bold text-ink" : "text-ink-muted"}`}>
      <span>{label}</span>
      <span>{value}</span>
    </div>
  );
}
