import { checkRateLimit, getClientIp, rateLimitExceededResponse } from "@/lib/auth/rateLimit";
import { apiError } from "@/lib/auth/session";
import {
  associateCustomerWithStorefrontSlug,
  createCustomerSessionResponse,
  resolveOrCreateCentralCustomerProfile,
  resolveSafeCustomerRedirect,
} from "@/lib/auth/verification";
import { getAdminAuth } from "@/lib/firebase/admin";

export async function POST(request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`customer-auth:google:${ip}`, { maxRequests: 20, windowMs: 15 * 60_000 });
  if (!rl.allowed) return rateLimitExceededResponse(rl.retryAfterSeconds);

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  const idToken = body?.idToken ? String(body.idToken).trim() : "";
  const businessSlug = String(body?.businessSlug || "").trim().toLowerCase();
  const branchId = body?.branchId ? String(body.branchId).trim() : null;
  const redirectTo = resolveSafeCustomerRedirect(body?.next, businessSlug);

  if (!idToken) {
    return apiError("VALIDATION_ERROR", "Google ID token is required.", 422);
  }

  const adminAuth = getAdminAuth();
  let decoded;
  try {
    decoded = await adminAuth.verifyIdToken(idToken, true);
  } catch {
    return apiError("UNAUTHORIZED", "Invalid or expired Google sign-in token.", 401);
  }

  const fbUser = await adminAuth.getUser(decoded.uid).catch(() => null);
  if (!fbUser) {
    return apiError("UNAUTHORIZED", "Unable to verify Firebase account.", 401);
  }
  if (fbUser.disabled) {
    return apiError("ACCOUNT_DISABLED", "This account is disabled or suspended.", 403);
  }
  if (fbUser.email && !fbUser.emailVerified) {
    return apiError(
      "EMAIL_NOT_VERIFIED",
      "Your Google account email must be verified before signing in.",
      403,
      { requiresEmailVerification: true, email: fbUser.email }
    );
  }

  try {
    const profile = await resolveOrCreateCentralCustomerProfile(fbUser);
    if (!profile.isActive) {
      return apiError("ACCOUNT_DISABLED", "This account is disabled or suspended.", 403);
    }

    if (businessSlug) {
      await associateCustomerWithStorefrontSlug({
        userId: profile.id,
        authUid: profile.authUid,
        businessSlug,
        branchId,
        fullName: profile.fullName,
        email: profile.email,
        phone: profile.phone,
      });
    }

    return createCustomerSessionResponse({
      profile,
      fbUser,
      redirectTo,
      request,
    });
  } catch (err) {
    console.error("Customer Google sign-in error:", err?.message || err);
    return apiError("GOOGLE_SIGNIN_FAILED", "Unable to complete Google sign-in.", 500);
  }
}
