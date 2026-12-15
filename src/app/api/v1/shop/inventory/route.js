import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import {
  getShopPermissionsForSession,
  getStorefrontInventoryStatus,
  syncStorefrontInventoryReservations,
} from "@/lib/shop/service";

export async function GET(request) {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "No active business context associated with this account.", 403);
  }
  const perms = getShopPermissionsForSession(session);
  if (!perms.canRead) {
    return apiError("FORBIDDEN", "You do not have permission to view storefront inventory.", 403);
  }

  try {
    const { searchParams } = new URL(request.url);
    const result = await getStorefrontInventoryStatus(session, {
      branchId: searchParams.get("branchId") || "",
    });
    if (!result.ok) {
      return apiError(result.code, result.message, result.status);
    }
    return apiSuccess({ ...result.data, permissions: perms });
  } catch (err) {
    console.error("GET /api/v1/shop/inventory failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load storefront inventory status.", 500);
  }
}

export async function POST() {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "No active business context associated with this account.", 403);
  }
  const perms = getShopPermissionsForSession(session);
  if (!perms.canManageCatalog && !perms.canManageOrders && !perms.canManageSettings) {
    return apiError("FORBIDDEN", "You do not have permission to sync storefront inventory.", 403);
  }

  try {
    const result = await syncStorefrontInventoryReservations(session);
    if (!result.ok) {
      return apiError(result.code, result.message, result.status);
    }
    return apiSuccess(result.data, result.status);
  } catch (err) {
    console.error("POST /api/v1/shop/inventory failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to synchronize storefront reservations.", 500);
  }
}
