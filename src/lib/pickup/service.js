import { validateBooleans } from "@/lib/admin/inputValidation";
import crypto from "node:crypto";
import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";
import {
  getPlatformConfigRecord,
  upsertPlatformConfigRecord,
} from "@/lib/admin/platformConfigStore";
import { isPlatformFeatureEnabledForBusiness } from "@/lib/admin/saasConfigService";
import { recordPlatformAudit } from "@/lib/admin/service";
import { isValidUuid } from "@/lib/branch/service";
import { hasPermission, USER_ROLES } from "@/lib/auth/rbac";
import { withBranchInventoryLock } from "@/lib/shop/inventory";
import { normalizePhoneToE164 } from "@/lib/phone";

export const PICKUP_FEATURE_KEY = "STORE_PICKUP_RESERVATION";
export const PICKUP_TARGET_TYPE = "STORE_RESERVATION";
export const RESERVATION_STATUSES = [
  "PENDING",
  "CONFIRMED",
  "READY_FOR_VISIT",
  "COMPLETED",
  "CANCELLED",
  "EXPIRED",
];
export const ACTIVE_RESERVATION_STATUSES = ["PENDING", "CONFIRMED", "READY_FOR_VISIT"];

function parseJsonSafe(raw, fallback = {}) {
  if (!raw || typeof raw !== "string") return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function bizSettingsKey(businessId) {
  return `PICKUP_SETTINGS:${businessId}`;
}

const GLOBAL_POLICY_KEY = "PICKUP_GLOBAL_POLICY";

export function defaultGlobalPickupPolicy() {
  return {
    enabled: true,
    maxDurationHours: 72,
    defaultDurationHours: 24,
    maxActivePerCustomer: 5,
    homeDeliveryEnabled: false, // Explicitly disabled per platform restriction
  };
}

export function defaultBusinessPickupSettings() {
  return {
    enabled: true,
    reservationDurationHours: 24,
    requireManualApproval: false,
    allowCustomerCancellation: true,
    maxActivePerCustomer: 3,
    maxQuantityPerReservation: 10,
    reminderLeadHours: 4,
    pickupInstructions:
      "Please visit the selected physical branch with your Reservation ID and 6-digit OTP to complete payment and collect your items.",
  };
}

export async function getGlobalPickupPolicy() {
  const defaults = defaultGlobalPickupPolicy();
  const rec = await getPlatformConfigRecord(GLOBAL_POLICY_KEY, defaults);
  return {
    ...defaults,
    ...(rec.value || {}),
    homeDeliveryEnabled: false, // Hard invariant: no home delivery
  };
}

export async function updateGlobalPickupPolicy(session, body) {
  const invalid = validateBooleans(body, ["enabled"]);
  if (invalid) return invalid;
  const current = await getGlobalPickupPolicy();
  const maxDurationHours = Math.max(1, Math.min(168, Math.floor(Number(body?.maxDurationHours ?? current.maxDurationHours) || 72)));
  const defaultDurationHours = Math.max(1, Math.min(maxDurationHours, Math.floor(Number(body?.defaultDurationHours ?? current.defaultDurationHours) || 24)));
  const next = {
    enabled: body?.enabled !== undefined ? Boolean(body.enabled) : current.enabled,
    maxDurationHours,
    defaultDurationHours,
    maxActivePerCustomer: Math.max(1, Math.min(20, Math.floor(Number(body?.maxActivePerCustomer ?? current.maxActivePerCustomer) || 5))),
    homeDeliveryEnabled: false,
  };
  await upsertPlatformConfigRecord({
    configKey: GLOBAL_POLICY_KEY,
    category: "PICKUP_POLICY",
    value: next,
    updatedByUserId: session.user.id,
  });
  await recordPlatformAudit({
    actorUserId: session.user.id,
    action: "PICKUP_GLOBAL_POLICY_UPDATED",
    targetType: "PLATFORM_CONFIG",
    summary: `Updated platform pickup policy (default ${defaultDurationHours}h, max ${maxDurationHours}h)`,
  });
  return { ok: true, policy: next };
}

export async function getBusinessPickupSettings(businessId) {
  const defaults = defaultBusinessPickupSettings();
  if (!isValidUuid(businessId)) return defaults;
  const [rec, globalPolicy] = await Promise.all([
    getPlatformConfigRecord(bizSettingsKey(businessId), defaults),
    getGlobalPickupPolicy(),
  ]);
  const v = rec.value || {};
  const duration = Math.max(
    1,
    Math.min(globalPolicy.maxDurationHours, Math.floor(Number(v.reservationDurationHours ?? globalPolicy.defaultDurationHours) || 24))
  );
  return {
    ...defaults,
    ...v,
    reservationDurationHours: duration,
    maxActivePerCustomer: Math.min(
      globalPolicy.maxActivePerCustomer,
      Math.max(1, Math.floor(Number(v.maxActivePerCustomer ?? defaults.maxActivePerCustomer) || 3))
    ),
  };
}

export async function updateBusinessPickupSettings(session, body) {
  const businessId = session.business?.id;
  if (!isValidUuid(businessId)) {
    return { ok: false, status: 403, code: "FORBIDDEN", message: "Active business context required." };
  }
  const [current, globalPolicy] = await Promise.all([
    getBusinessPickupSettings(businessId),
    getGlobalPickupPolicy(),
  ]);
  const next = {
    enabled: body?.enabled !== undefined ? Boolean(body.enabled) : current.enabled,
    reservationDurationHours: Math.max(
      1,
      Math.min(globalPolicy.maxDurationHours, Math.floor(Number(body?.reservationDurationHours ?? current.reservationDurationHours) || 24))
    ),
    requireManualApproval:
      body?.requireManualApproval !== undefined ? Boolean(body.requireManualApproval) : current.requireManualApproval,
    allowCustomerCancellation:
      body?.allowCustomerCancellation !== undefined ? Boolean(body.allowCustomerCancellation) : current.allowCustomerCancellation,
    maxActivePerCustomer: Math.max(
      1,
      Math.min(globalPolicy.maxActivePerCustomer, Math.floor(Number(body?.maxActivePerCustomer ?? current.maxActivePerCustomer) || 3))
    ),
    maxQuantityPerReservation: Math.max(
      1,
      Math.min(100, Math.floor(Number(body?.maxQuantityPerReservation ?? current.maxQuantityPerReservation) || 10))
    ),
    reminderLeadHours: Math.max(1, Math.min(48, Math.floor(Number(body?.reminderLeadHours ?? current.reminderLeadHours) || 4))),
    pickupInstructions: String(body?.pickupInstructions ?? current.pickupInstructions).trim().slice(0, 400),
  };
  await upsertPlatformConfigRecord({
    configKey: bizSettingsKey(businessId),
    category: "PICKUP_SETTINGS",
    value: next,
    updatedByUserId: session.user.id,
  });
  return { ok: true, settings: next };
}

export function getPickupPermissionsForSession(session) {
  const role = session?.user?.role;
  const perms = session?.user?.permissions || [];
  const isOwnerOrAdmin =
    role === USER_ROLES.BUSINESS_OWNER || role === USER_ROLES.BUSINESS_ADMIN;
  const isManager = isOwnerOrAdmin || role === USER_ROLES.BRANCH_MANAGER;
  const canOperate =
    isManager ||
    hasPermission(perms, "pos:write") ||
    hasPermission(perms, "store:orders:manage");
  return { isOwnerOrAdmin, isManager, canOperate };
}

export async function checkPickupEntitlement(businessId) {
  let planCode = "FREE";
  try {
    const data = await executeAdminGraphql(
      `query GetPlanForPickup($businessId: UUID!) {
        businessSubscriptions(where: { businessId: { eq: $businessId } }) {
          planCode status createdAt
        }
      }`,
      { businessId }
    );
    const subs = (data?.businessSubscriptions || []).sort((a, b) =>
      String(b.createdAt).localeCompare(String(a.createdAt))
    );
    const active = subs.find((s) => s.status === "ACTIVE" || s.status === "TRIAL") || subs[0];
    if (active?.planCode) planCode = active.planCode;
  } catch {
    // default FREE
  }
  const allowed = await isPlatformFeatureEnabledForBusiness(
    businessId,
    planCode,
    PICKUP_FEATURE_KEY
  );
  return { allowed, planCode, featureKey: PICKUP_FEATURE_KEY };
}

function generateReservationCode() {
  const d = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const rand = crypto.randomBytes(2).toString("hex").toUpperCase();
  return `RES-${d}-${rand}`;
}

function generatePickupOtp() {
  return String(crypto.randomInt(100000, 999999));
}

function normalizeReservationRow(row) {
  const meta = parseJsonSafe(row.metadataJson, {});
  return {
    id: row.id,
    reservationCode: row.reason || meta.reservationCode || "",
    status: row.result || meta.status || "PENDING",
    businessId: row.targetId || meta.businessId || null,
    branchId: meta.branchId || null,
    branchName: meta.branchName || "",
    branchAddress: meta.branchAddress || "",
    branchPhone: meta.branchPhone || "",
    customerId: meta.customerId || null,
    customerAuthUserId: meta.customerAuthUserId || null,
    customerName: meta.customerName || "",
    customerPhone: meta.customerPhone || "",
    otp: meta.otp || "",
    qrPayload: meta.qrPayload || "",
    items: Array.isArray(meta.items) ? meta.items : [],
    totalEstimatedAmount: Number(meta.totalEstimatedAmount || 0),
    expiresAt: meta.expiresAt || null,
    approvedByUserId: meta.approvedByUserId || null,
    completedSaleId: meta.completedSaleId || null,
    completedSaleNumber: meta.completedSaleNumber || null,
    cancelReason: meta.cancelReason || null,
    notes: meta.notes || "",
    stockReleased: Boolean(meta.stockReleased),
    createdAt: row.createdAt,
    updatedAt: meta.updatedAt || row.createdAt,
    summary: row.summary || "",
  };
}

export async function listReservations({ businessId = null, branchId = null } = {}) {
  const data = await executeAdminGraphql(
    `query ListStoreReservations {
      platformAuditLogs(where: { targetType: { eq: "STORE_RESERVATION" } }, orderBy: [{ createdAt: DESC }], limit: 500) {
        id actorUserId action targetId reason result summary metadataJson createdAt
      }
    }`,
    {}
  );
  let list = (data?.platformAuditLogs || []).map(normalizeReservationRow);
  if (businessId) list = list.filter((r) => r.businessId === businessId);
  if (branchId) list = list.filter((r) => r.branchId === branchId);
  return list;
}

export async function getReservationById(id) {
  if (!isValidUuid(id)) return null;
  const data = await executeAdminGraphql(
    `query GetStoreReservation($id: UUID!) {
      platformAuditLog(id: $id) {
        id targetType actorUserId action targetId reason result summary metadataJson createdAt
      }
    }`,
    { id }
  );
  if (!data?.platformAuditLog || data.platformAuditLog.targetType !== PICKUP_TARGET_TYPE) return null;
  return normalizeReservationRow(data.platformAuditLog);
}

async function updateReservationRecord(reservation, nextStatus, patchMeta = {}, summaryText = null) {
  const meta = {
    businessId: reservation.businessId,
    branchId: reservation.branchId,
    branchName: reservation.branchName,
    branchAddress: reservation.branchAddress,
    branchPhone: reservation.branchPhone,
    customerId: reservation.customerId,
    customerAuthUserId: reservation.customerAuthUserId,
    customerName: reservation.customerName,
    customerPhone: reservation.customerPhone,
    reservationCode: reservation.reservationCode,
    otp: reservation.otp,
    qrPayload: reservation.qrPayload,
    items: reservation.items,
    totalEstimatedAmount: reservation.totalEstimatedAmount,
    expiresAt: reservation.expiresAt,
    approvedByUserId: reservation.approvedByUserId,
    completedSaleId: reservation.completedSaleId,
    completedSaleNumber: reservation.completedSaleNumber,
    cancelReason: reservation.cancelReason,
    notes: reservation.notes,
    stockReleased: reservation.stockReleased,
    ...patchMeta,
    status: nextStatus,
    updatedAt: new Date().toISOString(),
  };

  await executeAdminGraphql(
    `mutation UpdateStoreReservation($id: UUID!, $result: String!, $summary: String!, $metadataJson: String!) {
      platformAuditLog_update(
        id: $id
        data: { result: $result, summary: $summary, metadataJson: $metadataJson }
      )
    }`,
    {
      id: reservation.id,
      result: nextStatus,
      summary: String(summaryText || reservation.summary || `${reservation.reservationCode} -> ${nextStatus}`).slice(0, 255),
      metadataJson: JSON.stringify(meta),
    }
  );
  return { ...reservation, ...meta };
}

async function releaseBranchStockForItems({ businessId, branchId, items, referenceId, reason, actorUserId = null }) {
  return withBranchInventoryLock(businessId, branchId, async () => {
    const now = new Date().toISOString();
    for (const item of items || []) {
      const qty = Math.max(0, Math.floor(Number(item.quantity || 0)));
      if (!qty || !item.productId) continue;

      const invRes = await executeAdminGraphql(
        `query FindInvForPickupRelease($businessId: UUID!, $branchId: UUID!, $productId: UUID!) {
          inventoryItems(
            where: {
              _and: [
                { businessId: { eq: $businessId } }
                { branchId: { eq: $branchId } }
                { productId: { eq: $productId } }
              ]
            }
            limit: 1
          ) { id quantityOnHand reservedQuantity }
        }`,
        { businessId, branchId, productId: item.productId }
      );
      const inv = invRes?.inventoryItems?.[0];
      if (!inv) continue;
      const onHand = Number(inv.quantityOnHand || 0);
      const reserved = Number(inv.reservedQuantity || 0);
      const nextReserved = Math.max(0, reserved - qty);

      await executeAdminGraphql(
        `mutation ReleasePickupStock($id: UUID!, $reservedQuantity: Int!, $updatedAt: Timestamp!, $businessId: UUID!, $branchId: UUID!, $productId: UUID!, $userId: UUID, $reason: String!, $referenceId: UUID!) {
          inventoryItem_update(id: $id, data: { reservedQuantity: $reservedQuantity, updatedAt: $updatedAt })
          stockMovement_insert(data: {
            businessId: $businessId, branchId: $branchId, productId: $productId, userId: $userId,
            movementType: "PICKUP_RELEASE", quantityChange: 0,
            quantityBefore: ${onHand}, quantityAfter: ${onHand},
            reason: $reason, referenceId: $referenceId
          })
        }`,
        {
          id: inv.id,
          reservedQuantity: nextReserved,
          updatedAt: now,
          businessId,
          branchId,
          productId: item.productId,
          userId: isValidUuid(actorUserId) ? actorUserId : null,
          reason: String(reason || "Pickup reservation released").slice(0, 255),
          referenceId: isValidUuid(referenceId) ? referenceId : null,
        }
      );
    }
  });
}

async function reserveBranchStockForItems({ businessId, branchId, items, referenceId, reason, actorUserId = null }) {
  return withBranchInventoryLock(businessId, branchId, async () => {
    const now = new Date().toISOString();
    for (const item of items || []) {
      const qty = Math.max(0, Math.floor(Number(item.quantity || 0)));
      if (!qty || !item.productId) continue;

      const invRes = await executeAdminGraphql(
        `query FindInvForPickupReserve($businessId: UUID!, $branchId: UUID!, $productId: UUID!) {
          inventoryItems(
            where: {
              _and: [
                { businessId: { eq: $businessId } }
                { branchId: { eq: $branchId } }
                { productId: { eq: $productId } }
              ]
            }
            limit: 1
          ) { id quantityOnHand reservedQuantity }
        }`,
        { businessId, branchId, productId: item.productId }
      );
      const inv = invRes?.inventoryItems?.[0];
      if (!inv) continue;
      const onHand = Number(inv.quantityOnHand || 0);
      const reserved = Number(inv.reservedQuantity || 0);
      const nextReserved = Math.min(onHand, reserved + qty);

      await executeAdminGraphql(
        `mutation ReReservePickupStock($id: UUID!, $reservedQuantity: Int!, $updatedAt: Timestamp!, $businessId: UUID!, $branchId: UUID!, $productId: UUID!, $userId: UUID, $reason: String!, $referenceId: UUID!) {
          inventoryItem_update(id: $id, data: { reservedQuantity: $reservedQuantity, updatedAt: $updatedAt })
          stockMovement_insert(data: {
            businessId: $businessId, branchId: $branchId, productId: $productId, userId: $userId,
            movementType: "PICKUP_RESERVE", quantityChange: 0,
            quantityBefore: ${onHand}, quantityAfter: ${onHand},
            reason: $reason, referenceId: $referenceId
          })
        }`,
        {
          id: inv.id,
          reservedQuantity: nextReserved,
          updatedAt: now,
          businessId,
          branchId,
          productId: item.productId,
          userId: isValidUuid(actorUserId) ? actorUserId : null,
          reason: String(reason || "Pickup reservation re-reserved after POS failure").slice(0, 255),
          referenceId: isValidUuid(referenceId) ? referenceId : null,
        }
      );
    }
  });
}

/**
 * Releases any expired active reservations and returns stock to the exact branch.
 */
export async function releaseExpiredReservations(businessId = null) {
  const list = await listReservations({ businessId });
  const nowMs = Date.now();
  const expired = list.filter(
    (r) =>
      ACTIVE_RESERVATION_STATUSES.includes(r.status) &&
      r.expiresAt &&
      new Date(r.expiresAt).getTime() <= nowMs
  );

  let releasedCount = 0;
  for (const r of expired) {
    if (!r.stockReleased) {
      await releaseBranchStockForItems({
        businessId: r.businessId,
        branchId: r.branchId,
        items: r.items,
        referenceId: r.id,
        reason: `Auto-expired reservation ${r.reservationCode}`,
      });
    }
    await updateReservationRecord(r, "EXPIRED", { stockReleased: true }, `${r.reservationCode} expired & stock released`);
    releasedCount += 1;

    if (r.customerPhone) {
      import("@/lib/messaging/engine")
        .then(({ dispatchNotificationEvent }) =>
          dispatchNotificationEvent({
            businessId: r.businessId,
            branchId: r.branchId,
            eventKey: "RESERVATION_EXPIRY_REMINDER",
            recipientPhone: r.customerPhone,
            recipientName: r.customerName,
            customerId: r.customerId,
            variables: {
              orderNumber: r.reservationCode,
              expiresAt: "Expired (stock released)",
            },
            referenceType: "STORE_RESERVATION",
            referenceId: r.id,
            idempotencyKey: `pickup-exp:${r.id}`,
          })
        )
        .catch(() => null);
    }
  }
  return { releasedCount };
}

/**
 * Creates a physical branch in-store reservation with mutex-serialized stock check.
 * Never reserves stock from an unrelated branch. No home delivery.
 */
export async function createStoreReservation({
  businessId,
  businessName = "",
  branchId,
  items = [],
  customerName,
  customerPhone,
  customerId = null,
  customerAuthUserId = null,
  notes = "",
  actorUserId = null,
  requireAuth = true,
}) {
  if (requireAuth && !isValidUuid(customerAuthUserId)) {
    return {
      ok: false,
      status: 401,
      code: "UNAUTHORIZED",
      message: "Customer authentication is required to create a reservation.",
    };
  }
  if (!isValidUuid(businessId) || !isValidUuid(branchId)) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Valid business and branch are required." };
  }
  const cleanName = String(customerName || "").trim().slice(0, 120);
  const normalizedPhone = normalizePhoneToE164(customerPhone);
  if (cleanName.length < 2 || !normalizedPhone) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Enter a valid name and mobile number." };
  }
  if (!Array.isArray(items) || items.length === 0) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Select at least one product to reserve." };
  }

  const [globalPolicy, settings, entitlement] = await Promise.all([
    getGlobalPickupPolicy(),
    getBusinessPickupSettings(businessId),
    checkPickupEntitlement(businessId),
  ]);

  if (!globalPolicy.enabled || !settings.enabled) {
    return { ok: false, status: 403, code: "RESERVATIONS_DISABLED", message: "Store pickup reservations are currently disabled." };
  }
  if (!entitlement.allowed) {
    return { ok: false, status: 403, code: "PLAN_RESTRICTED", message: `Store pickup reservations are not enabled on the ${entitlement.planCode} plan.` };
  }

  // Lazy cleanup of expired holds first
  await releaseExpiredReservations(businessId);

  const normalizedItems = [];
  let totalQty = 0;
  for (const raw of items) {
    const productId = String(raw?.productId || "").trim();
    const qty = Math.floor(Number(raw?.quantity || 0));
    if (!isValidUuid(productId) || qty <= 0) {
      return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Invalid product or quantity." };
    }
    totalQty += qty;
    normalizedItems.push({ productId, quantity: qty });
  }
  if (totalQty > settings.maxQuantityPerReservation) {
    return {
      ok: false,
      status: 422,
      code: "QTY_LIMIT_EXCEEDED",
      message: `Maximum ${settings.maxQuantityPerReservation} unit(s) allowed per reservation.`,
    };
  }

  // Duplicate active reservation & max active per customer checks
  const existingAll = await listReservations({ businessId });
  const customerActive = existingAll.filter(
    (r) =>
      ACTIVE_RESERVATION_STATUSES.includes(r.status) &&
      (r.customerPhone === normalizedPhone || (customerAuthUserId && r.customerAuthUserId === customerAuthUserId))
  );
  if (customerActive.length >= settings.maxActivePerCustomer) {
    return {
      ok: false,
      status: 422,
      code: "MAX_ACTIVE_RESERVATIONS",
      message: `You already have ${customerActive.length} active reservation(s). Complete or cancel one before reserving more.`,
    };
  }
  for (const reqItem of normalizedItems) {
    const dup = customerActive.find(
      (r) => r.branchId === branchId && r.items.some((i) => i.productId === reqItem.productId)
    );
    if (dup) {
      return {
        ok: false,
        status: 409,
        code: "DUPLICATE_RESERVATION",
        message: `You already have an active reservation (${dup.reservationCode}) for this product at this branch.`,
      };
    }
  }

  return withBranchInventoryLock(businessId, branchId, async () => {
    const ctxData = await executeAdminGraphql(
      `query GetBranchAndProductsForPickup($businessId: UUID!, $branchId: UUID!) {
        branch(id: $branchId) { id businessId name addressLine1 city state postalCode phone isActive }
        products(where: { businessId: { eq: $businessId } }) { id name sku sellingPrice isActive isPublished }
        inventoryItems(where: { _and: [{ businessId: { eq: $businessId } }, { branchId: { eq: $branchId } }] }) {
          id productId quantityOnHand reservedQuantity
        }
      }`,
      { businessId, branchId }
    );

    const branch = ctxData?.branch;
    if (!branch || branch.businessId !== businessId || !branch.isActive) {
      return { ok: false, status: 404, code: "BRANCH_NOT_FOUND", message: "Selected branch is not available." };
    }

    const prodMap = new Map((ctxData?.products || []).map((p) => [p.id, p]));
    const invMap = new Map((ctxData?.inventoryItems || []).map((i) => [i.productId, i]));

    const enrichedItems = [];
    let totalEstimatedAmount = 0;

    for (const item of normalizedItems) {
      const product = prodMap.get(item.productId);
      if (!product || !product.isActive) {
        return { ok: false, status: 404, code: "PRODUCT_NOT_FOUND", message: "Selected product is not available." };
      }
      const inv = invMap.get(item.productId);
      const onHand = Number(inv?.quantityOnHand || 0);
      const reserved = Number(inv?.reservedQuantity || 0);
      const available = Math.max(0, onHand - reserved);
      if (!inv || available < item.quantity) {
        return {
          ok: false,
          status: 409,
          code: "INSUFFICIENT_BRANCH_STOCK",
          message: `Only ${available} unit(s) of ${product.name} available at ${branch.name}.`,
        };
      }
      const unitPrice = Number(product.sellingPrice || 0);
      totalEstimatedAmount += unitPrice * item.quantity;
      enrichedItems.push({
        productId: product.id,
        productName: product.name,
        sku: product.sku,
        unitPrice,
        quantity: item.quantity,
        inventoryItemId: inv.id,
        onHandBefore: onHand,
        reservedBefore: reserved,
      });
    }

    const reservationCode = generateReservationCode();
    const otp = generatePickupOtp();
    const qrPayload = `VV-PICKUP:${reservationCode}:${otp}`;
    const initialStatus = settings.requireManualApproval ? "PENDING" : "CONFIRMED";
    const expiresAt = new Date(Date.now() + settings.reservationDurationHours * 3600_000).toISOString();
    const now = new Date().toISOString();

    const reservationId = crypto.randomUUID();
    const meta = {
      businessId,
      branchId: branch.id,
      branchName: branch.name,
      branchAddress: [branch.addressLine1, branch.city, branch.state, branch.postalCode].filter(Boolean).join(", "),
      branchPhone: branch.phone || "",
      customerId: isValidUuid(customerId) ? customerId : null,
      customerAuthUserId: isValidUuid(customerAuthUserId) ? customerAuthUserId : null,
      customerName: cleanName,
      customerPhone: normalizedPhone,
      reservationCode,
      otp,
      qrPayload,
      items: enrichedItems.map(({ inventoryItemId: _i, onHandBefore: _o, reservedBefore: _r, ...pub }) => pub),
      totalEstimatedAmount: Math.round((totalEstimatedAmount + Number.EPSILON) * 100) / 100,
      expiresAt,
      status: initialStatus,
      stockReleased: false,
      notes: String(notes || "").trim().slice(0, 250),
      createdAt: now,
      updatedAt: now,
    };

    // Reserve stock at the exact physical branch + log movement
    for (const item of enrichedItems) {
      await executeAdminGraphql(
        `mutation ReservePickupItem($id: UUID!, $reservedQuantity: Int!, $updatedAt: Timestamp!, $businessId: UUID!, $branchId: UUID!, $productId: UUID!, $userId: UUID, $reason: String!, $referenceId: UUID!) {
          inventoryItem_update(id: $id, data: { reservedQuantity: $reservedQuantity, updatedAt: $updatedAt })
          stockMovement_insert(data: {
            businessId: $businessId, branchId: $branchId, productId: $productId, userId: $userId,
            movementType: "PICKUP_RESERVE", quantityChange: 0,
            quantityBefore: ${item.onHandBefore}, quantityAfter: ${item.onHandBefore},
            reason: $reason, referenceId: $referenceId
          })
        }`,
        {
          id: item.inventoryItemId,
          reservedQuantity: item.reservedBefore + item.quantity,
          updatedAt: now,
          businessId,
          branchId: branch.id,
          productId: item.productId,
          userId: isValidUuid(actorUserId) ? actorUserId : null,
          reason: `Store pickup reservation ${reservationCode}`,
          referenceId: reservationId,
        }
      );
    }

    const inserted = await executeAdminGraphql(
      `mutation InsertStoreReservation($id: UUID!, $actorUserId: UUID, $action: String!, $targetId: UUID!, $businessName: String, $reason: String!, $result: String!, $summary: String!, $metadataJson: String!) {
        platformAuditLog_insert(data: {
          id: $id, actorUserId: $actorUserId, action: $action, targetType: "STORE_RESERVATION",
          targetId: $targetId, businessName: $businessName, reason: $reason, result: $result,
          summary: $summary, metadataJson: $metadataJson
        })
      }`,
      {
        id: reservationId,
        actorUserId: isValidUuid(actorUserId) ? actorUserId : null,
        action: "RESERVATION_CREATED",
        targetId: businessId,
        businessName: businessName || null,
        reason: reservationCode,
        result: initialStatus,
        summary: `${reservationCode} • ${cleanName} @ ${branch.name} (${enrichedItems.length} item(s))`,
        metadataJson: JSON.stringify(meta),
      }
    );

    const created = { id: inserted?.platformAuditLog_insert?.id || reservationId, ...meta };

    // Non-blocking WhatsApp reservation confirmation & separate Authentication OTP dispatch
    import("@/lib/messaging/engine")
      .then(async ({ dispatchNotificationEvent }) => {
        await dispatchNotificationEvent({
          businessId,
          branchId: branch.id,
          businessName: businessName || null,
          eventKey: "RESERVATION_CONFIRMATION",
          recipientPhone: normalizedPhone,
          recipientName: cleanName,
          customerId: meta.customerId,
          variables: {
            orderNumber: reservationCode,
            itemSummary: `${enrichedItems.map((i) => `${i.productName} x${i.quantity}`).join(", ")} at ${branch.name}`,
            expiresAt: new Date(expiresAt).toLocaleString("en-IN"),
          },
          referenceType: "STORE_RESERVATION",
          referenceId: created.id,
          idempotencyKey: `pickup-confirm:${created.id}`,
        });
        await dispatchNotificationEvent({
          businessId,
          branchId: branch.id,
          businessName: businessName || null,
          eventKey: "PICKUP_OTP",
          recipientPhone: normalizedPhone,
          recipientName: cleanName,
          customerId: meta.customerId,
          variables: {
            otp: String(otp),
            orderNumber: reservationCode,
          },
          referenceType: "STORE_RESERVATION_OTP",
          referenceId: created.id,
          idempotencyKey: `pickup-otp:${created.id}`,
        });
      })
      .catch(() => null);

    return { ok: true, reservation: created };
  });
}

