import { USER_ROLES } from "@/lib/auth/rbac";
import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { isValidUuid } from "@/lib/branch/service";
import {
  canAccessEmployeeForSession,
  getAllowedRoleCodesForCaller,
  getEmployeeByMembershipId,
  getEmployeePermissionsForSession,
  updateEmployeeByMembershipId,
  validateBranchScopeForBusiness,
  validateEmployeeUpdatePayload,
} from "@/lib/employee/service";

export async function GET(_request, context) {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "No active business context associated with this account.", 403);
  }

  const perms = getEmployeePermissionsForSession(session);
  if (!perms.canView) {
    return apiError("FORBIDDEN", "You do not have permission to view employee details.", 403);
  }

  const { membershipId } = await context.params;
  if (!isValidUuid(membershipId)) {
    return apiError("VALIDATION_ERROR", "Invalid employee membership ID format.", 422);
  }

  try {
    const employee = await getEmployeeByMembershipId(membershipId);
    if (!employee) {
      return apiError("NOT_FOUND", "Employee not found.", 404);
    }
    if (!canAccessEmployeeForSession(session, employee)) {
      return apiError("FORBIDDEN", "You do not have access to this employee.", 403);
    }
    return apiSuccess({ employee, permissions: perms });
  } catch {
    return apiError("DATA_CONNECT_ERROR", "Unable to load employee details.", 503);
  }
}

export async function PATCH(request, context) {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "No active business context associated with this account.", 403);
  }

  const perms = getEmployeePermissionsForSession(session);
  if (!perms.canManage) {
    return apiError("FORBIDDEN", "You do not have permission to update employees.", 403);
  }

  const { membershipId } = await context.params;
  if (!isValidUuid(membershipId)) {
    return apiError("VALIDATION_ERROR", "Invalid employee membership ID format.", 422);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  try {
    const existing = await getEmployeeByMembershipId(membershipId);
    if (!existing) {
      return apiError("NOT_FOUND", "Employee not found.", 404);
    }
    if (!canAccessEmployeeForSession(session, existing)) {
      return apiError("FORBIDDEN", "You do not have access to modify this employee.", 403);
    }

    if (
      existing.roleCode === USER_ROLES.BUSINESS_OWNER &&
      session.user.role !== USER_ROLES.BUSINESS_OWNER
    ) {
      return apiError(
        "FORBIDDEN",
        "Only a Business Owner can modify another Business Owner.",
        403
      );
    }

    const validation = validateEmployeeUpdatePayload(body, existing);
    if (!validation.valid) {
      return apiError("VALIDATION_ERROR", validation.message, 422);
    }

    if (existing.userId === session.user.id && validation.data.isActive === false) {
      return apiError("VALIDATION_ERROR", "You cannot deactivate your own account.", 422);
    }

    const allowedRoles = getAllowedRoleCodesForCaller(session.user.role);
    if (
      validation.data.roleCode !== existing.roleCode &&
      !allowedRoles.includes(validation.data.roleCode)
    ) {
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

    const branchCheck = await validateBranchScopeForBusiness(
      session.business.id,
      validation.data.branchId
    );
    if (!branchCheck.ok) {
      return apiError("FORBIDDEN", branchCheck.message, branchCheck.status);
    }

    const updated = await updateEmployeeByMembershipId(existing, validation.data);
    if (!updated.ok) {
      return apiError(updated.code, updated.message, updated.status);
    }

    return apiSuccess({ employee: updated.employee, permissions: perms });
  } catch {
    return apiError("DATA_CONNECT_ERROR", "Unable to update employee.", 503);
  }
}
