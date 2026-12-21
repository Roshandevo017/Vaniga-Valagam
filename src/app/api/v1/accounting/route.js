import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import {
  addCustomAccount,
  approveJournalEntry,
  buildFinancialDashboard,
  createJournalEntry,
  getAccountingPermissions,
  reverseJournalEntry,
  saveBankCashAccount,
  upsertFinancialPeriod,
} from "@/lib/accounting/service";

export async function GET() {
  const session = await getServerSession();
  if (!session.authenticated) return apiError("UNAUTHORIZED", "Authentication required.", 401);
  if (!session.business?.id) return apiError("FORBIDDEN", "Active business context required.", 403);
  const perms = getAccountingPermissions(session);
  if (!perms.canView) return apiError("FORBIDDEN", "Not authorized to access Accounting & ERP.", 403);

  try {
    const data = await buildFinancialDashboard(session.business.id);
    return apiSuccess({ ...data, permissions: perms });
  } catch (err) {
    console.error("GET /api/v1/accounting failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load accounting dashboard.", 500);
  }
}

export async function POST(request) {
  const session = await getServerSession();
  if (!session.authenticated) return apiError("UNAUTHORIZED", "Authentication required.", 401);
  if (!session.business?.id) return apiError("FORBIDDEN", "Active business context required.", 403);
  const perms = getAccountingPermissions(session);

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Invalid JSON payload.", 400);
  }

  const action = String(body?.action || "").toUpperCase();
  try {
    if (action === "ADD_ACCOUNT") {
      if (!perms.canManageAccounts) return apiError("FORBIDDEN", "Owner or Admin required.", 403);
      const res = await addCustomAccount(session, body);
      if (!res.ok) return apiError("VALIDATION_ERROR", res.message, res.status || 422);
      return apiSuccess(res, 201);
    }
    if (action === "CREATE_JOURNAL") {
      if (!perms.canPostJournal) return apiError("FORBIDDEN", "Not authorized to create journals.", 403);
      const res = await createJournalEntry(session, body);
      if (!res.ok) return apiError("VALIDATION_ERROR", res.message, res.status || 422);
      return apiSuccess(res, 201);
    }
    if (action === "APPROVE_JOURNAL") {
      if (!perms.canApproveJournal) return apiError("FORBIDDEN", "Owner or Admin required to approve journals.", 403);
      const res = await approveJournalEntry(session, body.journalId);
      if (!res.ok) return apiError("VALIDATION_ERROR", res.message, res.status || 422);
      return apiSuccess(res);
    }
    if (action === "REVERSE_JOURNAL") {
      if (!perms.canApproveJournal) return apiError("FORBIDDEN", "Owner or Admin required to reverse journals.", 403);
      const res = await reverseJournalEntry(session, body.journalId, body.reason);
      if (!res.ok) return apiError("VALIDATION_ERROR", res.message, res.status || 422);
      return apiSuccess(res, 201);
    }
    if (action === "UPSERT_PERIOD") {
      if (!perms.canManagePeriods) return apiError("FORBIDDEN", "Owner or Admin required to manage periods.", 403);
      const res = await upsertFinancialPeriod(session, body);
      if (!res.ok) return apiError("VALIDATION_ERROR", res.message, res.status || 422);
      return apiSuccess(res);
    }
    if (action === "SAVE_BANK_CASH") {
      if (!perms.canManageAccounts) return apiError("FORBIDDEN", "Owner or Admin required.", 403);
      const res = await saveBankCashAccount(session, body);
      if (!res.ok) return apiError("VALIDATION_ERROR", res.message, res.status || 422);
      return apiSuccess(res);
    }
    return apiError("VALIDATION_ERROR", `Unsupported accounting action: ${action}`, 422);
  } catch (err) {
    console.error("POST /api/v1/accounting failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to process accounting action.", 500);
  }
}