export async function cancelStoreReservation({
  businessId,
  reservationId,
  reason = "Cancelled",
  actorUserId = null,
  isCustomer = false,
  customerAuthUserId = null,
}) {
  const reservation = await getReservationById(reservationId);
  if (!reservation || reservation.businessId !== businessId) {
    return { ok: false, status: 404, code: "NOT_FOUND", message: "Reservation not found." };
  }
  if (!ACTIVE_RESERVATION_STATUSES.includes(reservation.status)) {
    return { ok: false, status: 409, code: "INVALID_STATUS", message: `Cannot cancel a ${reservation.status} reservation.` };
  }
  if (isCustomer) {
    const settings = await getBusinessPickupSettings(businessId);
    if (!settings.allowCustomerCancellation) {
      return { ok: false, status: 403, code: "CANCELLATION_DISABLED", message: "Customer cancellation is disabled by this store." };
    }
    if (!customerAuthUserId || !reservation.customerAuthUserId || reservation.customerAuthUserId !== customerAuthUserId) {
      return { ok: false, status: 403, code: "FORBIDDEN", message: "You can only cancel your own reservation." };
    }
  }

  if (!reservation.stockReleased) {
    await releaseBranchStockForItems({
      businessId: reservation.businessId,
      branchId: reservation.branchId,
      items: reservation.items,
      referenceId: reservation.id,
      reason: `Reservation ${reservation.reservationCode} cancelled`,
      actorUserId,
    });
  }

  const updated = await updateReservationRecord(
    reservation,
    "CANCELLED",
    { stockReleased: true, cancelReason: String(reason || "Cancelled").slice(0, 200) },
    `${reservation.reservationCode} cancelled (${reason})`
  );

  return { ok: true, reservation: sanitizeReservationForPos(updated) };
}

