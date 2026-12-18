import { isValidEmail, isValidPhone, normalizeEmail, normalizePhone } from "@/lib/auth/config";
import { hasPermission, USER_ROLES } from "@/lib/auth/rbac";
import { isValidUuid } from "@/lib/branch/service";
import { getAdminAuth } from "@/lib/firebase/admin";
import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";
import { sanitizeCustomerPhone } from "@/lib/shop/customer-identity";

export const CUSTOMER_SEGMENTS = ["REGULAR", "VIP", "WHOLESALE", "NEW", "AT_RISK"];
export const LOYALTY_TIERS = ["BRONZE", "SILVER", "GOLD", "PLATINUM"];

const CUSTOMER_FIELDS = `
  id
  communicationPreferencesJson
  authUserId
  businessId
  branchId
  fullName
  phone
  email
  addressLine1
  city
  state
  postalCode
  segment
  loyaltyTier
  loyaltyPoints
  totalOrders
  totalSpent
  lastPurchaseAt
  notes
  isActive
  createdAt
  updatedAt
  branch {
    id
    code
    name
  }
  authUser {
    id
    authUid
    lastLoginAt
  }
`;

const Q_LIST_CUSTOMERS_BY_BUSINESS = `
  query ListCustomersByBusiness($businessId: UUID!) {
    customers(where: { businessId: { eq: $businessId } }) {
      ${CUSTOMER_FIELDS}
    }
    branches(where: { businessId: { eq: $businessId } }) {
      id
      code
      name
      isActive
    }
  }
`;

const Q_GET_CUSTOMER_BY_ID = `
  query GetCustomerById($id: UUID!) {
    customer(id: $id) {
      ${CUSTOMER_FIELDS}
    }
  }
`;

const Q_FIND_DUPLICATE_CUSTOMER = `
  query FindDuplicateCustomer($businessId: UUID!, $phone: String!, $email: String!) {
    byPhone: customers(
      where: {
        _and: [
          { businessId: { eq: $businessId } },
          { phone: { eq: $phone } }
        ]
      }
      limit: 1
    ) {
      id
      phone
    }
    byEmail: customers(
      where: {
        _and: [
          { businessId: { eq: $businessId } },
          { email: { eq: $email } }
        ]
      }
      limit: 1
    ) {
      id
      email
    }
  }
`;

const Q_GET_BRANCH = `
  query GetBranchForCustomer($id: UUID!) {
    branch(id: $id) {
      id
      businessId
      code
      name
      isActive
    }
  }
`;

const M_CREATE_CUSTOMER = `
  mutation CreateCustomer(
    $businessId: UUID!
    $branchId: UUID
    $fullName: String!
    $phone: String!
    $email: String
    $addressLine1: String
    $city: String
    $state: String
    $postalCode: String
    $segment: String!
    $loyaltyTier: String!
    $loyaltyPoints: Int!
    $notes: String
    $isActive: Boolean!
  ) {
    customer_insert(
      data: {
        businessId: $businessId
        branchId: $branchId
        fullName: $fullName
        phone: $phone
        email: $email
        addressLine1: $addressLine1
        city: $city
        state: $state
        postalCode: $postalCode
        segment: $segment
        loyaltyTier: $loyaltyTier
        loyaltyPoints: $loyaltyPoints
        notes: $notes
        isActive: $isActive
      }
    )
  }
`;

const M_UPDATE_CUSTOMER = `
  mutation UpdateCustomer(
    $id: UUID!
    $branchId: UUID
    $fullName: String!
    $phone: String!
    $email: String
    $addressLine1: String
    $city: String
    $state: String
    $postalCode: String
    $segment: String!
    $loyaltyTier: String!
    $loyaltyPoints: Int!
    $notes: String
    $isActive: Boolean!
    $updatedAt: Timestamp!
  ) {
    customer_update(
      id: $id
      data: {
        branchId: $branchId
        fullName: $fullName
        phone: $phone
        email: $email
        addressLine1: $addressLine1
        city: $city
        state: $state
        postalCode: $postalCode
        segment: $segment
        loyaltyTier: $loyaltyTier
        loyaltyPoints: $loyaltyPoints
        notes: $notes
        isActive: $isActive
        updatedAt: $updatedAt
      }
    )
  }
`;

