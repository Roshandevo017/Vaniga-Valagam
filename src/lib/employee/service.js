import crypto from "node:crypto";
import { emitBusinessNotifications } from "@/lib/notifications/service";
import { getActiveSubscriptionForBusiness } from "@/lib/subscription/service";
import {
  AUTH_CONFIG,
  isValidEmail,
  isValidPhone,
  normalizeEmail,
  normalizePhone,
} from "@/lib/auth/config";
import {
  hasPermission,
  ROLE_DEFAULT_PERMISSIONS,
  ROLE_LABELS,
  ROLE_PRIORITY,
  USER_ROLES,
} from "@/lib/auth/rbac";
import { isValidUuid } from "@/lib/branch/service";
import { getAdminAuth } from "@/lib/firebase/admin";
import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";

export const EMPLOYEE_ASSIGNABLE_ROLES = [
  USER_ROLES.BUSINESS_OWNER,
  USER_ROLES.BUSINESS_ADMIN,
  USER_ROLES.BRANCH_MANAGER,
  USER_ROLES.CASHIER,
  USER_ROLES.SALES_STAFF,
  USER_ROLES.EMPLOYEE,
];

const Q_LIST_EMPLOYEES_DATA = `
  query ListEmployeesData($businessId: UUID!) {
    businessMemberships(where: { businessId: { eq: $businessId } }) {
      id
      businessId
      userId
      branchId
      status
      isActive
      createdAt
      updatedAt
      user {
        id
        authUid
        email
        phone
        fullName
        isActive
        lastLoginAt
        createdAt
      }
      branch {
        id
        code
        name
        isActive
      }
    }
    userRoles(where: { businessId: { eq: $businessId } }) {
      id
      membershipId
      roleId
      branchId
      role {
        id
        code
        name
      }
      branch {
        id
        code
        name
      }
    }
    branches(where: { businessId: { eq: $businessId } }) {
      id
      code
      name
      isActive
    }
  }
`;

const Q_GET_EMPLOYEE_MEMBERSHIP = `
  query GetEmployeeMembership($membershipId: UUID!) {
    businessMembership(id: $membershipId) {
      id
      businessId
      userId
      branchId
      status
      isActive
      createdAt
      updatedAt
      user {
        id
        authUid
        email
        phone
        fullName
        isActive
        lastLoginAt
        createdAt
      }
      branch {
        id
        code
        name
        isActive
      }
    }
    userRoles(where: { membershipId: { eq: $membershipId } }) {
      id
      membershipId
      roleId
      branchId
      role {
        id
        code
        name
      }
      branch {
        id
        code
        name
      }
    }
  }
`;

const Q_FIND_ROLE_BY_CODE = `
  query FindRoleByCode($businessId: UUID!, $code: String!) {
    roles(
      where: {
        _and: [
          { businessId: { eq: $businessId } },
          { code: { eq: $code } }
        ]
      }
      limit: 1
    ) {
      id
      code
      name
    }
  }
`;

const Q_FIND_USER_BY_EMAIL_OR_PHONE = `
  query FindExistingUser($email: String!, $phone: String) {
    byEmail: userProfiles(where: { email: { eq: $email } }, limit: 1) {
      id
    }
    byPhone: userProfiles(where: { phone: { eq: $phone } }, limit: 1) {
      id
    }
  }
`;

const Q_GET_BRANCH = `
  query GetBranchForEmployee($id: UUID!) {
    branch(id: $id) {
      id
      businessId
      code
      name
      isActive
    }
  }
`;

const M_INSERT_ROLE = `
  mutation InsertRole($id: UUID!, $businessId: UUID!, $code: String!, $name: String!) {
    role_insert(
      data: {
        id: $id
        businessId: $businessId
        code: $code
        name: $name
        isSystem: false
      }
    )
  }
`;

