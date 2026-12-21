import crypto from "node:crypto";
import { hasPermission, USER_ROLES } from "@/lib/auth/rbac";
import { isValidUuid } from "@/lib/branch/service";
import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";
import { evaluateSingleOffer } from "./discountEngine";

export const OFFER_DISCOUNT_TYPES = ["PERCENTAGE", "FIXED"];
export const OFFER_SCOPE_TYPES = ["ALL", "PRODUCTS", "CATEGORIES"];

function round2(n) {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}

const OFFER_FIELDS = `
  id
  businessId
  code
  name
  description
  discountType
  discountValue
  minPurchaseAmount
  maxDiscountAmount
  scopeType
  eligibleProductIdsJson
  eligibleCategoryIdsJson
  startsAt
  endsAt
  isActive
  createdAt
  updatedAt
`;

const Q_LIST_OFFERS = `
  query ListOffersData($businessId: UUID!) {
    promotionalOffers(where: { businessId: { eq: $businessId } }) {
      ${OFFER_FIELDS}
    }
    products(where: { businessId: { eq: $businessId } }) {
      id
      name
      sku
      categoryId
      isActive
    }
    productCategories(where: { businessId: { eq: $businessId } }) {
      id
      name
      isActive
    }
  }
`;

const Q_GET_OFFER = `
  query GetOfferById($id: UUID!) {
    promotionalOffer(id: $id) {
      ${OFFER_FIELDS}
    }
  }
`;

const Q_FIND_OFFER_BY_CODE = `
  query FindOfferByCode($businessId: UUID!, $code: String!) {
    promotionalOffers(
      where: {
        _and: [
          { businessId: { eq: $businessId } },
          { code: { eq: $code } }
        ]
      }
      limit: 1
    ) {
      ${OFFER_FIELDS}
    }
  }
`;

const M_CREATE_OFFER = `
  mutation CreatePromotionalOffer(
    $businessId: UUID!
    $code: String!
    $name: String!
    $description: String
    $discountType: String!
    $discountValue: Float!
    $minPurchaseAmount: Float!
    $maxDiscountAmount: Float
    $scopeType: String!
    $eligibleProductIdsJson: String
    $eligibleCategoryIdsJson: String
    $startsAt: Timestamp!
    $endsAt: Timestamp!
    $isActive: Boolean!
  ) {
    promotionalOffer_insert(
      data: {
        businessId: $businessId
        code: $code
        name: $name
        description: $description
        discountType: $discountType
        discountValue: $discountValue
        minPurchaseAmount: $minPurchaseAmount
        maxDiscountAmount: $maxDiscountAmount
        scopeType: $scopeType
        eligibleProductIdsJson: $eligibleProductIdsJson
        eligibleCategoryIdsJson: $eligibleCategoryIdsJson
        startsAt: $startsAt
        endsAt: $endsAt
        isActive: $isActive
      }
    )
  }
`;

const M_UPDATE_OFFER = `
  mutation UpdatePromotionalOffer(
    $id: UUID!
    $code: String!
    $name: String!
    $description: String
    $discountType: String!
    $discountValue: Float!
    $minPurchaseAmount: Float!
    $maxDiscountAmount: Float
    $scopeType: String!
    $eligibleProductIdsJson: String
    $eligibleCategoryIdsJson: String
    $startsAt: Timestamp!
    $endsAt: Timestamp!
    $isActive: Boolean!
    $updatedAt: Timestamp!
  ) {
    promotionalOffer_update(
      id: $id
      data: {
        code: $code
        name: $name
        description: $description
        discountType: $discountType
        discountValue: $discountValue
        minPurchaseAmount: $minPurchaseAmount
        maxDiscountAmount: $maxDiscountAmount
        scopeType: $scopeType
        eligibleProductIdsJson: $eligibleProductIdsJson
        eligibleCategoryIdsJson: $eligibleCategoryIdsJson
        startsAt: $startsAt
        endsAt: $endsAt
        isActive: $isActive
        updatedAt: $updatedAt
      }
    )
  }
`;

const Q_GET_LOYALTY_DATA = `
  query GetLoyaltyData($businessId: UUID!) {
    loyaltyConfigs(where: { businessId: { eq: $businessId } }, limit: 1) {
      id
      businessId
      isEnabled
      earnAmountPerPoint
      redeemValuePerPoint
      minRedeemPoints
      maxRedeemPercent
      updatedAt
    }
    loyaltyTransactions(where: { businessId: { eq: $businessId } }) {
      id
      customerId
      saleOrderId
      type
      points
      balanceAfter
      description
      createdAt
      customer {
        id
        fullName
        phone
      }
      actor {
        id
        fullName
      }
    }
    customers(where: { businessId: { eq: $businessId } }) {
      id
      fullName
      phone
      loyaltyTier
      loyaltyPoints
      isActive
    }
  }
`;