const ALLOWED_CUSTOMER_FIELDS = new Set([
  "fullName",
  "phone",
  "email",
  "addressLine1",
  "city",
  "state",
  "postalCode",
  "branchId",
  "segment",
  "loyaltyTier",
  "loyaltyPoints",
  "notes",
  "isActive",
]);

export function getCustomerPermissionsForSession(session) {
  const perms = session?.user?.permissions || [];
  const canRead = hasPermission(perms, "crm:read") || hasPermission(perms, "crm:write");
  const canWrite = hasPermission(perms, "crm:write");
  const role = session?.user?.role;
  const isBusinessWide =
    role === USER_ROLES.BUSINESS_OWNER || role === USER_ROLES.BUSINESS_ADMIN;

  return {
    canRead,
    canWrite,
    isBusinessWide,
  };
}

export function canAccessCustomerForSession(session, customer) {
  if (!session?.authenticated || !session?.business?.id || !customer) {
    return false;
  }
  const perms = getCustomerPermissionsForSession(session);
  if (!perms.canRead) return false;
  if (customer.businessId !== session.business.id) return false;
  if (perms.isBusinessWide) return true;

  if (!customer.branchId) return true;
  const allowedBranchIds = new Set((session.authorizedBranches || []).map((b) => b.id));
  return allowedBranchIds.has(customer.branchId);
}

function validateNormalizedCustomerFields(candidate) {
  const fullName = String(candidate.fullName || "").trim();
  if (fullName.length < 2 || fullName.length > 120) {
    return { valid: false, message: "Customer name must be between 2 and 120 characters." };
  }

  const phone = normalizePhone(candidate.phone);
  if (!isValidPhone(phone)) {
    return {
      valid: false,
      message: "Enter a valid customer phone number (e.g., +919876543210).",
    };
  }

  const rawEmail = candidate.email ? normalizeEmail(candidate.email) : "";
  if (rawEmail && !isValidEmail(rawEmail)) {
    return { valid: false, message: "Enter a valid customer email address." };
  }

  const addressLine1 = candidate.addressLine1
    ? String(candidate.addressLine1).trim()
    : "";
  if (addressLine1.length > 255) {
    return { valid: false, message: "Address line 1 cannot exceed 255 characters." };
  }

  const city = candidate.city ? String(candidate.city).trim() : "";
  if (city.length > 100) {
    return { valid: false, message: "City cannot exceed 100 characters." };
  }

  const state = candidate.state ? String(candidate.state).trim() : "";
  if (state.length > 100) {
    return { valid: false, message: "State cannot exceed 100 characters." };
  }

  const postalCode = candidate.postalCode ? String(candidate.postalCode).trim() : "";
  if (postalCode.length > 20) {
    return { valid: false, message: "Postal code cannot exceed 20 characters." };
  }

  const branchId = candidate.branchId ? String(candidate.branchId).trim() : null;
  if (branchId && !isValidUuid(branchId)) {
    return { valid: false, message: "Invalid branch ID format." };
  }

  const segment = String(candidate.segment || "REGULAR").trim().toUpperCase();
  if (!CUSTOMER_SEGMENTS.includes(segment)) {
    return { valid: false, message: "Select a valid customer segment." };
  }

  const loyaltyTier = String(candidate.loyaltyTier || "BRONZE").trim().toUpperCase();
  if (!LOYALTY_TIERS.includes(loyaltyTier)) {
    return { valid: false, message: "Select a valid loyalty tier." };
  }

  const loyaltyPoints = Number(candidate.loyaltyPoints ?? 0);
  if (!Number.isInteger(loyaltyPoints) || loyaltyPoints < 0) {
    return { valid: false, message: "Loyalty points must be a non-negative integer." };
  }

  const notes = candidate.notes ? String(candidate.notes).trim() : "";
  if (notes.length > 2000) {
    return { valid: false, message: "Customer notes cannot exceed 2000 characters." };
  }

  if (typeof candidate.isActive !== "boolean") {
    return { valid: false, message: "Customer status (isActive) must be a boolean." };
  }

  return {
    valid: true,
    data: {
      fullName,
      phone,
      email: rawEmail || null,
      addressLine1: addressLine1 || null,
      city: city || null,
      state: state || null,
      postalCode: postalCode || null,
      branchId,
      segment,
      loyaltyTier,
      loyaltyPoints,
      notes: notes || null,
      isActive: candidate.isActive,
    },
  };
}

