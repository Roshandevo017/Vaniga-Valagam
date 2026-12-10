import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";
import { emitBusinessNotifications } from "@/lib/notifications/service";
import {
  extractStateFromGstin,
  normalizeIndianState,
} from "@/lib/tax/gstEngine";

export const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
export const UUID_REGEX =
  /^(?:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|[0-9a-f]{32})$/i;

export const GST_REGISTRATION_TYPES = [
  "REGULAR",
  "COMPOSITION",
  "UNREGISTERED",
  "SEZ",
  "ISD",
];

export const ACTIVE_GST_REGISTRATION_TYPES = ["REGULAR", "COMPOSITION", "SEZ", "ISD"];

export const GST_REGISTRATION_TYPE_LABELS = {
  REGULAR: "Regular",
  COMPOSITION: "Composition",
  UNREGISTERED: "Unregistered",
  SEZ: "SEZ",
  ISD: "ISD",
};

const GST_REGISTRATION_FIELDS = `
  id
  businessId
  gstin
  legalName
  registrationType
  state
  addressLine1
  city
  postalCode
  isDefault
  isActive
  createdAt
  updatedAt
`;

const Q_LIST_GST_REGISTRATIONS = `
  query ListGstRegistrations($businessId: UUID!) {
    gstRegistrations(where: { businessId: { eq: $businessId } }) {
      ${GST_REGISTRATION_FIELDS}
    }
  }
`;

const Q_GET_GST_REGISTRATION = `
  query GetGstRegistration($id: UUID!) {
    gstRegistration(id: $id) {
      ${GST_REGISTRATION_FIELDS}
    }
  }
`;

const Q_LIST_BRANCHES_USING_GST = `
  query ListBranchesUsingGst($businessId: UUID!, $gstRegistrationId: UUID!) {
    branches(
      where: {
        businessId: { eq: $businessId }
        gstRegistrationId: { eq: $gstRegistrationId }
      }
    ) {
      id
      name
      code
    }
  }
`;

const M_CREATE_GST_REGISTRATION = `
  mutation CreateGstRegistration(
    $businessId: UUID!
    $gstin: String!
    $legalName: String!
    $registrationType: String!
    $state: String!
    $addressLine1: String!
    $city: String
    $postalCode: String
    $isDefault: Boolean!
    $isActive: Boolean!
    $updatedAt: Timestamp!
  ) {
    gstRegistration_insert(
      data: {
        businessId: $businessId
        gstin: $gstin
        legalName: $legalName
        registrationType: $registrationType
        state: $state
        addressLine1: $addressLine1
        city: $city
        postalCode: $postalCode
        isDefault: $isDefault
        isActive: $isActive
        updatedAt: $updatedAt
      }
    )
  }
`;

const M_UPDATE_GST_REGISTRATION = `
  mutation UpdateGstRegistration(
    $id: UUID!
    $gstin: String!
    $legalName: String!
    $registrationType: String!
    $state: String!
    $addressLine1: String!
    $city: String
    $postalCode: String
    $isDefault: Boolean!
    $isActive: Boolean!
    $updatedAt: Timestamp!
  ) {
    gstRegistration_update(
      id: $id
      data: {
        gstin: $gstin
        legalName: $legalName
        registrationType: $registrationType
        state: $state
        addressLine1: $addressLine1
        city: $city
        postalCode: $postalCode
        isDefault: $isDefault
        isActive: $isActive
        updatedAt: $updatedAt
      }
    )
  }
`;

const M_CLEAR_DEFAULT_GST = `
  mutation ClearDefaultGst($id: UUID!, $updatedAt: Timestamp!) {
    gstRegistration_update(id: $id, data: { isDefault: false, updatedAt: $updatedAt })
  }
`;

const Q_LIST_BRANCH_MAPPINGS_USING_GST = `
  query ListBranchMappingsUsingGst($businessId: UUID!, $gstRegistrationId: UUID!) {
    branchGstMappings(
      where: {
        businessId: { eq: $businessId }
        gstRegistrationId: { eq: $gstRegistrationId }
      }
    ) {
      id
      branchId
      isActive
    }
  }
`;

const M_DELETE_BRANCH_GST_MAPPING = `
  mutation DeleteBranchGstMapping($id: UUID!) {
    branchGstMapping_delete(id: $id)
  }
`;

const M_DELETE_GST_REGISTRATION = `
  mutation DeleteGstRegistration($id: UUID!) {
    gstRegistration_delete(id: $id)
  }
`;

