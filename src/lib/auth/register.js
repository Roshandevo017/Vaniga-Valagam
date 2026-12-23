import crypto from "node:crypto";
import {
  isValidEmail,
  isValidPhone,
  normalizeEmail,
  normalizePhone,
} from "./config";
import {
  DISPOSABLE_EMAIL_ERROR_MESSAGE,
  isDisposableEmail,
} from "./disposableEmail";
import { resolveAuthContextByUid } from "./store";
import { getAdminAuth } from "@/lib/firebase/admin";
import { signInWithFirebasePassword } from "@/lib/firebase/authRest";
import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";
import { getEmailConfig } from "@/lib/email/config";
import { sendTransactionalEmail } from "@/lib/email/service";
import { dispatchFirebaseVerificationEmail } from "@/lib/auth/verification";

export const ALLOWED_BUSINESS_TYPES = [
  "Mobile & Electronics",
  "Pharmacy & Medical",
  "Grocery & Supermarket",
  "Fashion & Clothing",
  "Footwear",
  "Beauty & Cosmetics",
  "Beauty Parlour",
  "Beauty Parlours",
  "Furniture & Home Appliances",
  "Hardware & Electricals",
  "Jewellery",
  "General Retail",
  "Grocery Store",
  "Supermarket",
  "Clothing & Fashion",
  "Electronics Shop",
  "Mobile Shop",
  "Pharmacy",
  "General Retail Store",
  "Multi-Branch Business",
];

export const PLAN_QUOTAS = {
  FREE: { maxBranches: 1, maxUsers: 2, status: "ACTIVE" },
  BASIC: { maxBranches: 3, maxUsers: 10, status: "TRIAL" },
  PREMIUM: { maxBranches: 25, maxUsers: 100, status: "TRIAL" },
  GOLD: { maxBranches: 999999, maxUsers: 999999, status: "TRIAL" },
};

const M_REGISTER_OWNER = `
  mutation RegisterBusinessOwner(
    $businessId: UUID!
    $businessName: String!
    $businessSlug: String!
    $businessEmail: String!
    $businessPhone: String
    $businessType: String
    $currency: String!
    $taxIdentifier: String
    $branchId: UUID!
    $branchName: String!
    $branchCode: String!
    $addressLine1: String!
    $city: String!
    $state: String!
    $postalCode: String!
    $country: String!
    $timezone: String!
    $userId: UUID!
    $authUid: String!
    $ownerEmail: String!
    $ownerPhone: String
    $ownerFullName: String!
    $roleId: UUID!
    $membershipId: UUID!
    $planCode: String!
    $billingCycle: String!
    $subscriptionStatus: String!
    $maxBranches: Int!
    $maxUsers: Int!
    $startsAt: Timestamp
    $endsAt: Timestamp
    $trialEndsAt: Timestamp
  ) {
    business_insert(
      data: {
        id: $businessId
        name: $businessName
        slug: $businessSlug
        businessType: $businessType
        email: $businessEmail
        phone: $businessPhone
        addressLine1: $addressLine1
        city: $city
        state: $state
        postalCode: $postalCode
        country: $country
        timezone: $timezone
        currency: $currency
        taxIdentifier: $taxIdentifier
      }
    )
    branch_insert(
      data: {
        id: $branchId
        businessId: $businessId
        name: $branchName
        code: $branchCode
        phone: $businessPhone
        email: $businessEmail
        addressLine1: $addressLine1
        city: $city
        state: $state
        postalCode: $postalCode
        country: $country
        timezone: $timezone
      }
    )
    userProfile_insert(
      data: {
        id: $userId
        authUid: $authUid
        email: $ownerEmail
        phone: $ownerPhone
        fullName: $ownerFullName
        isSuperAdmin: false
        isPlatformAdmin: false
        isActive: true
      }
    )
    role_insert(
      data: {
        id: $roleId
        businessId: $businessId
        code: "BUSINESS_OWNER"
        name: "Business Owner"
        description: "Full tenant ownership across all branches"
        isSystem: false
      }
    )
    businessMembership_insert(
      data: {
        id: $membershipId
        businessId: $businessId
        userId: $userId
        branchId: $branchId
        status: "ACTIVE"
        isActive: true
      }
    )
    userRole_insert(
      data: {
        businessId: $businessId
        membershipId: $membershipId
        userId: $userId
        roleId: $roleId
        branchId: $branchId
      }
    )
    businessSubscription_insert(
      data: {
        businessId: $businessId
        planCode: $planCode
        billingCycle: $billingCycle
        status: $subscriptionStatus
        maxBranches: $maxBranches
        maxUsers: $maxUsers
        startsAt: $startsAt
        endsAt: $endsAt
        trialEndsAt: $trialEndsAt
      }
    )
  }
`;

