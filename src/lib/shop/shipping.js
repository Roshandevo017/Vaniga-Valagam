const UUID_REGEX =
  /^(?:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|[0-9a-f]{32})$/i;
const PINCODE_PATTERN_REGEX = /^[a-z0-9]{3,10}\*?$/i;

export const SHIPPING_PROVIDERS = [
  { id: "INTERNAL", label: "Internal Delivery & Zone Rules", isExternal: false },
];

export const SHIPPING_METHOD_TYPES = [
  { id: "FLAT_RATE", label: "Flat Rate Delivery" },
  { id: "LOCAL_DELIVERY", label: "Local Delivery" },
  { id: "EXPRESS", label: "Express Delivery" },
  { id: "FREE_SHIPPING", label: "Free Shipping" },
];

export const PINCODE_SERVICEABILITY_MODES = [
  { id: "ALL", label: "All Pincodes (Nationwide / Unrestricted)" },
  { id: "ZONE_ONLY", label: "Configured Delivery Zones Only" },
  { id: "WHITELIST", label: "Pincode Whitelist Only" },
  { id: "BLACKLIST", label: "All Except Blocked Pincodes" },
];

const METHOD_TYPE_IDS = new Set(SHIPPING_METHOD_TYPES.map((m) => m.id));
const SERVICEABILITY_MODE_IDS = new Set(PINCODE_SERVICEABILITY_MODES.map((m) => m.id));

function isValidUuid(value) {
  return UUID_REGEX.test(String(value || "").trim());
}

function cleanText(value, maxLen) {
  if (value === null || value === undefined) return "";
  return String(value).replace(/\r\n/g, " ").replace(/\n+/g, " ").trim().slice(0, maxLen);
}

export function parsePincodeList(raw) {
  const arr = Array.isArray(raw)
    ? raw
    : String(raw || "")
        .split(/[\s,;]+/)
        .map((s) => s.trim())
        .filter(Boolean);
  const seen = new Set();
  const out = [];
  for (const item of arr) {
    const norm = String(item).trim().toUpperCase();
    if (!norm || seen.has(norm)) continue;
    seen.add(norm);
    out.push(norm);
  }
  return out;
}