const ALLOWED_GST_REGISTRATION_FIELDS = new Set([
  "gstin",
  "legalName",
  "registrationType",
  "state",
  "addressLine1",
  "city",
  "postalCode",
  "isDefault",
  "isActive",
]);

function cleanOptionalText(value, maxLen) {
  if (value === null || value === undefined) return null;
  const trimmed = String(value).trim();
  if (!trimmed) return null;
  return trimmed.slice(0, maxLen);
}

export function normalizeGstin(value) {
  if (value === null || value === undefined) return null;
  const normalized = String(value).trim().toUpperCase();
  return normalized || null;
}

export function isValidGstin(value) {
  if (!value) return false;
  return GSTIN_REGEX.test(String(value).trim().toUpperCase());
}

export function validateGstRegistrationPayload(body, existing = null) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { valid: false, message: "Invalid GST registration payload." };
  }

  const unknown = Object.keys(body).filter((k) => !ALLOWED_GST_REGISTRATION_FIELDS.has(k));
  if (unknown.length > 0) {
    return { valid: false, message: "Unexpected fields in GST registration payload." };
  }

  if (existing && Object.keys(body).length === 0) {
    return { valid: false, message: "At least one field must be provided to update." };
  }

  const candidate = existing
    ? {
        gstin: body.gstin !== undefined ? body.gstin : existing.gstin,
        legalName: body.legalName !== undefined ? body.legalName : existing.legalName,
        registrationType:
          body.registrationType !== undefined
            ? body.registrationType
            : existing.registrationType,
        state: body.state !== undefined ? body.state : existing.state,
        addressLine1:
          body.addressLine1 !== undefined ? body.addressLine1 : existing.addressLine1,
        city: body.city !== undefined ? body.city : existing.city,
        postalCode:
          body.postalCode !== undefined ? body.postalCode : existing.postalCode,
        isDefault: body.isDefault !== undefined ? body.isDefault : existing.isDefault,
        isActive: body.isActive !== undefined ? body.isActive : existing.isActive,
      }
    : {
        ...body,
        registrationType: body.registrationType ?? "REGULAR",
        isDefault: body.isDefault ?? false,
        isActive: body.isActive ?? true,
      };

  const gstin = normalizeGstin(candidate.gstin);
  if (!isValidGstin(gstin)) {
    return {
      valid: false,
      message: "Enter a valid 15-character GSTIN (e.g. 33AABCU9603R1ZM).",
    };
  }

  const legalName = String(candidate.legalName || "").trim();
  if (legalName.length < 2 || legalName.length > 180) {
    return { valid: false, message: "Legal name must be 2–180 characters." };
  }

  const registrationType = String(candidate.registrationType || "REGULAR")
    .trim()
    .toUpperCase();
  if (!ACTIVE_GST_REGISTRATION_TYPES.includes(registrationType)) {
    return {
      valid: false,
      message: "Registration type must be REGULAR, COMPOSITION, SEZ, or ISD.",
    };
  }

  const state = String(candidate.state || "").trim();
  if (state.length < 2 || state.length > 100) {
    return { valid: false, message: "Registered state must be 2–100 characters." };
  }

  const gstinState = extractStateFromGstin(gstin);
  const normalizedInputState = normalizeIndianState(state);
  if (gstinState && normalizedInputState && gstinState !== normalizedInputState) {
    return {
      valid: false,
      message: `GSTIN state code (${gstin.slice(0, 2)} · ${gstinState}) does not match selected state "${state}".`,
    };
  }

  const addressLine1 = String(candidate.addressLine1 || "").trim();
  if (addressLine1.length < 3 || addressLine1.length > 255) {
    return { valid: false, message: "Registered address must be 3–255 characters." };
  }

  const city = cleanOptionalText(candidate.city, 100);
  const postalCode = cleanOptionalText(candidate.postalCode, 20);

  if (typeof candidate.isDefault !== "boolean") {
    return { valid: false, message: "isDefault must be a boolean." };
  }
  if (typeof candidate.isActive !== "boolean") {
    return { valid: false, message: "isActive must be a boolean." };
  }
  if (candidate.isDefault && !candidate.isActive) {
    return {
      valid: false,
      message: "An inactive GST registration cannot be marked as default.",
    };
  }

  return {
    valid: true,
    data: {
      gstin,
      legalName,
      registrationType,
      state,
      addressLine1,
      city,
      postalCode,
      isDefault: candidate.isDefault,
      isActive: candidate.isActive,
    },
  };
}

