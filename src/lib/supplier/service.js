import { isValidEmail, isValidPhone, normalizeEmail, normalizePhone } from "@/lib/auth/config";
import { hasPermission, USER_ROLES } from "@/lib/auth/rbac";
import { isValidUuid } from "@/lib/branch/service";
import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";

const SUPPLIER_FIELDS = `
  id
  businessId
  branchId
  companyName
  contactPerson
  phone
  email
  addressLine1
  city
  state
  postalCode
  country
  taxIdentifier
  outstandingAmount
  totalPurchases
  totalPurchasedAmount
  notes
  isActive
  createdAt
  updatedAt
  branch {
    id
    code
    name
  }
`;

const Q_LIST_SUPPLIERS = `
  query ListSuppliersByBusiness($businessId: UUID!) {
    suppliers(where: { businessId: { eq: $businessId } }) {
      ${SUPPLIER_FIELDS}
    }
    branches(where: { businessId: { eq: $businessId } }) {
      id
      code
      name
      isActive
    }
  }
`;

const Q_GET_SUPPLIER = `
  query GetSupplierById($id: UUID!) {
    supplier(id: $id) {
      ${SUPPLIER_FIELDS}
    }
  }
`;

const Q_FIND_DUPLICATE_SUPPLIER = `
  query FindDuplicateSupplier($businessId: UUID!, $phone: String!, $email: String!) {
    byPhone: suppliers(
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
    byEmail: suppliers(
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
  query GetBranchForSupplier($id: UUID!) {
    branch(id: $id) {
      id
      businessId
      code
      name
    }
  }
`;

const M_CREATE_SUPPLIER = `
  mutation CreateSupplier(
    $businessId: UUID!
    $branchId: UUID
    $companyName: String!
    $contactPerson: String
    $phone: String!
    $email: String
    $addressLine1: String
    $city: String
    $state: String
    $postalCode: String
    $country: String
    $taxIdentifier: String
    $notes: String
    $isActive: Boolean!
  ) {
    supplier_insert(
      data: {
        businessId: $businessId
        branchId: $branchId
        companyName: $companyName
        contactPerson: $contactPerson
        phone: $phone
        email: $email
        addressLine1: $addressLine1
        city: $city
        state: $state
        postalCode: $postalCode
        country: $country
        taxIdentifier: $taxIdentifier
        notes: $notes
        isActive: $isActive
      }
    )
  }
`;

const M_UPDATE_SUPPLIER = `
  mutation UpdateSupplier(
    $id: UUID!
    $branchId: UUID
    $companyName: String!
    $contactPerson: String
    $phone: String!
    $email: String
    $addressLine1: String
    $city: String
    $state: String
    $postalCode: String
    $country: String
    $taxIdentifier: String
    $notes: String
    $isActive: Boolean!
    $updatedAt: Timestamp!
  ) {
    supplier_update(
      id: $id
      data: {
        branchId: $branchId
        companyName: $companyName
        contactPerson: $contactPerson
        phone: $phone
        email: $email
        addressLine1: $addressLine1
        city: $city
        state: $state
        postalCode: $postalCode
        country: $country
        taxIdentifier: $taxIdentifier
        notes: $notes
        isActive: $isActive
        updatedAt: $updatedAt
      }
    )
  }
`;

const ALLOWED_SUPPLIER_FIELDS = new Set([
  "companyName",
  "contactPerson",
  "phone",
  "email",
  "addressLine1",
  "city",
  "state",
  "postalCode",
  "country",
  "taxIdentifier",
  "branchId",
  "notes",
  "isActive",
]);

export function getSupplierPermissionsForSession(session) {
  const perms = session?.user?.permissions || [];
  const role = session?.user?.role;
  const canManage =
    hasPermission(perms, "inventory:write") &&
    (role === USER_ROLES.BUSINESS_OWNER ||
      role === USER_ROLES.BUSINESS_ADMIN ||
      role === USER_ROLES.BRANCH_MANAGER);
  const isBusinessWide =
    role === USER_ROLES.BUSINESS_OWNER || role === USER_ROLES.BUSINESS_ADMIN;

  return {
    canRead: canManage,
    canWrite: canManage,
    isBusinessWide,
  };
}

export function canAccessSupplierForSession(session, supplier) {
  if (!session?.authenticated || !session?.business?.id || !supplier) {
    return false;
  }
  const perms = getSupplierPermissionsForSession(session);
  if (!perms.canRead) return false;
  if (supplier.businessId !== session.business.id) return false;
  if (perms.isBusinessWide) return true;
  if (!supplier.branchId) return true;
  const allowed = new Set((session.authorizedBranches || []).map((b) => b.id));
  return allowed.has(supplier.branchId);
}

