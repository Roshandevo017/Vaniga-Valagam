import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { validateBranchGstRegistration } from "@/lib/business/gstService";
import {
  canAccessBranchForSession,
  findBranchByCode,
  getBranchById,
  getBranchPermissionsForSession,
  isValidUuid,
  listBranchesForBusiness,
  updateBranchById,
  validateBranchUpdatePayload,
} from "@/lib/branch/service";
import {
  extractBranchCoordinateInput,
  getBranchCoordinatesMapForBusiness,
  syncBranchCoordinatesOnSave,
} from "@/lib/shop/branch-coordinates";

export async function GET(_request, context) {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "No active business context associated with this account.", 403);
  }

  const perms = getBranchPermissionsForSession(session);
  if (!perms.canView) {
    return apiError("FORBIDDEN", "You do not have permission to view branch details.", 403);
  }

  const { branchId } = await context.params;
  if (!isValidUuid(branchId)) {
    return apiError("VALIDATION_ERROR", "Invalid branch ID format.", 422);
  }

  try {
    const branch = await getBranchById(branchId);
    if (!branch) {
      return apiError("NOT_FOUND", "Branch not found.", 404);
    }
    if (!canAccessBranchForSession(session, branch)) {
      return apiError("FORBIDDEN", "You do not have access to this branch.", 403);
    }

    const coordData = await getBranchCoordinatesMapForBusiness(session.business.id);
    return apiSuccess({
      branch: { ...branch, coordinates: coordData.map[branch.id] || null },
      permissions: perms,
    });
  } catch {
    return apiError("DATA_CONNECT_ERROR", "Unable to load branch details.", 503);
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

  const perms = getBranchPermissionsForSession(session);
  if (!perms.canEdit) {
    return apiError("FORBIDDEN", "You do not have permission to update branches.", 403);
  }

  const { branchId } = await context.params;
  if (!isValidUuid(branchId)) {
    return apiError("VALIDATION_ERROR", "Invalid branch ID format.", 422);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  try {
    const existing = await getBranchById(branchId);
    if (!existing) {
      return apiError("NOT_FOUND", "Branch not found.", 404);
    }
    if (!canAccessBranchForSession(session, existing)) {
      return apiError("FORBIDDEN", "You do not have access to modify this branch.", 403);
    }

    if (
      body?.isActive !== undefined &&
      body.isActive !== existing.isActive &&
      !perms.canToggleStatus
    ) {
      return apiError(
        "FORBIDDEN",
        "You do not have permission to enable or deactivate branches.",
        403
      );
    }

    const coordParse = extractBranchCoordinateInput(body);
    if (!coordParse.valid) {
      return apiError("VALIDATION_ERROR", coordParse.message, 422);
    }

    const validation = validateBranchUpdatePayload(coordParse.cleanBody, existing);
    if (!validation.valid) {
      return apiError("VALIDATION_ERROR", validation.message, 422);
    }

    if (validation.data.code !== existing.code) {
      const duplicate = await findBranchByCode(session.business.id, validation.data.code);
      if (duplicate && duplicate.id !== existing.id) {
        return apiError(
          "CONFLICT",
          `Branch code "${validation.data.code}" is already in use for this business.`,
          409
        );
      }
    }

    if (existing.isActive && validation.data.isActive === false) {
      const { branches } = await listBranchesForBusiness(session.business.id);
      const otherActiveCount = branches.filter(
        (b) => b.id !== existing.id && b.isActive
      ).length;
      if (otherActiveCount === 0) {
        return apiError(
          "VALIDATION_ERROR",
          "Cannot deactivate the only active branch in the business.",
          422
        );
      }
    }

    const gstCheck = await validateBranchGstRegistration(
      session.business.id,
      validation.data.gstRegistrationId,
      validation.data.state
    );
    if (!gstCheck.valid) {
      return apiError("VALIDATION_ERROR", gstCheck.message, 422);
    }

    const updated = await updateBranchById(existing.id, {
      ...validation.data,
      gstRegistrationId: gstCheck.gstRegistrationId,
    });

    const addressChanged =
      validation.data.addressLine1 !== existing.addressLine1 ||
      validation.data.city !== existing.city ||
      validation.data.state !== existing.state ||
      validation.data.postalCode !== existing.postalCode ||
      validation.data.country !== existing.country;

    const coords = await syncBranchCoordinatesOnSave({
      businessId: session.business.id,
      branch: updated,
      explicitCoordinates: coordParse.explicitCoordinates,
      hasExplicitField: coordParse.hasExplicitField,
      addressChanged,
    }).catch(() => null);

    return apiSuccess({ branch: { ...updated, coordinates: coords }, permissions: perms });
  } catch {
    return apiError("DATA_CONNECT_ERROR", "Unable to update branch.", 503);
  }
}
