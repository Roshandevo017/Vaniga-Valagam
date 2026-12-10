import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import {
  createOfferForBusiness,
  findOfferByCode,
  getOfferAndLoyaltyPermissions,
  listOffersForBusiness,
  validateOfferPayload,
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
    return apiError("FORBIDDEN", "You do not have permission to view offers.", 403);
  }

  try {
    const { searchParams } = new URL(request.url);
    const result = await listOffersForBusiness(session.business.id, {
      search: searchParams.get("q") || "",
      status: searchParams.get("status") || "all",
    });
    return apiSuccess({ ...result, permissions: perms });
  } catch {
    return apiError("DATA_CONNECT_ERROR", "Unable to load promotional offers.", 503);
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
    return apiError("FORBIDDEN", "Only owners or admins can create promotional offers.", 403);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  const validation = validateOfferPayload(body);
  if (!validation.valid) {
    return apiError("VALIDATION_ERROR", validation.message, 422);
  }

  try {
    const existing = await findOfferByCode(session.business.id, validation.data.code);
    if (existing) {
      return apiError(
        "CONFLICT",
        `Offer code "${validation.data.code}" already exists.`,
        409
      );
    }

    const offer = await createOfferForBusiness(session.business.id, validation.data);
    return apiSuccess({ offer, permissions: perms }, 201);
  } catch {
    return apiError("DATA_CONNECT_ERROR", "Unable to create promotional offer.", 503);
  }
}