function validateNormalizedSupplierFields(candidate) {
  const companyName = String(candidate.companyName || "").trim();
  if (companyName.length < 2 || companyName.length > 140) {
    return { valid: false, message: "Company name must be between 2 and 140 characters." };
  }

  const contactPerson = candidate.contactPerson
    ? String(candidate.contactPerson).trim()
    : "";
  if (contactPerson.length > 120) {
    return { valid: false, message: "Contact person cannot exceed 120 characters." };
  }

  const phone = normalizePhone(candidate.phone);
  if (!isValidPhone(phone)) {
    return {
      valid: false,
      message: "Enter a valid supplier phone number (e.g., +919876543210).",
    };
  }

  const rawEmail = candidate.email ? normalizeEmail(candidate.email) : "";
  if (rawEmail && !isValidEmail(rawEmail)) {
    return { valid: false, message: "Enter a valid supplier email address." };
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

  const country = candidate.country
    ? String(candidate.country).trim().toUpperCase()
    : "IN";
  if (country && !/^[A-Z]{2}$/.test(country)) {
    return { valid: false, message: "Country must be a 2-letter ISO code (e.g., IN)." };
  }

  const taxIdentifier = candidate.taxIdentifier
    ? String(candidate.taxIdentifier).trim().toUpperCase()
    : "";
  if (taxIdentifier.length > 60) {
    return { valid: false, message: "Tax identifier cannot exceed 60 characters." };
  }
  if (
    taxIdentifier &&
    !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(taxIdentifier) &&
    !/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(taxIdentifier)
  ) {
    return {
      valid: false,
      message: "Tax identifier must be a valid 15-character GSTIN or 10-character PAN.",
    };
  }

  const branchId = candidate.branchId ? String(candidate.branchId).trim() : null;
  if (branchId && !isValidUuid(branchId)) {
    return { valid: false, message: "Invalid branch ID format." };
  }

  const notes = candidate.notes ? String(candidate.notes).trim() : "";
  if (notes.length > 2000) {
    return { valid: false, message: "Notes cannot exceed 2000 characters." };
  }

  if (typeof candidate.isActive !== "boolean") {
    return { valid: false, message: "Supplier status (isActive) must be a boolean." };
  }

  return {
    valid: true,
    data: {
      companyName,
      contactPerson: contactPerson || null,
      phone,
      email: rawEmail || null,
      addressLine1: addressLine1 || null,
      city: city || null,
      state: state || null,
      postalCode: postalCode || null,
      country: country || null,
      taxIdentifier: taxIdentifier || null,
      branchId,
      notes: notes || null,
      isActive: candidate.isActive,
    },
  };
}

export function validateSupplierCreatePayload(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { valid: false, message: "Invalid supplier payload." };
  }
  const unknown = Object.keys(body).filter((k) => !ALLOWED_SUPPLIER_FIELDS.has(k));
  if (unknown.length > 0) {
    return { valid: false, message: "Unexpected fields in supplier payload." };
  }
  return validateNormalizedSupplierFields({
    ...body,
    country: body.country ?? "IN",
    isActive: body.isActive ?? true,
  });
}

export function validateSupplierUpdatePayload(body, existing) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { valid: false, message: "Invalid supplier update payload." };
  }
  const unknown = Object.keys(body).filter((k) => !ALLOWED_SUPPLIER_FIELDS.has(k));
  if (unknown.length > 0) {
    return { valid: false, message: "Unexpected fields in supplier update payload." };
  }
  if (Object.keys(body).length === 0) {
    return { valid: false, message: "At least one field must be provided to update." };
  }

  return validateNormalizedSupplierFields({
    companyName:
      body.companyName !== undefined ? body.companyName : existing.companyName,
    contactPerson:
      body.contactPerson !== undefined ? body.contactPerson : existing.contactPerson,
    phone: body.phone !== undefined ? body.phone : existing.phone,
    email: body.email !== undefined ? body.email : existing.email,
    addressLine1:
      body.addressLine1 !== undefined ? body.addressLine1 : existing.addressLine1,
    city: body.city !== undefined ? body.city : existing.city,
    state: body.state !== undefined ? body.state : existing.state,
    postalCode: body.postalCode !== undefined ? body.postalCode : existing.postalCode,
    country: body.country !== undefined ? body.country : existing.country,
    taxIdentifier:
      body.taxIdentifier !== undefined ? body.taxIdentifier : existing.taxIdentifier,
    branchId: body.branchId !== undefined ? body.branchId : existing.branchId,
    notes: body.notes !== undefined ? body.notes : existing.notes,
    isActive: body.isActive !== undefined ? body.isActive : existing.isActive,
  });
}

export async function validateSupplierBranchScope(businessId, branchId) {
  if (!branchId) return { ok: true };
  const data = await executeAdminGraphql(Q_GET_BRANCH, { id: branchId });
  const branch = data?.branch || null;
  if (!branch || branch.businessId !== businessId) {
    return { ok: false, status: 403, message: "Selected branch does not belong to this business." };
  }
  return { ok: true };
}

