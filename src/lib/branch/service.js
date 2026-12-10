import { isValidEmail, isValidPhone, normalizeEmail, normalizePhone } from "@/lib/auth/config";
import { hasPermission, USER_ROLES } from "@/lib/auth/rbac";
import { listGstRegistrationsForBusiness } from "@/lib/business/gstService";
import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";
import { getActiveSubscriptionForBusiness } from "@/lib/subscription/service";

const UUID_REGEX =
  /^(?:[0-9a-f]{32}|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;
const BRANCH_CODE_REGEX = /^[A-Z0-9_-]{2,20}$/;

const BRANCH_FIELDS = `
  id
  businessId
  code
  name
  phone
  email
  addressLine1
  city
  state
  postalCode
  country
  timezone
  operatingHours
  gstRegistrationId
  isActive
  createdAt
  updatedAt
`;

const Q_LIST_BRANCHES_BY_BUSINESS = `
  query ListBranchesByBusiness($businessId: UUID!) {
    branches(where: { businessId: { eq: $businessId } }) {
      ${BRANCH_FIELDS}
    }
  }
`;

const Q_GET_BRANCH_BY_ID = `
  query GetBranchById($id: UUID!) {
    branch(id: $id) {
      ${BRANCH_FIELDS}
    }
  }
`;

const Q_GET_BRANCH_BY_CODE = `
  query GetBranchByCode($businessId: UUID!, $code: String!) {
    branches(
      where: {
        _and: [
          { businessId: { eq: $businessId } },
          { code: { eq: $code } }
        ]
      }
      limit: 1
    ) {
      id
      businessId
      code
    }
  }
`;

const M_CREATE_BRANCH = `
  mutation CreateBranch(
    $businessId: UUID!
    $name: String!
    $code: String!
    $phone: String
    $email: String
    $addressLine1: String!
    $city: String!
    $state: String!
    $postalCode: String!
    $country: String!
    $timezone: String!
    $operatingHours: String
    $gstRegistrationId: UUID
    $isActive: Boolean!
  ) {
    branch_insert(
      data: {
        businessId: $businessId
        name: $name
        code: $code
        phone: $phone
        email: $email
        addressLine1: $addressLine1
        city: $city
        state: $state
        postalCode: $postalCode
        country: $country
        timezone: $timezone
        operatingHours: $operatingHours
        gstRegistrationId: $gstRegistrationId
        isActive: $isActive
      }
    )
  }
`;

const M_UPDATE_BRANCH = `
  mutation UpdateBranch(
    $id: UUID!
    $name: String!
    $code: String!
    $phone: String
    $email: String
    $addressLine1: String!
    $city: String!
    $state: String!
    $postalCode: String!
    $country: String!
    $timezone: String!
    $operatingHours: String
    $gstRegistrationId: UUID
    $isActive: Boolean!
    $updatedAt: Timestamp!
  ) {
    branch_update(
      id: $id
      data: {
        name: $name
        code: $code
        phone: $phone
        email: $email
        addressLine1: $addressLine1
        city: $city
        state: $state
        postalCode: $postalCode
        country: $country
        timezone: $timezone
        operatingHours: $operatingHours
        gstRegistrationId: $gstRegistrationId
        isActive: $isActive
        updatedAt: $updatedAt
      }
    )
  }
`;

const ALLOWED_BRANCH_FIELDS = new Set([
  "name",
  "code",
  "phone",
  "email",
  "addressLine1",
  "city",
  "state",
  "postalCode",
  "country",
  "timezone",
  "operatingHours",
  "gstRegistrationId",
  "isActive",
]);

export function isValidUuid(value) {
  return UUID_REGEX.test(String(value || "").trim());
}

export function canManageAllBranches(role) {
  return role === USER_ROLES.BUSINESS_OWNER || role === USER_ROLES.BUSINESS_ADMIN;
}

export function getBranchPermissionsForSession(session) {
  const canManage = hasPermission(session?.user?.permissions, "branch:manage");
  const isBusinessWide = canManageAllBranches(session?.user?.role);
  return {
    canView: canManage,
    canCreate: canManage && isBusinessWide,
    canEdit: canManage,
    canToggleStatus: canManage && isBusinessWide,
    isBusinessWide,
  };
}

export function canAccessBranchForSession(session, branch) {
  if (!session?.authenticated || !session?.business?.id || !branch) {
    return false;
  }
  if (!hasPermission(session.user.permissions, "branch:manage")) {
    return false;
  }
  if (branch.businessId !== session.business.id) {
    return false;
  }
  if (canManageAllBranches(session.user.role)) {
    return true;
  }
  return (session.authorizedBranches || []).some((b) => b.id === branch.id);
}

function validateNormalizedBranchFields(candidate) {
  const name = String(candidate.name || "").trim();
  if (name.length < 2 || name.length > 120) {
    return { valid: false, message: "Branch name must be between 2 and 120 characters." };
  }

  const code = String(candidate.code || "").trim().toUpperCase();
  if (!BRANCH_CODE_REGEX.test(code)) {
    return {
      valid: false,
      message: "Branch code must be 2–20 uppercase letters, numbers, hyphens, or underscores.",
    };
  }

  const rawEmail = candidate.email ? normalizeEmail(candidate.email) : "";
  if (rawEmail && !isValidEmail(rawEmail)) {
    return { valid: false, message: "Enter a valid branch email address." };
  }

  const rawPhone = candidate.phone ? normalizePhone(candidate.phone) : "";
  if (rawPhone && !isValidPhone(rawPhone)) {
    return { valid: false, message: "Enter a valid branch phone number." };
  }

  const addressLine1 = String(candidate.addressLine1 || "").trim();
  if (addressLine1.length < 3 || addressLine1.length > 255) {
    return { valid: false, message: "Address line 1 must be between 3 and 255 characters." };
  }

  const city = String(candidate.city || "").trim();
  if (city.length < 2 || city.length > 100) {
    return { valid: false, message: "City must be between 2 and 100 characters." };
  }

  const state = String(candidate.state || "").trim();
  if (state.length < 2 || state.length > 100) {
    return { valid: false, message: "State must be between 2 and 100 characters." };
  }

  const postalCode = String(candidate.postalCode || "").trim();
  if (postalCode.length < 3 || postalCode.length > 20) {
    return { valid: false, message: "Postal code must be between 3 and 20 characters." };
  }

  const country = String(candidate.country || "IN").trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(country)) {
    return { valid: false, message: "Country must be a 2-letter ISO code (e.g., IN)." };
  }

  const timezone = String(candidate.timezone || "Asia/Kolkata").trim();
  if (timezone.length < 2 || timezone.length > 60) {
    return { valid: false, message: "Timezone must be between 2 and 60 characters." };
  }

  const operatingHours = candidate.operatingHours
    ? String(candidate.operatingHours).trim()
    : "";
  if (operatingHours.length > 120) {
    return { valid: false, message: "Operating hours cannot exceed 120 characters." };
  }

  if (typeof candidate.isActive !== "boolean") {
    return { valid: false, message: "Branch status (isActive) must be a boolean." };
  }

  const rawGstId = candidate.gstRegistrationId ? String(candidate.gstRegistrationId).trim() : "";
  if (rawGstId && !isValidUuid(rawGstId)) {
    return { valid: false, message: "Invalid GST registration identifier." };
  }

  return {
    valid: true,
    data: {
      name,
      code,
      email: rawEmail || null,
      phone: rawPhone || null,
      addressLine1,
      city,
      state,
      postalCode,
      country,
      timezone,
      operatingHours: operatingHours || null,
      gstRegistrationId: rawGstId || null,
      isActive: candidate.isActive,
    },
  };
}