export async function transitionStoreReservation(session, reservationId, targetStatus) {
  const businessId = session.business?.id;
  const reservation = await getReservationById(reservationId);
  if (!reservation || reservation.businessId !== businessId) {
    return { ok: false, status: 404, code: "NOT_FOUND", message: "Reservation not found." };
  }
  if (!canAccessBranchForPickup(session, reservation.branchId)) {
    return {
      ok: false,
      status: 403,
      code: "BRANCH_FORBIDDEN",
      message: `This reservation belongs to ${reservation.branchName || "another branch"}.`,
    };
  }
  const allowed = {
    PENDING: ["CONFIRMED"],
    CONFIRMED: ["READY_FOR_VISIT"],
  };
  if (!allowed[reservation.status]?.includes(targetStatus)) {
    return {
      ok: false,
      status: 409,
      code: "INVALID_TRANSITION",
      message: `Cannot transition ${reservation.status} to ${targetStatus}.`,
    };
  }
  const updated = await updateReservationRecord(
    reservation,
    targetStatus,
    targetStatus === "CONFIRMED" ? { approvedByUserId: session.user.id } : {},
    `${reservation.reservationCode} -> ${targetStatus}`
  );
  return { ok: true, reservation: sanitizeReservationForPos(updated) };
}

export function sanitizeReservationForPos(reservation) {
  if (!reservation) return null;
  return {
    id: reservation.id,
    reservationCode: reservation.reservationCode,
    status: reservation.status,
    businessId: reservation.businessId,
    branchId: reservation.branchId,
    branchName: reservation.branchName,
    branchAddress: reservation.branchAddress,
    branchPhone: reservation.branchPhone,
    customerName: reservation.customerName,
    items: Array.isArray(reservation.items) ? reservation.items : [],
    totalEstimatedAmount: Number(reservation.totalEstimatedAmount || 0),
    expiresAt: reservation.expiresAt || null,
    completedSaleId: reservation.completedSaleId || null,
    completedSaleNumber: reservation.completedSaleNumber || null,
    notes: reservation.notes || "",
    createdAt: reservation.createdAt,
    updatedAt: reservation.updatedAt,
  };
}