export function normalizeShippingConfig(rawConfig, fallbackBranchId = null) {
  const src = rawConfig && typeof rawConfig === "object" ? rawConfig : {};
  const existingShipping = src.shippingConfig && typeof src.shippingConfig === "object"
    ? src.shippingConfig
    : {};

  const legacyFee = Number(src.deliveryFee ?? 0) || 0;
  const legacyFreeAbove =
    src.freeDeliveryAbove !== null &&
    src.freeDeliveryAbove !== undefined &&
    src.freeDeliveryAbove !== ""
      ? Number(src.freeDeliveryAbove)
      : null;
  const legacyMinOrder = Number(src.minOrderAmount ?? 0) || 0;
  const legacyEst = cleanText(src.estimatedDeliveryText || "2-4 business days", 120) || "2-4 business days";

  const methods =
    Array.isArray(existingShipping.methods) && existingShipping.methods.length > 0
      ? existingShipping.methods.map((m, idx) => ({
          id: String(m.id || `method-${idx + 1}`),
          name: cleanText(m.name || "Standard Delivery", 80),
          type: METHOD_TYPE_IDS.has(m.type) ? m.type : "FLAT_RATE",
          isActive: m.isActive !== false,
          charge: Math.max(0, Number(m.charge ?? 0) || 0),
          freeAbove:
            m.freeAbove !== null && m.freeAbove !== undefined && m.freeAbove !== ""
              ? Math.max(0, Number(m.freeAbove))
              : null,
          minOrderAmount: Math.max(0, Number(m.minOrderAmount ?? 0) || 0),
          estimatedDeliveryText: cleanText(m.estimatedDeliveryText || legacyEst, 120),
          description: cleanText(m.description || "", 200),
        }))
      : [
          {
            id: "standard-delivery",
            name: "Standard Delivery",
            type: legacyFee === 0 ? "FREE_SHIPPING" : "FLAT_RATE",
            isActive: true,
            charge: legacyFee,
            freeAbove: legacyFreeAbove,
            minOrderAmount: legacyMinOrder,
            estimatedDeliveryText: legacyEst,
            description: "Standard doorstep delivery",
          },
        ];

  const zones = Array.isArray(existingShipping.zones)
    ? existingShipping.zones.map((z, idx) => ({
        id: String(z.id || `zone-${idx + 1}`),
        name: cleanText(z.name || `Zone ${idx + 1}`, 80),
        isActive: z.isActive !== false,
        pincodes: parsePincodeList(z.pincodes),
        states: Array.isArray(z.states)
          ? z.states.map((s) => cleanText(s, 80)).filter(Boolean)
          : String(z.states || "")
              .split(",")
              .map((s) => cleanText(s, 80))
              .filter(Boolean),
        chargeOverride:
          z.chargeOverride !== null && z.chargeOverride !== undefined && z.chargeOverride !== ""
            ? Math.max(0, Number(z.chargeOverride))
            : null,
        freeAboveOverride:
          z.freeAboveOverride !== null &&
          z.freeAboveOverride !== undefined &&
          z.freeAboveOverride !== ""
            ? Math.max(0, Number(z.freeAboveOverride))
            : null,
        estimatedDeliveryText: cleanText(z.estimatedDeliveryText || "", 120),
        fulfillmentBranchId:
          z.fulfillmentBranchId && isValidUuid(z.fulfillmentBranchId)
            ? String(z.fulfillmentBranchId)
            : null,
      }))
    : [];

  const svc = existingShipping.pincodeServiceability || {};
  const mode = SERVICEABILITY_MODE_IDS.has(svc.mode) ? svc.mode : "ALL";

  const pickup = existingShipping.pickup || {};
  const pickupBranchIds = Array.isArray(pickup.branchIds)
    ? pickup.branchIds.filter(isValidUuid)
    : [];

  return {
    isShippingEnabled: existingShipping.isShippingEnabled !== false,
    providerCode: String(existingShipping.providerCode || "INTERNAL").toUpperCase(),
    defaultFulfillmentBranchId:
      existingShipping.defaultFulfillmentBranchId && isValidUuid(existingShipping.defaultFulfillmentBranchId)
        ? existingShipping.defaultFulfillmentBranchId
        : fallbackBranchId || null,
    methods,
    zones,
    pincodeServiceability: {
      mode,
      allowedPincodes: parsePincodeList(svc.allowedPincodes),
      blockedPincodes: parsePincodeList(svc.blockedPincodes),
    },
    pickup: {
      isEnabled: Boolean(pickup.isEnabled),
      instructions: cleanText(pickup.instructions || "Bring your order number for counter pickup.", 300),
      readyInText: cleanText(pickup.readyInText || "Ready in 2–4 hours", 120),
      branchIds: pickupBranchIds,
    },
  };
}