export function validateBranchCreatePayload(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { valid: false, message: "Invalid branch payload." };
  }
  const unknownKeys = Object.keys(body).filter((k) => !ALLOWED_BRANCH_FIELDS.has(k));
  if (unknownKeys.length > 0) {
    return { valid: false, message: "Unexpected fields in branch payload." };
  }
  return validateNormalizedBranchFields({
    ...body,
    country: body.country ?? "IN",
    timezone: body.timezone ?? "Asia/Kolkata",
    isActive: body.isActive ?? true,
  });
}

export function validateBranchUpdatePayload(body, existingBranch) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { valid: false, message: "Invalid branch update payload." };
  }
  const unknownKeys = Object.keys(body).filter((k) => !ALLOWED_BRANCH_FIELDS.has(k));
  if (unknownKeys.length > 0) {
    return { valid: false, message: "Unexpected fields in branch update payload." };
  }
  if (Object.keys(body).length === 0) {
    return { valid: false, message: "At least one field must be provided to update." };
  }

  const merged = {
    name: body.name !== undefined ? body.name : existingBranch.name,
    code: body.code !== undefined ? body.code : existingBranch.code,
    phone: body.phone !== undefined ? body.phone : existingBranch.phone,
    email: body.email !== undefined ? body.email : existingBranch.email,
    addressLine1:
      body.addressLine1 !== undefined ? body.addressLine1 : existingBranch.addressLine1,
    city: body.city !== undefined ? body.city : existingBranch.city,
    state: body.state !== undefined ? body.state : existingBranch.state,
    postalCode:
      body.postalCode !== undefined ? body.postalCode : existingBranch.postalCode,
    country: body.country !== undefined ? body.country : existingBranch.country,
    timezone: body.timezone !== undefined ? body.timezone : existingBranch.timezone,
    operatingHours:
      body.operatingHours !== undefined
        ? body.operatingHours
        : existingBranch.operatingHours,
    gstRegistrationId:
      body.gstRegistrationId !== undefined
        ? body.gstRegistrationId
        : existingBranch.gstRegistrationId,
    isActive: body.isActive !== undefined ? body.isActive : existingBranch.isActive,
  };

  return validateNormalizedBranchFields(merged);
}

