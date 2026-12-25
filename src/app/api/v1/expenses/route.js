import { apiError, apiSuccess, getServerSession, resolveEffectiveBranchScope } from "@/lib/auth/session";
import { validDateRange } from "@/lib/reports/validation";
import {
  createExpenseRecord,
  getExpensePermissionsForSession,
  listExpensesAndSummaries,
  validateExpenseCreatePayload,
  validateExpenseRelations,
} from "@/lib/expense/service";

export async function GET(request) {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "No active business context associated with this account.", 403);
  }

  const perms = getExpensePermissionsForSession(session);
  if (!perms.canRead) {
    return apiError("FORBIDDEN", "You do not have permission to view expenses.", 403);
  }

  try {
    const { searchParams } = new URL(request.url);
    const fromDate = searchParams.get("fromDate") || "";
    const toDate = searchParams.get("toDate") || "";
    if (!validDateRange(fromDate, toDate)) {
      return apiError("VALIDATION_ERROR", "Choose a valid date range.", 422);
    }
    const scope = resolveEffectiveBranchScope(session, searchParams.get("branchId"));
    if (!scope.ok) {
      return apiError(scope.code, scope.message, scope.status);
    }
    const result = await listExpensesAndSummaries(session.business.id, {
      search: searchParams.get("q") || "",
      categoryId: searchParams.get("categoryId") || "all",
      branchId: scope.branchId || "all",
      status: searchParams.get("status") || "ALL",
      fromDate: searchParams.get("fromDate") || "",
      toDate: searchParams.get("toDate") || "",
      restrictToAuthorized: scope.restrictToAuthorized,
      authorizedBranchIds: scope.authorizedBranchIds,
    });

    return apiSuccess({ ...result, permissions: perms });
  } catch {
    return apiError("DATA_CONNECT_ERROR", "Unable to load expenses.", 503);
  }
}

export async function POST(request) {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "No active business context associated with this account.", 403);
  }

  const perms = getExpensePermissionsForSession(session);
  if (!perms.canWrite) {
    return apiError("FORBIDDEN", "You do not have permission to record expenses.", 403);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  const validation = validateExpenseCreatePayload(body);
  if (!validation.valid) {
    return apiError("VALIDATION_ERROR", validation.message, 422);
  }

  if (!perms.isBusinessWide) {
    const allowed = new Set((session.authorizedBranches || []).map((b) => b.id));
    if (!allowed.has(validation.data.branchId)) {
      return apiError(
        "FORBIDDEN",
        "You can only record expenses for your authorized branch.",
        403
      );
    }
  }

  try {
    const rel = await validateExpenseRelations(
      session.business.id,
      validation.data.branchId,
      validation.data.categoryId
    );
    if (!rel.ok) {
      return apiError("FORBIDDEN", rel.message, rel.status);
    }

    const detail = await createExpenseRecord(session, validation.data);
    return apiSuccess({ ...detail, permissions: perms }, 201);
  } catch {
    return apiError("DATA_CONNECT_ERROR", "Unable to record expense.", 503);
  }
}