const Q_GET_LOYALTY_CONFIG = `
  query GetLoyaltyConfig($businessId: UUID!) {
    loyaltyConfigs(where: { businessId: { eq: $businessId } }, limit: 1) {
      id
      businessId
      isEnabled
      earnAmountPerPoint
      redeemValuePerPoint
      minRedeemPoints
      maxRedeemPercent
      updatedAt
    }
  }
`;

const M_INSERT_LOYALTY_CONFIG = `
  mutation InsertLoyaltyConfig(
    $businessId: UUID!
    $isEnabled: Boolean!
    $earnAmountPerPoint: Float!
    $redeemValuePerPoint: Float!
    $minRedeemPoints: Int!
    $maxRedeemPercent: Float!
  ) {
    loyaltyConfig_insert(
      data: {
        businessId: $businessId
        isEnabled: $isEnabled
        earnAmountPerPoint: $earnAmountPerPoint
        redeemValuePerPoint: $redeemValuePerPoint
        minRedeemPoints: $minRedeemPoints
        maxRedeemPercent: $maxRedeemPercent
      }
    )
  }
`;

const M_UPDATE_LOYALTY_CONFIG = `
  mutation UpdateLoyaltyConfig(
    $id: UUID!
    $isEnabled: Boolean!
    $earnAmountPerPoint: Float!
    $redeemValuePerPoint: Float!
    $minRedeemPoints: Int!
    $maxRedeemPercent: Float!
    $updatedAt: Timestamp!
  ) {
    loyaltyConfig_update(
      id: $id
      data: {
        isEnabled: $isEnabled
        earnAmountPerPoint: $earnAmountPerPoint
        redeemValuePerPoint: $redeemValuePerPoint
        minRedeemPoints: $minRedeemPoints
        maxRedeemPercent: $maxRedeemPercent
        updatedAt: $updatedAt
      }
    )
  }
`;

const Q_GET_CUSTOMER_LOYALTY = `
  query GetCustomerLoyalty($id: UUID!) {
    customer(id: $id) {
      id
      businessId
      fullName
      loyaltyPoints
      loyaltyTier
    }
  }
`;

const M_RECORD_LOYALTY_TX = `
  mutation RecordLoyaltyTransaction(
    $businessId: UUID!
    $customerId: UUID!
    $saleOrderId: UUID
    $actorUserId: UUID
    $type: String!
    $points: Int!
    $balanceAfter: Int!
    $description: String
    $updatedAt: Timestamp!
  ) {
    loyaltyTransaction_insert(
      data: {
        businessId: $businessId
        customerId: $customerId
        saleOrderId: $saleOrderId
        actorUserId: $actorUserId
        type: $type
        points: $points
        balanceAfter: $balanceAfter
        description: $description
      }
    )
    customer_update(
      id: $customerId
      data: {
        loyaltyPoints: $balanceAfter
        updatedAt: $updatedAt
      }
    )
  }
`;