export function validateCustomerCreatePayload(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { valid: false, message: "Invalid customer payload." };
  }
  const unknown = Object.keys(body).filter((k) => !ALLOWED_CUSTOMER_FIELDS.has(k));
  if (unknown.length > 0) {
    return { valid: false, message: "Unexpected fields in customer payload." };
  }

  return validateNormalizedCustomerFields({
    ...body,
    segment: body.segment ?? "REGULAR",
    loyaltyTier: body.loyaltyTier ?? "BRONZE",
    loyaltyPoints: body.loyaltyPoints ?? 0,
    isActive: body.isActive ?? true,
  });
}

export function validateCustomerUpdatePayload(body, existing) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { valid: false, message: "Invalid customer update payload." };
  }
  const unknown = Object.keys(body).filter((k) => !ALLOWED_CUSTOMER_FIELDS.has(k));
  if (unknown.length > 0) {
    return { valid: false, message: "Unexpected fields in customer update payload." };
  }
  if (Object.keys(body).length === 0) {
    return { valid: false, message: "At least one field must be provided to update." };
  }

  return validateNormalizedCustomerFields({
    fullName: body.fullName !== undefined ? body.fullName : existing.fullName,
    phone: body.phone !== undefined ? body.phone : existing.phone,
    email: body.email !== undefined ? body.email : existing.email,
    addressLine1:
      body.addressLine1 !== undefined ? body.addressLine1 : existing.addressLine1,
    city: body.city !== undefined ? body.city : existing.city,
    state: body.state !== undefined ? body.state : existing.state,
    postalCode: body.postalCode !== undefined ? body.postalCode : existing.postalCode,
    branchId: body.branchId !== undefined ? body.branchId : existing.branchId,
    segment: body.segment !== undefined ? body.segment : existing.segment,
    loyaltyTier: body.loyaltyTier !== undefined ? body.loyaltyTier : existing.loyaltyTier,
    loyaltyPoints:
      body.loyaltyPoints !== undefined ? body.loyaltyPoints : existing.loyaltyPoints,
    notes: body.notes !== undefined ? body.notes : existing.notes,
    isActive: body.isActive !== undefined ? body.isActive : existing.isActive,
  });
}

export async function validateCustomerBranchScope(businessId, branchId) {
  if (!branchId) return { ok: true, branch: null };
  const data = await executeAdminGraphql(Q_GET_BRANCH, { id: branchId });
  const branch = data?.branch || null;
  if (!branch || branch.businessId !== businessId) {
    return { ok: false, status: 403, message: "Selected branch does not belong to this business." };
  }
  return { ok: true, branch };
}

export async function findDuplicateCustomer(businessId, phone, email, excludeId = null) {
  const data = await executeAdminGraphql(Q_FIND_DUPLICATE_CUSTOMER, {
    businessId,
    phone,
    email: email || "__no_email__",
  });

  const phoneMatch = (data?.byPhone || []).find((c) => c.id !== excludeId);
  if (phoneMatch) {
    return {
      duplicate: true,
      message: `A customer with phone "${phone}" already exists in this business.`,
    };
  }

  if (email) {
    const emailMatch = (data?.byEmail || []).find((c) => c.id !== excludeId);
    if (emailMatch) {
      return {
        duplicate: true,
        message: `A customer with email "${email}" already exists in this business.`,
      };
    }
  }

  return { duplicate: false };
}