export function validateShippingConfigPayload(input, validBranchIds = new Set()) {
  const fieldErrors = {};
  const isShippingEnabled = input?.isShippingEnabled !== false;
  const providerCode = String(input?.providerCode || "INTERNAL")
    .trim()
    .toUpperCase();
  const rawDefaultBranch = input?.defaultFulfillmentBranchId;
  const defaultFulfillmentBranchId =
    rawDefaultBranch &&
    String(rawDefaultBranch).trim() !== "" &&
    String(rawDefaultBranch).trim() !== "null" &&
    String(rawDefaultBranch).trim() !== "undefined"
      ? String(rawDefaultBranch).trim()
      : null;

  if (defaultFulfillmentBranchId) {
    if (!isValidUuid(defaultFulfillmentBranchId)) {
      fieldErrors.defaultFulfillmentBranchId = "Invalid default fulfillment branch ID.";
    } else if (validBranchIds.size > 0 && !validBranchIds.has(defaultFulfillmentBranchId)) {
      fieldErrors.defaultFulfillmentBranchId =
        "Selected fulfillment branch does not belong to this business.";
    }
  }

  const rawMethods = Array.isArray(input?.methods) ? input.methods : [];
  if (rawMethods.length === 0) {
    fieldErrors.methods = "At least one shipping method is required.";
  }

  const methods = rawMethods.map((m, idx) => {
    const name = cleanText(m?.name || "", 80);
    const type = String(m?.type || "FLAT_RATE").trim().toUpperCase();
    const charge = Number(m?.charge ?? 0);
    const freeAbove =
      m?.freeAbove !== null && m?.freeAbove !== undefined && m?.freeAbove !== ""
        ? Number(m.freeAbove)
        : null;
    const minOrderAmount = Number(m?.minOrderAmount ?? 0);
    const estimatedDeliveryText = cleanText(m?.estimatedDeliveryText || "", 120);

    if (name.length < 2) {
      fieldErrors[`methods.${idx}.name`] = `Method #${idx + 1} name must be at least 2 characters.`;
    }
    if (!METHOD_TYPE_IDS.has(type)) {
      fieldErrors[`methods.${idx}.type`] = `Method #${idx + 1} has an invalid type.`;
    }
    if (!Number.isFinite(charge) || charge < 0) {
      fieldErrors[`methods.${idx}.charge`] = `Method #${idx + 1} charge must be 0 or greater.`;
    }
    if (freeAbove !== null && (!Number.isFinite(freeAbove) || freeAbove < 0)) {
      fieldErrors[`methods.${idx}.freeAbove`] = `Method #${idx + 1} free threshold must be 0 or greater.`;
    }
    if (!Number.isFinite(minOrderAmount) || minOrderAmount < 0) {
      fieldErrors[`methods.${idx}.minOrderAmount`] = `Method #${idx + 1} minimum order must be 0 or greater.`;
    }

    return {
      id: cleanText(m?.id || `method-${idx + 1}`, 60) || `method-${idx + 1}`,
      name: name || `Method ${idx + 1}`,
      type: METHOD_TYPE_IDS.has(type) ? type : "FLAT_RATE",
      isActive: m?.isActive !== false,
      charge: type === "FREE_SHIPPING" ? 0 : Math.round(charge * 100) / 100,
      freeAbove: freeAbove !== null ? Math.round(freeAbove * 100) / 100 : null,
      minOrderAmount: Math.round(minOrderAmount * 100) / 100,
      estimatedDeliveryText: estimatedDeliveryText || "2-4 business days",
      description: cleanText(m?.description || "", 200),
    };
  });

  const rawZones = Array.isArray(input?.zones) ? input.zones : [];
  const zones = rawZones.map((z, idx) => {
    const name = cleanText(z?.name || "", 80);
    const pincodes = parsePincodeList(z?.pincodes);
    for (const pin of pincodes) {
      if (!PINCODE_PATTERN_REGEX.test(pin)) {
        fieldErrors[`zones.${idx}.pincodes`] = `Zone #${idx + 1} contains invalid pincode "${pin}".`;
        break;
      }
    }
    const branchOverride = z?.fulfillmentBranchId ? String(z.fulfillmentBranchId).trim() : null;
    if (branchOverride) {
      if (!isValidUuid(branchOverride) || (validBranchIds.size > 0 && !validBranchIds.has(branchOverride))) {
        fieldErrors[`zones.${idx}.fulfillmentBranchId`] = `Zone #${idx + 1} has an invalid fulfillment branch.`;
      }
    }
    const chargeOverride =
      z?.chargeOverride !== null && z?.chargeOverride !== undefined && z?.chargeOverride !== ""
        ? Number(z.chargeOverride)
        : null;
    const freeAboveOverride =
      z?.freeAboveOverride !== null &&
      z?.freeAboveOverride !== undefined &&
      z?.freeAboveOverride !== ""
        ? Number(z.freeAboveOverride)
        : null;

    if (chargeOverride !== null && (!Number.isFinite(chargeOverride) || chargeOverride < 0)) {
      fieldErrors[`zones.${idx}.chargeOverride`] = `Zone #${idx + 1} charge override must be 0 or greater.`;
    }
    if (freeAboveOverride !== null && (!Number.isFinite(freeAboveOverride) || freeAboveOverride < 0)) {
      fieldErrors[`zones.${idx}.freeAboveOverride`] = `Zone #${idx + 1} free threshold must be 0 or greater.`;
    }

    return {
      id: cleanText(z?.id || `zone-${idx + 1}`, 60) || `zone-${idx + 1}`,
      name: name || `Zone ${idx + 1}`,
      isActive: z?.isActive !== false,
      pincodes,
      states: Array.isArray(z?.states)
        ? z.states.map((s) => cleanText(s, 80)).filter(Boolean)
        : String(z?.states || "")
            .split(",")
            .map((s) => cleanText(s, 80))
            .filter(Boolean),
      chargeOverride: chargeOverride !== null ? Math.round(chargeOverride * 100) / 100 : null,
      freeAboveOverride:
        freeAboveOverride !== null ? Math.round(freeAboveOverride * 100) / 100 : null,
      estimatedDeliveryText: cleanText(z?.estimatedDeliveryText || "", 120),
      fulfillmentBranchId: branchOverride || null,
    };
  });

  const svc = input?.pincodeServiceability || {};
  const mode = String(svc.mode || "ALL").trim().toUpperCase();
  if (!SERVICEABILITY_MODE_IDS.has(mode)) {
    fieldErrors.serviceabilityMode = "Invalid pincode serviceability mode.";
  }
  const allowedPincodes = parsePincodeList(svc.allowedPincodes);
  const blockedPincodes = parsePincodeList(svc.blockedPincodes);
  for (const pin of [...allowedPincodes, ...blockedPincodes]) {
    if (!PINCODE_PATTERN_REGEX.test(pin)) {
      fieldErrors.pincodes = `Invalid pincode format "${pin}".`;
      break;
    }
  }

  const pickupRaw = input?.pickup || {};
  const pickupBranchIds = (Array.isArray(pickupRaw.branchIds) ? pickupRaw.branchIds : [])
    .map((id) => String(id).trim())
    .filter((id) => isValidUuid(id) && (validBranchIds.size === 0 || validBranchIds.has(id)));

  if (Object.keys(fieldErrors).length > 0) {
    return {
      ok: false,
      status: 422,
      code: "VALIDATION_ERROR",
      message: Object.values(fieldErrors)[0],
      fieldErrors,
    };
  }

  return {
    ok: true,
    data: {
      isShippingEnabled,
      providerCode,
      defaultFulfillmentBranchId,
      methods,
      zones,
      pincodeServiceability: {
        mode,
        allowedPincodes,
        blockedPincodes,
      },
      pickup: {
        isEnabled: Boolean(pickupRaw.isEnabled),
        instructions: cleanText(
          pickupRaw.instructions || "Bring your order number for counter pickup.",
          300
        ),
        readyInText: cleanText(pickupRaw.readyInText || "Ready in 2–4 hours", 120),
        branchIds: pickupBranchIds,
      },
    },
  };
}

