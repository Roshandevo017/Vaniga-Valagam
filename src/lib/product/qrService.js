import crypto from "node:crypto";
import { hasPermission, USER_ROLES } from "@/lib/auth/rbac";
import { isValidUuid } from "@/lib/branch/service";
import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";

export const QR_TARGET_TYPE = "PRODUCT_QR";
export const QR_AUDIT_TARGET_TYPE = "PRODUCT_QR_AUDIT";
export const DEFAULT_BRAND_COLOR = "#0f766e";

const QR_REF_REGEX = /^[A-Za-z0-9._~-]{6,64}$/;
const HEX_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;

export const DEFAULT_QR_LABEL_SETTINGS = {
  showSku: false,
  showStock: false,
  showContact: true,
  showLocation: true,
  showPriceOnLabel: true,
  showImageOnLabel: true,
  showDescriptionOnLabel: false,
  brandColor: DEFAULT_BRAND_COLOR,
};

export function getQrPermissionsForSession(session) {
  const perms = session?.user?.permissions || [];
  const role = session?.user?.role;
  const isBusinessWide =
    role === USER_ROLES.BUSINESS_OWNER ||
    role === USER_ROLES.BUSINESS_ADMIN ||
    role === USER_ROLES.SUPER_ADMIN;

  const canRead =
    hasPermission(perms, "product:qr:read") ||
    hasPermission(perms, "inventory:read") ||
    hasPermission(perms, "inventory:write");
  const canManage =
    hasPermission(perms, "product:qr:manage") ||
    hasPermission(perms, "inventory:write");
  const canPrint =
    hasPermission(perms, "product:qr:print") ||
    hasPermission(perms, "inventory:read") ||
    hasPermission(perms, "inventory:write");

  return { canRead, canManage, canPrint, isBusinessWide };
}

export function generateSecureQrRef() {
  const bytes = crypto.randomBytes(16);
  const token = bytes.toString("base64url");
  return `vv_${token}`;
}

