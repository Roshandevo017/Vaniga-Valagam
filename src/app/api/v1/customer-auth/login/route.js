import crypto from "node:crypto";
import { AUTH_CONFIG, isValidEmail, normalizeEmail } from "@/lib/auth/config";
import { attachCustomerSessionCookie, apiError, apiSuccess, isHttpsRequest } from "@/lib/auth/session";
import { signSessionToken } from "@/lib/auth/crypto";
import {
  checkLoginRateLimit,
  clearFailedLogins,
  findUserProfileByAuthUid,
  recordFailedLogin,
} from "@/lib/auth/store";
import { signInWithFirebasePassword } from "@/lib/firebase/authRest";
import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  const email = normalizeEmail(String(body?.email || ""));
  const password = String(body?.password || "");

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
  const displayName = fbResult.data.displayName || email.split("@")[0];
  let profile = await findUserProfileByAuthUid(authUid);

  if (!profile) {
    const newId = crypto.randomUUID();
    await executeAdminGraphql(
      `mutation AutoProvisionCustomerProfile(
        $id: UUID!,
        $authUid: String!,
        $email: String!,
        $fullName: String!
      ) {
        userProfile_insert(data: {
          id: $id,
          authUid: $authUid,
          email: $email,
          phone: "",
          fullName: $fullName,
          isSuperAdmin: false,
          isPlatformAdmin: false,
          isActive: true
        })
      }`,
      {
        id: newId,
        authUid,
        email,
        fullName: displayName,
      }
    );
    profile = {
      id: newId,
      authUid,
      email,
      phone: "",
      fullName: displayName,
      isActive: true,
    };
  }

  if (!profile.isActive) {
    return apiError("ACCOUNT_DISABLED", "This account is disabled or suspended.", 403);
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const payload = {
    jti: crypto.randomUUID(),
    sub: profile.id,
    authUid: profile.authUid,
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
        id: profile.id,
        authUid: profile.authUid,
        fullName: profile.fullName,
        email: profile.email,
        phone: profile.phone || "",
        role: "CUSTOMER",
        permissions: [],
      },
    },
    200
  );

  return attachCustomerSessionCookie(response, token, isHttpsRequest(request));
}