export function canAccessBranchForPickup(session, reservationBranchId) {
  if (!session) return false;
  const perms = getPickupPermissionsForSession(session);
  if (perms.isOwnerOrAdmin) return true;
  const activeBranchId = session.branch?.id || session.user?.branchId || null;
  return Boolean(activeBranchId && reservationBranchId && activeBranchId === reservationBranchId);
}

export async function verifyReservationByCodeOrOtp(businessId, { codeOrQr, otp = null, session = null }) {
  await releaseExpiredReservations(businessId);
  const raw = String(codeOrQr || "").trim();
  let code = raw.toUpperCase();
  let parsedOtp = otp !== null && otp !== undefined && String(otp).trim() !== ""
    ? String(otp).trim()
    : null;

  if (raw.toUpperCase().startsWith("VV-PICKUP:")) {
    const parts = raw.split(":");
    code = String(parts[1] || "").trim().toUpperCase();
    parsedOtp = parts[2] ? String(parts[2]).trim() : null;
  }

  if (!code) {
    return {
      ok: false,
      status: 422,
      code: "VALIDATION_ERROR",
      message: "Enter a Reservation ID or scan a valid reservation QR code.",
    };
  }
  if (!parsedOtp) {
    return {
      ok: false,
      status: 422,
      code: "OTP_REQUIRED",
      message: "A valid 6-digit Pickup OTP or complete reservation QR code is required.",
    };
  }

  const list = await listReservations({ businessId });
  const match = list.find((r) => r.reservationCode.toUpperCase() === code);
  if (!match) {
    return { ok: false, status: 404, code: "NOT_FOUND", message: "Reservation ID not found." };
  }
  if (session && !canAccessBranchForPickup(session, match.branchId)) {
    return {
      ok: false,
      status: 403,
      code: "BRANCH_FORBIDDEN",
      message: `This reservation belongs to ${match.branchName || "another branch"}. Switch to the assigned branch to verify it.`,
    };
  }
  if (!ACTIVE_RESERVATION_STATUSES.includes(match.status)) {
    return { ok: false, status: 409, code: "INACTIVE", message: `Reservation is ${match.status}.` };
  }
  const otpTracker = (globalThis.__vvPickupOtpAttempts ||= new Map());
  const attemptKey = `${businessId}:${match.id}`;
  const now = Date.now();
  const state = otpTracker.get(attemptKey);
  if (state && state.lockedUntil > now) {
    return { ok: false, status: 429, code: "OTP_LOCKED", message: "Too many failed OTP attempts. Please wait 15 minutes and try again." };
  }
  const expectedBuf = Buffer.from(String(match.otp || ""), "utf8");
  const providedBuf = Buffer.from(String(parsedOtp || ""), "utf8");
  const otpValid = expectedBuf.length > 0 && expectedBuf.length === providedBuf.length && crypto.timingSafeEqual(expectedBuf, providedBuf);
  if (!otpValid) {
    const prevCount = state && state.lockedUntil <= now ? (state.count || 0) : (state?.count || 0);
    const nextCount = prevCount + 1;
    otpTracker.set(attemptKey, {
      count: nextCount,
      lockedUntil: nextCount >= 5 ? now + 15 * 60_000 : 0,
    });
    return { ok: false, status: 403, code: "INVALID_OTP", message: "Invalid pickup OTP." };
  }
  otpTracker.delete(attemptKey);
  return { ok: true, reservation: sanitizeReservationForPos(match) };
}