export async function listGstRegistrationsForBusiness(businessId) {
  if (!businessId) return [];
  const data = await executeAdminGraphql(Q_LIST_GST_REGISTRATIONS, { businessId });
  const list = data?.gstRegistrations || [];
  return [...list].sort((a, b) => {
    if (a.isDefault !== b.isDefault) return a.isDefault ? -1 : 1;
    if (a.isActive !== b.isActive) return a.isActive ? -1 : 1;
    return String(a.state || "").localeCompare(String(b.state || ""));
  });
}

export async function getGstRegistrationById(registrationId) {
  if (!registrationId || !UUID_REGEX.test(registrationId)) return null;
  const data = await executeAdminGraphql(Q_GET_GST_REGISTRATION, { id: registrationId });
  return data?.gstRegistration || null;
}

async function clearOtherDefaults(businessId, excludeId, nowIso) {
  const existing = await listGstRegistrationsForBusiness(businessId);
  const others = existing.filter((r) => r.isDefault && r.id !== excludeId);
  await Promise.all(
    others.map((r) =>
      executeAdminGraphql(M_CLEAR_DEFAULT_GST, { id: r.id, updatedAt: nowIso })
    )
  );
}

export async function createGstRegistrationForBusiness(businessId, input) {
  const existing = await listGstRegistrationsForBusiness(businessId);
  const duplicate = existing.find(
    (r) => String(r.gstin).toUpperCase() === String(input.gstin).toUpperCase()
  );
  if (duplicate) {
    const err = new Error(`GSTIN "${input.gstin}" is already registered for this business.`);
    err.status = 409;
    err.code = "DUPLICATE_GSTIN";
    throw err;
  }

  const nowIso = new Date().toISOString();
  const shouldBeDefault = input.isDefault || existing.length === 0;
  if (shouldBeDefault) {
    await clearOtherDefaults(businessId, null, nowIso);
  }

  const result = await executeAdminGraphql(M_CREATE_GST_REGISTRATION, {
    businessId,
    gstin: input.gstin,
    legalName: input.legalName,
    registrationType: input.registrationType,
    state: input.state,
    addressLine1: input.addressLine1,
    city: input.city,
    postalCode: input.postalCode,
    isDefault: shouldBeDefault,
    isActive: input.isActive,
    updatedAt: nowIso,
  });

  const createdId = result?.gstRegistration_insert?.id;
  let created = null;
  if (createdId) {
    try {
      created = await getGstRegistrationById(createdId);
    } catch (err) {
      console.error("Failed to fetch created GST registration:", err);
    }
  }

  emitBusinessNotifications({
    businessId,
    type: "BUSINESS",
    title: "GST registration added",
    message: `GSTIN ${input.gstin} (${input.state}) was added to your business.`,
    referenceType: "GST_REGISTRATION",
    referenceId: createdId || businessId,
    actionUrl: "/dashboard/business",
  }).catch((err) => {
    console.error("Failed to emit GST registration create notification:", err);
  });

  return (
    created || {
      id: createdId || null,
      businessId,
      ...input,
      isDefault: shouldBeDefault,
      isActive: input.isActive !== false,
    }
  );
}