function matchesPincodePattern(pincode, pattern) {
  if (!pincode || !pattern) return false;
  const p = String(pincode).trim().toUpperCase();
  const pat = String(pattern).trim().toUpperCase();
  if (pat.endsWith("*")) {
    return p.startsWith(pat.slice(0, -1));
  }
  return p === pat;
}

/**
 * Provider-agnostic shipping quote & serviceability resolver.
 * External shipping providers can be plugged in via `providerCode` without
 * changing the SaleOrder schema or checkout contract.
 */
export function resolveShippingQuote({
  shippingConfig,
  branches = [],
  pincode = "",
  state = "",
  orderSubtotal = 0,
  fulfillmentType = "DELIVERY",
  shippingMethodId = "",
  pickupBranchId = "",
}) {
  const cfg = shippingConfig || normalizeShippingConfig({}, null);
  const branchMap = new Map(branches.map((b) => [b.id, b]));
  const type = String(fulfillmentType || "DELIVERY").trim().toUpperCase();

  if (type === "PICKUP") {
    if (!cfg.pickup?.isEnabled) {
      return {
        ok: false,
        status: 422,
        error: "Store pickup is currently disabled.",
      };
    }
    const allowedIds =
      cfg.pickup.branchIds?.length > 0
        ? cfg.pickup.branchIds
        : cfg.defaultFulfillmentBranchId
          ? [cfg.defaultFulfillmentBranchId]
          : branches.map((b) => b.id);
    const chosenId =
      pickupBranchId && allowedIds.includes(pickupBranchId)
        ? pickupBranchId
        : allowedIds[0] || null;
    const branch = chosenId ? branchMap.get(chosenId) : null;
    if (!branch) {
      return {
        ok: false,
        status: 422,
        error: "No active pickup branch is available.",
      };
    }
    return {
      ok: true,
      fulfillmentType: "PICKUP",
      serviceable: true,
      shippingFee: 0,
      minOrderAmount: 0,
      freeDeliveryAbove: null,
      estimatedDeliveryText: cfg.pickup.readyInText || "Ready in 2–4 hours",
      resolvedBranchId: branch.id,
      pickupBranch: branch,
      pickupInstructions: cfg.pickup.instructions,
      providerCode: "PICKUP",
      methodName: "Store Pickup",
    };
  }

  if (!cfg.isShippingEnabled) {
    return {
      ok: false,
      status: 422,
      error: "Delivery shipping is currently disabled for this store.",
    };
  }

  const activeMethods = (cfg.methods || []).filter((m) => m.isActive);
  if (activeMethods.length === 0) {
    return {
      ok: false,
      status: 422,
      error: "No active shipping methods are configured.",
    };
  }

  const method =
    (shippingMethodId && activeMethods.find((m) => m.id === shippingMethodId)) ||
    activeMethods[0];

  const normPin = String(pincode || "").trim().toUpperCase();
  const normState = String(state || "").trim().toLowerCase();
  const activeZones = (cfg.zones || []).filter((z) => z.isActive);
  const matchedZone =
    activeZones.find((z) =>
      (normPin && z.pincodes?.some((pat) => matchesPincodePattern(normPin, pat))) ||
      (normState && z.states?.some((st) => st.toLowerCase() === normState))
    ) || null;

  const svc = cfg.pincodeServiceability || { mode: "ALL", allowedPincodes: [], blockedPincodes: [] };
  if (normPin) {
    if (svc.blockedPincodes?.some((pat) => matchesPincodePattern(normPin, pat))) {
      return {
        ok: false,
        status: 422,
        serviceable: false,
        error: `Delivery is not available for pincode ${normPin}.`,
      };
    }
    if (svc.mode === "ZONE_ONLY" && !matchedZone) {
      return {
        ok: false,
        status: 422,
        serviceable: false,
        error: `Pincode ${normPin} is outside our configured delivery zones.`,
      };
    }
    if (
      svc.mode === "WHITELIST" &&
      !svc.allowedPincodes?.some((pat) => matchesPincodePattern(normPin, pat))
    ) {
      return {
        ok: false,
        status: 422,
        serviceable: false,
        error: `Pincode ${normPin} is not currently serviceable.`,
      };
    }
  } else if (svc.mode === "ZONE_ONLY" || svc.mode === "WHITELIST") {
    return {
      ok: false,
      status: 422,
      serviceable: false,
      error: "Postal / pincode is required to check delivery serviceability.",
    };
  }

  const minOrderAmount = Number(method.minOrderAmount || 0);
  if (minOrderAmount > 0 && orderSubtotal < minOrderAmount) {
    return {
      ok: false,
      status: 400,
      serviceable: true,
      error: `Minimum order amount for ${method.name} is ₹${minOrderAmount}.`,
    };
  }

  let shippingFee =
    matchedZone?.chargeOverride !== null && matchedZone?.chargeOverride !== undefined
      ? Number(matchedZone.chargeOverride)
      : Number(method.charge || 0);

  const freeAbove =
    matchedZone?.freeAboveOverride !== null && matchedZone?.freeAboveOverride !== undefined
      ? Number(matchedZone.freeAboveOverride)
      : method.freeAbove;

  if (method.type === "FREE_SHIPPING") {
    shippingFee = 0;
  } else if (freeAbove !== null && freeAbove !== undefined && orderSubtotal >= Number(freeAbove)) {
    shippingFee = 0;
  }

  const resolvedBranchId =
    matchedZone?.fulfillmentBranchId && branchMap.has(matchedZone.fulfillmentBranchId)
      ? matchedZone.fulfillmentBranchId
      : cfg.defaultFulfillmentBranchId || branches[0]?.id || null;

  return {
    ok: true,
    fulfillmentType: "DELIVERY",
    serviceable: true,
    shippingFee: Math.round(shippingFee * 100) / 100,
    minOrderAmount,
    freeDeliveryAbove: freeAbove,
    estimatedDeliveryText:
      matchedZone?.estimatedDeliveryText || method.estimatedDeliveryText || "2-4 business days",
    resolvedBranchId,
    matchedZone: matchedZone ? { id: matchedZone.id, name: matchedZone.name } : null,
    methodId: method.id,
    methodName: method.name,
    providerCode: cfg.providerCode || "INTERNAL",
  };
}
