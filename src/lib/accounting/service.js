import crypto from "node:crypto";
import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";
import {
  getPlatformConfigRecord,
  upsertPlatformConfigRecord,
} from "@/lib/admin/platformConfigStore";
import { isPlatformFeatureEnabledForBusiness } from "@/lib/admin/saasConfigService";
import { isValidUuid } from "@/lib/branch/service";
import { USER_ROLES } from "@/lib/auth/rbac";

export const ACCOUNTING_FEATURE_KEY = "ADVANCED_ACCOUNTING_ERP";
export const JOURNAL_TARGET_TYPE = "ACCOUNTING_JOURNAL";
export const SYNC_TARGET_TYPE = "ACCOUNTING_SYNC_LOG";

export const ACCOUNT_TYPES = ["ASSET", "LIABILITY", "EQUITY", "INCOME", "EXPENSE"];

export const DEFAULT_CHART_OF_ACCOUNTS = [
  { code: "1000", name: "Cash in Hand", type: "ASSET", group: "Current Assets", subgroup: "Cash & Cash Equivalents", isSystem: true },
  { code: "1010", name: "Bank Accounts", type: "ASSET", group: "Current Assets", subgroup: "Bank Balances", isSystem: true },
  { code: "1100", name: "Accounts Receivable (Customers & Khata)", type: "ASSET", group: "Current Assets", subgroup: "Trade Receivables", isSystem: true },
  { code: "1200", name: "Input GST Credit (ITC)", type: "ASSET", group: "Current Assets", subgroup: "Taxes & Duties", isSystem: true },
  { code: "2000", name: "Accounts Payable (Suppliers)", type: "LIABILITY", group: "Current Liabilities", subgroup: "Trade Payables", isSystem: true },
  { code: "2100", name: "Output GST Payable", type: "LIABILITY", group: "Current Liabilities", subgroup: "Taxes & Duties", isSystem: true },
  { code: "2200", name: "Customer Wallet & Gift Card Liability", type: "LIABILITY", group: "Current Liabilities", subgroup: "Deferred Revenue", isSystem: true },
  { code: "3000", name: "Owner's Equity / Capital", type: "EQUITY", group: "Equity", subgroup: "Capital Accounts", isSystem: true },
  { code: "3100", name: "Retained Earnings", type: "EQUITY", group: "Equity", subgroup: "Reserves & Surplus", isSystem: true },
  { code: "4000", name: "Sales Revenue (POS & Online)", type: "INCOME", group: "Operating Income", subgroup: "Direct Sales", isSystem: true },
  { code: "4100", name: "Sales Returns & Allowances", type: "INCOME", group: "Operating Income", subgroup: "Sales Deductions", isSystem: true },
  { code: "5000", name: "Cost of Purchases / Inventory", type: "EXPENSE", group: "Direct Expenses", subgroup: "Purchases", isSystem: true },
  { code: "5100", name: "Operating Expenses", type: "EXPENSE", group: "Indirect Expenses", subgroup: "General & Admin", isSystem: true },
];

export function round2(n) {
  return Math.round((Number(n || 0) + Number.EPSILON) * 100) / 100;
}

