import crypto from "node:crypto";
import { hasPermission, USER_ROLES } from "@/lib/auth/rbac";
import { isValidUuid } from "@/lib/branch/service";
import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";

export const EXPENSE_PAYMENT_METHODS = [
  "CASH",
  "BANK_TRANSFER",
  "UPI",
  "CARD",
  "CHEQUE",
  "OTHER",
];

function round2(n) {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}

const CATEGORY_FIELDS = `
  id
  businessId
  name
  description
  isActive
  createdAt
  updatedAt
`;

const EXPENSE_FIELDS = `
  id
  businessId
  branchId
  categoryId
  recordedByUserId
  approvedByUserId
  title
  description
  amount
  expenseDate
  paymentMethod
  referenceNumber
  receiptUrl
  status
  approvedAt
  createdAt
  updatedAt
  branch {
    id
    code
    name
  }
  category {
    id
    name
  }
  recordedBy {
    id
    fullName
  }
  approvedBy {
    id
    fullName
  }
`;

const Q_LIST_EXPENSE_CATEGORIES = `
  query ListExpenseCategories($businessId: UUID!) {
    expenseCategories(where: { businessId: { eq: $businessId } }) {
      ${CATEGORY_FIELDS}
    }
  }
`;

const Q_GET_EXPENSE_CATEGORY = `
  query GetExpenseCategory($id: UUID!) {
    expenseCategory(id: $id) {
      ${CATEGORY_FIELDS}
    }
  }
`;

const Q_FIND_EXPENSE_CATEGORY_BY_NAME = `
  query FindExpenseCategoryByName($businessId: UUID!, $name: String!) {
    expenseCategories(
      where: {
        _and: [
          { businessId: { eq: $businessId } },
          { name: { eq: $name } }
        ]
      }
      limit: 1
    ) {
      id
      name
    }
  }
`;

const M_CREATE_EXPENSE_CATEGORY = `
  mutation CreateExpenseCategory(
    $businessId: UUID!
    $name: String!
    $description: String
    $isActive: Boolean!
  ) {
    expenseCategory_insert(
      data: {
        businessId: $businessId
        name: $name
        description: $description
        isActive: $isActive
      }
    )
  }
`;

const M_UPDATE_EXPENSE_CATEGORY = `
  mutation UpdateExpenseCategory(
    $id: UUID!
    $name: String!
    $description: String
    $isActive: Boolean!
    $updatedAt: Timestamp!
  ) {
    expenseCategory_update(
      id: $id
      data: {
        name: $name
        description: $description
        isActive: $isActive
        updatedAt: $updatedAt
      }
    )
  }
`;

const Q_LIST_EXPENSES = `
  query ListExpensesData($businessId: UUID!) {
    expenses(where: { businessId: { eq: $businessId } }) {
      ${EXPENSE_FIELDS}
    }
    expenseCategories(where: { businessId: { eq: $businessId } }) {
      ${CATEGORY_FIELDS}
    }
    branches(where: { businessId: { eq: $businessId } }) {
      id
      code
      name
      isActive
    }
  }
`;

const Q_GET_EXPENSE_DETAIL = `
  query GetExpenseDetail($id: UUID!) {
    expense(id: $id) {
      ${EXPENSE_FIELDS}
    }
    expenseHistories(where: { expenseId: { eq: $id } }) {
      id
      action
      notes
      createdAt
      actor {
        id
        fullName
      }
    }
  }
`;

const Q_VERIFY_EXPENSE_RELATIONS = `
  query VerifyExpenseRelations($branchId: UUID!) {
    branch(id: $branchId) {
      id
      businessId
      code
      name
    }
  }
`;

const M_CREATE_EXPENSE_AND_HISTORY = `
  mutation CreateExpenseAndHistory(
    $expenseId: UUID!
    $businessId: UUID!
    $branchId: UUID!
    $categoryId: UUID
    $recordedByUserId: UUID
    $title: String!
    $description: String
    $amount: Float!
    $expenseDate: Timestamp!
    $paymentMethod: String!
    $referenceNumber: String
    $receiptUrl: String
    $notes: String
  ) {
    expense_insert(
      data: {
        id: $expenseId
        businessId: $businessId
        branchId: $branchId
        categoryId: $categoryId
        recordedByUserId: $recordedByUserId
        title: $title
        description: $description
        amount: $amount
        expenseDate: $expenseDate
        paymentMethod: $paymentMethod
        referenceNumber: $referenceNumber
        receiptUrl: $receiptUrl
        status: "PENDING"
      }
    )
    expenseHistory_insert(
      data: {
        businessId: $businessId
        expenseId: $expenseId
        actorUserId: $recordedByUserId
        action: "CREATED"
        notes: $notes
      }
    )
  }
`;

