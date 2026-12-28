import crypto from "node:crypto";
import { AUTH_CONFIG } from "@/lib/auth/config";
import { signSessionToken } from "@/lib/auth/crypto";
import { apiSuccess, attachCustomerSessionCookie, isHttpsRequest } from "@/lib/auth/session";
import { getAdminAuth } from "@/lib/firebase/admin";
import { sendFirebaseEmailVerification } from "@/lib/firebase/authRest";
import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";
import { getEmailConfig } from "@/lib/email/config";
import { sendTransactionalEmail } from "@/lib/email/service";
import { ensureStoreCustomerAssociation, sanitizeCustomerPhone } from "@/lib/shop/customer-identity";
import { getPublicShopBySlug } from "@/lib/shop/public-service";
import {
  findUserProfileByAuthUid,
  findUserProfileByEmail,
  invalidateEmailVerificationCache,
  linkUserProfileAuthUid,
  recordUserLastLogin,
  registerActiveSession,
} from "@/lib/auth/store";

export async function dispatchFirebaseVerificationEmail({
  email,
  idToken = null,
  fullName = "",
  storeName = "Vaniga Valagam",
  continueUrl = null,
  forceSend = false,
}) {
  const adminAuth = getAdminAuth();
  let firebaseOobSent = false;
  let verificationLink = null;

  if (idToken) {
    const restRes = await sendFirebaseEmailVerification(idToken).catch(() => null);
    if (restRes?.ok) {
      firebaseOobSent = true;
    }
  }

  try {
    const actionCodeSettings = continueUrl
      ? { url: continueUrl, handleCodeInApp: false }
      : undefined;
    verificationLink = actionCodeSettings
      ? await adminAuth.generateEmailVerificationLink(email, actionCodeSettings)
      : await adminAuth.generateEmailVerificationLink(email);
  } catch {
    verificationLink = null;
  }

  let transactionalSent = false;
  if (verificationLink && getEmailConfig().configured) {
    const bucket = forceSend ? Date.now() : Math.floor(Date.now() / 60_000);
    const emailRes = await sendTransactionalEmail({
      toEmail: email,
      toName: fullName,
      template: "email_verification",
      variables: {
        fullName: fullName || email.split("@")[0],
        storeName,
        verificationLink,
      },
      dedupeKey: `verify:${email.toLowerCase()}:${bucket}`,
      skipAudit: true,
    }).catch(() => null);
    transactionalSent = Boolean(emailRes?.ok);
  }

  return {
    sent: firebaseOobSent || Boolean(verificationLink),
    firebaseOobSent,
    transactionalSent,
    linkGenerated: Boolean(verificationLink),
  };
}

/**
 * Resolves or provisions a single centralized UserProfile for a Firebase-authenticated
 * customer without ever creating duplicate UserProfile records or granting admin privileges.
 */
export async function resolveOrCreateCentralCustomerProfile(fbUser) {
  const authUid = fbUser.uid;
  const email = fbUser.email ? String(fbUser.email).trim().toLowerCase() : null;
  const phone = fbUser.phoneNumber ? String(fbUser.phoneNumber).trim() : null;
  const fullName =
    String(fbUser.displayName || "").trim().slice(0, 120) ||
    (email ? email.split("@")[0] : "Customer");

  let profile = await findUserProfileByAuthUid(authUid);

  if (!profile && email && fbUser.emailVerified) {
    const byEmail = await findUserProfileByEmail(email);
    if (byEmail) {
      if (byEmail.authUid !== authUid) {
        await linkUserProfileAuthUid(byEmail.id, authUid, byEmail.fullName || fullName);
        await executeAdminGraphql(
          `mutation LogCustomerGoogleLink($actor: UUID!, $target: UUID!) {
            platformAuditLog_insert(data: {
              actorUserId: $actor,
              action: "USER_PROVIDER_LINKED",
              targetType: "USER",
              targetId: $target,
              summary: "Linked verified Firebase provider to existing centralized user profile"
            })
          }`,
          { actor: byEmail.id, target: byEmail.id }
        ).catch(() => null);
      }
      profile = { ...byEmail, authUid };
    }
  }

  if (!profile) {
    const newId = crypto.randomUUID();
    await executeAdminGraphql(
      `mutation InsertCentralCustomerProfile(
        $id: UUID!,
        $authUid: String!,
        $email: String,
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
        id: newId,
        authUid,
        email,
        phone: phone || null,
        fullName,
      }
    );
    profile = {
      id: newId,
      authUid,
      email,
      phone: phone || null,
      fullName,
      isSuperAdmin: false,
      isPlatformAdmin: false,
      isActive: true,
    };
  }

  invalidateEmailVerificationCache(authUid);
  await recordUserLastLogin(profile.id);
  return profile;
}

export function resolveSafeCustomerRedirect(requestedNext, businessSlug = "") {
  const nextVal = String(requestedNext || "").trim();
  if (nextVal.startsWith("/") && !nextVal.startsWith("//") && !nextVal.startsWith("/\\")) {
    return nextVal;
  }
  const cleanSlug = String(businessSlug || "").trim();
  return cleanSlug ? `/shop/${encodeURIComponent(cleanSlug)}` : "/customer/account";
}

export async function associateCustomerWithStorefrontSlug({
  userId,
  authUid,
  businessSlug,
  branchId = null,
  fullName = "",
  email = "",
  phone = "",
}) {
  const cleanSlug = String(businessSlug || "").trim().toLowerCase();
  if (!cleanSlug) return null;
  const shopRes = await getPublicShopBySlug(cleanSlug).catch(() => null);
  const businessId = shopRes?.ok ? shopRes.data?.shop?.businessId : null;
  if (!businessId) return null;
  const customer = await ensureStoreCustomerAssociation({
    userId,
    authUid,
    businessId,
    branchId: branchId || null,
    fullName,
    email,
    phone,
  }).catch(() => null);
  return {
    businessId,
    storeName: shopRes.data?.shop?.businessName || shopRes.data?.shop?.name || "Vaniga Valagam",
    customer,
  };
}

export async function createCustomerSessionResponse({
  profile,
  fbUser = null,
  redirectTo = "/customer/account",
  request,
  status = 200,
  extraData = {},
}) {
  const nowMs = Date.now();
  const nowSec = Math.floor(nowMs / 1000);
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
    iatMs: nowMs,
    exp: nowSec + AUTH_CONFIG.sessionTtlSeconds,
  };

  await registerActiveSession({
    jti: payload.jti,
    userId: profile.id,
    businessId: null,
    businessName: null,
    roleCode: "CUSTOMER",
    userAgent: request?.headers?.get?.("user-agent") || null,
  });

  const token = signSessionToken(payload);
  const emailVerified = fbUser ? Boolean(fbUser.emailVerified) : true;
  const response = apiSuccess(
    {
      redirectTo,
      expiresAt: new Date(payload.exp * 1000).toISOString(),
      emailVerified,
      user: {
        id: profile.id,
        authUid: profile.authUid,
        fullName: profile.fullName,
        email: profile.email,
        phone: sanitizeCustomerPhone(profile.phone),
        emailVerified,
        role: "CUSTOMER",
        permissions: [],
      },
      ...extraData,
    },
    status
  );

  return attachCustomerSessionCookie(response, token, isHttpsRequest(request));
}