/**
 * Converts a verified in-store reservation into a REAL POS SaleOrder.
 * Releases reservedQuantity first so stock is deducted solely by the real POS transaction.
 * Supports partial purchase quantities.
 */
export async function convertReservationToPosSale(session, { reservationId, otp, items = null, paymentMethod = "CASH", amountPaid = null, referenceNumber = null }) {
  const businessId = session.business?.id;
  await releaseExpiredReservations(businessId);
  const reservation = await getReservationById(reservationId);
  if (!reservation || reservation.businessId !== businessId) {
    return { ok: false, status: 404, code: "NOT_FOUND", message: "Reservation not found." };
  }
  if (!canAccessBranchForPickup(session, reservation.branchId)) {
    return {
      ok: false,
      status: 403,
      code: "BRANCH_FORBIDDEN",
      message: `This reservation belongs to ${reservation.branchName || "another branch"}. Only authorized staff at that branch or Owner/Admin can complete it.`,
    };
  }
  if (!ACTIVE_RESERVATION_STATUSES.includes(reservation.status)) {
    return { ok: false, status: 409, code: "INACTIVE", message: `Reservation is ${reservation.status}.` };
  }
  const cleanOtp = String(otp || "").trim();
  if (!cleanOtp || cleanOtp !== String(reservation.otp)) {
    return { ok: false, status: 403, code: "INVALID_OTP", message: "A valid pickup OTP is required and must match this reservation." };
  }

  // Determine purchase quantities (full or partial)
  const purchaseItems = [];
  if (Array.isArray(items) && items.length > 0) {
    for (const reqItem of items) {
      const qty = Math.floor(Number(reqItem.quantity || 0));
      const reservedItem = reservation.items.find((ri) => ri.productId === reqItem.productId);
      if (!reservedItem || qty <= 0) continue;
      purchaseItems.push({ productId: reqItem.productId, quantity: Math.min(qty, reservedItem.quantity) });
    }
  } else {
    for (const ri of reservation.items) {
      purchaseItems.push({ productId: ri.productId, quantity: ri.quantity });
    }
  }

  if (purchaseItems.length === 0) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Select at least one reserved item to bill." };
  }

  // Release reserved stock first so real POS sale deducts cleanly
  if (!reservation.stockReleased) {
    await releaseBranchStockForItems({
      businessId,
      branchId: reservation.branchId,
      items: reservation.items,
      referenceId: reservation.id,
      reason: `Converted reservation ${reservation.reservationCode} to POS sale`,
      actorUserId: session.user.id,
    });
  }

  const { createSaleOrder } = await import("@/lib/pos/service");
  const saleRes = await createSaleOrder(session, {
    branchId: reservation.branchId,
    customerId: reservation.customerId || null,
    idempotencyKey: `pickup-sale:${reservation.id}`,
    status: "COMPLETED",
    orderDiscount: 0,
    offerCodes: [],
    redeemPoints: 0,
    paymentMethod,
    amountPaid,
    referenceNumber,
    notes: `In-store pickup conversion for ${reservation.reservationCode}`,
    transactionType: "POS_COUNTER",
    items: purchaseItems.map((i) => ({ productId: i.productId, quantity: i.quantity, discountAmount: 0 })),
  });

  if (!saleRes.ok) {
    // Re-reserve if POS billing failed so stock remains protected
    if (!reservation.stockReleased) {
      await reserveBranchStockForItems({
        businessId,
        branchId: reservation.branchId,
        items: reservation.items,
        referenceId: reservation.id,
        reason: `Re-reserved reservation ${reservation.reservationCode} after POS billing failure`,
        actorUserId: session.user.id,
      }).catch(() => null);
    }
    return saleRes;
  }

  const sale = saleRes.detail?.sale;
  const updated = await updateReservationRecord(
    reservation,
    "COMPLETED",
    {
      stockReleased: true,
      completedSaleId: sale?.id || null,
      completedSaleNumber: sale?.saleNumber || null,
    },
    `${reservation.reservationCode} completed via POS ${sale?.saleNumber || ""}`
  );

  return { ok: true, reservation: sanitizeReservationForPos(updated), sale: saleRes.detail };
}

