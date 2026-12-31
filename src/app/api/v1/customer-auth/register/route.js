import crypto from "node:crypto";
import { isValidEmail, isValidPhone, normalizeEmail } from "@/lib/auth/config";
import { signSessionToken, verifySessionToken } from "@/lib/auth/crypto";
import { normalizePhoneToE164 } from "@/lib/phone";
import {
  DISPOSABLE_EMAIL_ERROR_MESSAGE,
  isDisposableEmail,
} from "@/lib/auth/disposableEmail";
import { apiError, apiSuccess } from "@/lib/auth/session";
import { checkRateLimit, getClientIp, rateLimitExceededResponse } from "@/lib/auth/rateLimit";
import { getAdminAuth } from "@/lib/firebase/admin";
import { signInWithFirebasePassword } from "@/lib/firebase/authRest";
import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";
import { findUserProfileByAuthUid, invalidateEmailVerificationCache } from "@/lib/auth/store";
import {
  associateCustomerWithStorefrontSlug,
  dispatchFirebaseVerificationEmail,
  resolveSafeCustomerRedirect,
} from "@/lib/auth/verification";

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
  const rawPhone = body?.phone ? String(body.phone).trim() : "";
  const phone = rawPhone ? normalizePhoneToE164(rawPhone) || "" : "";
  const pendingRegistrationToken = String(body?.pendingRegistrationToken || "").trim();
  const password = String(body?.password || "");
  const confirmPassword = String(body?.confirmPassword ?? password);
  const acceptTerms = body?.acceptTerms !== false;
  const businessSlug = String(body?.businessSlug || "").trim().toLowerCase();
  const branchId = body?.branchId ? String(body.branchId).trim() : null;
  const nextPath = resolveSafeCustomerRedirect(body?.next, businessSlug);

  if (!fullName || fullName.length < 2 || fullName.length > 120) {
    return apiError("VALIDATION_ERROR", "Full name must be 2–120 characters.", 422);
  }
  if (!isValidEmail(email)) {
    return apiError("VALIDATION_ERROR", "Please enter a valid email address.", 422);
  }
  if (isDisposableEmail(email)) {
    return apiError("DISPOSABLE_EMAIL_NOT_ALLOWED", DISPOSABLE_EMAIL_ERROR_MESSAGE, 422);
  }
  if (phone && !isValidPhone(phone)) {
    return apiError("VALIDATION_ERROR", "Please enter a valid mobile number.", 422);
  }
  const hasMinLen = password.length >= 8 && password.length <= 128;
  const hasLetter = /[A-Za-z]/.test(password);
  const hasNumber = /\d/.test(password);
  if (!hasMinLen || !hasLetter || !hasNumber) {
    return apiError(
      "VALIDATION_ERROR",
      "Password must be 8–128 characters and include both letters and numbers.",
      422
    );
  }
  if (password !== confirmPassword) {
    return apiError("VALIDATION_ERROR", "Passwords do not match.", 422);
  }
  if (!acceptTerms) {
    return apiError("VALIDATION_ERROR", "Please accept the Terms and Privacy Policy.", 422);
  }

  const adminAuth = getAdminAuth();
  let firebaseUser = null;
  let isPendingRecovery = false;
  let existingProfileForRecovery = null;

  // Pending registration recovery: reuse existing unverified Firebase UID and UserProfile
  // when a customer navigates Back to correct their email address.
  if (pendingRegistrationToken) {
    const tokenPayload = verifySessionToken(pendingRegistrationToken);
    if (
      !tokenPayload ||
      tokenPayload.purpose !== "CUSTOMER_PENDING_REGISTRATION" ||
      !tokenPayload.authUid
    ) {
      return apiError(
        "INVALID_PENDING_TOKEN",
        "Your pending registration session expired. Please start registration again.",
        401
      );
    }

    const pendingFbUser = await adminAuth.getUser(tokenPayload.authUid).catch(() => null);
    if (!pendingFbUser) {
      return apiError("NOT_FOUND", "Pending registration account not found.", 404);
    }
    if (pendingFbUser.emailVerified) {
      return apiError(
        "ALREADY_VERIFIED",
        "Your email is already verified. Please sign in instead.",
        409
      );
    }

    const emailOwner = await adminAuth.getUserByEmail(email).catch(() => null);
    if (emailOwner && emailOwner.uid !== pendingFbUser.uid) {
      return apiError(
        "EMAIL_EXISTS",
        "An account with this email already exists. Please sign in instead.",
        409
      );
    }

    existingProfileForRecovery = await findUserProfileByAuthUid(pendingFbUser.uid);
    if (phone) {
      const phoneLookup = await executeAdminGraphql(
        `query CheckPhoneOwner($phone: String!) {
          userProfiles(where: { phone: { eq: $phone } }, limit: 1) { id authUid }
        }`,
        { phone }
      ).catch(() => null);
      const phoneOwner = phoneLookup?.userProfiles?.[0];
      if (phoneOwner && phoneOwner.authUid !== pendingFbUser.uid) {
        return apiError(
          "PHONE_EXISTS",
          "This phone number is already registered to another account. Please sign in instead.",
          409
        );
      }
    }

    firebaseUser = await adminAuth.updateUser(pendingFbUser.uid, {
      email,
      displayName: fullName,
      password,
      emailVerified: false,
    });
    isPendingRecovery = true;
  } else {
    // Pre-check phone uniqueness BEFORE creating a Firebase Auth user
    // to prevent orphaned accounts and user_profiles_phone_uidx violations.
    if (phone) {
      const phoneLookup = await executeAdminGraphql(
        `query CheckPhoneBeforeRegister($phone: String!) {
          userProfiles(where: { phone: { eq: $phone } }, limit: 1) { id authUid }
        }`,
        { phone }
      ).catch(() => null);
      if (phoneLookup?.userProfiles?.[0]) {
        return apiError(
          "PHONE_EXISTS",
          "An account with this phone number already exists. Please sign in instead.",
          409
        );
      }
    }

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
  }

  const userId = crypto.randomUUID();
  try {
    const existingProfile =
      existingProfileForRecovery || (await findUserProfileByAuthUid(firebaseUser.uid));
    const resolvedUserId = existingProfile?.id || userId;
    if (existingProfile) {
      await executeAdminGraphql(
        `mutation UpdatePendingCustomerProfile(
          $id: UUID!,
          $email: String!,
          $phone: String,
          $fullName: String!
        ) {
          userProfile_update(id: $id, data: {
            email: $email,
            phone: $phone,
            fullName: $fullName
          })
        }`,
        {
          id: resolvedUserId,
          email,
          phone: phone || null,
          fullName,
        }
      );
    } else {
      await executeAdminGraphql(
        `mutation InsertCustomerUserProfile(
          $id: UUID!,
          $authUid: String!,
          $email: String!,
          $phone: String,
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
          phone: phone || null,
          fullName,
        }
      );
    }

    const storeAssoc = businessSlug
      ? await associateCustomerWithStorefrontSlug({
          userId: resolvedUserId,
          authUid: firebaseUser.uid,
          businessSlug,
          branchId,
          fullName,
          email,
          phone,
        })
      : null;

    invalidateEmailVerificationCache(firebaseUser.uid);

    const signIn = await signInWithFirebasePassword(email, password).catch(() => null);
    const idToken = signIn?.ok ? signIn.data?.idToken || null : null;
    const appUrl = String(process.env.NEXT_PUBLIC_APP_URL || "http://localhost:8080").replace(/\/+$/, "");
    const continueParams = new URLSearchParams();
    if (businessSlug) continueParams.set("shop", businessSlug);
    if (nextPath && nextPath.startsWith("/")) continueParams.set("next", nextPath);
    const continueQuery = continueParams.toString();

    const verifyDispatch = await dispatchFirebaseVerificationEmail({
      email,
      idToken,
      fullName,
      storeName: storeAssoc?.storeName || "Vaniga Valagam",
      continueUrl: `${appUrl}/customer/login${continueQuery ? `?${continueQuery}` : ""}`,
      forceSend: true,
    });

    const nowSec = Math.floor(Date.now() / 1000);
    const recoveryToken = signSessionToken({
      purpose: "CUSTOMER_PENDING_REGISTRATION",
      authUid: firebaseUser.uid,
      iat: nowSec,
      exp: nowSec + 3600,
    });

    // Security rule: never issue vv_customer_session before Firebase email verification completes.
    return apiSuccess(
      {
        requiresEmailVerification: true,
        verificationEmailSent: verifyDispatch.sent,
        pendingRegistrationToken: recoveryToken,
        email,
        businessSlug: businessSlug || null,
        redirectTo: nextPath,
        user: {
          id: resolvedUserId,
          authUid: firebaseUser.uid,
          fullName,
          email,
          phone: phone || "",
          emailVerified: false,
          role: "CUSTOMER",
          permissions: [],
        },
      },
      isPendingRecovery ? 200 : 201
    );
  } catch (err) {
    console.error("Customer registration DB error:", err?.message);
    if (!isPendingRecovery && firebaseUser?.uid) {
      await adminAuth.deleteUser(firebaseUser.uid).catch(() => null);
    }
    if (String(err?.message || "").includes("user_profiles_phone_uidx")) {
      return apiError(
        "PHONE_EXISTS",
        "An account with this phone number already exists. Please sign in instead.",
        409
      );
    }
    return apiError("REGISTRATION_FAILED", "Unable to complete registration. Please try again.", 500);
  }
}