const Q_CHECK_DUPLICATE = `
  query CheckRegistrationDuplicates($slug: String!, $email: String!, $phone: String) {
    businesses(where: { slug: { eq: $slug } }, limit: 1) {
      id
    }
    byEmail: userProfiles(where: { email: { eq: $email } }, limit: 1) {
      id
    }
    byPhone: userProfiles(where: { phone: { eq: $phone } }, limit: 1) {
      id
    }
  }
`;

function toSlug(name) {
  const base = String(name || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  const suffix = crypto.randomBytes(2).toString("hex");
  return `${base || "business"}-${suffix}`;
}

export function validateRegistrationPayload(body) {
  const allowed = new Set([
    "ownerFullName",
    "ownerEmail",
    "ownerPhone",
    "password",
    "businessName",
    "businessType",
    "businessEmail",
    "businessPhone",
    "currency",
    "taxIdentifier",
    "branchName",
    "branchCode",
    "addressLine1",
    "city",
    "state",
    "postalCode",
    "country",
    "timezone",
    "planCode",
    "billingCycle",
    "acceptedTerms",
  ]);

  const unknown = Object.keys(body || {}).filter((k) => !allowed.has(k));
  if (unknown.length > 0) {
    return { valid: false, message: "Unexpected fields in registration payload." };
  }

  const ownerFullName = String(body?.ownerFullName || "").trim();
  const ownerEmail = normalizeEmail(body?.ownerEmail);
  const ownerPhone = body?.ownerPhone ? normalizePhone(body.ownerPhone) : null;
  const password = String(body?.password || "");

  const businessName = String(body?.businessName || "").trim();
  const businessType = String(body?.businessType || "").trim();
  const businessEmail = normalizeEmail(body?.businessEmail || ownerEmail);
  const businessPhone = body?.businessPhone
    ? normalizePhone(body.businessPhone)
    : ownerPhone;
  const currency = String(body?.currency || "INR").trim().toUpperCase();
  const taxIdentifier = body?.taxIdentifier
    ? String(body.taxIdentifier).trim().slice(0, 50)
    : null;

  const branchName = String(body?.branchName || "Main Branch").trim();
  const branchCode = String(body?.branchCode || "MAIN-01")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, "");
  const addressLine1 = String(body?.addressLine1 || "").trim();
  const city = String(body?.city || "").trim();
  const state = String(body?.state || "").trim();
  const postalCode = String(body?.postalCode || "").trim();
  const country = String(body?.country || "IN").trim().toUpperCase();
  const timezone = String(body?.timezone || "Asia/Kolkata").trim();

  const planCode = String(body?.planCode || "FREE").trim().toUpperCase();
  const billingCycle = String(body?.billingCycle || "MONTHLY").trim().toUpperCase();
  const acceptedTerms = body?.acceptedTerms === true;

  if (ownerFullName.length < 2 || ownerFullName.length > 120) {
    return { valid: false, message: "Owner full name must be 2–120 characters." };
  }
  if (!isValidEmail(ownerEmail)) {
    return { valid: false, message: "Enter a valid owner email address." };
  }
  if (isDisposableEmail(ownerEmail)) {
    return { valid: false, message: DISPOSABLE_EMAIL_ERROR_MESSAGE };
  }
  if (ownerPhone && !isValidPhone(ownerPhone)) {
    return { valid: false, message: "Enter a valid E.164 phone number (e.g. +919840012345)." };
  }
  if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    return {
      valid: false,
      message: "Password must be at least 8 characters with letters and numbers.",
    };
  }
  if (businessName.length < 2 || businessName.length > 150) {
    return { valid: false, message: "Business name must be 2–150 characters." };
  }
  if (businessType && !ALLOWED_BUSINESS_TYPES.includes(businessType)) {
    return { valid: false, message: "Select a supported business type." };
  }
  if (!isValidEmail(businessEmail)) {
    return { valid: false, message: "Enter a valid business email address." };
  }
  if (isDisposableEmail(businessEmail)) {
    return { valid: false, message: DISPOSABLE_EMAIL_ERROR_MESSAGE };
  }
  if (branchName.length < 2 || branchName.length > 120) {
    return { valid: false, message: "Primary branch name must be 2–120 characters." };
  }
  if (!/^[A-Z0-9-]{2,20}$/.test(branchCode)) {
    return {
      valid: false,
      message: "Branch code must be 2–20 uppercase letters, numbers, or hyphens.",
    };
  }
  if (!addressLine1 || !city || !state || !postalCode) {
    return {
      valid: false,
      message: "Complete branch street address, city, state, and postal code.",
    };
  }
  if (!/^[A-Z]{2}$/.test(country)) {
    return { valid: false, message: "Country must be a 2-letter ISO code." };
  }
  if (!/^[A-Z]{3}$/.test(currency)) {
    return { valid: false, message: "Currency must be a 3-letter ISO code." };
  }
  if (!PLAN_QUOTAS[planCode]) {
    return { valid: false, message: "Select Free, Basic, or Premium plan." };
  }
  if (billingCycle !== "MONTHLY" && billingCycle !== "ANNUAL") {
    return { valid: false, message: "Billing cycle must be Monthly or Annual." };
  }
  if (!acceptedTerms) {
    return {
      valid: false,
      message: "You must accept the Terms of Service and Privacy Policy.",
    };
  }

  return {
    valid: true,
    data: {
      ownerFullName,
      ownerEmail,
      ownerPhone,
      password,
      businessName,
      businessType: businessType || "General Retail Store",
      businessSlug: toSlug(businessName),
      businessEmail,
      businessPhone,
      currency,
      taxIdentifier,
      branchName,
      branchCode,
      addressLine1,
      city,
      state,
      postalCode,
      country,
      timezone,
      planCode,
      billingCycle,
      quota: PLAN_QUOTAS[planCode],
    },
  };
}

