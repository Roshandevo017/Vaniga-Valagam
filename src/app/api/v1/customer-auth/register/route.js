import crypto from "node:crypto";
import { isValidEmail, isValidPhone, normalizeEmail, normalizePhone, AUTH_CONFIG } from "@/lib/auth/config";
import { attachCustomerSessionCookie, apiError, apiSuccess, isHttpsRequest } from "@/lib/auth/session";
import { signSessionToken } from "@/lib/auth/crypto";
import { checkRateLimit, getClientIp, rateLimitExceededResponse } from "@/lib/auth/rateLimit";
import { getAdminAuth } from "@/lib/firebase/admin";
import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";
import { findUserProfileByAuthUid } from "@/lib/auth/store";

export async function POST(request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`customer-auth:register:${ip}`, { maxRequests: 8, windowMs: 15 * 60_000 });
  if (!rl.allowed) return rateLimitExceededResponse(rl.retryAfterSeconds);

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  const fullName = String(body?.fullName || "").trim();
  const email = normalizeEmail(String(body?.email || ""));
  const phone = body?.phone ? normalizePhone(String(body.phone)) : "";
  const password = String(body?.password || "");
  const confirmPassword = String(body?.confirmPassword ?? password);
  const acceptTerms = body?.acceptTerms !== false;

  if (!fullName || fullName.length < 2 || fullName.length > 120) {
    return apiError("VALIDATION_ERROR", "Full name must be 2–120 characters.", 422);
  }
  if (!isValidEmail(email)) {
    return apiError("VALIDATION_ERROR", "Please enter a valid email address.", 422);
  }
  if (phone && !isValidPhone(phone)) {
    return apiError("VALIDATION_ERROR", "Please enter a valid mobile number.", 422);
  }
  if (password.length < 6 || password.length > 128) {
    return apiError("VALIDATION_ERROR", "Password must be at least 6 characters.", 422);
  }
  if (password !== confirmPassword) {
    return apiError("VALIDATION_ERROR", "Passwords do not match.", 422);
  }
  if (!acceptTerms) {
    return apiError("VALIDATION_ERROR", "Please accept the Terms and Privacy Policy.", 422);
  }

  const adminAuth = getAdminAuth();
  let firebaseUser = null;
  try {
    const existing = await adminAuth.getUserByEmail(email).catch(() => null);
    if (existing) {
      return apiError(
        "EMAIL_EXISTS",
        "An account with this email already exists. Please sign in instead.",
        409
      );
    }

    firebaseUser = await adminAuth.createUser({
      email,
      password,
      displayName: fullName,
      emailVerified: false,
      disabled: false,
    });
  } catch (err) {
    if (err?.code === "auth/email-already-exists") {
      return apiError(
        "EMAIL_EXISTS",
        "An account with this email already exists. Please sign in instead.",
        409
      );
    }
    console.error("Customer Firebase Auth createUser error:", err?.code || err?.message);
    return apiError("REGISTRATION_FAILED", "Unable to create account. Please try again.", 500);
  }

  const userId = crypto.randomUUID();
  try {
    const existingProfile = await findUserProfileByAuthUid(firebaseUser.uid);
    const resolvedUserId = existingProfile?.id || userId;
    if (!existingProfile) {
      await executeAdminGraphql(
        `mutation InsertCustomerUserProfile(
          $id: UUID!,
          $authUid: String!,
          $email: String!,
          $phone: String!,
          $fullName: String!
        ) {
          userProfile_insert(data: {
            id: $id,
            authUid: $authUid,
            email: $email,
            phone: $phone,
            fullName: $fullName,
            isSuperAdmin: false,
            isPlatformAdmin: false,
            isActive: true
          })
        }`,
        {
          id: resolvedUserId,
          authUid: firebaseUser.uid,
          email,
          phone: phone || "",
          fullName,
        }
      );
    }

    const nowSec = Math.floor(Date.now() / 1000);
    const payload = {
      jti: crypto.randomUUID(),
      sub: resolvedUserId,
      authUid: firebaseUser.uid,
      businessId: null,
      activeBranchId: null,
      role: "CUSTOMER",
      sessionType: "CUSTOMER",
      permissions: [],
      iat: nowSec,
      exp: nowSec + AUTH_CONFIG.sessionTtlSeconds,
    };

    const token = signSessionToken(payload);
    const response = apiSuccess(
      {
        redirectTo: "/customer/account",
        expiresAt: new Date(payload.exp * 1000).toISOString(),
        user: {
          id: resolvedUserId,
          authUid: firebaseUser.uid,
          fullName,
          email,
          phone: phone || "",
          role: "CUSTOMER",
          permissions: [],
        },
      },
      201
    );
    return attachCustomerSessionCookie(response, token, isHttpsRequest(request));
  } catch (err) {
    console.error("Customer registration DB error:", err?.message);
    await adminAuth.deleteUser(firebaseUser.uid).catch(() => null);
    return apiError("REGISTRATION_FAILED", "Unable to complete registration. Please try again.", 500);
  }
}