export async function findDuplicateSupplier(businessId, phone, email, excludeId = null, taxIdentifier = null) {
  const data = await executeAdminGraphql(Q_FIND_DUPLICATE_SUPPLIER, {
    businessId,
    phone,
    email: email || "__no_email__",
  });

  const phoneMatch = (data?.byPhone || []).find((s) => s.id !== excludeId);
  if (phoneMatch) {
    return {
      duplicate: true,
      message: `A supplier with phone "${phone}" already exists in this business.`,
    };
  }

  if (email) {
    const emailMatch = (data?.byEmail || []).find((s) => s.id !== excludeId);
    if (emailMatch) {
      return {
        duplicate: true,
        message: `A supplier with email "${email}" already exists in this business.`,
      };
    }
  }

  const normalizedTax = taxIdentifier ? String(taxIdentifier).trim().toUpperCase() : "";
  if (normalizedTax) {
    const listData = await executeAdminGraphql(
      `query FindDupSupplierTax($businessId: UUID!, $taxIdentifier: String!) {
        suppliers(where: { _and: [{ businessId: { eq: $businessId } }, { taxIdentifier: { eq: $taxIdentifier } }] }, limit: 2) {
          id
        }
      }`,
      { businessId, taxIdentifier: normalizedTax }
    ).catch(() => null);
    const taxMatch = (listData?.suppliers || []).find((s) => s.id !== excludeId);
    if (taxMatch) {
      return {
        duplicate: true,
        message: `A supplier with tax identifier "${normalizedTax}" already exists in this business.`,
      };
    }
  }

  return { duplicate: false };
}

export async function listSuppliersForBusiness(businessId, options = {}) {
  const data = await executeAdminGraphql(Q_LIST_SUPPLIERS, { businessId });
  let suppliers = data?.suppliers || [];
  const branches = data?.branches || [];

  if (options.restrictToAuthorized && Array.isArray(options.authorizedBranchIds)) {
    const allowed = new Set(options.authorizedBranchIds);
    suppliers = suppliers.filter((s) => !s.branchId || allowed.has(s.branchId));
  }

  const summary = {
    totalSuppliers: suppliers.length,
    activeSuppliers: suppliers.filter((s) => s.isActive).length,
    totalOutstanding: suppliers.reduce(
      (sum, s) => sum + (Number(s.outstandingAmount) || 0),
      0
    ),
  };

  const search = String(options.search || "").trim().toLowerCase();
  if (search) {
    suppliers = suppliers.filter((s) =>
      [s.companyName, s.contactPerson, s.phone, s.email, s.city, s.taxIdentifier]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(search))
    );
  }

  const branchId = String(options.branchId || "all").trim();
  if (branchId && branchId !== "all") {
    suppliers = suppliers.filter((s) => s.branchId === branchId);
  }

  const status = String(options.status || "all").trim().toLowerCase();
  if (status === "active") suppliers = suppliers.filter((s) => s.isActive);
  if (status === "inactive") suppliers = suppliers.filter((s) => !s.isActive);

  suppliers.sort((a, b) => String(a.companyName).localeCompare(String(b.companyName)));

  const pageSize = Math.min(Math.max(Number(options.pageSize) || 10, 1), 50);
  const totalCount = suppliers.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const page = Math.min(Math.max(Number(options.page) || 1, 1), totalPages);
  const offset = (page - 1) * pageSize;

  return {
    suppliers: suppliers.slice(offset, offset + pageSize),
    pagination: { page, pageSize, totalCount, totalPages },
    summary,
    branches:
      options.restrictToAuthorized && Array.isArray(options.authorizedBranchIds)
        ? branches.filter((b) => options.authorizedBranchIds.includes(b.id))
        : branches,
  };
}

export async function getSupplierById(id) {
  const data = await executeAdminGraphql(Q_GET_SUPPLIER, { id });
  return data?.supplier || null;
}

export async function createSupplierForBusiness(businessId, data) {
  const res = await executeAdminGraphql(M_CREATE_SUPPLIER, {
    businessId,
    branchId: data.branchId,
    companyName: data.companyName,
    contactPerson: data.contactPerson,
    phone: data.phone,
    email: data.email,
    addressLine1: data.addressLine1,
    city: data.city,
    state: data.state,
    postalCode: data.postalCode,
    country: data.country,
    taxIdentifier: data.taxIdentifier,
    notes: data.notes,
    isActive: data.isActive,
  });
  const id = res?.supplier_insert?.id;
  return id ? getSupplierById(id) : null;
}

export async function updateSupplierById(id, data) {
  await executeAdminGraphql(M_UPDATE_SUPPLIER, {
    id,
    branchId: data.branchId,
    companyName: data.companyName,
    contactPerson: data.contactPerson,
    phone: data.phone,
    email: data.email,
    addressLine1: data.addressLine1,
    city: data.city,
    state: data.state,
    postalCode: data.postalCode,
    country: data.country,
    taxIdentifier: data.taxIdentifier,
    notes: data.notes,
    isActive: data.isActive,
    updatedAt: new Date().toISOString(),
  });
  return getSupplierById(id);
}