export async function getBusinessPickupOverview(businessId) {
  const [policy, settings, entitlement, reservations] = await Promise.all([
    getGlobalPickupPolicy(),
    getBusinessPickupSettings(businessId),
    checkPickupEntitlement(businessId),
    listReservations({ businessId }),
  ]);

  const counts = {
    total: reservations.length,
    PENDING: 0,
    CONFIRMED: 0,
    READY_FOR_VISIT: 0,
    COMPLETED: 0,
    CANCELLED: 0,
    EXPIRED: 0,
  };
  const byBranchMap = new Map();

  for (const r of reservations) {
    counts[r.status] = (counts[r.status] || 0) + 1;
    const key = r.branchId || "UNKNOWN";
    const cur = byBranchMap.get(key) || {
      branchId: r.branchId,
      branchName: r.branchName || "Branch",
      active: 0,
      completed: 0,
      cancelled: 0,
      expired: 0,
    };
    if (ACTIVE_RESERVATION_STATUSES.includes(r.status)) cur.active += 1;
    else if (r.status === "COMPLETED") cur.completed += 1;
    else if (r.status === "CANCELLED") cur.cancelled += 1;
    else if (r.status === "EXPIRED") cur.expired += 1;
    byBranchMap.set(key, cur);
  }

  return {
    policy,
    settings,
    entitlement,
    counts,
    branchReports: Array.from(byBranchMap.values()),
    reservations: reservations.map(sanitizeReservationForPos),
  };
}

