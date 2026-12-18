import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { getBranchPermissionsForSession } from "@/lib/branch/service";
import { forwardGeocodeBranchAddress } from "@/lib/shop/geocode";

export async function POST(request) {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "No active business context associated with this account.", 403);
  }

  const perms = getBranchPermissionsForSession(session);
  if (!perms.canView) {
    return apiError("FORBIDDEN", "You do not have permission to geocode branch addresses.", 403);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  const result = await forwardGeocodeBranchAddress({
    addressLine1: body?.addressLine1 || "",
    city: body?.city || "",
    state: body?.state || "",
    postalCode: body?.postalCode || "",
    country: body?.country || "IN",
  });

  if (!result.ok) {
    return apiSuccess({
      coordinates: null,
      unavailable: true,
      code: result.code || "COORDINATES_NOT_FOUND",
      message: "Could not resolve verified map coordinates for this address. You may enter latitude and longitude manually.",
    });
  }

  return apiSuccess({
    coordinates: result.coordinates,
    displayName: result.displayName || "",
    provider: result.provider || "nominatim",
    unavailable: false,
  });
}
