import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { validateBranchGstRegistration } from "@/lib/business/gstService";
import {
  createBranchForBusiness,
  findBranchByCode,
  getBranchPermissionsForSession,
  listBranchesForBusiness,
  validateBranchCreatePayload,
} from "@/lib/branch/service";

export async function GET(request) {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "No active business context associated with this account.", 403);
  }

  const perms = getBranchPermissionsForSession(session);
  if (!perms.canView) {
    return apiError("FORBIDDEN", "You do not have permission to view branches.", 403);
  }

  try {
    const { searchParams } = new URL(request.url);
    const search = searchParams.get("q") || "";
    const status = searchParams.get("status") || "all";

    const result = await listBranchesForBusiness(session.business.id, {
      search,
      status,
      restrictToAuthorized: !perms.isBusinessWide,
      authorizedBranchIds: (session.authorizedBranches || []).map((b) => b.id),
    });

    return apiSuccess({
      branches: result.branches,
      subscription: result.subscription,
      gstRegistrations: result.gstRegistrations || [],
      permissions: perms,
    });
  } catch (err) {
    console.error("GET /api/v1/branches failed:", err);
    return apiError("DATA_CONNECT_ERROR", "Unable to load branches.", 503);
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

  const perms = getBranchPermissionsForSession(session);
  if (!perms.canCreate) {
    return apiError("FORBIDDEN", "You do not have permission to create branches.", 403);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  const validation = validateBranchCreatePayload(body);
  if (!validation.valid) {
    return apiError("VALIDATION_ERROR", validation.message, 422);
  }

  try {
    const existingList = await listBranchesForBusiness(session.business.id);
    if (!existingList.subscription?.isActive) {
      return apiError(
        "SUBSCRIPTION_INACTIVE",
        "Your business subscription is not active. Renew or upgrade your plan to add branches.",
        403
      );
    }
    const maxBranches = existingList.subscription?.maxBranches;
    if (
      typeof maxBranches === "number" &&
      maxBranches > 0 &&
      existingList.branches.length >= maxBranches
    ) {
      return apiError(
        "PLAN_LIMIT_REACHED",
        `Your current plan allows up to ${maxBranches} branch(es). Upgrade your plan to add more branches.`,
        403
      );
    }

    const duplicate = await findBranchByCode(session.business.id, validation.data.code);
    if (duplicate) {
      return apiError(
        "CONFLICT",
        `Branch code "${validation.data.code}" is already in use for this business.`,
        409
      );
    }

    const gstCheck = await validateBranchGstRegistration(
      session.business.id,
      validation.data.gstRegistrationId,
      validation.data.state
    );
    if (!gstCheck.valid) {
      return apiError("VALIDATION_ERROR", gstCheck.message, 422);
    }

    const created = await createBranchForBusiness(session.business.id, {
      ...validation.data,
      gstRegistrationId: gstCheck.gstRegistrationId,
    });
    if (!created) {
      return apiError("DATA_CONNECT_ERROR", "Unable to create branch.", 503);
    }

    return apiSuccess({ branch: created, permissions: perms }, 201);
  } catch (err) {
    console.error("POST /api/v1/branches failed:", err);
    return apiError("DATA_CONNECT_ERROR", "Unable to create branch.", 503);
  }
}
