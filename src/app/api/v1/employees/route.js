import { apiError, apiSuccess, getServerSession, resolveEffectiveBranchScope } from "@/lib/auth/session";
import {
  createEmployeeForBusiness,
  getAllowedRoleCodesForCaller,
  getEmployeePermissionsForSession,
  listEmployeesForBusiness,
  validateBranchScopeForBusiness,
  validateEmployeeCreatePayload,
} from "@/lib/employee/service";

export async function GET(request) {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "No active business context associated with this account.", 403);
  }

  const perms = getEmployeePermissionsForSession(session);
  if (!perms.canView) {
    return apiError("FORBIDDEN", "You do not have permission to view employees.", 403);
  }

  try {
    const { searchParams } = new URL(request.url);
    const scope = resolveEffectiveBranchScope(session, searchParams.get("branchId"));
    if (!scope.ok) {
      return apiError(scope.code, scope.message, scope.status);
    }
    const result = await listEmployeesForBusiness(session.business.id, {
      search: searchParams.get("q") || "",
      role: searchParams.get("role") || "ALL",
      branchId: scope.branchId || "all",
      status: searchParams.get("status") || "all",
      restrictToAuthorized: scope.restrictToAuthorized,
      authorizedBranchIds: scope.authorizedBranchIds,
    });

    return apiSuccess({
      employees: result.employees,
      totalCount: result.totalCount,
      branches: result.branches,
      subscription: result.subscription,
      permissions: perms,
    });
  } catch {
    return apiError("DATA_CONNECT_ERROR", "Unable to load employees.", 503);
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

  const perms = getEmployeePermissionsForSession(session);
  if (!perms.canManage) {
    return apiError("FORBIDDEN", "You do not have permission to create employees.", 403);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  const validation = validateEmployeeCreatePayload(body);
  if (!validation.valid) {
    return apiError("VALIDATION_ERROR", validation.message, 422);
  }

  const allowedRoles = getAllowedRoleCodesForCaller(session.user.role);
  if (!allowedRoles.includes(validation.data.roleCode)) {
    return apiError(
      "FORBIDDEN",
      `You do not have permission to assign the ${validation.data.roleCode} role.`,
      403
    );
  }

  if (!perms.isBusinessWide) {
    const allowedBranchIds = new Set((session.authorizedBranches || []).map((b) => b.id));
    if (!validation.data.branchId || !allowedBranchIds.has(validation.data.branchId)) {
      return apiError(
        "FORBIDDEN",
        "Branch managers can only assign employees to their authorized branch.",
        403
      );
    }
  }

  try {
    const branchCheck = await validateBranchScopeForBusiness(
      session.business.id,
      validation.data.branchId
    );
    if (!branchCheck.ok) {
      return apiError("FORBIDDEN", branchCheck.message, branchCheck.status);
    }

    const currentData = await listEmployeesForBusiness(session.business.id);
    if (!currentData.subscription?.isActive) {
      return apiError(
        "SUBSCRIPTION_INACTIVE",
        "Your business subscription is not active. Renew or upgrade your plan to add employees.",
        403
      );
    }
    const maxUsers = currentData.subscription?.maxUsers;
    if (
      typeof maxUsers === "number" &&
      maxUsers > 0 &&
      currentData.totalCount >= maxUsers
    ) {
      return apiError(
        "PLAN_LIMIT_REACHED",
        `Your current plan allows up to ${maxUsers} user(s). Upgrade your plan to add more employees.`,
        403
      );
    }

    const created = await createEmployeeForBusiness(session.business.id, validation.data);
    if (!created.ok) {
      return apiError(created.code, created.message, created.status);
    }

    return apiSuccess({ employee: created.employee, permissions: perms }, 201);
  } catch {
    return apiError("DATA_CONNECT_ERROR", "Unable to create employee.", 503);
  }
}
