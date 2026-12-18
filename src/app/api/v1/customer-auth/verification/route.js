import { isValidEmail, normalizeEmail } from "@/lib/auth/config";
import { checkRateLimit, getClientIp, rateLimitExceededResponse } from "@/lib/auth/rateLimit";
import { apiError, apiSuccess } from "@/lib/auth/session";
import { invalidateEmailVerificationCache } from "@/lib/auth/store";
import {
  associateCustomerWithStorefrontSlug,
  createCustomerSessionResponse,
  dispatchFirebaseVerificationEmail,
  resolveOrCreateCentralCustomerProfile,
  resolveSafeCustomerRedirect,
} from "@/lib/auth/verification";
import { getAdminAuth } from "@/lib/firebase/admin";
import { signInWithFirebasePassword } from "@/lib/firebase/authRest";

export async function POST(request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`customer-auth:verify:${ip}`, { maxRequests: 12, windowMs: 15 * 60_000 });
  if (!rl.allowed) return rateLimitExceededResponse(rl.retryAfterSeconds);

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  const action = String(body?.action || "refresh").trim().toLowerCase();
  if (action !== "resend" && action !== "refresh") {
    return apiError("VALIDATION_ERROR", "Action must be resend or refresh.", 422);
  }

  const adminAuth = getAdminAuth();
  let uid = null;
  let idToken = body?.idToken ? String(body.idToken).trim() : null;
  let email = body?.email ? normalizeEmail(body.email) : "";
  const password = body?.password ? String(body.password) : "";
  const businessSlug = String(body?.businessSlug || "").trim().toLowerCase();
  const branchId = body?.branchId ? String(body.branchId).trim() : null;
  const redirectTo = resolveSafeCustomerRedirect(body?.next, businessSlug);

  if (idToken) {
    try {
      const decoded = await adminAuth.verifyIdToken(idToken, true);
      uid = decoded.uid;
      email = email || normalizeEmail(decoded.email || "");
    } catch {
      return apiError("UNAUTHORIZED", "Invalid or expired verification token.", 401);
    }
  } else if (email && isValidEmail(email) && password) {
    const signIn = await signInWithFirebasePassword(email, password);
    if (!signIn.ok || !signIn.data?.idToken) {
      return apiError("UNAUTHORIZED", "Invalid email or password.", 401);
    }
    idToken = signIn.data.idToken;
    uid = signIn.data.localId;
  } else if (action === "resend" && email && isValidEmail(email)) {
    const fbByEmail = await adminAuth.getUserByEmail(email).catch(() => null);
    if (!fbByEmail) {
      return apiSuccess({
        sent: true,
        message: "If an account exists for that email, a verification link has been sent.",
      });
    }
    uid = fbByEmail.uid;
  } else {
    return apiError(
      "VALIDATION_ERROR",
      "Provide your email and password or Firebase token to verify.",
      422
    );
  }

  const fbUser = await adminAuth.getUser(uid).catch(() => null);
  if (!fbUser) {
    return apiError("NOT_FOUND", "Account not found.", 404);
  }
  if (fbUser.disabled) {
    return apiError("ACCOUNT_DISABLED", "This account is disabled or suspended.", 403);
  }

  if (action === "resend") {
    if (fbUser.emailVerified) {
      return apiSuccess({
        verified: true,
        sent: false,
        message: "Your email is already verified. You can sign in now.",
      });
    }

    const appUrl = String(process.env.NEXT_PUBLIC_APP_URL || "http://localhost:8080").replace(/\/+$/, "");
    const continueParams = new URLSearchParams();
    if (businessSlug) continueParams.set("shop", businessSlug);
    if (redirectTo && redirectTo.startsWith("/")) continueParams.set("next", redirectTo);
    const continueQuery = continueParams.toString();

    const sendRes = await dispatchFirebaseVerificationEmail({
      email: fbUser.email,
      idToken,
      fullName: fbUser.displayName || "",
      continueUrl: `${appUrl}/customer/login${continueQuery ? `?${continueQuery}` : ""}`,
      forceSend: true,
    });

    return apiSuccess({
      verified: false,
      sent: sendRes.sent,
      message: sendRes.sent
        ? `Verification email sent to ${fbUser.email}. Check your inbox and spam folder.`
        : "Unable to send verification email right now. Please try again shortly.",
    });
  }

  invalidateEmailVerificationCache(uid);
  if (!fbUser.emailVerified) {
    return apiSuccess({
      verified: false,
      email: fbUser.email,
      message: "Email is not verified yet. Please click the verification link in your inbox, then refresh again.",
    });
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
    extraData: { verified: true },
  });
}