const M_PROVISION_EMPLOYEE = `
  mutation ProvisionEmployee(
    $userId: UUID!
    $authUid: String!
    $email: String!
    $phone: String
    $fullName: String!
    $isActive: Boolean!
    $membershipId: UUID!
    $businessId: UUID!
    $branchId: UUID
    $status: String!
    $roleId: UUID!
  ) {
    userProfile_insert(
      data: {
        id: $userId
        authUid: $authUid
        email: $email
        phone: $phone
        fullName: $fullName
        isPlatformAdmin: false
        isActive: $isActive
      }
    )
    businessMembership_insert(
      data: {
        id: $membershipId
        businessId: $businessId
        userId: $userId
        branchId: $branchId
        status: $status
        isActive: $isActive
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
  }
`;

const M_UPDATE_EMPLOYEE_CORE = `
  mutation UpdateEmployeeCore(
    $userId: UUID!
    $fullName: String!
    $email: String!
    $phone: String
    $isActive: Boolean!
    $membershipId: UUID!
    $branchId: UUID
    $status: String!
    $updatedAt: Timestamp!
  ) {
    userProfile_update(
      id: $userId
      data: {
        fullName: $fullName
        email: $email
        phone: $phone
        isActive: $isActive
        updatedAt: $updatedAt
      }
    )
    businessMembership_update(
      id: $membershipId
      data: {
        branchId: $branchId
        status: $status
        isActive: $isActive
        updatedAt: $updatedAt
      }
    )
  }
`;

const M_DELETE_USER_ROLE = `
  mutation DeleteUserRole($id: UUID!) {
    userRole_delete(id: $id)
  }
`;

const M_INSERT_USER_ROLE = `
  mutation InsertUserRole(
    $businessId: UUID!
    $membershipId: UUID!
    $userId: UUID!
    $roleId: UUID!
    $branchId: UUID
  ) {
    userRole_insert(
      data: {
        businessId: $businessId
        membershipId: $membershipId
        userId: $userId
        roleId: $roleId
        branchId: $branchId
      }
    )
  }
`;

export function getAllowedRoleCodesForCaller(callerRole) {
  if (callerRole === USER_ROLES.BUSINESS_OWNER) {
    return [...EMPLOYEE_ASSIGNABLE_ROLES];
  }
  if (callerRole === USER_ROLES.BUSINESS_ADMIN) {
    return [
      USER_ROLES.BUSINESS_ADMIN,
      USER_ROLES.BRANCH_MANAGER,
      USER_ROLES.CASHIER,
      USER_ROLES.SALES_STAFF,
      USER_ROLES.EMPLOYEE,
    ];
  }
  if (callerRole === USER_ROLES.BRANCH_MANAGER) {
    return [
      USER_ROLES.BRANCH_MANAGER,
      USER_ROLES.CASHIER,
      USER_ROLES.SALES_STAFF,
      USER_ROLES.EMPLOYEE,
    ];
  }
  return [];
}

export function getEmployeePermissionsForSession(session) {
  const canView = hasPermission(session?.user?.permissions, "employee:read");
  const canManage = hasPermission(session?.user?.permissions, "employee:manage");
  const callerRole = session?.user?.role;
  const isBusinessWide =
    callerRole === USER_ROLES.BUSINESS_OWNER || callerRole === USER_ROLES.BUSINESS_ADMIN;
  const allowedCodes = canManage ? getAllowedRoleCodesForCaller(callerRole) : [];

  return {
    canView,
    canManage,
    isBusinessWide,
    assignableRoles: allowedCodes.map((code) => ({
      code,
      label: ROLE_LABELS[code] || code,
    })),
  };
}