export async function getSuperAdminPickupOverview() {
  const [policy, reservations, bizData] = await Promise.all([
    getGlobalPickupPolicy(),
    listReservations({}),
    executeAdminGraphql(`query GetBizForPickupAdmin { businesses { id name status } }`, {}),
  ]);

  const bizMap = new Map((bizData?.businesses || []).map((b) => [b.id, b.name]));
  const byBiz = new Map();
  for (const r of reservations) {
    const cur = byBiz.get(r.businessId) || {
      businessId: r.businessId,
      businessName: bizMap.get(r.businessId) || "Business",
      total: 0,
      active: 0,
      completed: 0,
      cancelledOrExpired: 0,
    };
    cur.total += 1;
    if (ACTIVE_RESERVATION_STATUSES.includes(r.status)) cur.active += 1;
    else if (r.status === "COMPLETED") cur.completed += 1;
    else cur.cancelledOrExpired += 1;
    byBiz.set(r.businessId, cur);
  }

  return {
    policy,
    totals: {
      totalReservations: reservations.length,
      active: reservations.filter((r) => ACTIVE_RESERVATION_STATUSES.includes(r.status)).length,
      completed: reservations.filter((r) => r.status === "COMPLETED").length,
      expired: reservations.filter((r) => r.status === "EXPIRED").length,
      cancelled: reservations.filter((r) => r.status === "CANCELLED").length,
    },
    businesses: Array.from(byBiz.values()),
  };
}