export async function listBranchesForBusiness(businessId, options = {}) {
  const data = await executeAdminGraphql(Q_LIST_BRANCHES_BY_BUSINESS, { businessId });
  let branches = data?.branches || [];

  if (options.restrictToAuthorized && Array.isArray(options.authorizedBranchIds)) {
    const allowed = new Set(options.authorizedBranchIds);
    branches = branches.filter((b) => allowed.has(b.id));
  }

  const search = String(options.search || "").trim().toLowerCase();
  if (search) {
    branches = branches.filter((b) =>
      [b.name, b.code, b.city, b.state, b.phone, b.addressLine1]
        .filter(Boolean)
        .some((val) => String(val).toLowerCase().includes(search))
    );
  }

  const status = String(options.status || "all").trim().toLowerCase();
  if (status === "active") {
    branches = branches.filter((b) => b.isActive === true);
  } else if (status === "inactive") {
    branches = branches.filter((b) => b.isActive === false);
  }

  branches.sort((a, b) => String(a.name).localeCompare(String(b.name)));

  const [subscription, gstRegistrations] = await Promise.all([
    getActiveSubscriptionForBusiness(businessId),
    listGstRegistrationsForBusiness(businessId),
  ]);
  const gstMap = new Map(gstRegistrations.map((g) => [g.id, g]));
  const enrichedBranches = branches.map((b) => ({
    ...b,
    gstRegistration: b.gstRegistrationId ? gstMap.get(b.gstRegistrationId) || null : null,
  }));

  return {
    branches: enrichedBranches,
    subscription,
    gstRegistrations,
  };
}

export async function getBranchById(id) {
  const data = await executeAdminGraphql(Q_GET_BRANCH_BY_ID, { id });
  return data?.branch || null;
}

export async function findBranchByCode(businessId, code) {
  const data = await executeAdminGraphql(Q_GET_BRANCH_BY_CODE, { businessId, code });
  return data?.branches?.[0] || null;
}

export async function createBranchForBusiness(businessId, data) {
  const result = await executeAdminGraphql(M_CREATE_BRANCH, {
    businessId,
    name: data.name,
    code: data.code,
    phone: data.phone,
    email: data.email,
    addressLine1: data.addressLine1,
    city: data.city,
    state: data.state,
    postalCode: data.postalCode,
    country: data.country,
    timezone: data.timezone,
    operatingHours: data.operatingHours,
    gstRegistrationId: data.gstRegistrationId ?? null,
    isActive: data.isActive,
  });
  const createdId = result?.branch_insert?.id;
  if (!createdId) return null;
  return getBranchById(createdId);
}

export async function updateBranchById(id, data) {
  await executeAdminGraphql(M_UPDATE_BRANCH, {
    id,
    name: data.name,
    code: data.code,
    phone: data.phone,
    email: data.email,
    addressLine1: data.addressLine1,
    city: data.city,
    state: data.state,
    postalCode: data.postalCode,
    country: data.country,
    timezone: data.timezone,
    operatingHours: data.operatingHours,
    gstRegistrationId: data.gstRegistrationId ?? null,
    isActive: data.isActive,
    updatedAt: new Date().toISOString(),
  });
  return getBranchById(id);
}