function normalizeEmployeeRecord(membership, membershipUserRoles = []) {
  const roleCodes = membershipUserRoles.map((ur) => ur.role?.code).filter(Boolean);
  const primaryRoleCode =
    ROLE_PRIORITY.find((r) => roleCodes.includes(r)) || USER_ROLES.EMPLOYEE;
  const primaryUserRole =
    membershipUserRoles.find((ur) => ur.role?.code === primaryRoleCode) ||
    membershipUserRoles[0] ||
    null;

  const branch = membership.branch || primaryUserRole?.branch || null;
  const isActive = Boolean(membership.isActive && membership.user?.isActive !== false);

  return {
    membershipId: membership.id,
    businessId: membership.businessId,
    userId: membership.userId,
    authUid: membership.user?.authUid || null,
    fullName: membership.user?.fullName || "Unnamed User",
    email: membership.user?.email || "",
    phone: membership.user?.phone || "",
    roleCode: primaryRoleCode,
    roleName: ROLE_LABELS[primaryRoleCode] || primaryUserRole?.role?.name || primaryRoleCode,
    permissions: ROLE_DEFAULT_PERMISSIONS[primaryRoleCode] || [],
    branchId: membership.branchId || branch?.id || null,
    branchCode: branch?.code || null,
    branchName: branch?.name || null,
    status: isActive ? "ACTIVE" : "INACTIVE",
    isActive,
    lastLoginAt: membership.user?.lastLoginAt || null,
    createdAt: membership.createdAt || membership.user?.createdAt || null,
    updatedAt: membership.updatedAt || null,
    userRoleIds: membershipUserRoles.map((ur) => ur.id),
  };
}

export function canAccessEmployeeForSession(session, employee) {
  if (!session?.authenticated || !session?.business?.id || !employee) {
    return false;
  }
  if (!hasPermission(session.user.permissions, "employee:read")) {
    return false;
  }
  if (employee.businessId !== session.business.id) {
    return false;
  }
  if (
    session.user.role === USER_ROLES.BUSINESS_OWNER ||
    session.user.role === USER_ROLES.BUSINESS_ADMIN
  ) {
    return true;
  }
  const allowedBranchIds = new Set((session.authorizedBranches || []).map((b) => b.id));
  return Boolean(employee.branchId && allowedBranchIds.has(employee.branchId));
}

export function validateEmployeeCreatePayload(body) {
  const allowed = new Set([
    "fullName",
    "email",
    "phone",
    "password",
    "roleCode",
    "branchId",
    "isActive",
  ]);
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { valid: false, errors: { _form: "Invalid employee payload." } };
  }
  const unknown = Object.keys(body).filter((k) => !allowed.has(k));
  if (unknown.length > 0) {
    return { valid: false, errors: { _form: "Unexpected fields in employee payload." } };
  }

  const errors = {};

  const fullName = String(body.fullName || "").trim();
  if (!fullName) {
    errors.fullName = "Full name is required.";
  } else if (fullName.length < 2) {
    errors.fullName = "Full name must be at least 2 characters.";
  } else if (fullName.length > 120) {
    errors.fullName = "Full name must not exceed 120 characters.";
  }

  const email = normalizeEmail(body.email);
  if (!email) {
    errors.email = "Email is required.";
  } else if (!isValidEmail(email)) {
    errors.email = "Enter a valid email address (e.g., staff@example.com).";
  }

  const phone = body.phone ? normalizePhone(body.phone) : null;
  if (body.phone && !isValidPhone(phone)) {
    errors.phone = "Enter a valid phone number with country code (e.g., +919876543210).";
  }

  const rawPassword = body.password !== undefined ? String(body.password) : "";
  if (rawPassword && rawPassword.length < AUTH_CONFIG.minPasswordLength) {
    errors.password = `Password must be at least ${AUTH_CONFIG.minPasswordLength} characters.`;
  }

  const roleCode = String(body.roleCode || "").trim().toUpperCase();
  if (!roleCode) {
    errors.roleCode = "Role is required.";
  } else if (!EMPLOYEE_ASSIGNABLE_ROLES.includes(roleCode)) {
    errors.roleCode = "Select a valid employee role.";
  }

  const branchId = body.branchId ? String(body.branchId).trim() : null;
  if (branchId && !isValidUuid(branchId)) {
    errors.branchId = "Invalid branch ID format.";
  }

  const isActive = body.isActive === undefined ? true : body.isActive;
  if (typeof isActive !== "boolean") {
    errors.isActive = "Employee status (isActive) must be a boolean.";
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    data: {
      fullName,
      email,
      phone,
      password: rawPassword || null,
      roleCode,
      branchId,
      isActive,
    },
  };
}