export async function updateGstRegistrationById(businessId, registrationId, input) {
  const existingList = await listGstRegistrationsForBusiness(businessId);
  const duplicate = existingList.find(
    (r) =>
      r.id !== registrationId &&
      String(r.gstin).toUpperCase() === String(input.gstin).toUpperCase()
  );
  if (duplicate) {
    const err = new Error(`GSTIN "${input.gstin}" is already registered for this business.`);
    err.status = 409;
    err.code = "DUPLICATE_GSTIN";
    throw err;
  }

  if (!input.isActive) {
    const branchesRes = await executeAdminGraphql(Q_LIST_BRANCHES_USING_GST, {
      businessId,
      gstRegistrationId: registrationId,
    });
    const linked = branchesRes?.branches || [];
    if (linked.length > 0) {
      const err = new Error(
        `Cannot deactivate GSTIN ${input.gstin} while assigned to ${linked.length} branch(es). Reassign those branches first.`
      );
      err.status = 409;
      err.code = "GST_IN_USE";
      throw err;
    }
  }

  const nowIso = new Date().toISOString();
  if (input.isDefault) {
    await clearOtherDefaults(businessId, registrationId, nowIso);
  }

  await executeAdminGraphql(M_UPDATE_GST_REGISTRATION, {
    id: registrationId,
    gstin: input.gstin,
    legalName: input.legalName,
    registrationType: input.registrationType,
    state: input.state,
    addressLine1: input.addressLine1,
    city: input.city,
    postalCode: input.postalCode,
    isDefault: input.isDefault,
    isActive: input.isActive,
    updatedAt: nowIso,
  });

  let updated = null;
  try {
    updated = await getGstRegistrationById(registrationId);
  } catch (err) {
    console.error("Failed to fetch updated GST registration:", err);
  }

  emitBusinessNotifications({
    businessId,
    type: "BUSINESS",
    title: "GST registration updated",
    message: `GSTIN ${input.gstin} (${input.state}) was updated.`,
    referenceType: "GST_REGISTRATION",
    referenceId: registrationId,
    actionUrl: "/dashboard/business",
  }).catch((err) => {
    console.error("Failed to emit GST registration update notification:", err);
  });

  return updated || { ...existing, ...input, id: registrationId };
}

export async function deleteGstRegistrationById(businessId, registrationId) {
  const branchesRes = await executeAdminGraphql(Q_LIST_BRANCHES_USING_GST, {
    businessId,
    gstRegistrationId: registrationId,
  });
  const linked = branchesRes?.branches || [];
  if (linked.length > 0) {
    const names = linked.map((b) => b.name).join(", ");
    const err = new Error(
      `Cannot delete GST registration while assigned to branch(es): ${names}. Reassign those branches first.`
    );
    err.status = 409;
    err.code = "GST_IN_USE";
    throw err;
  }

  try {
    const mappingsRes = await executeAdminGraphql(Q_LIST_BRANCH_MAPPINGS_USING_GST, {
      businessId,
      gstRegistrationId: registrationId,
    });
    const mappings = mappingsRes?.branchGstMappings || [];
    const activeMappings = mappings.filter((m) => m.isActive);
    if (activeMappings.length > 0) {
      const err = new Error(
        "Cannot delete GST registration while active branch GST mapping(s) exist. Reassign those branches first."
      );
      err.status = 409;
      err.code = "GST_IN_USE";
      throw err;
    }

    for (const mapping of mappings) {
      await executeAdminGraphql(M_DELETE_BRANCH_GST_MAPPING, { id: mapping.id });
    }
  } catch (err) {
    if (err?.status && err?.code) throw err;
    console.warn("Branch GST mapping cleanup check skipped:", err?.message || err);
  }

  try {
    await executeAdminGraphql(M_DELETE_GST_REGISTRATION, { id: registrationId });
  } catch (err) {
    const msg = String(err?.message || "");
    if (/foreign key|constraint|referenced|violates/i.test(msg)) {
      const conflictErr = new Error(
        "Cannot delete GST registration because it is referenced by existing branch mappings or tax records. Mark it inactive instead."
      );
      conflictErr.status = 409;
      conflictErr.code = "GST_IN_USE";
      throw conflictErr;
    }
    throw err;
  }
}

export async function validateBranchGstRegistration(
  businessId,
  gstRegistrationId,
  branchState = null
) {
  if (gstRegistrationId === null || gstRegistrationId === undefined || gstRegistrationId === "") {
    return { valid: true, gstRegistrationId: null, registration: null };
  }

  const normalizedId = String(gstRegistrationId).trim();
  if (!UUID_REGEX.test(normalizedId)) {
    return { valid: false, message: "Invalid GST registration identifier." };
  }

  const registration = await getGstRegistrationById(normalizedId);
  if (!registration || registration.businessId !== businessId) {
    return {
      valid: false,
      message: "Selected GST registration does not belong to this business.",
    };
  }

  if (!registration.isActive) {
    return {
      valid: false,
      message: "Selected GST registration is inactive. Activate it or select another registration.",
    };
  }

  if (branchState) {
    const normBranchState = normalizeIndianState(branchState);
    const normRegState = normalizeIndianState(registration.state, registration.gstin);
    if (normBranchState && normRegState && normBranchState !== normRegState) {
      return {
        valid: false,
        message: `Selected GST registration (${registration.gstin} · ${registration.state}) does not match branch state "${branchState}".`,
      };
    }
  }

  return {
    valid: true,
    gstRegistrationId: registration.id,
    registration,
  };
}
