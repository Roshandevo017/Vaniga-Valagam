import { isValidEmail, normalizeEmail } from "@/lib/auth/config";
import { apiError } from "@/lib/auth/session";
import {
  checkLoginRateLimit,
  clearFailedLogins,
  recordFailedLogin,
} from "@/lib/auth/store";
import { getAdminAuth } from "@/lib/firebase/admin";
import { signInWithFirebasePassword } from "@/lib/firebase/authRest";
import {
  associateCustomerWithStorefrontSlug,
  createCustomerSessionResponse,
  resolveOrCreateCentralCustomerProfile,
  resolveSafeCustomerRedirect,
} from "@/lib/auth/verification";

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  const email = normalizeEmail(String(body?.email || ""));
  const password = String(body?.password || "");
  const businessSlug = String(body?.businessSlug || "").trim().toLowerCase();
  const branchId = body?.branchId ? String(body.branchId).trim() : null;
  const redirectTo = resolveSafeCustomerRedirect(body?.next, businessSlug);

  if (!isValidEmail(email) || !password) {
    return apiError("VALIDATION_ERROR", "Valid email address and password are required.", 422);
  }

  const clientIp =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const rateKey = `cust:${clientIp}:${email}`;
  const rateCheck = checkLoginRateLimit(rateKey);
  if (!rateCheck.allowed) {
    return apiError(
      "RATE_LIMITED",
      `Too many failed login attempts. Try again in ${rateCheck.retryAfterSeconds} seconds.`,
      429
    );
  }

  const fbResult = await signInWithFirebasePassword(email, password);
  if (!fbResult.ok || !fbResult.data?.localId) {
    const fbErrMsg = String(fbResult.data?.error?.message || "");
    const isDisabled = fbErrMsg.includes("USER_DISABLED");
    if (!isDisabled) {
      recordFailedLogin(rateKey);
    }
    const status = isDisabled ? 403 : 401;
    const message = isDisabled
      ? "This account is disabled or suspended."
      : "Invalid email or password.";
    return apiError(isDisabled ? "ACCOUNT_DISABLED" : "INVALID_CREDENTIALS", message, status);
  }

  clearFailedLogins(rateKey);
  const authUid = fbResult.data.localId;
  const adminAuth = getAdminAuth();
  const fbUser = await adminAuth.getUser(authUid).catch(() => null);
  if (!fbUser) {
    return apiError("INVALID_CREDENTIALS", "Invalid email or password.", 401);
  }
  if (fbUser.disabled) {
    return apiError("ACCOUNT_DISABLED", "This account is disabled or suspended.", 403);
  }
  if (fbUser.email && !fbUser.emailVerified) {
    return apiError(
      "EMAIL_NOT_VERIFIED",
      "Please verify your email address before signing in.",
      403,
      {
        requiresEmailVerification: true,
        email: fbUser.email,
      }
    );
  }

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
}
