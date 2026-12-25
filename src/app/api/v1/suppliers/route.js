import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import {
  createSupplierForBusiness,
  findDuplicateSupplier,
  getSupplierPermissionsForSession,
  listSuppliersForBusiness,
  validateSupplierBranchScope,
  validateSupplierCreatePayload,
} from "@/lib/supplier/service";

export async function GET(request) {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "No active business context associated with this account.", 403);
  }

  const perms = getSupplierPermissionsForSession(session);
  if (!perms.canRead) {
    return apiError("FORBIDDEN", "You do not have permission to view suppliers.", 403);
  }

  try {
    const { searchParams } = new URL(request.url);
    const result = await listSuppliersForBusiness(session.business.id, {
      search: searchParams.get("q") || "",
      branchId: searchParams.get("branchId") || "all",
      status: searchParams.get("status") || "all",
      page: searchParams.get("page") || 1,
      pageSize: searchParams.get("pageSize") || 10,
      restrictToAuthorized: !perms.isBusinessWide,
      authorizedBranchIds: (session.authorizedBranches || []).map((b) => b.id),
    });

    return apiSuccess({
      suppliers: result.suppliers,
      pagination: result.pagination,
      summary: result.summary,
      branches: result.branches,
      permissions: perms,
    });
  } catch {
    return apiError("DATA_CONNECT_ERROR", "Unable to load suppliers.", 503);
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

  const perms = getSupplierPermissionsForSession(session);
  if (!perms.canWrite) {
    return apiError("FORBIDDEN", "You do not have permission to create suppliers.", 403);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  const validation = validateSupplierCreatePayload(body);
  if (!validation.valid) {
    return apiError("VALIDATION_ERROR", validation.message, 422);
  }

  if (!perms.isBusinessWide && validation.data.branchId) {
    const allowed = new Set((session.authorizedBranches || []).map((b) => b.id));
    if (!allowed.has(validation.data.branchId)) {
      return apiError(
        "FORBIDDEN",
        "You can only assign suppliers to your authorized branch.",
        403
      );
    }
  }

  try {
    const branchCheck = await validateSupplierBranchScope(
      session.business.id,
      validation.data.branchId
    );
    if (!branchCheck.ok) {
      return apiError("FORBIDDEN", branchCheck.message, branchCheck.status);
    }

    const dup = await findDuplicateSupplier(
      session.business.id,
      validation.data.phone,
      validation.data.email,
      null,
      validation.data.taxIdentifier
    );
    if (dup.duplicate) {
      return apiError("CONFLICT", dup.message, 409);
    }

    const created = await createSupplierForBusiness(session.business.id, validation.data);
    if (!created) {
      return apiError("DATA_CONNECT_ERROR", "Unable to create supplier.", 503);
    }

    return apiSuccess({ supplier: created, permissions: perms }, 201);
  } catch {
    return apiError("DATA_CONNECT_ERROR", "Unable to create supplier.", 503);
  }
}