const M_UPDATE_EXPENSE_AND_HISTORY = `
  mutation UpdateExpenseAndHistory(
    $expenseId: UUID!
    $businessId: UUID!
    $branchId: UUID!
    $categoryId: UUID
    $title: String!
    $description: String
    $amount: Float!
    $expenseDate: Timestamp!
    $paymentMethod: String!
    $referenceNumber: String
    $receiptUrl: String
    $status: String!
    $approvedByUserId: UUID
    $approvedAt: Timestamp
    $updatedAt: Timestamp!
    $actorUserId: UUID
    $action: String!
    $historyNotes: String
  ) {
    expense_update(
      id: $expenseId
      data: {
        branchId: $branchId
        categoryId: $categoryId
        title: $title
        description: $description
        amount: $amount
        expenseDate: $expenseDate
        paymentMethod: $paymentMethod
        referenceNumber: $referenceNumber
        receiptUrl: $receiptUrl
        status: $status
        approvedByUserId: $approvedByUserId
        approvedAt: $approvedAt
        updatedAt: $updatedAt
      }
    )
    expenseHistory_insert(
      data: {
        businessId: $businessId
        expenseId: $expenseId
        actorUserId: $actorUserId
        action: $action
        notes: $historyNotes
      }
    )
  }
`;

export function getExpensePermissionsForSession(session) {
  const perms = session?.user?.permissions || [];
  const role = session?.user?.role;
  const canRead =
    hasPermission(perms, "expense:read") || hasPermission(perms, "expense:write");
  const canWrite = hasPermission(perms, "expense:write");
  const canApprove =
    hasPermission(perms, "expense:approve") ||
    role === USER_ROLES.BUSINESS_OWNER ||
    role === USER_ROLES.BUSINESS_ADMIN;
  const isBusinessWide =
    role === USER_ROLES.BUSINESS_OWNER || role === USER_ROLES.BUSINESS_ADMIN;
  return { canRead, canWrite, canApprove, isBusinessWide };
}

export function canAccessExpenseForSession(session, expense) {
  if (!session?.authenticated || !session?.business?.id || !expense) return false;
  const perms = getExpensePermissionsForSession(session);
  if (!perms.canRead) return false;
  if (expense.businessId !== session.business.id) return false;
  if (perms.isBusinessWide) return true;
  const allowed = new Set((session.authorizedBranches || []).map((b) => b.id));
  return allowed.has(expense.branchId);
}

export function validateExpenseCategoryPayload(body, existing = null) {
  const allowed = new Set(["name", "description", "isActive"]);
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { valid: false, message: "Invalid category payload." };
  }
  const unknown = Object.keys(body).filter((k) => !allowed.has(k));
  if (unknown.length > 0) {
    return { valid: false, message: "Unexpected fields in category payload." };
  }
  const name = String(body.name !== undefined ? body.name : existing?.name || "").trim();
  if (name.length < 2 || name.length > 100) {
    return { valid: false, message: "Category name must be between 2 and 100 characters." };
  }
  const rawDesc = body.description !== undefined ? body.description : existing?.description;
  const description = rawDesc ? String(rawDesc).trim() : "";
  if (description.length > 300) {
    return { valid: false, message: "Description cannot exceed 300 characters." };
  }
  const isActive =
    body.isActive !== undefined ? body.isActive : existing ? existing.isActive : true;
  if (typeof isActive !== "boolean") {
    return { valid: false, message: "Category status (isActive) must be a boolean." };
  }
  return { valid: true, data: { name, description: description || null, isActive } };
}