function parseJsonSafe(raw, fallback = {}) {
  if (!raw || typeof raw !== "string") return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

const coaKey = (businessId) => `ACC_COA:${businessId}`;
const periodsKey = (businessId) => `ACC_PERIODS:${businessId}`;
const bankAccountsKey = (businessId) => `ACC_BANK:${businessId}`;

export function getAccountingPermissions(session) {
  const role = session?.user?.role;
  const isOwnerOrAdmin =
    role === USER_ROLES.BUSINESS_OWNER || role === USER_ROLES.BUSINESS_ADMIN;
  const isManager = isOwnerOrAdmin || role === USER_ROLES.BRANCH_MANAGER;
  return {
    canView: isManager,
    canPostJournal: isManager,
    canApproveJournal: isOwnerOrAdmin,
    canManageAccounts: isOwnerOrAdmin,
    canManagePeriods: isOwnerOrAdmin,
    canExportErp: isManager,
  };
}

export async function checkAccountingEntitlement(businessId) {
  let planCode = "FREE";
  try {
    const data = await executeAdminGraphql(
      `query GetPlanForAcc($businessId: UUID!) {
        businessSubscriptions(where: { businessId: { eq: $businessId } }) { planCode status createdAt }
      }`,
      { businessId }
    );
    const subs = (data?.businessSubscriptions || []).sort((a, b) =>
      String(b.createdAt).localeCompare(String(a.createdAt))
    );
    const active = subs.find((s) => s.status === "ACTIVE" || s.status === "TRIAL") || subs[0];
    if (active?.planCode) planCode = active.planCode;
  } catch {
    // default FREE
  }
  const allowed = await isPlatformFeatureEnabledForBusiness(businessId, planCode, ACCOUNTING_FEATURE_KEY);
  return { allowed, planCode, featureKey: ACCOUNTING_FEATURE_KEY };
}

export async function getChartOfAccounts(businessId) {
  const rec = await getPlatformConfigRecord(coaKey(businessId), { accounts: DEFAULT_CHART_OF_ACCOUNTS });
  const list = Array.isArray(rec.value?.accounts) && rec.value.accounts.length > 0
    ? rec.value.accounts
    : DEFAULT_CHART_OF_ACCOUNTS;
  return list.sort((a, b) => String(a.code).localeCompare(String(b.code)));
}

export async function addCustomAccount(session, body) {
  const businessId = session.business?.id;
  const code = String(body?.code || "").trim().toUpperCase().slice(0, 16);
  const name = String(body?.name || "").trim().slice(0, 100);
  const type = String(body?.type || "EXPENSE").toUpperCase();
  const group = String(body?.group || type).trim().slice(0, 60);
  const subgroup = String(body?.subgroup || "Custom").trim().slice(0, 60);
  if (!code || !name || !ACCOUNT_TYPES.includes(type)) {
    return { ok: false, status: 422, message: "Valid account code, name, and type are required." };
  }
  const existing = await getChartOfAccounts(businessId);
  if (existing.some((a) => a.code === code)) {
    return { ok: false, status: 409, message: `Account code ${code} already exists.` };
  }
  const next = [...existing, { code, name, type, group, subgroup, isSystem: false }];
  await upsertPlatformConfigRecord({
    configKey: coaKey(businessId),
    category: "ACC_COA",
    value: { accounts: next },
    updatedByUserId: session.user.id,
  });
  return { ok: true, accounts: next.sort((a, b) => a.code.localeCompare(b.code)) };
}

export async function getFinancialPeriods(businessId) {
  const defaults = [
    { id: "FY-2026-27", name: "FY 2026-27", startDate: "2026-04-01", endDate: "2027-03-31", status: "OPEN" },
  ];
  const rec = await getPlatformConfigRecord(periodsKey(businessId), { periods: defaults });
  return Array.isArray(rec.value?.periods) && rec.value.periods.length > 0 ? rec.value.periods : defaults;
}

export async function upsertFinancialPeriod(session, body) {
  const businessId = session.business?.id;
  const id = String(body?.id || body?.name || "").trim().slice(0, 32);
  const status = ["OPEN", "CLOSED"].includes(String(body?.status || "").toUpperCase())
    ? String(body.status).toUpperCase()
    : "OPEN";
  if (!id) return { ok: false, status: 422, message: "Period ID/name is required." };
  const periods = await getFinancialPeriods(businessId);
  const idx = periods.findIndex((p) => p.id === id);
  const item = {
    id,
    name: String(body?.name || id).trim().slice(0, 60),
    startDate: String(body?.startDate || "2026-04-01"),
    endDate: String(body?.endDate || "2027-03-31"),
    status,
  };
  if (idx >= 0) periods[idx] = { ...periods[idx], ...item };
  else periods.push(item);
  await upsertPlatformConfigRecord({
    configKey: periodsKey(businessId),
    category: "ACC_PERIODS",
    value: { periods },
    updatedByUserId: session.user.id,
  });
  return { ok: true, periods };
}

export async function getBankCashAccounts(businessId) {
  const defaults = [
    { id: "cash-main", name: "Main Branch Cash Drawer", type: "CASH", branchId: null, openingBalance: 0, statementBalance: 0, lastReconciledAt: null },
  ];
  const rec = await getPlatformConfigRecord(bankAccountsKey(businessId), { accounts: defaults });
  return Array.isArray(rec.value?.accounts) ? rec.value.accounts : defaults;
}

export async function saveBankCashAccount(session, body) {
  const businessId = session.business?.id;
  const name = String(body?.name || "").trim().slice(0, 100);
  const type = String(body?.type || "BANK").toUpperCase() === "CASH" ? "CASH" : "BANK";
  if (!name) return { ok: false, status: 422, message: "Account name is required." };
  const openingRaw = body?.openingBalance !== undefined && body?.openingBalance !== null && body?.openingBalance !== "" ? Number(body.openingBalance) : 0;
  const statementRaw = body?.statementBalance !== undefined && body?.statementBalance !== null && body?.statementBalance !== "" ? Number(body.statementBalance) : 0;
  if (!Number.isFinite(openingRaw) || !Number.isFinite(statementRaw)) {
    return { ok: false, status: 422, message: "Opening balance and statement balance must be finite numbers." };
  }
  const accounts = await getBankCashAccounts(businessId);
  const id = body?.id ? String(body.id) : `${type.toLowerCase()}-${crypto.randomBytes(3).toString("hex")}`;
  const idx = accounts.findIndex((a) => a.id === id);
  const record = {
    id,
    name,
    type,
    branchId: body?.branchId || null,
    accountNumberMasked: String(body?.accountNumberMasked || "").slice(0, 30),
    ifscCode: String(body?.ifscCode || "").slice(0, 20),
    openingBalance: round2(openingRaw),
    statementBalance: round2(statementRaw),
    lastReconciledAt: body?.markReconciled ? new Date().toISOString() : accounts[idx]?.lastReconciledAt || null,
  };
  if (idx >= 0) accounts[idx] = { ...accounts[idx], ...record };
  else accounts.push(record);
  await upsertPlatformConfigRecord({
    configKey: bankAccountsKey(businessId),
    category: "ACC_BANK",
    value: { accounts },
    updatedByUserId: session.user.id,
  });
  return { ok: true, accounts };
}

// ---------------------------------------------------------------------------
// Double-Entry Manual Journals (Immutable, Balanced, Reversal-Safe)
// ---------------------------------------------------------------------------

export async function listManualJournals(businessId) {
  const data = await executeAdminGraphql(
    `query ListJournals($businessId: UUID!) {
      platformAuditLogs(
        where: { _and: [{ targetType: { eq: "ACCOUNTING_JOURNAL" } }, { targetId: { eq: $businessId } }] }
        orderBy: [{ createdAt: DESC }]
        limit: 500
      ) {
        id actorUserId action targetId reason result summary metadataJson createdAt
      }
    }`,
    { businessId }
  );
  return (data?.platformAuditLogs || []).map((r) => {
    const m = parseJsonSafe(r.metadataJson, {});
    return {
      id: r.id,
      journalNumber: r.reason || m.journalNumber || "",
      status: r.result || m.status || "POSTED",
      entryDate: m.entryDate || r.createdAt,
      branchId: m.branchId || null,
      narration: m.narration || r.summary,
      lines: Array.isArray(m.lines) ? m.lines : [],
      totalDebit: round2(m.totalDebit || 0),
      totalCredit: round2(m.totalCredit || 0),
      reversesJournalId: m.reversesJournalId || null,
      source: m.source || "MANUAL",
      createdAt: r.createdAt,
    };
  });
}

export async function createJournalEntry(session, body) {
  const businessId = session.business?.id;
  const entryDate = String(body?.entryDate || new Date().toISOString().slice(0, 10));
  const narration = String(body?.narration || "").trim().slice(0, 250);
  const rawLines = Array.isArray(body?.lines) ? body.lines : [];

  if (!narration || rawLines.length < 2) {
    return { ok: false, status: 422, message: "Provide a narration and at least two debit/credit lines." };
  }

  const [periods, coa] = await Promise.all([
    getFinancialPeriods(businessId),
    getChartOfAccounts(businessId),
  ]);
  const closedMatch = periods.find(
    (p) => p.status === "CLOSED" && entryDate >= p.startDate && entryDate <= p.endDate
  );
  if (closedMatch) {
    return { ok: false, status: 422, message: `Financial period ${closedMatch.name} is CLOSED for posting.` };
  }

  const coaMap = new Map(coa.map((c) => [c.code, c]));
  const lines = [];
  for (const l of rawLines) {
    const accountCode = String(l.accountCode || "").trim();
    const coaEntry = coaMap.get(accountCode);
    if (!accountCode || !coaEntry) {
      return { ok: false, status: 422, message: `Unknown account code: ${accountCode || "(empty)"}.` };
    }
    const rawDebit = l.debit === undefined || l.debit === null || l.debit === "" ? 0 : Number(l.debit);
    const rawCredit = l.credit === undefined || l.credit === null || l.credit === "" ? 0 : Number(l.credit);
    if (!Number.isFinite(rawDebit) || !Number.isFinite(rawCredit) || rawDebit < 0 || rawCredit < 0) {
      return { ok: false, status: 422, message: "Debit and credit amounts must be non-negative finite numbers." };
    }
    lines.push({
      accountCode,
      accountName: coaEntry.name || String(l.accountName || accountCode).trim(),
      debit: round2(rawDebit),
      credit: round2(rawCredit),
      branchId: l.branchId || body?.branchId || null,
    });
  }

  const totalDebit = round2(lines.reduce((s, l) => s + l.debit, 0));
  const totalCredit = round2(lines.reduce((s, l) => s + l.credit, 0));
  if (totalDebit <= 0 && totalCredit <= 0) {
    return {
      ok: false,
      status: 422,
      message: "Total Debit and Total Credit must be greater than zero.",
    };
  }
  if (Math.abs(totalDebit - totalCredit) > 0.01) {
    return {
      ok: false,
      status: 422,
      message: `Unbalanced journal entry: Total Debit (₹${totalDebit.toFixed(2)}) must equal Total Credit (₹${totalCredit.toFixed(2)}).`,
    };
  }

  const journalNumber = `JRN-${entryDate.replace(/-/g, "")}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`;
  const status = body?.submitAsDraft ? "DRAFT" : "POSTED";

  const res = await executeAdminGraphql(
    `mutation InsertJournal($actorUserId: UUID, $targetId: UUID!, $reason: String!, $result: String!, $summary: String!, $metadataJson: String!) {
      platformAuditLog_insert(data: {
        actorUserId: $actorUserId, action: "JOURNAL_ENTRY", targetType: "ACCOUNTING_JOURNAL",
        targetId: $targetId, reason: $reason, result: $result,
        summary: $summary, metadataJson: $metadataJson
      })
    }`,
    {
      actorUserId: isValidUuid(session.user?.id) ? session.user.id : null,
      targetId: businessId,
      reason: journalNumber,
      result: status,
      summary: `${journalNumber}: ${narration}`.slice(0, 255),
      metadataJson: JSON.stringify({
        journalNumber,
        entryDate,
        branchId: body?.branchId || null,
        narration,
        lines,
        totalDebit,
        totalCredit,
        status,
        source: body?.source || "MANUAL",
        reversesJournalId: body?.reversesJournalId || null,
      }),
    }
  );

  return { ok: true, id: res?.platformAuditLog_insert?.id || null, journalNumber, totalDebit, totalCredit, status };
}

export async function approveJournalEntry(session, journalId) {
  const businessId = session.business?.id;
  if (!isValidUuid(journalId)) return { ok: false, status: 422, message: "Invalid journalId." };
  const data = await executeAdminGraphql(
    `query GetJrn($id: UUID!) { platformAuditLog(id: $id) { id targetType targetId result summary metadataJson } }`,
    { id: journalId }
  );
  const row = data?.platformAuditLog;
  if (!row || row.targetType !== JOURNAL_TARGET_TYPE || row.targetId !== businessId) {
    return { ok: false, status: 404, message: "Journal entry not found." };
  }
  if (row.result !== "DRAFT") {
    return { ok: false, status: 409, message: "Only DRAFT journals can be approved." };
  }
  const m = parseJsonSafe(row.metadataJson, {});
  await executeAdminGraphql(
    `mutation PostJrn($id: UUID!, $metadataJson: String!) {
      platformAuditLog_update(id: $id, data: { result: "POSTED", metadataJson: $metadataJson })
    }`,
    { id: journalId, metadataJson: JSON.stringify({ ...m, status: "POSTED", approvedByUserId: session.user.id, approvedAt: new Date().toISOString() }) }
  );
  return { ok: true };
}

export async function reverseJournalEntry(session, journalId, reason = "") {
  const businessId = session.business?.id;
  const journals = await listManualJournals(businessId);
  const orig = journals.find((j) => j.id === journalId);
  if (!orig) return { ok: false, status: 404, message: "Journal entry not found." };
  if (orig.source === "REVERSAL") {
    return { ok: false, status: 409, message: "Cannot reverse a reversal journal entry." };
  }
  if (journals.some((j) => j.reversesJournalId === orig.id)) {
    return { ok: false, status: 409, message: "This journal entry has already been reversed." };
  }
  const flipped = orig.lines.map((l) => ({
    ...l,
    debit: l.credit,
    credit: l.debit,
  }));
  return createJournalEntry(session, {
    entryDate: new Date().toISOString().slice(0, 10),
    branchId: orig.branchId,
    narration: `Reversal of ${orig.journalNumber}: ${reason || "Accounting adjustment"}`,
    lines: flipped,
    source: "REVERSAL",
    reversesJournalId: orig.id,
  });
}

// ---------------------------------------------------------------------------
// Unified Real-Time Financial Reports (Zero Duplicate Ledgers)
// ---------------------------------------------------------------------------

export async function buildFinancialDashboard(businessId) {
  const [entitlement, coa, periods, bankCash, manualJournals, raw] = await Promise.all([
    checkAccountingEntitlement(businessId),
    getChartOfAccounts(businessId),
    getFinancialPeriods(businessId),
    getBankCashAccounts(businessId),
    listManualJournals(businessId),
    executeAdminGraphql(
      `query GetAccountingSourceData($businessId: UUID!) {
        saleOrders(where: { businessId: { eq: $businessId } }) {
          id branchId saleNumber status paymentStatus subtotalAmount taxableAmount taxAmount cgstAmount sgstAmount igstAmount totalAmount paidAmount refundedAmount soldAt
        }
        purchaseOrders(where: { businessId: { eq: $businessId } }) {
          id branchId purchaseNumber status subtotalAmount taxAmount totalAmount paidAmount purchaseDate
        }
        expenses(where: { businessId: { eq: $businessId } }) {
          id branchId title amount paymentMethod status expenseDate
        }
        suppliers(where: { businessId: { eq: $businessId } }) {
          id companyName outstandingAmount
        }
        branches(where: { businessId: { eq: $businessId } }) { id name }
      }`,
      { businessId }
    ),
  ]);

  const sales = (raw?.saleOrders || []).filter((s) => s.status !== "CANCELLED");
  const purchases = (raw?.purchaseOrders || []).filter((p) => p.status !== "CANCELLED");
  const expenses = (raw?.expenses || []).filter((e) => e.status !== "REJECTED");
  const suppliers = raw?.suppliers || [];

  const grossSales = round2(sales.reduce((s, x) => s + Number(x.taxableAmount || x.subtotalAmount || 0), 0));
  const salesReturns = round2(sales.reduce((s, x) => s + Number(x.refundedAmount || 0), 0));
  const outputGst = round2(sales.reduce((s, x) => s + Number(x.taxAmount || 0), 0));
  const outputCgst = round2(sales.reduce((s, x) => s + Number(x.cgstAmount || 0), 0));
  const outputSgst = round2(sales.reduce((s, x) => s + Number(x.sgstAmount || 0), 0));
  const outputIgst = round2(sales.reduce((s, x) => s + Number(x.igstAmount || 0), 0));

  const totalSalesBilled = round2(sales.reduce((s, x) => s + Number(x.totalAmount || 0), 0));
  const totalSalesPaid = round2(sales.reduce((s, x) => s + Number(x.paidAmount || 0), 0));
  const receivables = round2(Math.max(0, totalSalesBilled - totalSalesPaid - salesReturns));

  const totalPurchases = round2(purchases.reduce((s, x) => s + Number(x.subtotalAmount || 0), 0));
  const inputGst = round2(purchases.reduce((s, x) => s + Number(x.taxAmount || 0), 0));
  const totalPurchasesPaid = round2(purchases.reduce((s, x) => s + Number(x.paidAmount || 0), 0));
  const payables = round2(suppliers.reduce((s, x) => s + Number(x.outstandingAmount || 0), 0));

  const totalExpenses = round2(expenses.reduce((s, x) => s + Number(x.amount || 0), 0));
  const openingCash = round2(bankCash.filter((a) => a.type === "CASH").reduce((s, a) => s + Number(a.openingBalance || 0), 0));
  const openingBank = round2(bankCash.filter((a) => a.type === "BANK").reduce((s, a) => s + Number(a.openingBalance || 0), 0));

  // Include posted manual journals in ledger totals
  const manualByAccount = new Map();
  for (const j of manualJournals.filter((x) => x.status === "POSTED")) {
    for (const l of j.lines) {
      const cur = manualByAccount.get(l.accountCode) || { debit: 0, credit: 0 };
      cur.debit = round2(cur.debit + Number(l.debit || 0));
      cur.credit = round2(cur.credit + Number(l.credit || 0));
      manualByAccount.set(l.accountCode, cur);
    }
  }

  const netIncome = round2(grossSales - salesReturns - totalPurchases - totalExpenses);
  const netCashInflow = round2(totalSalesPaid - totalPurchasesPaid - totalExpenses);
  const estimatedCashAndBank = round2(openingCash + openingBank + netCashInflow);

  const baseRows = [
    { code: "1000", name: "Cash & Bank Equivalents", type: "ASSET", debit: Math.max(0, estimatedCashAndBank), credit: Math.max(0, -estimatedCashAndBank) },
    { code: "1100", name: "Accounts Receivable", type: "ASSET", debit: receivables, credit: 0 },
    { code: "1200", name: "Input GST Credit (ITC)", type: "ASSET", debit: inputGst, credit: 0 },
    { code: "2000", name: "Accounts Payable (Suppliers)", type: "LIABILITY", debit: 0, credit: payables },
    { code: "2100", name: "Output GST Payable", type: "LIABILITY", debit: 0, credit: outputGst },
    { code: "4000", name: "Sales Revenue", type: "INCOME", debit: 0, credit: grossSales },
    { code: "4100", name: "Sales Returns", type: "INCOME", debit: salesReturns, credit: 0 },
    { code: "5000", name: "Purchases / COGS", type: "EXPENSE", debit: totalPurchases, credit: 0 },
    { code: "5100", name: "Operating Expenses", type: "EXPENSE", debit: totalExpenses, credit: 0 },
  ];
  const baseCodes = new Set(baseRows.map((r) => r.code));
  const coaByCode = new Map(coa.map((c) => [c.code, c]));
  for (const code of manualByAccount.keys()) {
    if (!baseCodes.has(code)) {
      const acc = coaByCode.get(code);
      baseRows.push({
        code,
        name: acc?.name || `Account ${code}`,
        type: acc?.type || "ASSET",
        debit: 0,
        credit: 0,
      });
    }
  }
  const trialBalance = baseRows.map((row) => {
    const m = manualByAccount.get(row.code) || { debit: 0, credit: 0 };
    return { ...row, debit: round2(row.debit + m.debit), credit: round2(row.credit + m.credit) };
  });

  const tbDebit = round2(trialBalance.reduce((s, r) => s + r.debit, 0));
  const tbCredit = round2(trialBalance.reduce((s, r) => s + r.credit, 0));

  return {
    disclaimer:
      "Operational & management accounting reports generated from live Vaniga Valagam transactions. Have a qualified CA/accountant review prior to statutory filing.",
    entitlement,
    chartOfAccounts: coa,
    periods,
    bankCashAccounts: bankCash,
    manualJournals,
    profitAndLoss: {
      grossSales,
      salesReturns,
      netRevenue: round2(grossSales - salesReturns),
      costOfPurchases: totalPurchases,
      grossProfit: round2(grossSales - salesReturns - totalPurchases),
      operatingExpenses: totalExpenses,
      netProfit: netIncome,
    },
    balanceSheet: {
      assets: {
        cashAndBank: estimatedCashAndBank,
        receivables,
        inputGstItc: inputGst,
        totalAssets: round2(estimatedCashAndBank + receivables + inputGst),
      },
      liabilities: {
        payables,
        outputGstPayable: outputGst,
        totalLiabilities: round2(payables + outputGst),
      },
      equity: {
        currentPeriodEarnings: netIncome,
      },
    },
    cashFlow: {
      inflowsFromSales: totalSalesPaid,
      outflowsToPurchases: totalPurchasesPaid,
      outflowsToExpenses: totalExpenses,
      netOperatingCashFlow: netCashInflow,
    },
    taxSummary: {
      outputCgst,
      outputSgst,
      outputIgst,
      totalOutputGst: outputGst,
      totalInputGstItc: inputGst,
      netGstPayable: round2(outputGst - inputGst),
    },
    trialBalance: {
      rows: trialBalance,
      totalDebit: tbDebit,
      totalCredit: tbCredit,
      variance: round2(tbDebit - tbCredit),
    },
    branches: raw?.branches || [],
  };
}

// ---------------------------------------------------------------------------
// ERP Exports (Tally Prime XML, Zoho Books CSV, Import Validation)
// ---------------------------------------------------------------------------

function xmlEsc(v) {
  return String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export function buildTallyPrimeXml({ businessName, journals = [] }) {
  const vouchers = journals
    .filter((j) => j.status === "POSTED")
    .map((j) => {
      const d = String(j.entryDate || "").slice(0, 10).replace(/-/g, "");
      const entries = j.lines
        .map((l) => {
          const isDr = Number(l.debit || 0) > 0;
          const amt = isDr ? -Number(l.debit) : Number(l.credit);
          return `        <ALLLEDGERENTRIES.LIST>
          <LEDGERNAME>${xmlEsc(l.accountName || l.accountCode)}</LEDGERNAME>
          <ISDEEMEDPOSITIVE>${isDr ? "Yes" : "No"}</ISDEEMEDPOSITIVE>
          <AMOUNT>${amt.toFixed(2)}</AMOUNT>
        </ALLLEDGERENTRIES.LIST>`;
        })
        .join("\n");
      return `      <TALLYMESSAGE xmlns:UDF="TallyUDF">
        <VOUCHER VCHTYPE="Journal" ACTION="Create">
          <DATE>${xmlEsc(d)}</DATE>
          <VOUCHERNUMBER>${xmlEsc(j.journalNumber)}</VOUCHERNUMBER>
          <NARRATION>${xmlEsc(j.narration)}</NARRATION>
${entries}
        </VOUCHER>
      </TALLYMESSAGE>`;
    })
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<ENVELOPE>
  <HEADER><TALLYREQUEST>Import Data</TALLYREQUEST></HEADER>
  <BODY>
    <IMPORTDATA>
      <REQUESTDESC>
        <REPORTNAME>Vouchers</REPORTNAME>
        <STATICVARIABLES><SVCURRENTCOMPANY>${xmlEsc(businessName || "Vaniga Valagam")}</SVCURRENTCOMPANY></STATICVARIABLES>
      </REQUESTDESC>
      <REQUESTDATA>
${vouchers}
      </REQUESTDATA>
    </IMPORTDATA>
  </BODY>
</ENVELOPE>`;
}

export function buildZohoBooksCsv({ journals = [] }) {
  const csv = (v) => {
    const raw = String(v ?? "");
    const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
    return `"${safe.replace(/"/g, '""')}"`;
  };
  const rows = [
    ["Journal Number", "Journal Date", "Status", "Notes", "Account Name", "Account Code", "Debit", "Credit"],
  ];
  for (const j of journals.filter((x) => x.status === "POSTED")) {
    for (const l of j.lines) {
      rows.push([j.journalNumber, String(j.entryDate || "").slice(0, 10), j.status, j.narration, l.accountName, l.accountCode, Number(l.debit || 0).toFixed(2), Number(l.credit || 0).toFixed(2)]);
    }
  }
  return `\uFEFF${rows.map((r) => r.map(csv).join(",")).join("\r\n")}`;
}