export function validateEmployeeUpdatePayload(body, existingEmployee) {
  const allowed = new Set([
    "fullName",
    "email",
    "phone",
    "roleCode",
    "branchId",
    "isActive",
  ]);
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { valid: false, errors: { _form: "Invalid employee update payload." } };
  }
  const unknown = Object.keys(body).filter((k) => !allowed.has(k));
  if (unknown.length > 0) {
    return { valid: false, errors: { _form: "Unexpected fields in employee update payload." } };
  }
  if (Object.keys(body).length === 0) {
    return { valid: false, errors: { _form: "At least one field must be provided to update." } };
  }

  const errors = {};

  const fullName = String(
    body.fullName !== undefined ? body.fullName : existingEmployee.fullName
  ).trim();
  if (!fullName) {
    errors.fullName = "Full name is required.";
  } else if (fullName.length < 2) {
    errors.fullName = "Full name must be at least 2 characters.";
  } else if (fullName.length > 120) {
    errors.fullName = "Full name must not exceed 120 characters.";
  }

  const email = normalizeEmail(
    body.email !== undefined ? body.email : existingEmployee.email
  );
  if (!email) {
    errors.email = "Email is required.";
  } else if (!isValidEmail(email)) {
    errors.email = "Enter a valid email address (e.g., staff@example.com).";
  }

  const rawPhone = body.phone !== undefined ? body.phone : existingEmployee.phone;
  const phone = rawPhone ? normalizePhone(rawPhone) : null;
  if (rawPhone && !isValidPhone(phone)) {
    errors.phone = "Enter a valid phone number with country code (e.g., +919876543210).";
  }

  const roleCode = String(
    body.roleCode !== undefined ? body.roleCode : existingEmployee.roleCode
  )
    .trim()
    .toUpperCase();
  if (!roleCode) {
    errors.roleCode = "Role is required.";
  } else if (!EMPLOYEE_ASSIGNABLE_ROLES.includes(roleCode)) {
    errors.roleCode = "Select a valid employee role.";
  }

  const branchId =
    body.branchId !== undefined
      ? body.branchId
        ? String(body.branchId).trim()
        : null
      : existingEmployee.branchId;
  if (branchId && !isValidUuid(branchId)) {
    errors.branchId = "Invalid branch ID format.";
  }

  const isActive =
    body.isActive !== undefined ? body.isActive : existingEmployee.isActive;
  if (typeof isActive !== "boolean") {
    errors.isActive = "Employee status (isActive) must be a boolean.";
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    data: {
      fullName,
      email,
      phone,
      roleCode,
      branchId,
      isActive,
    },
  };
}