function validateNormalizedExpenseFields(candidate) {
  const title = String(candidate.title || "").trim();
  if (title.length < 2 || title.length > 160) {
    return { valid: false, message: "Expense title must be between 2 and 160 characters." };
  }

  const branchId = String(candidate.branchId || "").trim();
  if (!isValidUuid(branchId)) {
    return { valid: false, message: "Valid branchId is required." };
  }

  const categoryId = candidate.categoryId ? String(candidate.categoryId).trim() : null;
  if (categoryId && !isValidUuid(categoryId)) {
    return { valid: false, message: "Invalid categoryId format." };
  }

  const amount = round2(Number(candidate.amount));
  if (!Number.isFinite(amount) || amount <= 0) {
    return { valid: false, message: "Expense amount must be greater than 0." };
  }

  const rawDate = candidate.expenseDate ? new Date(candidate.expenseDate) : new Date();
  if (Number.isNaN(rawDate.getTime())) {
    return { valid: false, message: "Enter a valid expense date." };
  }
  const expenseDate = rawDate.toISOString();

  const paymentMethod = String(candidate.paymentMethod || "CASH").trim().toUpperCase();
  if (!EXPENSE_PAYMENT_METHODS.includes(paymentMethod)) {
    return { valid: false, message: "Select a valid payment method." };
  }

  const description = candidate.description ? String(candidate.description).trim() : "";
  if (description.length > 4000) {
    return { valid: false, message: "Description cannot exceed 4000 characters." };
  }

  const referenceNumber = candidate.referenceNumber
    ? String(candidate.referenceNumber).trim().slice(0, 80)
    : "";

  const receiptUrl = candidate.receiptUrl ? String(candidate.receiptUrl).trim() : "";
  if (receiptUrl) {
    if (receiptUrl.length > 500) {
      return { valid: false, message: "Receipt URL cannot exceed 500 characters." };
    }
    try {
      const parsed = new URL(receiptUrl);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        return { valid: false, message: "Receipt URL must use http or https." };
      }
    } catch {
      return { valid: false, message: "Enter a valid receipt URL." };
    }
  }

  return {
    valid: true,
    data: {
      title,
      branchId,
      categoryId,
      amount,
      expenseDate,
      paymentMethod,
      description: description || null,
      referenceNumber: referenceNumber || null,
      receiptUrl: receiptUrl || null,
    },
  };
}

export function validateExpenseCreatePayload(body) {
  const allowed = new Set([
    "title",
    "description",
    "categoryId",
    "branchId",
    "amount",
    "expenseDate",
    "paymentMethod",
    "referenceNumber",
    "receiptUrl",
  ]);
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { valid: false, message: "Invalid expense payload." };
  }
  const unknown = Object.keys(body).filter((k) => !allowed.has(k));
  if (unknown.length > 0) {
    return { valid: false, message: "Unexpected fields in expense payload." };
  }
  return validateNormalizedExpenseFields(body);
}

export function validateExpenseUpdatePayload(body, existing) {
  const allowed = new Set([
    "title",
    "description",
    "categoryId",
    "branchId",
    "amount",
    "expenseDate",
    "paymentMethod",
    "referenceNumber",
    "receiptUrl",
    "action",
    "actionNotes",
  ]);
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { valid: false, message: "Invalid expense update payload." };
  }
  const unknown = Object.keys(body).filter((k) => !allowed.has(k));
  if (unknown.length > 0) {
    return { valid: false, message: "Unexpected fields in expense update payload." };
  }

  return validateNormalizedExpenseFields({
    title: body.title !== undefined ? body.title : existing.title,
    description: body.description !== undefined ? body.description : existing.description,
    categoryId: body.categoryId !== undefined ? body.categoryId : existing.categoryId,
    branchId: body.branchId !== undefined ? body.branchId : existing.branchId,
    amount: body.amount !== undefined ? body.amount : existing.amount,
    expenseDate: body.expenseDate !== undefined ? body.expenseDate : existing.expenseDate,
    paymentMethod:
      body.paymentMethod !== undefined ? body.paymentMethod : existing.paymentMethod,
    referenceNumber:
      body.referenceNumber !== undefined ? body.referenceNumber : existing.referenceNumber,
    receiptUrl: body.receiptUrl !== undefined ? body.receiptUrl : existing.receiptUrl,
  });
}

