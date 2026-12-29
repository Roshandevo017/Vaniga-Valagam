import crypto from "node:crypto";
import {
  isValidEmail,
  isValidPhone,
  normalizeEmail,
  normalizePhone,
} from "@/lib/auth/config";
import {
  DISPOSABLE_EMAIL_ERROR_MESSAGE,
  isDisposableEmail,
} from "@/lib/auth/disposableEmail";
import { ALLOWED_BUSINESS_TYPES, PLAN_QUOTAS } from "@/lib/auth/register";
import { USER_ROLES } from "@/lib/auth/rbac";
import {
  findUserProfileByAuthUid,
  invalidateAuthContextCache,
} from "@/lib/auth/store";
import {
  getPlatformConfigRecord,
  upsertPlatformConfigRecord,
} from "@/lib/admin/platformConfigStore";
import { recordPlatformAudit } from "@/lib/admin/service";
import { dispatchBusinessGovernanceNotifications } from "@/lib/admin/governanceNotifications";
import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";

const globalForCreateBiz = globalThis;
if (!globalForCreateBiz.__vvBizCreateInFlight) {
  globalForCreateBiz.__vvBizCreateInFlight = new Map();
}
const inFlightCreations = globalForCreateBiz.__vvBizCreateInFlight;

const M_ADD_BUSINESS_FOR_OWNER = `
  mutation AddBusinessForExistingOwner(
    $businessId: UUID!
    $businessName: String!
    $businessSlug: String!
    $businessEmail: String!
    $businessPhone: String
    $businessType: String
    $description: String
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
        description: $description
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
        status: "PENDING"
        isActive: false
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

function toSlug(name) {
  const base = String(name || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  const suffix = crypto.randomBytes(3).toString("hex");
  return `${base || "business"}-${suffix}`;
}

function getIdempotencyConfigKey(userId, rawKey) {
  const hash = crypto
    .createHash("sha256")
    .update(String(rawKey || "").trim())
    .digest("hex")
    .slice(0, 32);
  return `BIZ_CREATE_IDEMP:${userId}:${hash}`;
}

export function validateCreateBusinessPayload(body) {
  const allowed = new Set([
    "businessName",
    "businessType",
    "description",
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
    "idempotencyKey",
    "switchAfterCreate",
  ]);

  const unknown = Object.keys(body || {}).filter((k) => !allowed.has(k));
  if (unknown.length > 0) {
    return {
      valid: false,
      message: "Unexpected fields in business creation payload.",
    };
  }

  const businessName = String(body?.businessName || "").trim();
  const businessType = String(body?.businessType || "").trim();
  const description = body?.description
    ? String(body.description).trim().slice(0, 500)
    : null;
  const businessEmail = normalizeEmail(body?.businessEmail);
  const businessPhone = body?.businessPhone
    ? normalizePhone(body.businessPhone)
    : null;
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
  const billingCycle = String(body?.billingCycle || "MONTHLY")
    .trim()
    .toUpperCase();
  const idempotencyKey = String(body?.idempotencyKey || "").trim();
  const switchAfterCreate = body?.switchAfterCreate !== false;

  if (businessName.length < 2 || businessName.length > 150) {
    return {
      valid: false,
      message: "Business name must be 2–150 characters.",
    };
  }
  if (businessType && !ALLOWED_BUSINESS_TYPES.includes(businessType)) {
    return { valid: false, message: "Select a supported business category." };
  }
  if (!isValidEmail(businessEmail)) {
    return { valid: false, message: "Enter a valid business email address." };
  }
  if (isDisposableEmail(businessEmail)) {
    return { valid: false, message: DISPOSABLE_EMAIL_ERROR_MESSAGE };
  }
  if (businessPhone && !isValidPhone(businessPhone)) {
    return {
      valid: false,
      message: "Enter a valid E.164 phone number (e.g. +919840012345).",
    };
  }
  if (branchName.length < 2 || branchName.length > 120) {
    return {
      valid: false,
      message: "Initial branch name must be 2–120 characters.",
    };
  }
  if (!/^[A-Z0-9-]{2,20}$/.test(branchCode)) {
    return {
      valid: false,
      message:
        "Branch code must be 2–20 uppercase letters, numbers, or hyphens.",
    };
  }
  if (!addressLine1 || !city || !state || !postalCode) {
    return {
      valid: false,
      message: "Complete street address, city, state, and postal code.",
    };
  }
  if (!/^[A-Z]{2}$/.test(country)) {
    return { valid: false, message: "Country must be a 2-letter ISO code." };
  }
  if (!/^[A-Z]{3}$/.test(currency)) {
    return { valid: false, message: "Currency must be a 3-letter ISO code." };
  }
  if (!PLAN_QUOTAS[planCode]) {
    return { valid: false, message: "Select a supported subscription plan." };
  }
  if (billingCycle !== "MONTHLY" && billingCycle !== "ANNUAL") {
    return {
      valid: false,
      message: "Billing cycle must be Monthly or Annual.",
    };
  }
  if (!idempotencyKey || idempotencyKey.length < 8 || idempotencyKey.length > 128) {
    return {
      valid: false,
      message: "A valid idempotencyKey (8–128 characters) is required.",
    };
  }

  return {
    valid: true,
    data: {
      businessName,
      businessType: businessType || "General Retail Store",
      businessSlug: toSlug(businessName),
      description,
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
      idempotencyKey,
      switchAfterCreate,
    },
  };
}

/**
 * Checks whether an authenticated session is strictly authorized to create
 * an additional business under their existing owner identity.
 */
export function canSessionCreateBusiness(session) {
  if (!session?.authenticated || !session?.user?.id || !session?.user?.authUid) {
    return {
      ok: false,
      status: 401,
      code: "UNAUTHORIZED",
      message: "Authentication required.",
    };
  }
  if (session.impersonation?.active) {
    return {
      ok: false,
      status: 403,
      code: "FORBIDDEN",
      message:
        "Cannot create a new business during a Super Admin inspection session.",
    };
  }
  if (session.user.role !== USER_ROLES.BUSINESS_OWNER) {
    return {
      ok: false,
      status: 403,
      code: "FORBIDDEN",
      message: "Only Business Owners can create additional businesses.",
    };
  }
  return { ok: true };
}

export async function createAdditionalBusinessForOwner(session, input) {
  const authCheck = canSessionCreateBusiness(session);
  if (!authCheck.ok) return authCheck;

  const profile = await findUserProfileByAuthUid(session.user.authUid);
  if (!profile || !profile.isActive || profile.id !== session.user.id) {
    return {
      ok: false,
      status: 403,
      code: "ACCOUNT_DISABLED",
      message: "Account is inactive or unavailable.",
    };
  }

  const idemConfigKey = getIdempotencyConfigKey(profile.id, input.idempotencyKey);

  // Prevent concurrent double-submissions for the same owner + idempotency key.
  const existingInFlight = inFlightCreations.get(idemConfigKey);
  if (existingInFlight) {
    const awaited = await existingInFlight;
    if (awaited?.ok) {
      return { ...awaited, duplicate: true };
    }
    return awaited;
  }

  const promise = (async () => {
    // Check persistent idempotency record first.
    const existingRecord = await getPlatformConfigRecord(idemConfigKey).catch(
      () => null
    );
    if (existingRecord?.value?.business?.id) {
      return {
        ok: true,
        duplicate: true,
        business: existingRecord.value.business,
        activeBranch: existingRecord.value.activeBranch,
        subscription: existingRecord.value.subscription,
      };
    }

    const businessId = crypto.randomUUID().replace(/-/g, "");
    const branchId = crypto.randomUUID().replace(/-/g, "");
    const roleId = crypto.randomUUID().replace(/-/g, "");
    const membershipId = crypto.randomUUID().replace(/-/g, "");

    const now = new Date();
    const startsAtIso = now.toISOString();
    const validityDays =
      input.quota.status === "TRIAL"
        ? Number(input.quota.trialDays || 7)
        : 30;
    const trialEndsAtIso =
      input.quota.status === "TRIAL"
        ? new Date(
            now.getTime() + validityDays * 24 * 60 * 60 * 1000
          ).toISOString()
        : null;
    const endsAtIso =
      input.quota.status === "ACTIVE"
        ? new Date(
            now.getTime() + validityDays * 24 * 60 * 60 * 1000
          ).toISOString()
        : null;

    try {
      await executeAdminGraphql(M_ADD_BUSINESS_FOR_OWNER, {
        businessId,
        businessName: input.businessName,
        businessSlug: input.businessSlug,
        businessType: input.businessType,
        description: input.description,
        businessEmail: input.businessEmail,
        businessPhone: input.businessPhone,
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
        userId: profile.id,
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
    } catch (err) {
      console.error("AddBusinessForExistingOwner failed:", err?.message || err);
      return {
        ok: false,
        status: 500,
        code: "BUSINESS_CREATION_FAILED",
        message: "Unable to create the new business. Please try again.",
      };
    }

    const resultPayload = {
      business: {
        id: businessId,
        name: input.businessName,
        slug: input.businessSlug,
        businessType: input.businessType,
        logoUrl: null,
        status: "PENDING",
        isActive: false,
      },
      activeBranch: {
        id: branchId,
        code: input.branchCode,
        name: input.branchName,
      },
      subscription: {
        planCode: input.planCode,
        billingCycle: input.billingCycle,
        status: input.quota.status,
        maxBranches: input.quota.maxBranches,
        maxUsers: input.quota.maxUsers,
      },
    };

    // Persist idempotency record so retries never duplicate the business.
    await upsertPlatformConfigRecord({
      configKey: idemConfigKey,
      category: "IDEMPOTENCY",
      value: {
        ...resultPayload,
        createdAt: startsAtIso,
        ownerUserId: profile.id,
      },
      updatedByUserId: profile.id,
    }).catch((err) => {
      console.error("Failed to store business create idempotency:", err?.message || err);
    });

    // Clear cached auth context so the new business appears immediately.
    invalidateAuthContextCache(profile.authUid);

    await recordPlatformAudit({
      actorUserId: profile.id,
      action: "BUSINESS_CREATED",
      targetType: "BUSINESS",
      targetId: businessId,
      businessName: input.businessName,
      summary: `Owner submitted additional business "${input.businessName}" (${input.businessType}) for approval`,
      metadata: {
        branchId,
        planCode: input.planCode,
        billingCycle: input.billingCycle,
        subscriptionStatus: input.quota.status,
        initialStatus: "PENDING",
      },
    }).catch(() => null);

    await dispatchBusinessGovernanceNotifications({
      businessId,
      businessName: input.businessName,
      eventType: "BUSINESS_CREATED",
      actorUserId: profile.id,
      eventKeySuffix: `create:${businessId}`,
      invalidateAuth: false,
    }).catch((err) => {
      console.error("BUSINESS_CREATED notification dispatch failed:", err?.message || err);
    });

    return {
      ok: true,
      duplicate: false,
      ...resultPayload,
    };
  })();

  inFlightCreations.set(idemConfigKey, promise);
  try {
    return await promise;
  } finally {
    inFlightCreations.delete(idemConfigKey);
  }
}
