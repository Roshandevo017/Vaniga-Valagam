import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import {
  adjustCustomerLoyaltyPoints,
  getOfferAndLoyaltyPermissions,
  listLoyaltyDataForBusiness,
  upsertLoyaltyConfig,
} from "@/lib/loyalty/service";

export async function GET(request) {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "No active business context associated with this account.", 403);
  }

  const perms = getOfferAndLoyaltyPermissions(session);
  if (!perms.canView) {
    return apiError("FORBIDDEN", "You do not have permission to view loyalty records.", 403);
  }

  try {
    const { searchParams } = new URL(request.url);
    const customerId = searchParams.get("customerId") || null;
    const data = await listLoyaltyDataForBusiness(session.business.id, customerId);
    return apiSuccess({ ...data, permissions: perms });
  } catch {
    return apiError("DATA_CONNECT_ERROR", "Unable to load loyalty data.", 503);
  }
}

export async function PATCH(request) {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "No active business context associated with this account.", 403);
  }

  const perms = getOfferAndLoyaltyPermissions(session);
  if (!perms.canManage) {
    return apiError("FORBIDDEN", "Only owners or admins can update loyalty configuration.", 403);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  try {
    const result = await upsertLoyaltyConfig(session.business.id, body);
    if (!result.ok) {
      return apiError("VALIDATION_ERROR", result.message, 422);
    }
    return apiSuccess({ config: result.config, permissions: perms });
  } catch {
    return apiError("DATA_CONNECT_ERROR", "Unable to update loyalty configuration.", 503);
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

  const perms = getOfferAndLoyaltyPermissions(session);
  if (!perms.canManage) {
    return apiError("FORBIDDEN", "Only owners or admins can manually adjust loyalty balances.", 403);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  try {
    const result = await adjustCustomerLoyaltyPoints(session, body);
    if (!result.ok) {
      return apiError("VALIDATION_ERROR", result.message, result.status);
    }
    return apiSuccess({ balanceAfter: result.balanceAfter }, 201);
  } catch {
    return apiError("DATA_CONNECT_ERROR", "Unable to adjust loyalty points.", 503);
  }
}