export async function listExpenseCategoriesForBusiness(businessId) {
  const data = await executeAdminGraphql(Q_LIST_EXPENSE_CATEGORIES, { businessId });
  return (data?.expenseCategories || []).sort((a, b) =>
    String(a.name).localeCompare(String(b.name))
  );
}

export async function getExpenseCategoryById(id) {
  const data = await executeAdminGraphql(Q_GET_EXPENSE_CATEGORY, { id });
  return data?.expenseCategory || null;
}

export async function findExpenseCategoryByName(businessId, name) {
  const data = await executeAdminGraphql(Q_FIND_EXPENSE_CATEGORY_BY_NAME, {
    businessId,
    name,
  });
  return data?.expenseCategories?.[0] || null;
}

export async function createExpenseCategory(businessId, data) {
  const res = await executeAdminGraphql(M_CREATE_EXPENSE_CATEGORY, {
    businessId,
    name: data.name,
    description: data.description,
    isActive: data.isActive,
  });
  const id = res?.expenseCategory_insert?.id;
  return id ? getExpenseCategoryById(id) : null;
}

export async function updateExpenseCategory(id, data) {
  await executeAdminGraphql(M_UPDATE_EXPENSE_CATEGORY, {
    id,
    name: data.name,
    description: data.description,
    isActive: data.isActive,
    updatedAt: new Date().toISOString(),
  });
  return getExpenseCategoryById(id);
}

export async function validateExpenseRelations(businessId, branchId, categoryId) {
  const brData = await executeAdminGraphql(Q_VERIFY_EXPENSE_RELATIONS, { branchId });
  if (!brData?.branch || brData.branch.businessId !== businessId) {
    return { ok: false, status: 403, message: "Selected branch does not belong to this business." };
  }
  if (categoryId) {
    const cat = await getExpenseCategoryById(categoryId);
    if (!cat || cat.businessId !== businessId) {
      return { ok: false, status: 403, message: "Selected category does not belong to this business." };
    }
  }
  return { ok: true };
}

export async function listExpensesAndSummaries(businessId, options = {}) {
  const data = await executeAdminGraphql(Q_LIST_EXPENSES, { businessId });
  let expenses = data?.expenses || [];
  const categories = (data?.expenseCategories || []).sort((a, b) =>
    String(a.name).localeCompare(String(b.name))
  );
  const branches = data?.branches || [];

  if (options.restrictToAuthorized && Array.isArray(options.authorizedBranchIds)) {
    const allowed = new Set(options.authorizedBranchIds);
    expenses = expenses.filter((e) => allowed.has(e.branchId));
  }

  const search = String(options.search || "").trim().toLowerCase();
  if (search) {
    expenses = expenses.filter((e) =>
      [e.title, e.description, e.referenceNumber, e.category?.name, e.branch?.code]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(search))
    );
  }

  const categoryId = String(options.categoryId || "all").trim();
  if (categoryId && categoryId !== "all") {
    expenses = expenses.filter((e) => e.categoryId === categoryId);
  }

  const branchId = String(options.branchId || "all").trim();
  if (branchId && branchId !== "all") {
    expenses = expenses.filter((e) => e.branchId === branchId);
  }

  const status = String(options.status || "ALL").trim().toUpperCase();
  if (status && status !== "ALL") {
    expenses = expenses.filter((e) => e.status === status);
  }

  if (options.fromDate) {
    const fromMs = new Date(options.fromDate).getTime();
    if (!Number.isNaN(fromMs)) {
      expenses = expenses.filter((e) => new Date(e.expenseDate).getTime() >= fromMs);
    }
  }
  if (options.toDate) {
    const toMs = new Date(options.toDate).getTime();
    if (!Number.isNaN(toMs)) {
      expenses = expenses.filter((e) => new Date(e.expenseDate).getTime() <= toMs);
    }
  }

  expenses.sort((a, b) => String(b.expenseDate).localeCompare(String(a.expenseDate)));

  // Reports Integration: accurate summaries from actual stored records (excluding REJECTED)
  const nonRejected = expenses.filter((e) => e.status !== "REJECTED");
  const byCategoryMap = new Map();
  const byBranchMap = new Map();
  const byDateMap = new Map();

  for (const e of nonRejected) {
    const amt = Number(e.amount || 0);
    const catName = e.category?.name || "Uncategorized";
    byCategoryMap.set(catName, round2((byCategoryMap.get(catName) || 0) + amt));

    const brLabel = e.branch ? `${e.branch.code} · ${e.branch.name}` : "Unknown Branch";
    byBranchMap.set(brLabel, round2((byBranchMap.get(brLabel) || 0) + amt));

    const dateKey = String(e.expenseDate || "").slice(0, 10) || "Unknown";
    byDateMap.set(dateKey, round2((byDateMap.get(dateKey) || 0) + amt));
  }

  const summary = {
    totalCount: expenses.length,
    totalRecordedAmount: round2(nonRejected.reduce((s, e) => s + Number(e.amount || 0), 0)),
    approvedAmount: round2(
      expenses
        .filter((e) => e.status === "APPROVED")
        .reduce((s, e) => s + Number(e.amount || 0), 0)
    ),
    pendingAmount: round2(
      expenses
        .filter((e) => e.status === "PENDING")
        .reduce((s, e) => s + Number(e.amount || 0), 0)
    ),
    byCategory: Array.from(byCategoryMap.entries()).map(([label, amount]) => ({
      label,
      amount,
    })),
    byBranch: Array.from(byBranchMap.entries()).map(([label, amount]) => ({
      label,
      amount,
    })),
    byDate: Array.from(byDateMap.entries())
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([date, amount]) => ({ date, amount })),
  };

  return {
    expenses,
    summary,
    categories,
    branches:
      options.restrictToAuthorized && Array.isArray(options.authorizedBranchIds)
        ? branches.filter((b) => options.authorizedBranchIds.includes(b.id))
        : branches,
  };
}

