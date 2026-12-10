export const INDIAN_STATE_CODE_MAP = {
  "01": "JAMMU AND KASHMIR",
  "02": "HIMACHAL PRADESH",
  "03": "PUNJAB",
  "04": "CHANDIGARH",
  "05": "UTTARAKHAND",
  "06": "HARYANA",
  "07": "DELHI",
  "08": "RAJASTHAN",
  "09": "UTTAR PRADESH",
  "10": "BIHAR",
  "11": "SIKKIM",
  "12": "ARUNACHAL PRADESH",
  "13": "NAGALAND",
  "14": "MANIPUR",
  "15": "MIZORAM",
  "16": "TRIPURA",
  "17": "MEGHALAYA",
  "18": "ASSAM",
  "19": "WEST BENGAL",
  "20": "JHARKHAND",
  "21": "ODISHA",
  "22": "CHHATTISGARH",
  "23": "MADHYA PRADESH",
  "24": "GUJARAT",
  "25": "DAMAN AND DIU",
  "26": "DADRA AND NAGAR HAVELI AND DAMAN AND DIU",
  "27": "MAHARASHTRA",
  "28": "ANDHRA PRADESH",
  "29": "KARNATAKA",
  "30": "GOA",
  "31": "LAKSHADWEEP",
  "32": "KERALA",
  "33": "TAMIL NADU",
  "34": "PUDUCHERRY",
  "35": "ANDAMAN AND NICOBAR ISLANDS",
  "36": "TELANGANA",
  "37": "ANDHRA PRADESH",
  "38": "LADAKH",
};

const STATE_ALIAS_MAP = {
  TN: "TAMIL NADU",
  KL: "KERALA",
  KA: "KARNATAKA",
  MH: "MAHARASHTRA",
  DL: "DELHI",
  AP: "ANDHRA PRADESH",
  TS: "TELANGANA",
  TG: "TELANGANA",
  GJ: "GUJARAT",
  RJ: "RAJASTHAN",
  UP: "UTTAR PRADESH",
  WB: "WEST BENGAL",
  PY: "PUDUCHERRY",
  ORISSA: "ODISHA",
  PONDICHERRY: "PUDUCHERRY",
  NCTOFDELHI: "DELHI",
};

export const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
export const HSN_SAC_REGEX = /^[0-9]{4,8}$/;
export const GST_REGISTRATION_TYPES = ["REGULAR", "COMPOSITION", "UNREGISTERED", "SEZ", "ISD"];

export function normalizeGstin(value) {
  if (value === null || value === undefined) return null;
  const normalized = String(value).trim().toUpperCase();
  return normalized || null;
}

export function isValidGstin(value) {
  if (!value) return false;
  return GSTIN_REGEX.test(String(value).trim().toUpperCase());
}

export function isValidHsnSac(value) {
  if (!value) return false;
  return HSN_SAC_REGEX.test(String(value).trim());
}

export function extractStateFromGstin(gstin) {
  if (!gstin || typeof gstin !== "string") return null;
  const trimmed = gstin.trim().toUpperCase();
  if (trimmed.length < 2) return null;
  return INDIAN_STATE_CODE_MAP[trimmed.slice(0, 2)] || null;
}

export function extractStateCodeFromGstin(gstin) {
  if (!gstin || typeof gstin !== "string") return null;
  const code = gstin.trim().slice(0, 2);
  return INDIAN_STATE_CODE_MAP[code] ? code : null;
}

export function normalizeIndianState(state, gstin = null) {
  const fromGstin = extractStateFromGstin(gstin);
  if (fromGstin) return fromGstin;

  if (!state || typeof state !== "string") return null;
  const cleaned = state.trim().toUpperCase().replace(/\s+/g, " ");
  if (!cleaned) return null;

  if (INDIAN_STATE_CODE_MAP[cleaned]) return INDIAN_STATE_CODE_MAP[cleaned];
  const compact = cleaned.replace(/[^A-Z]/g, "");
  if (STATE_ALIAS_MAP[cleaned]) return STATE_ALIAS_MAP[cleaned];
  if (STATE_ALIAS_MAP[compact]) return STATE_ALIAS_MAP[compact];

  return cleaned;
}

