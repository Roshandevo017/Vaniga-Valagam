import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { isValidUuid } from "@/lib/branch/service";
import {
  findOfferByCode,
  getOfferAndLoyaltyPermissions,
  getOfferById,
  updateOfferById,
  validateOfferPayload,
} from "@/lib/loyalty/service";

export async function GET(_request, context) {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "No active business context associated with this account.", 403);
  }

  const perms = getOfferAndLoyaltyPermissions(session);
  if (!perms.canView) {
    return apiError("FORBIDDEN", "You do not have permission to view offer details.", 403);
  }

  const { offerId } = await context.params;
  if (!isValidUuid(offerId)) {
    return apiError("VALIDATION_ERROR", "Invalid offer ID format.", 422);
  }

  try {
    const offer = await getOfferById(offerId);
    if (!offer) {
      return apiError("NOT_FOUND", "Offer not found.", 404);
    }
    if (offer.businessId !== session.business.id) {
      return apiError("FORBIDDEN", "You do not have access to this offer.", 403);
    }
    return apiSuccess({ offer, permissions: perms });
  } catch {
    return apiError("DATA_CONNECT_ERROR", "Unable to load offer details.", 503);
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

  const perms = getOfferAndLoyaltyPermissions(session);
  if (!perms.canManage) {
    return apiError("FORBIDDEN", "Only owners or admins can update promotional offers.", 403);
  }

  const { offerId } = await context.params;
  if (!isValidUuid(offerId)) {
    return apiError("VALIDATION_ERROR", "Invalid offer ID format.", 422);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  try {
    const existing = await getOfferById(offerId);
    if (!existing) {
      return apiError("NOT_FOUND", "Offer not found.", 404);
    }
    if (existing.businessId !== session.business.id) {
      return apiError("FORBIDDEN", "You do not have access to modify this offer.", 403);
    }

    const validation = validateOfferPayload(body, existing);
    if (!validation.valid) {
      return apiError("VALIDATION_ERROR", validation.message, 422);
    }

    if (validation.data.code !== existing.code) {
      const dup = await findOfferByCode(session.business.id, validation.data.code);
      if (dup && dup.id !== existing.id) {
        return apiError(
          "CONFLICT",
          `Offer code "${validation.data.code}" already exists.`,
          409
        );
      }
    }

    const offer = await updateOfferById(existing.id, validation.data);
    return apiSuccess({ offer, permissions: perms });
  } catch {
    return apiError("DATA_CONNECT_ERROR", "Unable to update offer.", 503);
  }
}