export async function getExpenseDetail(id) {
  const data = await executeAdminGraphql(Q_GET_EXPENSE_DETAIL, { id });
  if (!data?.expense) return null;
  const history = (data.expenseHistories || []).sort((a, b) =>
    String(b.createdAt).localeCompare(String(a.createdAt))
  );
  return { expense: data.expense, history };
}

export async function createExpenseRecord(session, input) {
  const expenseId = crypto.randomUUID();
  await executeAdminGraphql(M_CREATE_EXPENSE_AND_HISTORY, {
    expenseId,
    businessId: session.business.id,
    branchId: input.branchId,
    categoryId: input.categoryId,
    recordedByUserId: session.user.id,
    title: input.title,
    description: input.description,
    amount: input.amount,
    expenseDate: input.expenseDate,
    paymentMethod: input.paymentMethod,
    referenceNumber: input.referenceNumber,
    receiptUrl: input.receiptUrl,
    notes: `Recorded ${input.amount.toFixed(2)} via ${input.paymentMethod}`,
  });
  return getExpenseDetail(expenseId);
}

export async function updateExpenseRecord(session, existing, input, action, actionNotes) {
  const now = new Date().toISOString();
  let nextStatus = existing.status;
  let approvedByUserId = existing.approvedByUserId;
  let approvedAt = existing.approvedAt;
  let historyAction = "UPDATED";
  let historyNotes = actionNotes || "Expense details updated";

  if (action === "APPROVE") {
    nextStatus = "APPROVED";
    approvedByUserId = session.user.id;
    approvedAt = now;
    historyAction = "APPROVED";
    historyNotes = actionNotes || "Expense approved";
  } else if (action === "REJECT") {
    nextStatus = "REJECTED";
    approvedByUserId = session.user.id;
    approvedAt = now;
    historyAction = "REJECTED";
    historyNotes = actionNotes || "Expense rejected";
  }

  await executeAdminGraphql(M_UPDATE_EXPENSE_AND_HISTORY, {
    expenseId: existing.id,
    businessId: existing.businessId,
    branchId: input.branchId,
    categoryId: input.categoryId,
    title: input.title,
    description: input.description,
    amount: input.amount,
    expenseDate: input.expenseDate,
    paymentMethod: input.paymentMethod,
    referenceNumber: input.referenceNumber,
    receiptUrl: input.receiptUrl,
    status: nextStatus,
    approvedByUserId,
    approvedAt,
    updatedAt: now,
    actorUserId: session.user.id,
    action: historyAction,
    historyNotes,
  });

  return getExpenseDetail(existing.id);
}
