import { checkRateLimit, getClientIp, rateLimitExceededResponse } from "@/lib/auth/rateLimit";
import { apiError, apiSuccess, getCustomerServerSession } from "@/lib/auth/session";
import { findUserProfileByAuthUid } from "@/lib/auth/store";
import {
  associateCustomerWithStorefrontSlug,
  createCustomerSessionResponse,
  resolveSafeCustomerRedirect,
} from "@/lib/auth/verification";
import { getAdminAuth } from "@/lib/firebase/admin";
import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";

/**
 * POST /api/v1/customer-auth/phone
 * Supports Customer phone-based login (action: "login") and
 * linking/verifying a phone number on an existing email/Google account (action: "verify").
 * Relies exclusively on authoritative Firebase ID token phone_number claims.
 */
export async function POST(request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`customer-auth:phone:${ip}`, { maxRequests: 12, windowMs: 15 * 60_000 });
  if (!rl.allowed) return rateLimitExceededResponse(rl.retryAfterSeconds);

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  const action = String(body?.action || "login").trim().toLowerCase();
  if (action !== "login" && action !== "verify") {
    return apiError("VALIDATION_ERROR", "Action must be login or verify.", 422);
  }

  const idToken = String(body?.idToken || "").trim();
  if (!idToken) {
    return apiError("VALIDATION_ERROR", "Firebase ID token is required.", 422);
  }

  const adminAuth = getAdminAuth();
  let decoded;
  try {
    decoded = await adminAuth.verifyIdToken(idToken, true);
  } catch {
    return apiError("UNAUTHORIZED", "Invalid or expired Firebase token.", 401);
  }

  const verifiedPhone = decoded.phone_number ? String(decoded.phone_number).trim() : null;
  if (!verifiedPhone) {
    return apiError(
      "PHONE_NOT_VERIFIED",
      "Your Firebase token does not contain a verified phone number claim.",
      422
    );
  }

  const fbUser = await adminAuth.getUser(decoded.uid).catch(() => null);
  if (!fbUser) {
    return apiError("NOT_FOUND", "Account not found.", 404);
  }
  if (fbUser.disabled) {
    return apiError("ACCOUNT_DISABLED", "This account is disabled or suspended.", 403);
  }

  // Reject tokens where phoneNumber was set by Admin SDK without actual Phone Auth linking/sign-in.
  const hasLinkedPhoneProvider =
    decoded.firebase?.sign_in_provider === "phone" ||
    (Array.isArray(fbUser.providerData) &&
      fbUser.providerData.some(
        (p) => p.providerId === "phone" && String(p.phoneNumber || "").trim() === verifiedPhone
      ));
  if (!hasLinkedPhoneProvider) {
    return apiError(
      "PHONE_PROVIDER_NOT_LINKED",
      "Phone number must be verified via Firebase Phone Authentication.",
      422
    );
  }

  if (action === "verify") {
    const session = await getCustomerServerSession();
    if (!session?.user?.id || !session?.user?.authUid) {
      return apiError("UNAUTHORIZED", "Customer authentication is required.", 401);
    }
    if (decoded.uid !== session.user.authUid) {
      return apiError(
        "FORBIDDEN",
        "The verified phone credential does not belong to your signed-in account.",
        403
      );
    }

    const existingByPhone = await adminAuth.getUserByPhoneNumber(verifiedPhone).catch(() => null);
    if (existingByPhone && existingByPhone.uid !== decoded.uid) {
      return apiError(
        "PHONE_ALREADY_IN_USE",
        "This phone number is already linked to another account.",
        409
      );
    }

    await executeAdminGraphql(
      `mutation UpdateCustomerVerifiedPhone($id: UUID!, $phone: String!) {
        userProfile_update(id: $id, data: { phone: $phone })
      }`,
      { id: session.user.id, phone: verifiedPhone }
    ).catch(() => null);

    return apiSuccess({
      phoneVerified: true,
      phoneNumber: verifiedPhone,
      message: "Phone number verified successfully.",
    });
  }

  // action === "login"
  // Phone login must ONLY authenticate existing registered customer profiles.
  // Never silently create a new UserProfile during login.
  const profile = await findUserProfileByAuthUid(fbUser.uid);
  if (!profile) {
    return apiError(
      "ACCOUNT_NOT_FOUND",
      "No customer account is linked to this phone number. Please register first or sign in with email/Google and link your phone number.",
      404
    );
  }
  if (!profile.isActive) {
    return apiError("ACCOUNT_DISABLED", "This account is disabled or suspended.", 403);
  }

  const businessSlug = String(body?.businessSlug || "").trim().toLowerCase();
  const branchId = body?.branchId ? String(body.branchId).trim() : null;
  const redirectTo = resolveSafeCustomerRedirect(body?.next, businessSlug);

  if (businessSlug) {
    await associateCustomerWithStorefrontSlug({
      userId: profile.id,
      authUid: profile.authUid,
      businessSlug,
      branchId,
      fullName: profile.fullName,
      email: profile.email,
      phone: verifiedPhone,
    });
  }

  return createCustomerSessionResponse({
    profile,
    fbUser,
    redirectTo,
    request,
    extraData: { phoneVerified: true },
  });
}