export function validateGstinAndStateConsistency(gstin, state) {
  const norm = normalizeGstin(gstin);
  if (!isValidGstin(norm)) {
    return {
      valid: false,
      message: "Enter a valid 15-character GSTIN (e.g. 33AABCU9603R1ZM).",
    };
  }
  const gstinState = extractStateFromGstin(norm);
  if (!gstinState) {
    return {
      valid: false,
      message: `GSTIN state code "${norm.slice(0, 2)}" is not a valid Indian state/UT code.`,
    };
  }
  if (state) {
    const normState = normalizeIndianState(state);
    if (normState && normState !== gstinState) {
      return {
        valid: false,
        message: `GSTIN state code (${norm.slice(0, 2)} · ${gstinState}) does not match selected state "${state}".`,
      };
    }
  }
  return { valid: true, gstin: norm, state: gstinState };
}

export function resolveSupplierRegistration({
  business = null,
  branch = null,
  gstRegistrations = [],
  asOfDate = new Date(),
} = {}) {
  const allRegs = Array.isArray(gstRegistrations) ? gstRegistrations : [];
  const asOfMs = asOfDate instanceof Date ? asOfDate.getTime() : new Date(asOfDate).getTime();
  const isEffective = (r) => {
    if (!r || r.isActive === false) return false;
    if (r.effectiveFrom && Number.isFinite(asOfMs) && asOfMs < new Date(r.effectiveFrom).getTime()) {
      return false;
    }
    if (r.effectiveTo && Number.isFinite(asOfMs) && asOfMs > new Date(r.effectiveTo).getTime()) {
      return false;
    }
    return true;
  };
  const activeRegs = allRegs.filter(isEffective);
  const normBranchState = normalizeIndianState(branch?.state || null);

  let matchedReg = null;
  if (branch?.gstRegistrationId) {
    matchedReg =
      allRegs.find((r) => r.id === branch.gstRegistrationId) ||
      (branch.gstRegistration?.id === branch.gstRegistrationId
        ? branch.gstRegistration
        : null);

    if (!matchedReg) {
      return {
        valid: false,
        code: "MISSING_BRANCH_GSTIN",
        message: "Supplying branch references a missing GST registration.",
      };
    }
    if (matchedReg.businessId && business?.id && matchedReg.businessId !== business.id) {
      return {
        valid: false,
        code: "FORBIDDEN",
        message: "Branch GST registration does not belong to this business.",
      };
    }
    if (!isEffective(matchedReg)) {
      return {
        valid: false,
        code: "INACTIVE_BRANCH_GSTIN",
        message: `Mapped GST registration (${matchedReg.gstin}) for branch "${branch.name || branch.code}" is inactive or outside its effective dates.`,
      };
    }
    const normRegState = normalizeIndianState(matchedReg.state, matchedReg.gstin);
    if (normBranchState && normRegState && normBranchState !== normRegState) {
      return {
        valid: false,
        code: "GSTIN_STATE_MISMATCH",
        message: `Branch "${branch.name || branch.code}" (${branch.state}) cannot use GSTIN ${matchedReg.gstin} (${matchedReg.state}).`,
      };
    }
  } else if (activeRegs.length > 0) {
    if (normBranchState) {
      matchedReg = activeRegs.find(
        (r) => normalizeIndianState(r.state, r.gstin) === normBranchState
      );
      if (!matchedReg) {
        return {
          valid: false,
          code: "UNASSIGNED_BRANCH_GSTIN",
          message: `Supplying branch "${branch?.name || branch?.code || ""}" (${branch.state}) has no active GST registration mapped for its state.`,
        };
      }
    } else {
      matchedReg = activeRegs.find((r) => r.isDefault) || activeRegs[0];
    }
  }

  const gstin = matchedReg?.gstin || business?.taxIdentifier || null;
  const registrationType = String(
    matchedReg?.registrationType || business?.gstRegistrationType || "REGULAR"
  )
    .trim()
    .toUpperCase();
  const isComposition =
    Boolean(matchedReg?.compositionScheme) || registrationType === "COMPOSITION";

  const supplierState = normalizeIndianState(
    matchedReg?.state || branch?.state || business?.state || null,
    gstin
  );

  const gstEligible =
    registrationType !== "UNREGISTERED" && !isComposition;

  return {
    valid: true,
    gstRegistrationId: matchedReg?.id || null,
    gstin,
    legalName: matchedReg?.legalName || business?.name || null,
    tradeName: matchedReg?.tradeName || business?.name || null,
    addressLine1: matchedReg?.addressLine1 || branch?.addressLine1 || business?.addressLine1 || null,
    registrationType,
    isComposition,
    supplierState,
    supplierStateCode: extractStateCodeFromGstin(gstin),
    gstEligible,
  };
}