export async function listEmployeesForBusiness(businessId, options = {}) {
  const data = await executeAdminGraphql(Q_LIST_EMPLOYEES_DATA, { businessId });
  const memberships = data?.businessMemberships || [];
  const allUserRoles = data?.userRoles || [];
  const branches = data?.branches || [];
  const subscription = await getActiveSubscriptionForBusiness(businessId);

  const rolesByMembership = new Map();
  for (const ur of allUserRoles) {
    const list = rolesByMembership.get(ur.membershipId) || [];
    list.push(ur);
    rolesByMembership.set(ur.membershipId, list);
  }

  let employees = memberships.map((m) =>
    normalizeEmployeeRecord(m, rolesByMembership.get(m.id) || [])
  );

  if (options.restrictToAuthorized && Array.isArray(options.authorizedBranchIds)) {
    const allowedBranches = new Set(options.authorizedBranchIds);
    employees = employees.filter((e) => e.branchId && allowedBranches.has(e.branchId));
  }

  const search = String(options.search || "").trim().toLowerCase();
  if (search) {
    employees = employees.filter((e) =>
      [e.fullName, e.email, e.phone, e.roleName, e.branchName, e.branchCode]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(search))
    );
  }

  const roleFilter = String(options.role || "").trim().toUpperCase();
  if (roleFilter && roleFilter !== "ALL") {
    employees = employees.filter((e) => e.roleCode === roleFilter);
  }

  const branchFilter = String(options.branchId || "").trim();
  if (branchFilter && branchFilter !== "all") {
    employees = employees.filter((e) => e.branchId === branchFilter);
  }

  const statusFilter = String(options.status || "all").trim().toLowerCase();
  if (statusFilter === "active") {
    employees = employees.filter((e) => e.isActive);
  } else if (statusFilter === "inactive") {
    employees = employees.filter((e) => !e.isActive);
  }

  employees.sort((a, b) => String(a.fullName).localeCompare(String(b.fullName)));

  return {
    employees,
    totalCount: memberships.length,
    branches: options.restrictToAuthorized && Array.isArray(options.authorizedBranchIds)
      ? branches.filter((b) => options.authorizedBranchIds.includes(b.id))
      : branches,
    subscription,
  };
}

export async function getEmployeeByMembershipId(membershipId) {
  const data = await executeAdminGraphql(Q_GET_EMPLOYEE_MEMBERSHIP, { membershipId });
  const membership = data?.businessMembership || null;
  if (!membership) return null;
  return normalizeEmployeeRecord(membership, data?.userRoles || []);
}

async function ensureBusinessRoleId(businessId, roleCode) {
  const existing = await executeAdminGraphql(Q_FIND_ROLE_BY_CODE, {
    businessId,
    code: roleCode,
  });
  if (existing?.roles?.[0]?.id) {
    return existing.roles[0].id;
  }
  const roleId = crypto.randomUUID();
  await executeAdminGraphql(M_INSERT_ROLE, {
    id: roleId,
    businessId,
    code: roleCode,
    name: ROLE_LABELS[roleCode] || roleCode,
  });
  return roleId;
}

export async function validateBranchScopeForBusiness(businessId, branchId) {
  if (!branchId) return { ok: true, branch: null };
  const data = await executeAdminGraphql(Q_GET_BRANCH, { id: branchId });
  const branch = data?.branch || null;
  if (!branch || branch.businessId !== businessId) {
    return { ok: false, status: 403, message: "Selected branch does not belong to this business." };
  }
  return { ok: true, branch };
}

