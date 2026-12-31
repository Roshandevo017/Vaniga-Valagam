import { checkRateLimit, getClientIp, rateLimitExceededResponse } from "@/lib/auth/rateLimit";
import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { getAdminAuth } from "@/lib/firebase/admin";
import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";

/**
 * GET /api/v1/auth/phone-verification
 * Issues a short-lived Firebase Custom Token strictly for the currently authenticated
 * server session's own authUid so the browser Firebase client SDK can call linkWithPhoneNumber()
 * after a server-side (cookie) login.
 */
export async function GET() {
  const session = await getServerSession();
  if (!session?.user?.id || !session?.user?.authUid) {
    return apiError("UNAUTHORIZED", "Your session has expired. Please sign in again.", 401);
  }

  try {
    const adminAuth = getAdminAuth();
    const customToken = await adminAuth.createCustomToken(session.user.authUid);
    return apiSuccess({ customToken });
  } catch (err) {
    console.error("Failed to create Firebase custom token for phone verification:", err?.message);
    return apiError(
      "AUTH_SYNC_FAILED",
      "Unable to initialize phone verification session. Please sign in again.",
      500
    );
  }
}

/**
 * POST /api/v1/auth/phone-verification
 * Verifies the phone_number claim from an authoritative Firebase ID token
 * for an already-authenticated Business Owner, Staff, or Super Admin.
 * Never trusts client-provided verified=true flags and prevents cross-account linking.
 */
export async function POST(request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`auth:phone-verify:${ip}`, { maxRequests: 10, windowMs: 15 * 60_000 });
  if (!rl.allowed) return rateLimitExceededResponse(rl.retryAfterSeconds);

  const session = await getServerSession();
  if (!session?.user?.id || !session?.user?.authUid) {
    return apiError("UNAUTHORIZED", "Authentication is required.", 401);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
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

  // Prevent cross-account phone linking / account takeover.
  if (decoded.uid !== session.user.authUid) {
    return apiError(
      "FORBIDDEN",
      "The verified phone credential does not belong to your signed-in account.",
      403
    );
  }

  const verifiedPhone = decoded.phone_number ? String(decoded.phone_number).trim() : null;
  if (!verifiedPhone) {
    return apiError(
      "PHONE_NOT_VERIFIED",
      "Your Firebase token does not contain a verified phone number claim.",
      422
    );
  }

  // Ensure the phone number was actually verified via Firebase Phone Auth,
  // NOT merely assigned via Firebase Admin SDK (which sets decoded.phone_number without linking "phone").
  const fbUser = await adminAuth.getUser(decoded.uid).catch(() => null);
  if (!fbUser) {
    return apiError("NOT_FOUND", "Account not found.", 404);
  }
  if (fbUser.disabled) {
    return apiError("ACCOUNT_DISABLED", "This account is disabled or suspended.", 403);
  }
  const hasLinkedPhoneProvider =
    decoded.firebase?.sign_in_provider === "phone" ||
    (Array.isArray(fbUser.providerData) &&
      fbUser.providerData.some(
        (p) => p.providerId === "phone" && String(p.phoneNumber || "").trim() === verifiedPhone
      ));
  if (!hasLinkedPhoneProvider) {
    return apiError(
      "PHONE_PROVIDER_NOT_LINKED",
      "Phone number is not linked via Firebase Phone Auth verification. Complete OTP verification first.",
      422
    );
  }

  // Ensure phone number is not bound to a different Firebase user.
  const existingByPhone = await adminAuth.getUserByPhoneNumber(verifiedPhone).catch(() => null);
  if (existingByPhone && existingByPhone.uid !== decoded.uid) {
    return apiError(
      "PHONE_ALREADY_IN_USE",
      "This phone number is already linked to another account.",
      409
    );
  }

  // Persist verified phone on central UserProfile (never stores OTP).
  await executeAdminGraphql(
    `mutation UpdateVerifiedUserPhone($id: UUID!, $phone: String!) {
      userProfile_update(id: $id, data: { phone: $phone })
    }`,
    { id: session.user.id, phone: verifiedPhone }
  ).catch(() => null);

  await executeAdminGraphql(
    `mutation LogPhoneVerified($actor: UUID!, $target: UUID!) {
      platformAuditLog_insert(data: {
        actorUserId: $actor,
        action: "USER_PHONE_VERIFIED",
        targetType: "USER",
        targetId: $target,
        summary: "Verified phone number via Firebase Phone Authentication"
      })
    }`,
    { actor: session.user.id, target: session.user.id }
  ).catch(() => null);

  return apiSuccess({
    phoneVerified: true,
    phoneNumber: verifiedPhone,
    role: session.role || null,
    message: "Phone number verified successfully.",
  });
}