export async function listCustomersForBusiness(businessId, options = {}) {
  const data = await executeAdminGraphql(Q_LIST_CUSTOMERS_BY_BUSINESS, { businessId });
  let customers = data?.customers || [];
  if (options.onlineOnly) {
    const sales = await executeAdminGraphql(`query OnlineCustomerIds($businessId: UUID!) { saleOrders(where: {businessId: {eq: $businessId}, transactionType: {eq: "ONLINE_SHOP"}}) { customerId branchId } }`, { businessId });
    const ids = new Set((sales.saleOrders || []).filter(o => (!options.restrictToAuthorized || options.authorizedBranchIds?.includes(o.branchId)) && (!options.branchId || options.branchId === "all" || options.branchId === o.branchId)).map(o => o.customerId));
    customers = customers.filter(c => ids.has(c.id));
  }
  const branches = data?.branches || [];

  if (options.restrictToAuthorized && Array.isArray(options.authorizedBranchIds)) {
    const allowed = new Set(options.authorizedBranchIds);
    customers = customers.filter((c) => !c.branchId || allowed.has(c.branchId));
  }

  const summary = {
    totalCustomers: customers.length,
    activeCustomers: customers.filter((c) => c.isActive).length,
    vipCustomers: customers.filter((c) => c.segment === "VIP").length,
    totalLoyaltyPoints: customers.reduce((sum, c) => sum + (Number(c.loyaltyPoints) || 0), 0),
    totalRevenue: customers.reduce((sum, c) => sum + (Number(c.totalSpent) || 0), 0),
  };

  const search = String(options.search || "").trim().toLowerCase();
  if (search) {
    customers = customers.filter((c) =>
      [c.fullName, sanitizeCustomerPhone(c.phone), c.email, c.city, c.addressLine1]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(search))
    );
  }

  const segment = String(options.segment || "ALL").trim().toUpperCase();
  if (segment && segment !== "ALL") {
    customers = customers.filter((c) => c.segment === segment);
  }

  const branchId = String(options.branchId || "all").trim();
  if (branchId && branchId !== "all") {
    customers = customers.filter((c) => c.branchId === branchId);
  }

  const status = String(options.status || "all").trim().toLowerCase();
  if (status === "active") {
    customers = customers.filter((c) => c.isActive);
  } else if (status === "inactive") {
    customers = customers.filter((c) => !c.isActive);
  }

  customers.sort((a, b) => String(a.fullName).localeCompare(String(b.fullName)));

  const pageSize = Math.min(Math.max(Number(options.pageSize) || 10, 1), 50);
  const totalCount = customers.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const page = Math.min(Math.max(Number(options.page) || 1, 1), totalPages);
  const offset = (page - 1) * pageSize;

  const slice = customers.slice(offset, offset + pageSize);
  const authUids = [...new Set(slice.map((c) => c.authUser?.authUid).filter(Boolean))];
  const fbStatusMap = new Map();
  if (authUids.length > 0) {
    try {
      const fbRes = await getAdminAuth().getUsers(authUids.map((uid) => ({ uid })));
      for (const fbUser of fbRes.users || []) {
        fbStatusMap.set(fbUser.uid, Boolean(fbUser.emailVerified));
      }
    } catch {
      // Non-fatal fallback
    }
  }

  return {
    customers: slice.map((c) => ({
      ...c,
      phone: sanitizeCustomerPhone(c.phone),
      emailVerified: c.authUser?.authUid ? (fbStatusMap.get(c.authUser.authUid) ?? null) : null,
      hasCentralAccount: Boolean(c.authUserId),
    })),
    pagination: {
      page,
      pageSize,
      totalCount,
      totalPages,
    },
    summary,
    branches:
      options.restrictToAuthorized && Array.isArray(options.authorizedBranchIds)
        ? branches.filter((b) => options.authorizedBranchIds.includes(b.id))
        : branches,
  };
}

export async function getCustomerById(id) {
  const data = await executeAdminGraphql(Q_GET_CUSTOMER_BY_ID, { id });
  const c = data?.customer || null;
  if (!c) return null;
  return {
    ...c,
    phone: sanitizeCustomerPhone(c.phone),
  };
}

export async function createCustomerForBusiness(businessId, data) {
  const result = await executeAdminGraphql(M_CREATE_CUSTOMER, {
    businessId,
    branchId: data.branchId,
    fullName: data.fullName,
    phone: data.phone,
    email: data.email,
    addressLine1: data.addressLine1,
    city: data.city,
    state: data.state,
    postalCode: data.postalCode,
    segment: data.segment,
    loyaltyTier: data.loyaltyTier,
    loyaltyPoints: data.loyaltyPoints,
    notes: data.notes,
    isActive: data.isActive,
  });
  const createdId = result?.customer_insert?.id;
  if (!createdId) return null;
  return getCustomerById(createdId);
}

export async function updateCustomerById(id, data) {
  await executeAdminGraphql(M_UPDATE_CUSTOMER, {
    id,
    branchId: data.branchId,
    fullName: data.fullName,
    phone: data.phone,
    email: data.email,
    addressLine1: data.addressLine1,
    city: data.city,
    state: data.state,
    postalCode: data.postalCode,
    segment: data.segment,
    loyaltyTier: data.loyaltyTier,
    loyaltyPoints: data.loyaltyPoints,
    notes: data.notes,
    isActive: data.isActive,
    updatedAt: new Date().toISOString(),
  });
  return getCustomerById(id);
}