export async function createEmployeeForBusiness(businessId, input) {
  const existingUser = await executeAdminGraphql(Q_FIND_USER_BY_EMAIL_OR_PHONE, {
    email: input.email,
    phone: input.phone || "__none__",
  });
  if (
    (existingUser?.byEmail && existingUser.byEmail.length > 0) ||
    (input.phone && existingUser?.byPhone && existingUser.byPhone.length > 0)
  ) {
    return {
      ok: false,
      status: 409,
      code: "CONFLICT",
      message: "An account with this email or phone number already exists.",
    };
  }

  const adminAuth = getAdminAuth();
  const initialPassword =
    input.password || `${crypto.randomBytes(12).toString("base64url")}!9A`;

  let createdAuthUser = null;
  try {
    createdAuthUser = await adminAuth.createUser({
      email: input.email,
      ...(input.phone ? { phoneNumber: input.phone } : {}),
      password: initialPassword,
      displayName: input.fullName,
      emailVerified: true,
      disabled: !input.isActive,
    });
  } catch (err) {
    const code = err?.code || "";
    if (code === "auth/email-already-exists" || code === "auth/phone-number-already-exists") {
      return {
        ok: false,
        status: 409,
        code: "CONFLICT",
        message: "An account with this email or phone number already exists.",
      };
    }
    return {
      ok: false,
      status: 422,
      code: "AUTH_ERROR",
      message: err?.message || "Unable to create Firebase Authentication user.",
    };
  }

  try {
    const userId = crypto.randomUUID();
    const membershipId = crypto.randomUUID();
    const roleId = await ensureBusinessRoleId(businessId, input.roleCode);

    await executeAdminGraphql(M_PROVISION_EMPLOYEE, {
      userId,
      authUid: createdAuthUser.uid,
      email: input.email,
      phone: input.phone,
      fullName: input.fullName,
      isActive: input.isActive,
      membershipId,
      businessId,
      branchId: input.branchId,
      status: input.isActive ? "ACTIVE" : "INACTIVE",
      roleId,
    });

    const employee = await getEmployeeByMembershipId(membershipId);
    await emitBusinessNotifications({
      businessId,
      branchId: input.branchId || null,
      type: "EMPLOYEE",
      title: `New employee added: ${input.fullName}`,
      message: `${input.fullName} was added with role ${input.roleCode}.`,
      referenceType: "EMPLOYEE",
      referenceId: membershipId,
      actionUrl: "/dashboard/employees",
    });
    Promise.all([
      import("@/lib/messaging/configStore"),
      import("@/lib/messaging/engine"),
    ])
      .then(async ([{ getBusinessMessagingConfig }, { dispatchNotificationEvent }]) => {
        const bundle = await getBusinessMessagingConfig(businessId, { includeSecrets: false });
        const phones = bundle.config?.preferences?.alertPhones || [];
        for (const phone of phones) {
          await dispatchNotificationEvent({
            businessId,
            branchId: input.branchId || null,
            eventKey: "EMPLOYEE_BRANCH_ALERT",
            recipientPhone: phone,
            recipientName: "Admin",
            variables: {
              branchName: input.branchId ? "Branch" : "All Branches",
              title: `New employee added: ${input.fullName}`,
              message: `Assigned role ${input.roleCode}.`,
            },
            referenceType: "EMPLOYEE",
            referenceId: membershipId,
            idempotencyKey: `emp-add:${membershipId}:${phone.slice(-6)}`,
          });
        }
      })
      .catch(() => null);
    return { ok: true, employee };
  } catch (err) {
    try {
      await adminAuth.deleteUser(createdAuthUser.uid);
    } catch {
      // Best-effort rollback.
    }
    throw err;
  }
}

export async function updateEmployeeByMembershipId(existing, input) {
  if (existing.authUid) {
    const adminAuth = getAdminAuth();
    try {
      await adminAuth.updateUser(existing.authUid, {
        email: input.email,
        displayName: input.fullName,
        disabled: !input.isActive,
      });
    } catch (err) {
      if (err?.code === "auth/email-already-exists") {
        return {
          ok: false,
          status: 409,
          code: "CONFLICT",
          message: "Another account already uses this email address.",
        };
      }
      if (err?.code !== "auth/user-not-found") {
        return {
          ok: false,
          status: 422,
          code: "AUTH_ERROR",
          message: err?.message || "Unable to update Firebase Authentication user.",
        };
      }
    }
  }

  await executeAdminGraphql(M_UPDATE_EMPLOYEE_CORE, {
    userId: existing.userId,
    fullName: input.fullName,
    email: input.email,
    phone: input.phone,
    isActive: input.isActive,
    membershipId: existing.membershipId,
    branchId: input.branchId,
    status: input.isActive ? "ACTIVE" : "INACTIVE",
    updatedAt: new Date().toISOString(),
  });

  if (
    input.roleCode !== existing.roleCode ||
    input.branchId !== existing.branchId
  ) {
    for (const urId of existing.userRoleIds || []) {
      await executeAdminGraphql(M_DELETE_USER_ROLE, { id: urId });
    }
    const roleId = await ensureBusinessRoleId(existing.businessId, input.roleCode);
    await executeAdminGraphql(M_INSERT_USER_ROLE, {
      businessId: existing.businessId,
      membershipId: existing.membershipId,
      userId: existing.userId,
      roleId,
      branchId: input.branchId,
    });
  }

  const updated = await getEmployeeByMembershipId(existing.membershipId);
  return { ok: true, employee: updated };
}