export async function getSuperAdminAccountingOverview() {
  const [bizData, jrnData] = await Promise.all([
    executeAdminGraphql(`query { businesses { id name status } businessSubscriptions { businessId planCode status createdAt } }`, {}),
    executeAdminGraphql(`query { platformAuditLogs(where: { targetType: { eq: "ACCOUNTING_JOURNAL" } }) { targetId result } }`, {}),
  ]);
  const jrnByBiz = new Map();
  for (const r of jrnData?.platformAuditLogs || []) {
    if (!r?.targetId) continue;
    jrnByBiz.set(r.targetId, (jrnByBiz.get(r.targetId) || 0) + 1);
  }
  const latestSub = new Map();
  for (const s of [...(bizData?.businessSubscriptions || [])].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))) {
    if (!latestSub.has(s.businessId)) latestSub.set(s.businessId, s);
  }
  const businesses = (bizData?.businesses || [])
    .filter((b) => b.status !== "ARCHIVED")
    .map((b) => ({
      businessId: b.id,
      businessName: b.name,
      planCode: latestSub.get(b.id)?.planCode || "FREE",
      journalCount: jrnByBiz.get(b.id) || 0,
    }));
  return {
    totals: {
      activeBusinesses: businesses.filter((b) => b.journalCount > 0).length,
      totalJournals: (jrnData?.platformAuditLogs || []).length,
    },
    businesses,
  };
}