export function extractQrRefFromInput(raw) {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Support scanning full /p/<ref> URLs as well as raw QR references
  try {
    if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
      const parsed = new URL(trimmed);
      const match = parsed.pathname.match(/\/p\/([^/?#]+)/);
      if (match && match[1]) {
        return decodeURIComponent(match[1]).trim();
      }
      return null;
    }
  } catch {
    // Fall through to raw regex validation
  }

  if (trimmed.startsWith("/p/")) {
    const part = trimmed.slice(3).split(/[?#]/)[0];
    try {
      return decodeURIComponent(part).trim();
    } catch {
      return null;
    }
  }

  return trimmed;
}

export function validateQrRef(raw) {
  const candidate = extractQrRefFromInput(raw);
  if (!candidate || !QR_REF_REGEX.test(candidate)) {
    return {
      valid: false,
      message: "QR identifier must be 6–64 URL-safe characters (letters, numbers, ., _, ~, -).",
    };
  }
  return { valid: true, qrRef: candidate };
}

export function sanitizeBrandColor(raw) {
  const str = String(raw || "").trim();
  return HEX_COLOR_REGEX.test(str) ? str : DEFAULT_BRAND_COLOR;
}

export function normalizeLabelSettings(raw = {}, base = DEFAULT_QR_LABEL_SETTINGS) {
  const src = raw && typeof raw === "object" ? raw : {};
  return {
    showSku: typeof src.showSku === "boolean" ? src.showSku : base.showSku,
    showStock: typeof src.showStock === "boolean" ? src.showStock : base.showStock,
    showContact: typeof src.showContact === "boolean" ? src.showContact : base.showContact,
    showLocation: typeof src.showLocation === "boolean" ? src.showLocation : base.showLocation,
    showPriceOnLabel:
      typeof src.showPriceOnLabel === "boolean" ? src.showPriceOnLabel : base.showPriceOnLabel,
    showImageOnLabel:
      typeof src.showImageOnLabel === "boolean" ? src.showImageOnLabel : base.showImageOnLabel,
    showDescriptionOnLabel:
      typeof src.showDescriptionOnLabel === "boolean"
        ? src.showDescriptionOnLabel
        : base.showDescriptionOnLabel,
    brandColor: sanitizeBrandColor(src.brandColor ?? base.brandColor),
  };
}

export function buildPublicProductQrPath(qrRef) {
  return `/p/${encodeURIComponent(qrRef)}`;
}

export function buildPublicProductQrUrl(qrRef, origin = "") {
  const path = buildPublicProductQrPath(qrRef);
  const cleanOrigin = String(origin || "").replace(/\/+$/, "");
  return cleanOrigin ? `${cleanOrigin}${path}` : path;
}

function safeParseJson(raw) {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function normalizeQrRecord(row) {
  if (!row) return null;
  const meta = safeParseJson(row.metadataJson);
  return {
    id: row.id,
    qrRef: row.reason || meta.qrRef || "",
    productId: row.targetId || meta.productId || null,
    businessId: meta.businessId || null,
    status: row.result || "ACTIVE",
    source: meta.source || "AUTO",
    previousQrRef: meta.previousQrRef || null,
    labelSettings: normalizeLabelSettings(meta.labelSettings),
    action: row.action,
    createdAt: row.createdAt,
    updatedAt: meta.updatedAt || row.createdAt,
  };
}

const Q_FIND_QR_BY_REF = `
  query FindProductQrByRef($qrRef: String!) {
    platformAuditLogs(
      where: {
        _and: [
          { targetType: { eq: "${QR_TARGET_TYPE}" } },
          { reason: { eq: $qrRef } }
        ]
      }
      limit: 5
    ) {
      id
      action
      targetType
      targetId
      businessName
      reason
      result
      summary
      metadataJson
      createdAt
    }
  }
`;

const Q_LIST_QR_BY_PRODUCT = `
  query ListProductQrByProduct($productId: UUID!) {
    platformAuditLogs(
      where: {
        _and: [
          { targetType: { eq: "${QR_TARGET_TYPE}" } },
          { targetId: { eq: $productId } }
        ]
      }
      orderBy: [{ createdAt: DESC }]
      limit: 20
    ) {
      id
      action
      targetType
      targetId
      businessName
      reason
      result
      summary
      metadataJson
      createdAt
    }
  }
`;

const Q_LIST_QR_BY_BUSINESS = `
  query ListProductQrByBusiness {
    platformAuditLogs(
      where: { targetType: { eq: "${QR_TARGET_TYPE}" } }
      orderBy: [{ createdAt: DESC }]
      limit: 1000
    ) {
      id
      action
      targetType
      targetId
      businessName
      reason
      result
      summary
      metadataJson
      createdAt
    }
  }
`;

const M_INSERT_AUDIT_ROW = `
  mutation InsertQrLog(
    $actorUserId: UUID
    $action: String!
    $targetType: String!
    $targetId: UUID
    $businessName: String
    $reason: String
    $result: String!
    $summary: String!
    $metadataJson: String!
  ) {
    platformAuditLog_insert(
      data: {
        actorUserId: $actorUserId
        action: $action
        targetType: $targetType
        targetId: $targetId
        businessName: $businessName
        reason: $reason
        result: $result
        summary: $summary
        metadataJson: $metadataJson
      }
    )
  }
`;

const M_UPDATE_QR_STATUS = `
  mutation UpdateQrStatus(
    $id: UUID!
    $result: String!
    $metadataJson: String!
  ) {
    platformAuditLog_update(
      id: $id
      data: {
        result: $result
        metadataJson: $metadataJson
      }
    )
  }
`;

const Q_GET_PRODUCT_FOR_QR = `
  query GetProductForQr($id: UUID!) {
    product(id: $id) {
      id
      businessId
      branchId
      categoryId
      name
      sku
      barcode
      description
      brand
      unit
      productType
      sellingPrice
      taxRate
      taxInclusive
      hsnCode
      taxClassification
      imageUrl
      variantsJson
      isActive
      category {
        id
        name
      }
    }
  }
`;

const Q_GET_BUSINESS_FOR_QR = `
  query GetBusinessForQr($id: UUID!) {
    business(id: $id) {
      id
      name
      slug
      logoUrl
      email
      phone
      addressLine1
      city
      state
      postalCode
      country
      currency
      status
      isActive
    }
  }
`;

const Q_GET_INVENTORY_FOR_POS_QR = `
  query GetInventoryForPosQr($businessId: UUID!, $branchId: UUID!, $productId: UUID!) {
    inventoryItems(
      where: {
        _and: [
          { businessId: { eq: $businessId } },
          { branchId: { eq: $branchId } },
          { productId: { eq: $productId } }
        ]
      }
      limit: 1
    ) {
      id
      quantityOnHand
      reservedQuantity
    }
  }
`;

const Q_LIST_INVENTORY_FOR_PRODUCT = `
  query ListInventoryForProduct($businessId: UUID!, $productId: UUID!) {
    inventoryItems(
      where: {
        _and: [
          { businessId: { eq: $businessId } },
          { productId: { eq: $productId } }
        ]
      }
    ) {
      quantityOnHand
      reservedQuantity
    }
  }
`;

const Q_GET_BRANCH_FOR_QR = `
  query GetBranchForQr($id: UUID!) {
    branch(id: $id) {
      id
      businessId
      name
      code
      isActive
    }
  }
`;

export async function recordQrAuditEvent({
  actorUserId = null,
  businessId,
  businessName = null,
  productId = null,
  action,
  qrRef = null,
  result = "SUCCESS",
  summary,
  metadata = {},
}) {
  try {
    await executeAdminGraphql(M_INSERT_AUDIT_ROW, {
      actorUserId: actorUserId && isValidUuid(actorUserId) ? actorUserId : null,
      action: String(action || "QR_EVENT").slice(0, 60),
      targetType: QR_AUDIT_TARGET_TYPE,
      targetId: productId && isValidUuid(productId) ? productId : null,
      businessName: businessName ? String(businessName).slice(0, 150) : null,
      reason: qrRef ? String(qrRef).slice(0, 255) : null,
      result: String(result || "SUCCESS").slice(0, 20),
      summary: String(summary || action || "QR event").slice(0, 255),
      metadataJson: JSON.stringify({
        ...metadata,
        businessId,
        productId,
        qrRef,
        recordedAt: new Date().toISOString(),
      }),
    });
  } catch (err) {
    console.error("Failed to record QR audit event:", err?.message || err);
  }
}

export async function findQrRecordsByRef(qrRef) {
  const data = await executeAdminGraphql(Q_FIND_QR_BY_REF, { qrRef });
  return (data?.platformAuditLogs || []).map(normalizeQrRecord).filter(Boolean);
}

export async function isQrRefAlreadyUsed(qrRef) {
  const matches = await findQrRecordsByRef(qrRef);
  return matches.length > 0;
}

export async function getActiveQrForProduct(productId, businessId = null) {
  if (!isValidUuid(productId)) return null;
  const data = await executeAdminGraphql(Q_LIST_QR_BY_PRODUCT, { productId });
  const records = (data?.platformAuditLogs || []).map(normalizeQrRecord).filter(Boolean);
  const filtered = businessId ? records.filter((r) => r.businessId === businessId) : records;
  return filtered.find((r) => r.status === "ACTIVE") || null;
}

export async function listQrMapForBusiness(businessId) {
  const data = await executeAdminGraphql(Q_LIST_QR_BY_BUSINESS);
  const records = (data?.platformAuditLogs || []).map(normalizeQrRecord).filter(Boolean);
  const map = {};
  for (const rec of records) {
    if (rec.businessId !== businessId || !rec.productId) continue;
    // Keep the most recent ACTIVE record, otherwise store latest status if none
    if (rec.status === "ACTIVE" && !map[rec.productId]) {
      map[rec.productId] = rec;
    } else if (!map[rec.productId]) {
      map[rec.productId] = rec;
    }
  }
  return map;
}

export async function createOrReplaceProductQr({
  businessId,
  businessName = null,
  productId,
  actorUserId = null,
  customQrRef = null,
  source = "AUTO",
  allowReplace = false,
  labelSettings = null,
}) {
  if (!isValidUuid(businessId) || !isValidUuid(productId)) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Invalid business or product ID." };
  }

  const existingActive = await getActiveQrForProduct(productId, businessId);
  if (existingActive && !allowReplace) {
    return {
      ok: true,
      alreadyExists: true,
      qr: existingActive,
    };
  }

  let qrRef;
  if (customQrRef !== null && customQrRef !== undefined && String(customQrRef).trim() !== "") {
    const validated = validateQrRef(customQrRef);
    if (!validated.valid) {
      return { ok: false, status: 422, code: "INVALID_QR", message: validated.message };
    }
    const used = await isQrRefAlreadyUsed(validated.qrRef);
    if (used) {
      return {
        ok: false,
        status: 409,
        code: "QR_ALREADY_EXISTS",
        message: "This QR identifier is already assigned or was previously used and cannot be reused.",
      };
    }
    qrRef = validated.qrRef;
  } else {
    // Generate unique CSPRNG QR identifier with collision check
    for (let attempt = 0; attempt < 5; attempt++) {
      const candidate = generateSecureQrRef();
      const used = await isQrRefAlreadyUsed(candidate);
      if (!used) {
        qrRef = candidate;
        break;
      }
    }
    if (!qrRef) {
      return { ok: false, status: 500, code: "QR_GENERATION_FAILED", message: "Unable to generate a unique QR identifier." };
    }
  }

  const nowIso = new Date().toISOString();
  const nextSettings = normalizeLabelSettings(
    labelSettings || existingActive?.labelSettings || DEFAULT_QR_LABEL_SETTINGS
  );

  // If replacing, mark the previous ACTIVE mapping as REPLACED first (never delete it, so old ref can never be reused)
  if (existingActive) {
    await executeAdminGraphql(M_UPDATE_QR_STATUS, {
      id: existingActive.id,
      result: "REPLACED",
      metadataJson: JSON.stringify({
        qrRef: existingActive.qrRef,
        businessId,
        productId,
        source: existingActive.source,
        replacedByQrRef: qrRef,
        labelSettings: existingActive.labelSettings,
        updatedAt: nowIso,
      }),
    });
  }

  const action = existingActive
    ? "QR_REPLACED"
    : source === "MANUAL_ASSIGN" || source === "MANUAL_UPLOAD"
      ? "QR_MANUAL_ASSIGNED"
      : source === "MANUAL_GENERATE"
        ? "QR_MANUAL_GENERATED"
        : "QR_AUTO_CREATED";

  const metadata = {
    qrRef,
    businessId,
    productId,
    source,
    previousQrRef: existingActive?.qrRef || null,
    labelSettings: nextSettings,
    updatedAt: nowIso,
  };

  const res = await executeAdminGraphql(M_INSERT_AUDIT_ROW, {
    actorUserId: actorUserId && isValidUuid(actorUserId) ? actorUserId : null,
    action,
    targetType: QR_TARGET_TYPE,
    targetId: productId,
    businessName: businessName ? String(businessName).slice(0, 150) : null,
    reason: qrRef,
    result: "ACTIVE",
    summary: existingActive
      ? `Replaced QR for product ${productId}`
      : `Assigned QR (${source}) for product ${productId}`,
    metadataJson: JSON.stringify(metadata),
  });

  const auditAction = existingActive
    ? "QR_REPLACED"
    : source === "MANUAL_ASSIGN" || source === "MANUAL_UPLOAD"
      ? "QR_MANUALLY_ASSIGNED"
      : "QR_GENERATED";

  await recordQrAuditEvent({
    actorUserId,
    businessId,
    businessName,
    productId,
    action: auditAction,
    qrRef,
    summary: existingActive
      ? `QR replaced (${existingActive.qrRef} -> ${qrRef})`
      : `QR generated/assigned (${source}): ${qrRef}`,
    metadata: {
      source,
      previousQrRef: existingActive?.qrRef || null,
    },
  });

  return {
    ok: true,
    replaced: Boolean(existingActive),
    qr: {
      id: res?.platformAuditLog_insert?.id || null,
      qrRef,
      productId,
      businessId,
      status: "ACTIVE",
      source,
      previousQrRef: existingActive?.qrRef || null,
      labelSettings: nextSettings,
      action,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  };
}

export async function updateProductQrSettings({
  businessId,
  businessName = null,
  productId,
  actorUserId = null,
  labelSettings,
}) {
  const existing = await getActiveQrForProduct(productId, businessId);
  if (!existing) {
    return { ok: false, status: 404, code: "QR_NOT_FOUND", message: "No active QR found for this product." };
  }
  const mergedSettings = normalizeLabelSettings(labelSettings, existing.labelSettings);
  const nowIso = new Date().toISOString();

  await executeAdminGraphql(M_UPDATE_QR_STATUS, {
    id: existing.id,
    result: "ACTIVE",
    metadataJson: JSON.stringify({
      qrRef: existing.qrRef,
      businessId,
      productId,
      source: existing.source,
      previousQrRef: existing.previousQrRef,
      labelSettings: mergedSettings,
      updatedAt: nowIso,
    }),
  });

  await recordQrAuditEvent({
    actorUserId,
    businessId,
    businessName,
    productId,
    action: "QR_LABEL_CONFIG_UPDATED",
    qrRef: existing.qrRef,
    summary: `Updated QR label & visibility settings for product ${productId}`,
    metadata: { labelSettings: mergedSettings },
  });

  return {
    ok: true,
    qr: {
      ...existing,
      labelSettings: mergedSettings,
      updatedAt: nowIso,
    },
  };
}

export async function deactivateProductQr({
  businessId,
  businessName = null,
  productId,
  actorUserId = null,
  reason = "Deactivated by authorized user",
}) {
  const existing = await getActiveQrForProduct(productId, businessId);
  if (!existing) {
    return { ok: false, status: 404, code: "QR_NOT_FOUND", message: "No active QR found for this product." };
  }
  const nowIso = new Date().toISOString();

  await executeAdminGraphql(M_UPDATE_QR_STATUS, {
    id: existing.id,
    result: "DEACTIVATED",
    metadataJson: JSON.stringify({
      qrRef: existing.qrRef,
      businessId,
      productId,
      source: existing.source,
      previousQrRef: existing.previousQrRef,
      labelSettings: existing.labelSettings,
      deactivatedAt: nowIso,
      deactivationReason: String(reason || "").slice(0, 200),
      updatedAt: nowIso,
    }),
  });

  await recordQrAuditEvent({
    actorUserId,
    businessId,
    businessName,
    productId,
    action: "QR_DEACTIVATED",
    qrRef: existing.qrRef,
    summary: `Deactivated QR ${existing.qrRef}`,
    metadata: { reason: String(reason || "").slice(0, 200) },
  });

  return {
    ok: true,
    qr: {
      ...existing,
      status: "DEACTIVATED",
      updatedAt: nowIso,
    },
  };
}

export async function resolvePublicProductByQrRef(rawRef) {
  const validated = validateQrRef(rawRef);
  if (!validated.valid) {
    return {
      ok: false,
      status: 404,
      code: "QR_NOT_FOUND",
      message: "This product QR code is invalid or unavailable.",
    };
  }

  const matches = await findQrRecordsByRef(validated.qrRef);
  const activeMapping = matches.find((m) => m.status === "ACTIVE");
  if (!activeMapping || !activeMapping.productId || !activeMapping.businessId) {
    return {
      ok: false,
      status: 404,
      code: "QR_NOT_FOUND",
      message: "This product QR code is invalid or no longer active.",
    };
  }

  const [prodData, bizData] = await Promise.all([
    executeAdminGraphql(Q_GET_PRODUCT_FOR_QR, { id: activeMapping.productId }),
    executeAdminGraphql(Q_GET_BUSINESS_FOR_QR, { id: activeMapping.businessId }),
  ]);

  const product = prodData?.product || null;
  const business = bizData?.business || null;

  if (
    !product ||
    !business ||
    !product.isActive ||
    !business.isActive ||
    (business.status && String(business.status).toUpperCase() !== "ACTIVE") ||
    product.businessId !== business.id ||
    product.businessId !== activeMapping.businessId
  ) {
    return {
      ok: false,
      status: 404,
      code: "PRODUCT_UNAVAILABLE",
      message: "This product is currently unavailable.",
    };
  }

  const settings = normalizeLabelSettings(activeMapping.labelSettings);

  // Only reveal broad availability status (never exact branch inventory counts) if enabled
  let availability = null;
  if (settings.showStock) {
    try {
      const invData = await executeAdminGraphql(Q_LIST_INVENTORY_FOR_PRODUCT, {
        businessId: business.id,
        productId: product.id,
      });
      const totalAvailable = (invData?.inventoryItems || []).reduce(
        (sum, row) => sum + Math.max(0, Number(row.quantityOnHand || 0) - Number(row.reservedQuantity || 0)),
        0
      );
      availability = {
        inStock: totalAvailable > 0,
        label: totalAvailable > 0 ? "In Stock" : "Out of Stock",
      };
    } catch {
      availability = null;
    }
  }

  const specs = [];
  if (product.brand) specs.push({ label: "Brand", value: product.brand });
  if (product.category?.name) specs.push({ label: "Category", value: product.category.name });
  if (product.unit) specs.push({ label: "Unit", value: product.unit });
  if (product.productType && product.productType !== "SIMPLE") {
    specs.push({ label: "Type", value: product.productType });
  }

  // Strictly sanitized public response: NO internal IDs, auth UIDs, costPrice, or exact stock quantities
  return {
    ok: true,
    data: {
      qrRef: activeMapping.qrRef,
      business: {
        name: business.name,
        logoUrl: business.logoUrl || null,
        currency: business.currency || "INR",
        brandColor: settings.brandColor,
        contact: settings.showContact
          ? {
              phone: business.phone || null,
              email: business.email || null,
            }
          : null,
        location: settings.showLocation
          ? {
              addressLine1: business.addressLine1 || null,
              city: business.city || null,
              state: business.state || null,
              postalCode: business.postalCode || null,
            }
          : null,
      },
      product: {
        name: product.name,
        description: product.description || null,
        imageUrl: product.imageUrl || null,
        sellingPrice: Number(product.sellingPrice || 0),
        taxInclusive: Boolean(product.taxInclusive),
        sku: settings.showSku ? product.sku : null,
        unit: product.unit || "PCS",
        specs,
        availability,
      },
    },
  };
}

export async function resolvePosProductByQrRef(session, rawRef, branchId) {
  if (!session?.authenticated || !session?.business?.id) {
    return { ok: false, status: 401, code: "UNAUTHORIZED", message: "Authentication required." };
  }

  const validated = validateQrRef(rawRef);
  if (!validated.valid) {
    return { ok: false, status: 422, code: "INVALID_QR", message: "Invalid QR code format." };
  }

  if (!isValidUuid(branchId)) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Please select a valid branch first." };
  }

  const perms = session?.user?.permissions || [];
  const role = session?.user?.role;
  const isBusinessWide =
    role === USER_ROLES.BUSINESS_OWNER ||
    role === USER_ROLES.BUSINESS_ADMIN ||
    role === USER_ROLES.SUPER_ADMIN;

  if (!isBusinessWide) {
    const allowed = new Set((session.authorizedBranches || []).map((b) => b.id));
    if (!allowed.has(branchId)) {
      return {
        ok: false,
        status: 403,
        code: "FORBIDDEN",
        message: "You are not authorized to scan products for the selected branch.",
      };
    }
  }

  const branchData = await executeAdminGraphql(Q_GET_BRANCH_FOR_QR, { id: branchId });
  const branch = branchData?.branch || null;
  if (!branch || branch.businessId !== session.business.id) {
    return {
      ok: false,
      status: 403,
      code: "FORBIDDEN",
      message: "Selected branch does not belong to your active business.",
    };
  }

  const matches = await findQrRecordsByRef(validated.qrRef);
  const activeMapping = matches.find((m) => m.status === "ACTIVE");
  if (!activeMapping) {
    return {
      ok: false,
      status: 404,
      code: "QR_NOT_FOUND",
      message: "QR code is not recognized or has been deactivated.",
    };
  }

  // Strict multi-business tenant isolation
  if (activeMapping.businessId !== session.business.id) {
    return {
      ok: false,
      status: 403,
      code: "CROSS_BUSINESS_QR",
      message: "This QR code belongs to a different business and cannot be scanned here.",
    };
  }

  const prodData = await executeAdminGraphql(Q_GET_PRODUCT_FOR_QR, { id: activeMapping.productId });
  const product = prodData?.product || null;
  if (!product || product.businessId !== session.business.id) {
    return {
      ok: false,
      status: 404,
      code: "PRODUCT_NOT_FOUND",
      message: "Linked product was not found in this business.",
    };
  }

  if (!product.isActive) {
    return {
      ok: false,
      status: 409,
      code: "PRODUCT_ARCHIVED",
      message: `"${product.name}" is archived/inactive and cannot be billed.`,
    };
  }

  if (product.branchId && product.branchId !== branchId) {
    return {
      ok: false,
      status: 403,
      code: "WRONG_BRANCH_PRODUCT",
      message: `"${product.name}" is restricted to a different branch.`,
    };
  }

  const invData = await executeAdminGraphql(Q_GET_INVENTORY_FOR_POS_QR, {
    businessId: session.business.id,
    branchId,
    productId: product.id,
  });
  const inv = (invData?.inventoryItems || [])[0] || null;
  const quantityOnHand = Number(inv?.quantityOnHand || 0);
  const reservedQuantity = Number(inv?.reservedQuantity || 0);
  const available = Math.max(0, quantityOnHand - reservedQuantity);

  return {
    ok: true,
    product: {
      id: product.id,
      branchId: product.branchId,
      name: product.name,
      sku: product.sku,
      barcode: product.barcode,
      unit: product.unit,
      sellingPrice: Number(product.sellingPrice || 0),
      taxRate: Number(product.taxRate || 0),
      taxInclusive: Boolean(product.taxInclusive),
      hsnCode: product.hsnCode,
      taxClassification: product.taxClassification || "TAXABLE",
      imageUrl: product.imageUrl || null,
    },
    stock: {
      quantityOnHand,
      reservedQuantity,
      available,
      inStock: available > 0,
    },
    branch: {
      id: branch.id,
      name: branch.name,
      code: branch.code,
    },
    qrRef: activeMapping.qrRef,
  };
}