function parseIdArrayJson(raw) {
  if (!raw) return [];
  try {
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

export function normalizeOffer(o) {
  if (!o) return null;
  return {
    ...o,
    eligibleProductIds: parseIdArrayJson(o.eligibleProductIdsJson),
    eligibleCategoryIds: parseIdArrayJson(o.eligibleCategoryIdsJson),
  };
}

export function getOfferAndLoyaltyPermissions(session) {
  const perms = session?.user?.permissions || [];
  const role = session?.user?.role;
  const canView =
    hasPermission(perms, "crm:read") ||
    hasPermission(perms, "pos:write") ||
    hasPermission(perms, "loyalty:manage");
  const canManage =
    hasPermission(perms, "loyalty:manage") ||
    role === USER_ROLES.BUSINESS_OWNER ||
    role === USER_ROLES.BUSINESS_ADMIN;
  return { canView, canManage };
}

export function validateOfferPayload(body, existing = null) {
  const allowed = new Set([
    "code",
    "name",
    "description",
    "discountType",
    "discountValue",
    "minPurchaseAmount",
    "maxDiscountAmount",
    "scopeType",
    "eligibleProductIds",
    "eligibleCategoryIds",
    "startsAt",
    "endsAt",
    "isActive",
  ]);
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { valid: false, message: "Invalid offer payload." };
  }
  const unknown = Object.keys(body).filter((k) => !allowed.has(k));
  if (unknown.length > 0) {
    return { valid: false, message: "Unexpected fields in offer payload." };
  }

  const code = String(body.code !== undefined ? body.code : existing?.code || "")
    .trim()
    .toUpperCase();
  if (!/^[A-Z0-9_-]{2,40}$/.test(code)) {
    return {
      valid: false,
      message: "Offer code must be 2–40 uppercase letters, numbers, hyphens, or underscores.",
    };
  }

  const name = String(body.name !== undefined ? body.name : existing?.name || "").trim();
  if (name.length < 2 || name.length > 140) {
    return { valid: false, message: "Offer name must be between 2 and 140 characters." };
  }

  const rawDesc = body.description !== undefined ? body.description : existing?.description;
  const description = rawDesc ? String(rawDesc).trim().slice(0, 300) : null;

  const discountType = String(
    body.discountType !== undefined ? body.discountType : existing?.discountType || ""
  )
    .trim()
    .toUpperCase();
  if (!OFFER_DISCOUNT_TYPES.includes(discountType)) {
    return { valid: false, message: "Discount type must be PERCENTAGE or FIXED." };
  }

  const discountValue = round2(
    Number(body.discountValue !== undefined ? body.discountValue : existing?.discountValue)
  );
  if (!Number.isFinite(discountValue) || discountValue <= 0) {
    return { valid: false, message: "Discount value must be greater than 0." };
  }
  if (discountType === "PERCENTAGE" && discountValue > 100) {
    return { valid: false, message: "Percentage discount cannot exceed 100%." };
  }

  const minPurchaseAmount = round2(
    Number(
      body.minPurchaseAmount !== undefined
        ? body.minPurchaseAmount
        : existing?.minPurchaseAmount ?? 0
    )
  );
  if (!Number.isFinite(minPurchaseAmount) || minPurchaseAmount < 0) {
    return { valid: false, message: "Minimum purchase amount must be non-negative." };
  }

  const rawMax =
    body.maxDiscountAmount !== undefined
      ? body.maxDiscountAmount
      : existing?.maxDiscountAmount;
  let maxDiscountAmount = null;
  if (rawMax !== undefined && rawMax !== null && rawMax !== "") {
    maxDiscountAmount = round2(Number(rawMax));
    if (!Number.isFinite(maxDiscountAmount) || maxDiscountAmount <= 0) {
      return { valid: false, message: "Max discount amount must be greater than 0." };
    }
  }

  const scopeType = String(
    body.scopeType !== undefined ? body.scopeType : existing?.scopeType || "ALL"
  )
    .trim()
    .toUpperCase();
  if (!OFFER_SCOPE_TYPES.includes(scopeType)) {
    return { valid: false, message: "Scope type must be ALL, PRODUCTS, or CATEGORIES." };
  }

  const eligibleProductIds = Array.isArray(body.eligibleProductIds)
    ? body.eligibleProductIds.filter((id) => isValidUuid(id))
    : existing
      ? parseIdArrayJson(existing.eligibleProductIdsJson)
      : [];
  const eligibleCategoryIds = Array.isArray(body.eligibleCategoryIds)
    ? body.eligibleCategoryIds.filter((id) => isValidUuid(id))
    : existing
      ? parseIdArrayJson(existing.eligibleCategoryIdsJson)
      : [];

  if (scopeType === "PRODUCTS" && eligibleProductIds.length === 0) {
    return { valid: false, message: "Select at least one eligible product." };
  }
  if (scopeType === "CATEGORIES" && eligibleCategoryIds.length === 0) {
    return { valid: false, message: "Select at least one eligible category." };
  }

  const startsAtRaw = body.startsAt !== undefined ? body.startsAt : existing?.startsAt;
  const endsAtRaw = body.endsAt !== undefined ? body.endsAt : existing?.endsAt;
  const startsAtDate = new Date(startsAtRaw);
  const endsAtDate = new Date(endsAtRaw);
  if (Number.isNaN(startsAtDate.getTime()) || Number.isNaN(endsAtDate.getTime())) {
    return { valid: false, message: "Valid start and end dates are required." };
  }
  if (endsAtDate.getTime() <= startsAtDate.getTime()) {
    return { valid: false, message: "Offer end date must be after start date." };
  }

  const isActive =
    body.isActive !== undefined ? body.isActive : existing ? existing.isActive : true;
  if (typeof isActive !== "boolean") {
    return { valid: false, message: "Offer status (isActive) must be a boolean." };
  }

  return {
    valid: true,
    data: {
      code,
      name,
      description,
      discountType,
      discountValue,
      minPurchaseAmount,
      maxDiscountAmount,
      scopeType,
      eligibleProductIdsJson:
        scopeType === "PRODUCTS" ? JSON.stringify(eligibleProductIds) : null,
      eligibleCategoryIdsJson:
        scopeType === "CATEGORIES" ? JSON.stringify(eligibleCategoryIds) : null,
      startsAt: startsAtDate.toISOString(),
      endsAt: endsAtDate.toISOString(),
      isActive,
    },
  };
}

export async function listOffersForBusiness(businessId, options = {}) {
  const data = await executeAdminGraphql(Q_LIST_OFFERS, { businessId });
  let offers = (data?.promotionalOffers || []).map(normalizeOffer);

  const search = String(options.search || "").trim().toLowerCase();
  if (search) {
    offers = offers.filter((o) =>
      [o.code, o.name, o.description]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(search))
    );
  }

  const status = String(options.status || "all").trim().toLowerCase();
  if (status === "active") offers = offers.filter((o) => o.isActive);
  if (status === "inactive") offers = offers.filter((o) => !o.isActive);

  offers.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));

  return {
    offers,
    products: data?.products || [],
    categories: data?.productCategories || [],
  };
}

