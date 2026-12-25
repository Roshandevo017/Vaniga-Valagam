import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { getSupplierPermissionsForSession, listSuppliersForBusiness } from "@/lib/supplier/service";

export async function POST(request) {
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

  let body = {};
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  try {
    const result = await listSuppliersForBusiness(session.business.id, {
      search: String(body?.q || ""),
      branchId: String(body?.branchId || "all"),
      status: String(body?.status || "all"),
      page: body?.page || 1,
      pageSize: body?.pageSize || 10,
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