export async function registerBusinessAndOwner(input) {
  const adminAuth = getAdminAuth();

  // 1. Check PostgreSQL for duplicate email / phone / slug before creating Auth user.
  const dupCheck = await executeAdminGraphql(Q_CHECK_DUPLICATE, {
    slug: input.businessSlug,
    email: input.ownerEmail,
    phone: input.ownerPhone || "__none__",
  });

  if (dupCheck?.byEmail?.length > 0 || (input.ownerPhone && dupCheck?.byPhone?.length > 0)) {
    return {
      ok: false,
      status: 409,
      code: "CONFLICT",
      message: "An account with this email or phone number is already registered.",
    };
  }

  // 2. Check Firebase Auth for duplicate email/phone.
  try {
    await adminAuth.getUserByEmail(input.ownerEmail);
    return {
      ok: false,
      status: 409,
      code: "CONFLICT",
      message: "An account with this email address already exists.",
    };
  } catch (err) {
    if (err?.code !== "auth/user-not-found") {
      return {
        ok: false,
        status: 503,
        code: "AUTH_SERVICE_ERROR",
        message: "Unable to verify email availability.",
      };
    }
  }

  if (input.ownerPhone) {
    try {
      await adminAuth.getUserByPhoneNumber(input.ownerPhone);
      return {
        ok: false,
        status: 409,
        code: "CONFLICT",
        message: "An account with this phone number already exists.",
      };
    } catch (err) {
      if (err?.code !== "auth/user-not-found") {
        return {
          ok: false,
          status: 503,
          code: "AUTH_SERVICE_ERROR",
          message: "Unable to verify phone availability.",
        };
      }
    }
  }

  // 3. Create user in Firebase Authentication (password stays in Firebase Auth only).
  let createdAuthUser;
  try {
    createdAuthUser = await adminAuth.createUser({
      email: input.ownerEmail,
      ...(input.ownerPhone ? { phoneNumber: input.ownerPhone } : {}),
      password: input.password,
      displayName: input.ownerFullName,
      emailVerified: false,
    });
  } catch (err) {
    if (err?.code === "auth/email-already-exists" || err?.code === "auth/phone-number-already-exists") {
      return {
        ok: false,
        status: 409,
        code: "CONFLICT",
        message: "An account with this email or phone number already exists.",
      };
    }
    return {
      ok: false,
      status: 500,
      code: "AUTH_CREATE_FAILED",
      message: "Unable to create authentication account.",
    };
  }

  // 4. Persist Business, Branch, UserProfile, Role, Membership, UserRole & Subscription atomically.
  const businessId = crypto.randomUUID().replace(/-/g, "");
  const branchId = crypto.randomUUID().replace(/-/g, "");
  const userId = crypto.randomUUID().replace(/-/g, "");
  const roleId = crypto.randomUUID().replace(/-/g, "");
  const membershipId = crypto.randomUUID().replace(/-/g, "");

  // Compute subscription timestamps: only set trialEndsAt for TRIAL plans,
  // endsAt for ACTIVE (free) plans. Never invent dates for existing records.
  const now = new Date();
  const startsAtIso = now.toISOString();
  let endsAtIso = null;
  let trialEndsAtIso = null;
  const validityDays = 30;
  if (input.quota.status === "TRIAL") {
    trialEndsAtIso = new Date(now.getTime() + validityDays * 24 * 60 * 60 * 1000).toISOString();
  } else if (input.quota.status === "ACTIVE") {
    endsAtIso = new Date(now.getTime() + validityDays * 24 * 60 * 60 * 1000).toISOString();
  }

  try {
    await executeAdminGraphql(M_REGISTER_OWNER, {
      businessId,
      businessName: input.businessName,
      businessSlug: input.businessSlug,
      businessEmail: input.businessEmail,
      businessPhone: input.businessPhone,
      businessType: input.businessType,
      currency: input.currency,
      taxIdentifier: input.taxIdentifier,
      branchId,
      branchName: input.branchName,
      branchCode: input.branchCode,
      addressLine1: input.addressLine1,
      city: input.city,
      state: input.state,
      postalCode: input.postalCode,
      country: input.country,
      timezone: input.timezone,
      userId,
      authUid: createdAuthUser.uid,
      ownerEmail: input.ownerEmail,
      ownerPhone: input.ownerPhone,
      ownerFullName: input.ownerFullName,
      roleId,
      membershipId,
      planCode: input.planCode,
      billingCycle: input.billingCycle,
      subscriptionStatus: input.quota.status,
      maxBranches: input.quota.maxBranches,
      maxUsers: input.quota.maxUsers,
      startsAt: startsAtIso,
      endsAt: endsAtIso,
      trialEndsAt: trialEndsAtIso,
    });
  } catch {
    // Compensating rollback: remove the newly created Firebase Auth user so state stays consistent.
    await adminAuth.deleteUser(createdAuthUser.uid).catch(() => null);
    return {
      ok: false,
      status: 500,
      code: "REGISTRATION_FAILED",
      message: "Unable to complete business onboarding. Please try again.",
    };
  }

  // 5. Dispatch Firebase email verification (non-blocking).
  let verificationEmailQueued = false;
  try {
    const signInRes = await signInWithFirebasePassword(input.ownerEmail, input.password).catch(() => null);
    const idToken = signInRes?.ok ? signInRes.data?.idToken : null;
    const appUrl = String(process.env.NEXT_PUBLIC_APP_URL || "http://localhost:8080").replace(/\/+$/, "");
    const verifyRes = await dispatchFirebaseVerificationEmail({
      email: input.ownerEmail,
      idToken,
      fullName: input.ownerFullName,
      storeName: input.businessName,
      continueUrl: `${appUrl}/login`,
    });
    verificationEmailQueued = Boolean(verifyRes?.sent);
  } catch {
    verificationEmailQueued = false;
  }

  // 6. Send sandbox registration welcome email when Mailtrap sandbox is configured (non-blocking).
  if (getEmailConfig().configured) {
    sendTransactionalEmail({
      toEmail: input.ownerEmail,
      toName: input.ownerFullName,
      template: "registration",
      variables: {
        ownerName: input.ownerFullName,
        businessName: input.businessName,
        planName: input.planCode,
        trialEndsAt: input.quota.status === "TRIAL" ? "14 days trial" : "Active",
      },
      dedupeKey: `registration:${businessId}`,
      businessId,
      actorUserId: userId,
    }).catch(() => null);
  }

  return {
    ok: true,
    requiresEmailVerification: true,
    business: {
      id: businessId,
      name: input.businessName,
      slug: input.businessSlug,
    },
    activeBranch: {
      id: branchId,
      code: input.branchCode,
      name: input.branchName,
    },
    user: {
      id: userId,
      authUid: createdAuthUser.uid,
      fullName: input.ownerFullName,
      email: input.ownerEmail,
      phone: input.ownerPhone,
      role: "BUSINESS_OWNER",
    },
    branchId,
    subscription: {
      planCode: input.planCode,
      billingCycle: input.billingCycle,
      status: input.quota.status,
      maxBranches: input.quota.maxBranches,
      maxUsers: input.quota.maxUsers,
    },
    verificationEmailQueued,
  };
}