export async function getOfferById(id) {
  const data = await executeAdminGraphql(Q_GET_OFFER, { id });
  return normalizeOffer(data?.promotionalOffer || null);
}

export async function findOfferByCode(businessId, code) {
  const data = await executeAdminGraphql(Q_FIND_OFFER_BY_CODE, {
    businessId,
    code: String(code || "").trim().toUpperCase(),
  });
  return normalizeOffer(data?.promotionalOffers?.[0] || null);
}

export async function createOfferForBusiness(businessId, data) {
  const res = await executeAdminGraphql(M_CREATE_OFFER, { businessId, ...data });
  const id = res?.promotionalOffer_insert?.id;
  return id ? getOfferById(id) : null;
}

export async function updateOfferById(id, data) {
  await executeAdminGraphql(M_UPDATE_OFFER, {
    id,
    ...data,
    updatedAt: new Date().toISOString(),
  });
  return getOfferById(id);
}

export function evaluateOfferAgainstCart(offer, cartLines, productMap, options = {}) {
  return evaluateSingleOffer({
    offer,
    lines: cartLines,
    productMap,
    customer: options.customer || null,
    asOfDate: options.asOfDate || new Date(),
  });
}

export async function getLoyaltyConfigForBusiness(businessId) {
  const data = await executeAdminGraphql(Q_GET_LOYALTY_CONFIG, { businessId });
  const cfg = data?.loyaltyConfigs?.[0];
  if (cfg) return cfg;
  return {
    id: null,
    businessId,
    isEnabled: true,
    earnAmountPerPoint: 100,
    redeemValuePerPoint: 1,
    minRedeemPoints: 10,
    maxRedeemPercent: 50,
  };
}

export async function upsertLoyaltyConfig(businessId, body) {
  const isEnabled = Boolean(body.isEnabled);
  const earnAmountPerPoint = round2(Number(body.earnAmountPerPoint));
  const redeemValuePerPoint = round2(Number(body.redeemValuePerPoint));
  const minRedeemPoints = Number(body.minRedeemPoints);
  const maxRedeemPercent = round2(Number(body.maxRedeemPercent));

  if (!Number.isFinite(earnAmountPerPoint) || earnAmountPerPoint <= 0) {
    return { ok: false, message: "earnAmountPerPoint must be greater than 0." };
  }
  if (!Number.isFinite(redeemValuePerPoint) || redeemValuePerPoint <= 0) {
    return { ok: false, message: "redeemValuePerPoint must be greater than 0." };
  }
  if (!Number.isInteger(minRedeemPoints) || minRedeemPoints < 0) {
    return { ok: false, message: "minRedeemPoints must be a non-negative integer." };
  }
  if (!Number.isFinite(maxRedeemPercent) || maxRedeemPercent < 0 || maxRedeemPercent > 100) {
    return { ok: false, message: "maxRedeemPercent must be between 0 and 100." };
  }

  const existing = await executeAdminGraphql(Q_GET_LOYALTY_CONFIG, { businessId });
  const cfg = existing?.loyaltyConfigs?.[0];
  if (cfg) {
    await executeAdminGraphql(M_UPDATE_LOYALTY_CONFIG, {
      id: cfg.id,
      isEnabled,
      earnAmountPerPoint,
      redeemValuePerPoint,
      minRedeemPoints,
      maxRedeemPercent,
      updatedAt: new Date().toISOString(),
    });
  } else {
    await executeAdminGraphql(M_INSERT_LOYALTY_CONFIG, {
      businessId,
      isEnabled,
      earnAmountPerPoint,
      redeemValuePerPoint,
      minRedeemPoints,
      maxRedeemPercent,
    });
  }

  return { ok: true, config: await getLoyaltyConfigForBusiness(businessId) };
}

