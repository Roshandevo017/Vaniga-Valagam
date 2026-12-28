import {
  AUTH_CONFIG,
  isValidEmail,
  isValidPhone,
  normalizeEmail,
  normalizePhone,
} from "@/lib/auth/config";
import { checkRateLimit, getClientIp, rateLimitExceededResponse } from "@/lib/auth/rateLimit";
import { apiError, createSessionResponse, isHttpsRequest } from "@/lib/auth/session";
import {
  checkLoginRateLimit,
  clearFailedLogins,
  findUserProfileByAuthUid,
  findUserProfileByEmail,
  findUserProfileByPhone,
  invalidateEmailVerificationCache,
  linkUserProfileAuthUid,
  recordFailedLogin,
  recordUserLastLogin,
  resolveAuthContextByUid,
} from "@/lib/auth/store";
import { getAdminAuth } from "@/lib/firebase/admin";
import { signInWithFirebasePassword } from "@/lib/firebase/authRest";
import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  const allowedKeys = new Set(["idToken", "identifier", "password"]);
  const unknownKeys = Object.keys(body || {}).filter((k) => !allowedKeys.has(k));
  if (unknownKeys.length > 0) {
    return apiError("VALIDATION_ERROR", "Unexpected fields in request body.", 422);
  }

  let verifiedUid = null;
  let rateKey = null;
  let accountRateKey = null;
  const clientIp = getClientIp(request);

  // Path A: Client authenticated directly with Firebase Auth SDK and sent idToken.
  if (body?.idToken) {
    const tokenRl = checkRateLimit(`auth:login:token:${clientIp}`, {
      maxRequests: 20,
      windowMs: 15 * 60_000,
    });
    if (!tokenRl.allowed) {
      return rateLimitExceededResponse(
        tokenRl.retryAfterSeconds,
        `Too many login attempts. Try again in ${tokenRl.retryAfterSeconds} seconds.`
      );
    }
    try {
      const decoded = await getAdminAuth().verifyIdToken(String(body.idToken), true);
      verifiedUid = decoded.uid;
    } catch (err) {
      const code = err?.code === "auth/user-disabled" ? "ACCOUNT_DISABLED" : "UNAUTHORIZED";
      const status = code === "ACCOUNT_DISABLED" ? 403 : 401;
      const message =
        code === "ACCOUNT_DISABLED"
          ? "This account is disabled or suspended."
          : "Invalid or expired Firebase authentication token.";
      return apiError(code, message, status);
    }
  } else {
    // Path B: Identifier (email or phone) + password verified via Firebase Auth.
    const rawIdentifier = String(body?.identifier || "").trim();
    const password = String(body?.password || "");

    if (!rawIdentifier || !password) {
      return apiError(
        "VALIDATION_ERROR",
        "Email or phone number and password are required.",
        422
      );
    }

    const isEmail = isValidEmail(normalizeEmail(rawIdentifier));
    const isPhone = isValidPhone(normalizePhone(rawIdentifier));
    const mode = AUTH_CONFIG.allowedLoginModes;

    if (mode === "email" && !isEmail) {
      return apiError("VALIDATION_ERROR", "Please enter a valid email address.", 422);
    }
    if (mode === "phone" && !isPhone) {
      return apiError("VALIDATION_ERROR", "Please enter a valid phone number.", 422);
    }
    if (mode === "both" && !isEmail && !isPhone) {
      return apiError(
        "VALIDATION_ERROR",
        "Enter a valid email address or phone number.",
        422
      );
    }

    rateKey = `${clientIp}:${rawIdentifier.toLowerCase()}`;
    accountRateKey = `acct:${rawIdentifier.toLowerCase()}`;
    const rateCheck = checkLoginRateLimit(rateKey);
    const acctCheck = checkLoginRateLimit(accountRateKey);

    if (!rateCheck.allowed || !acctCheck.allowed) {
      const waitSec = Math.max(
        rateCheck.retryAfterSeconds || 0,
        acctCheck.retryAfterSeconds || 0
      );
      return apiError(
        "RATE_LIMITED",
        `Too many failed login attempts. Try again in ${waitSec} seconds.`,
        429
      );
    }

    let targetEmail = isEmail ? normalizeEmail(rawIdentifier) : null;
    if (!targetEmail && isPhone) {
      const phoneProfile = await findUserProfileByPhone(rawIdentifier);
      targetEmail = phoneProfile?.email ? normalizeEmail(phoneProfile.email) : null;
    }

    if (!targetEmail) {
      recordFailedLogin(rateKey);
      recordFailedLogin(accountRateKey);
      return apiError("UNAUTHORIZED", "Invalid credentials.", 401);
    }

    const authResult = await signInWithFirebasePassword(targetEmail, password);
    if (!authResult.ok || !authResult.data?.idToken) {
      const fbMsg = authResult.data?.error?.message || "";
      if (fbMsg.includes("USER_DISABLED")) {
        return apiError(
          "ACCOUNT_DISABLED",
          "This account is disabled or suspended.",
          403
        );
      }
      recordFailedLogin(rateKey);
      recordFailedLogin(accountRateKey);
      return apiError("UNAUTHORIZED", "Invalid credentials.", 401);
    }

    try {
      const decoded = await getAdminAuth().verifyIdToken(authResult.data.idToken, true);
      verifiedUid = decoded.uid;
    } catch {
      return apiError("UNAUTHORIZED", "Authentication verification failed.", 401);
    }
  }

  // Resolve Firebase user and verify email status via Firebase Admin SDK.
  let fbUser = null;
  try {
    fbUser = await getAdminAuth().getUser(verifiedUid);
  } catch (err) {
    if (err?.code === "auth/user-not-found") {
      return apiError("UNAUTHORIZED", "Authentication user not found.", 401);
    }
    return apiError("AUTH_SERVICE_ERROR", "Unable to verify Firebase user.", 503);
  }

  if (fbUser.disabled) {
    return apiError("ACCOUNT_DISABLED", "This account is disabled or suspended.", 403);
  }

  // Safe account linking for verified Google / Firebase provider sign-in:
  // Only links to an existing UserProfile that already belongs to a business or Super Admin.
  // Never creates a Business Owner or BusinessMembership automatically.
  let profileByUid = await findUserProfileByAuthUid(verifiedUid);
  if (!profileByUid && fbUser.email && fbUser.emailVerified) {
    const profileByEmail = await findUserProfileByEmail(fbUser.email);
    if (profileByEmail) {
      await linkUserProfileAuthUid(
        profileByEmail.id,
        verifiedUid,
        profileByEmail.fullName || fbUser.displayName || fbUser.email.split("@")[0]
      );
      await executeAdminGraphql(
        `mutation LogBusinessGoogleLink($actor: UUID!, $target: UUID!) {
          platformAuditLog_insert(data: {
            actorUserId: $actor,
            action: "USER_GOOGLE_LINKED",
            targetType: "USER",
            targetId: $target,
            summary: "Linked verified Google account to existing business user profile"
          })
        }`,
        { actor: profileByEmail.id, target: profileByEmail.id }
      ).catch(() => null);
      profileByUid = profileByEmail;
    }
  }

  invalidateEmailVerificationCache(verifiedUid);

  // Resolve UserProfile, BusinessMembership, Role & Branch context from PostgreSQL.
  const context = await resolveAuthContextByUid(verifiedUid);
  if (!context.ok) {
    return apiError(
      context.code,
      context.message,
      context.status,
      context.code === "EMAIL_NOT_VERIFIED"
        ? { requiresEmailVerification: true, email: fbUser.email }
        : undefined
    );
  }

  if (rateKey) clearFailedLogins(rateKey);
  if (accountRateKey) clearFailedLogins(accountRateKey);
  await recordUserLastLogin(context.user.id);

  return createSessionResponse(context, null, isHttpsRequest(request));
}