export async function listLoyaltyDataForBusiness(businessId, customerId = null) {
  const data = await executeAdminGraphql(Q_GET_LOYALTY_DATA, { businessId });
  const config = data?.loyaltyConfigs?.[0] || {
    id: null,
    businessId,
    isEnabled: true,
    earnAmountPerPoint: 100,
    redeemValuePerPoint: 1,
    minRedeemPoints: 10,
    maxRedeemPercent: 50,
  };
  let transactions = data?.loyaltyTransactions || [];
  if (customerId) {
    transactions = transactions.filter((t) => t.customerId === customerId);
  }
  transactions.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  return {
    config,
    transactions,
    customers: data?.customers || [],
  };
}

export async function adjustCustomerLoyaltyPoints(session, body) {
  const customerId = String(body?.customerId || "").trim();
  if (!isValidUuid(customerId)) {
    return { ok: false, status: 422, message: "Valid customerId is required." };
  }
  const points = Number(body?.points);
  if (!Number.isInteger(points) || points === 0) {
    return { ok: false, status: 422, message: "Points adjustment must be a non-zero integer." };
  }
  const description = String(body?.description || "").trim().slice(0, 255);
  if (description.length < 2) {
    return { ok: false, status: 422, message: "Provide a description for the adjustment." };
  }

  const custData = await executeAdminGraphql(Q_GET_CUSTOMER_LOYALTY, { id: customerId });
  const customer = custData?.customer;
  if (!customer || customer.businessId !== session.business.id) {
    return { ok: false, status: 403, message: "Customer does not belong to this business." };
  }

  const nextBalance = Number(customer.loyaltyPoints || 0) + points;
  if (nextBalance < 0) {
    return { ok: false, status: 422, message: "Adjustment would result in negative loyalty points." };
  }

  await executeAdminGraphql(M_RECORD_LOYALTY_TX, {
    businessId: session.business.id,
    customerId: customer.id,
    saleOrderId: null,
    actorUserId: session.user.id,
    type: "ADJUST",
    points,
    balanceAfter: nextBalance,
    description,
    updatedAt: new Date().toISOString(),
  });

  return { ok: true, balanceAfter: nextBalance };
}

export async function applySaleLoyaltyTransactions({
  businessId,
  customer,
  saleId,
  saleNumber,
  actorUserId,
  finalTotal,
  redeemPoints,
  config,
}) {
  if (!customer || !config?.isEnabled) return;
  let balance = Number(customer.loyaltyPoints || 0);
  const now = new Date().toISOString();

  if (redeemPoints > 0) {
    balance = Math.max(0, balance - redeemPoints);
    await executeAdminGraphql(M_RECORD_LOYALTY_TX, {
      businessId,
      customerId: customer.id,
      saleOrderId: saleId,
      actorUserId,
      type: "REDEEM",
      points: -redeemPoints,
      balanceAfter: balance,
      description: `Redeemed on ${saleNumber}`,
      updatedAt: now,
    });
  }

  const earned = Math.floor(Number(finalTotal || 0) / Number(config.earnAmountPerPoint || 100));
  if (earned > 0) {
    balance += earned;
    await executeAdminGraphql(M_RECORD_LOYALTY_TX, {
      businessId,
      customerId: customer.id,
      saleOrderId: saleId,
      actorUserId,
      type: "EARN",
      points: earned,
      balanceAfter: balance,
      description: `Earned from ${saleNumber}`,
      updatedAt: now,
    });
  }

  if (customer.phone && (earned > 0 || redeemPoints > 0)) {
    const parts = [];
    if (earned > 0) parts.push(`you earned ${earned} loyalty point(s)`);
    if (redeemPoints > 0) parts.push(`you redeemed ${redeemPoints} point(s)`);
    import("@/lib/messaging/engine")
      .then(({ dispatchNotificationEvent }) =>
        dispatchNotificationEvent({
          businessId,
          eventKey: "LOYALTY_REWARD",
          recipientPhone: customer.phone,
          recipientName: customer.fullName,
          customerId: customer.id,
          customerConsentJson: customer.communicationPreferencesJson ?? null,
          variables: {
            pointsText: parts.join(" and "),
            balanceAfter: String(balance),
          },
          referenceType: "LOYALTY_TX",
          referenceId: saleId,
          idempotencyKey: `loyalty:${saleId}`,
          actorUserId,
        })
      )
      .catch(() => null);
  }
}
