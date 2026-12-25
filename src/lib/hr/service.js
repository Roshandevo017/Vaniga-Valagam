import crypto from "node:crypto";
import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";
import {
  getPlatformConfigRecord,
  upsertPlatformConfigRecord,
} from "@/lib/admin/platformConfigStore";
import { isPlatformFeatureEnabledForBusiness } from "@/lib/admin/saasConfigService";
import { isValidUuid } from "@/lib/branch/service";
import { USER_ROLES } from "@/lib/auth/rbac";

export const HR_FEATURE_KEY = "HR_PAYROLL_SUITE";
export const LEAVE_TYPES = ["CASUAL", "SICK", "EARNED", "UNPAID"];

function round2(n) {
  return Math.round((Number(n || 0) + Number.EPSILON) * 100) / 100;
}

function parseJsonSafe(raw, fallback = {}) {
  if (!raw || typeof raw !== "string") return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

const shiftsKey = (businessId) => `HR_SHIFTS:${businessId}`;
const salariesKey = (businessId) => `HR_SALARIES:${businessId}`;

export function getHrPermissions(session) {
  const role = session?.user?.role;
  const isOwnerOrAdmin =
    role === USER_ROLES.BUSINESS_OWNER || role === USER_ROLES.BUSINESS_ADMIN;
  const isManager = isOwnerOrAdmin || role === USER_ROLES.BRANCH_MANAGER;
  return {
    isOwnerOrAdmin,
    isManager,
    canViewHr: true,
    canViewSalaries: isOwnerOrAdmin,
    canRunPayroll: isOwnerOrAdmin,
    canApproveLeaves: isManager,
    canApproveCashDrawer: isManager,
  };
}

export async function checkHrEntitlement(businessId) {
  let planCode = "FREE";
  try {
    const data = await executeAdminGraphql(
      `query GetPlanForHr($businessId: UUID!) {
        businessSubscriptions(where: { businessId: { eq: $businessId } }) { planCode status createdAt }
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
  const allowed = await isPlatformFeatureEnabledForBusiness(businessId, planCode, HR_FEATURE_KEY);
  return { allowed, planCode, featureKey: HR_FEATURE_KEY };
}

async function listAuditByType(targetType, businessId = null) {
  const data = await executeAdminGraphql(
    `query ListHrRecords($targetType: String!) {
      platformAuditLogs(where: { targetType: { eq: $targetType } }, orderBy: [{ createdAt: DESC }], limit: 500) {
        id actorUserId action targetId reason result summary metadataJson createdAt
      }
    }`,
    { targetType }
  );
  return (data?.platformAuditLogs || [])
    .map((r) => ({
      id: r.id,
      actorUserId: r.actorUserId,
      action: r.action,
      businessId: r.targetId,
      reason: r.reason,
      status: r.result,
      summary: r.summary,
      createdAt: r.createdAt,
      meta: parseJsonSafe(r.metadataJson, {}),
    }))
    .filter((r) => !businessId || r.businessId === businessId);
}

// ---------------------------------------------------------------------------
// 1. Shifts & Salary Structures
// ---------------------------------------------------------------------------

export async function getShifts(businessId) {
  const defaults = [
    { id: "morning", name: "Morning Shift", startTime: "09:00", endTime: "18:00", graceMinutes: 15, branchId: null },
  ];
  const rec = await getPlatformConfigRecord(shiftsKey(businessId), { shifts: defaults });
  return Array.isArray(rec.value?.shifts) && rec.value.shifts.length > 0 ? rec.value.shifts : defaults;
}

export async function saveShift(session, body) {
  const businessId = session.business?.id;
  const name = String(body?.name || "").trim().slice(0, 80);
  if (!name) return { ok: false, status: 422, message: "Shift name is required." };
  const startTime = String(body?.startTime || "09:00");
  const endTime = String(body?.endTime || "18:00");
  const graceMinutes = Number(body?.graceMinutes ?? 15);
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(startTime) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(endTime) || !Number.isFinite(graceMinutes) || graceMinutes < 0 || graceMinutes > 120) {
    return { ok: false, status: 422, message: "Valid shift times and grace minutes (0–120) are required." };
  }
  const shifts = await getShifts(businessId);
  const id = body?.id ? String(body.id) : `shift-${crypto.randomBytes(3).toString("hex")}`;
  const item = {
    id,
    name,
    startTime,
    endTime,
    graceMinutes,
    branchId: body?.branchId || null,
  };
  const idx = shifts.findIndex((s) => s.id === id);
  if (idx >= 0) shifts[idx] = item;
  else shifts.push(item);
  await upsertPlatformConfigRecord({
    configKey: shiftsKey(businessId),
    category: "HR_SHIFTS",
    value: { shifts },
    updatedByUserId: session.user.id,
  });
  return { ok: true, shifts };
}

export async function getSalaryStructures(businessId) {
  const rec = await getPlatformConfigRecord(salariesKey(businessId), { structures: {} });
  return rec.value?.structures || {};
}

async function activeEmployee(businessId, userId) {
  const data = await executeAdminGraphql(
    `query PayrollMember($businessId: UUID!, $userId: UUID!) {
      businessMemberships(where: { businessId: { eq: $businessId }, userId: { eq: $userId }, isActive: { eq: true } }, limit: 1) { userId }
    }`, { businessId, userId }
  );
  return data?.businessMemberships?.[0]?.userId;
}

export async function saveSalaryStructure(session, body) {
  const businessId = session.business?.id;
  const userId = String(body?.userId || "").trim();
  if (!isValidUuid(userId)) return { ok: false, status: 422, message: "Valid employee userId required." };
  if (["basicSalary", "allowances", "deductions", "overtimeRatePerHour", "commissionPercent"].some((field) => body?.[field] != null && !Number.isFinite(Number(body[field])))) {
    return { ok: false, status: 422, message: "Salary amounts must be finite numbers." };
  }
  const memberId = await activeEmployee(businessId, userId);
  if (!memberId) return { ok: false, status: 404, message: "Active employee not found." };
  const current = await getSalaryStructures(businessId);
  current[memberId] = {
    designation: String(body?.designation || "Staff").trim().slice(0, 80),
    department: String(body?.department || "Operations").trim().slice(0, 80),
    basicSalary: Math.max(0, round2(body?.basicSalary)),
    allowances: Math.max(0, round2(body?.allowances)),
    deductions: Math.max(0, round2(body?.deductions)),
    overtimeRatePerHour: Math.max(0, round2(body?.overtimeRatePerHour)),
    commissionPercent: Math.max(0, Math.min(50, round2(body?.commissionPercent))),
    updatedAt: new Date().toISOString(),
  };
  await upsertPlatformConfigRecord({
    configKey: salariesKey(businessId),
    category: "HR_SALARIES",
    value: { structures: current },
    updatedByUserId: session.user.id,
  });
  return { ok: true, structures: current };
}

// ---------------------------------------------------------------------------
// 2. Attendance (Check-in / Check-out)
// ---------------------------------------------------------------------------

export async function recordAttendance(session, { type, branchId = null, note = "" }) {
  const businessId = session.business?.id;
  const userId = session.user.id;
  const dateKey = new Date().toISOString().slice(0, 10);
  const nowIso = new Date().toISOString();
  const action = type === "CHECK_OUT" ? "CHECK_OUT" : "CHECK_IN";

  const res = await executeAdminGraphql(
    `mutation InsertAttendance($actorUserId: UUID!, $action: String!, $targetId: UUID!, $reason: String!, $summary: String!, $metadataJson: String!) {
      platformAuditLog_insert(data: {
        actorUserId: $actorUserId, action: $action, targetType: "HR_ATTENDANCE",
        targetId: $targetId, reason: $reason, result: "RECORDED",
        summary: $summary, metadataJson: $metadataJson
      })
    }`,
    {
      actorUserId: userId,
      action,
      targetId: businessId,
      reason: `${dateKey}:${userId}:${action}`,
      summary: `${session.user.fullName || "Employee"} ${action} (${dateKey})`,
      metadataJson: JSON.stringify({
        userId,
        employeeName: session.user.fullName || "",
        branchId: branchId || session.authorizedBranches?.[0]?.id || null,
        dateKey,
        timestamp: nowIso,
        note: String(note || "").slice(0, 200),
      }),
    }
  );
  return { ok: true, id: res?.platformAuditLog_insert?.id || null, action, dateKey, timestamp: nowIso };
}

// ---------------------------------------------------------------------------
// 3. Leave Management
// ---------------------------------------------------------------------------

export async function applyLeave(session, body) {
  const businessId = session.business?.id;
  const leaveType = String(body?.leaveType || "CASUAL").toUpperCase();
  if (!LEAVE_TYPES.includes(leaveType)) {
    return { ok: false, status: 422, message: "Invalid leave type." };
  }
  const startDate = String(body?.startDate || "").trim();
  const endDate = String(body?.endDate || startDate).trim();
  const reason = String(body?.reason || "").trim().slice(0, 250);
  if (!startDate || !reason) {
    return { ok: false, status: 422, message: "Start date and reason are required." };
  }
  const validDate = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
  if (!validDate(startDate) || !validDate(endDate) || endDate < startDate) {
    return { ok: false, status: 422, message: "Valid ordered leave dates are required." };
  }

  const res = await executeAdminGraphql(
    `mutation InsertLeave($actorUserId: UUID!, $targetId: UUID!, $reason: String!, $summary: String!, $metadataJson: String!) {
      platformAuditLog_insert(data: {
        actorUserId: $actorUserId, action: "LEAVE_REQUEST", targetType: "HR_LEAVE",
        targetId: $targetId, reason: $reason, result: "PENDING",
        summary: $summary, metadataJson: $metadataJson
      })
    }`,
    {
      actorUserId: session.user.id,
      targetId: businessId,
      reason: `${startDate}:${endDate}`,
      summary: `${session.user.fullName || "Employee"} requested ${leaveType} leave (${startDate})`,
      metadataJson: JSON.stringify({
        userId: session.user.id,
        employeeName: session.user.fullName || "",
        leaveType,
        startDate,
        endDate,
        reason,
      }),
    }
  );
  return { ok: true, id: res?.platformAuditLog_insert?.id || null };
}

export async function decideLeave(session, { leaveId, decision, note = "" }) {
  const businessId = session.business?.id;
  const status = String(decision || "").toUpperCase();
  if (!["APPROVED", "REJECTED"].includes(status)) return { ok: false, status: 422, message: "Invalid leave decision." };
  if (!isValidUuid(leaveId)) return { ok: false, status: 422, message: "Invalid leaveId." };

  const data = await executeAdminGraphql(
    `query GetLeave($id: UUID!) { platformAuditLog(id: $id) { id targetType targetId result metadataJson } }`,
    { id: leaveId }
  );
  const row = data?.platformAuditLog;
  if (!row || row.targetType !== "HR_LEAVE" || row.targetId !== businessId) {
    return { ok: false, status: 404, message: "Leave request not found." };
  }
  if (row.result !== "PENDING") return { ok: false, status: 409, message: "Leave request has already been decided." };
  const m = parseJsonSafe(row.metadataJson, {});
  await executeAdminGraphql(
    `mutation UpdateLeave($id: UUID!, $result: String!, $metadataJson: String!) {
      platformAuditLog_update(id: $id, data: { result: $result, metadataJson: $metadataJson })
    }`,
    {
      id: leaveId,
      result: status,
      metadataJson: JSON.stringify({ ...m, decidedByUserId: session.user.id, decisionNote: note, decidedAt: new Date().toISOString() }),
    }
  );
  return { ok: true, status };
}

// ---------------------------------------------------------------------------
// 4. Payroll Generation (Live Commission + Salary Structure)
// ---------------------------------------------------------------------------

export async function generatePayroll(session, { userId, monthKey, overtimeHours = 0 }) {
  const businessId = session.business?.id;
  if (!isValidUuid(userId)) return { ok: false, status: 422, message: "Valid employee userId required." };
  const targetMonth = String(monthKey || new Date().toISOString().slice(0, 7));
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(targetMonth) || !Number.isFinite(Number(overtimeHours)) || Number(overtimeHours) < 0) {
    return { ok: false, status: 422, message: "Invalid payroll month or overtime hours." };
  }
  userId = await activeEmployee(businessId, userId);
  if (!userId) return { ok: false, status: 404, message: "Active employee not found." };
  const existing = await executeAdminGraphql(
    `query ExistingPayroll($businessId: UUID!, $reason: String!) {
      platformAuditLogs(where: { targetId: { eq: $businessId }, targetType: { eq: "HR_PAYROLL" }, reason: { eq: $reason } }, limit: 1) { id }
    }`, { businessId, reason: `${targetMonth}:${userId}` }
  );
  if (existing?.platformAuditLogs?.length) return { ok: false, status: 409, message: "Payroll already generated for this month." };

  const [structures, empData] = await Promise.all([
    getSalaryStructures(businessId),
    executeAdminGraphql(
      `query GetEmpForPayroll($businessId: UUID!, $userId: UUID!) {
        userProfile(id: $userId) { id fullName email }
        saleOrders(where: { _and: [{ businessId: { eq: $businessId } }, { cashierUserId: { eq: $userId } }] }) {
          status totalAmount soldAt
        }
      }`,
      { businessId, userId }
    ),
  ]);

  const emp = empData?.userProfile;
  if (!emp) return { ok: false, status: 404, message: "Employee not found." };
  const s = structures[userId] || { basicSalary: 0, allowances: 0, deductions: 0, overtimeRatePerHour: 0, commissionPercent: 0, designation: "Staff", department: "Operations" };

  const monthlySales = (empData?.saleOrders || [])
    .filter((o) => o.status !== "CANCELLED" && String(o.soldAt || "").startsWith(targetMonth))
    .reduce((sum, o) => sum + Number(o.totalAmount || 0), 0);

  const otPay = round2(Number(overtimeHours || 0) * Number(s.overtimeRatePerHour || 0));
  const commission = round2(monthlySales * (Number(s.commissionPercent || 0) / 100));
  const grossPay = round2(Number(s.basicSalary || 0) + Number(s.allowances || 0) + otPay + commission);
  const netPay = round2(Math.max(0, grossPay - Number(s.deductions || 0)));

  const payrollPayload = {
    userId,
    employeeName: emp.fullName,
    designation: s.designation,
    department: s.department,
    monthKey: targetMonth,
    basicSalary: Number(s.basicSalary || 0),
    allowances: Number(s.allowances || 0),
    deductions: Number(s.deductions || 0),
    overtimeHours: Number(overtimeHours || 0),
    overtimePay: otPay,
    monthlySales: round2(monthlySales),
    commission,
    grossPay,
    netPay,
    generatedAt: new Date().toISOString(),
  };

  const res = await executeAdminGraphql(
    `mutation InsertPayroll($actorUserId: UUID!, $targetId: UUID!, $reason: String!, $summary: String!, $metadataJson: String!) {
      platformAuditLog_insert(data: {
        actorUserId: $actorUserId, action: "PAYROLL_RUN", targetType: "HR_PAYROLL",
        targetId: $targetId, reason: $reason, result: "GENERATED",
        summary: $summary, metadataJson: $metadataJson
      })
    }`,
    {
      actorUserId: session.user.id,
      targetId: businessId,
      reason: `${targetMonth}:${userId}`,
      summary: `Payroll ${targetMonth} • ${emp.fullName} • Net ₹${netPay.toFixed(2)}`,
      metadataJson: JSON.stringify(payrollPayload),
    }
  );
  return { ok: true, id: res?.platformAuditLog_insert?.id || null, payroll: payrollPayload };
}

// ---------------------------------------------------------------------------
// 5. POS Cashier Cash Drawer Reconciliation
// ---------------------------------------------------------------------------

export async function openCashDrawer(session, { branchId, openingBalance }) {
  const businessId = session.business?.id;
  const openAmt = round2(Math.max(0, Number(openingBalance || 0)));
  const res = await executeAdminGraphql(
    `mutation OpenDrawer($actorUserId: UUID!, $targetId: UUID!, $reason: String!, $summary: String!, $metadataJson: String!) {
      platformAuditLog_insert(data: {
        actorUserId: $actorUserId, action: "CASH_DRAWER", targetType: "HR_CASH_DRAWER",
        targetId: $targetId, reason: $reason, result: "OPEN",
        summary: $summary, metadataJson: $metadataJson
      })
    }`,
    {
      actorUserId: session.user.id,
      targetId: businessId,
      reason: `drawer:${session.user.id}:${new Date().toISOString().slice(0, 10)}`,
      summary: `${session.user.fullName || "Cashier"} opened drawer (₹${openAmt.toFixed(2)})`,
      metadataJson: JSON.stringify({
        cashierUserId: session.user.id,
        cashierName: session.user.fullName || "",
        branchId: branchId || session.authorizedBranches?.[0]?.id || null,
        openingBalance: openAmt,
        openedAt: new Date().toISOString(),
      }),
    }
  );
  return { ok: true, id: res?.platformAuditLog_insert?.id || null, openingBalance: openAmt };
}

export async function closeCashDrawer(session, { drawerId, actualCash }) {
  const businessId = session.business?.id;
  if (!isValidUuid(drawerId)) return { ok: false, status: 422, message: "Invalid drawerId." };
  const data = await executeAdminGraphql(
    `query GetDrawer($id: UUID!) { platformAuditLog(id: $id) { id targetType targetId metadataJson } }`,
    { id: drawerId }
  );
  const row = data?.platformAuditLog;
  if (!row || row.targetType !== "HR_CASH_DRAWER" || row.targetId !== businessId) {
    return { ok: false, status: 404, message: "Cash drawer session not found." };
  }
  const m = parseJsonSafe(row.metadataJson, {});
  const salesRes = await executeAdminGraphql(
    `query CashierSalesToday($businessId: UUID!, $cashierId: UUID!) {
      saleOrders(where: { _and: [{ businessId: { eq: $businessId } }, { cashierUserId: { eq: $cashierId } }] }) {
        status paidAmount soldAt
      }
    }`,
    { businessId, cashierId: m.cashierUserId }
  );
  const dayKey = String(m.openedAt || "").slice(0, 10);
  const collected = round2(
    (salesRes?.saleOrders || [])
      .filter((s) => s.status !== "CANCELLED" && String(s.soldAt || "").startsWith(dayKey))
      .reduce((sum, s) => sum + Number(s.paidAmount || 0), 0)
  );
  const expectedCash = round2(Number(m.openingBalance || 0) + collected);
  const actual = round2(Math.max(0, Number(actualCash || 0)));
  const variance = round2(actual - expectedCash);
  const nextStatus = Math.abs(variance) > 0.01 ? "VARIANCE_PENDING" : "CLOSED";

  await executeAdminGraphql(
    `mutation CloseDrawer($id: UUID!, $result: String!, $summary: String!, $metadataJson: String!) {
      platformAuditLog_update(id: $id, data: { result: $result, summary: $summary, metadataJson: $metadataJson })
    }`,
    {
      id: drawerId,
      result: nextStatus,
      summary: `${m.cashierName} closed drawer • Expected ₹${expectedCash.toFixed(2)} • Actual ₹${actual.toFixed(2)} (Var ₹${variance.toFixed(2)})`,
      metadataJson: JSON.stringify({ ...m, collected, expectedCash, actualCash: actual, variance, closedAt: new Date().toISOString() }),
    }
  );
  return { ok: true, status: nextStatus, expectedCash, actualCash: actual, variance };
}

export async function approveCashDrawer(session, drawerId) {
  const businessId = session.business?.id;
  if (!isValidUuid(drawerId)) return { ok: false, status: 422, message: "Invalid drawerId." };
  const data = await executeAdminGraphql(
    `query GetDrawerForApproval($id: UUID!) { platformAuditLog(id: $id) { id targetType targetId } }`,
    { id: drawerId }
  );
  const row = data?.platformAuditLog;
  if (!row || row.targetType !== "HR_CASH_DRAWER" || row.targetId !== businessId) {
    return { ok: false, status: 404, message: "Cash drawer session not found." };
  }
  await executeAdminGraphql(
    `mutation ApproveDrawer($id: UUID!) { platformAuditLog_update(id: $id, data: { result: "APPROVED" }) }`,
    { id: drawerId }
  );
  return { ok: true, businessId };
}

// ---------------------------------------------------------------------------
// 6. Overview Builders
// ---------------------------------------------------------------------------

export async function getHrDashboardOverview(session, entitlement = null) {
  const businessId = session.business?.id;
  const perms = getHrPermissions(session);
  entitlement ??= await checkHrEntitlement(businessId);
  const [shifts, salaries, attendance, leaves, payrolls, drawers, baseData] = await Promise.all([
    getShifts(businessId),
    perms.canViewSalaries ? getSalaryStructures(businessId) : Promise.resolve({}),
    listAuditByType("HR_ATTENDANCE", businessId),
    listAuditByType("HR_LEAVE", businessId),
    perms.canViewSalaries ? listAuditByType("HR_PAYROLL", businessId) : listAuditByType("HR_PAYROLL", businessId).then((list) => list.filter((p) => p.meta.userId === session.user.id)),
    listAuditByType("HR_CASH_DRAWER", businessId),
    executeAdminGraphql(
      `query GetHrBaseData($businessId: UUID!) {
        businessMemberships(where: { businessId: { eq: $businessId } }) {
          id userId branchId isActive user { id fullName email }
        }
        branches(where: { businessId: { eq: $businessId } }) { id name }
        saleOrders(where: { businessId: { eq: $businessId } }) { cashierUserId status totalAmount }
      }`,
      { businessId }
    ),
  ]);

  const salesByUser = new Map();
  for (const s of baseData?.saleOrders || []) {
    if (s.status === "CANCELLED" || !s.cashierUserId) continue;
    const cur = salesByUser.get(s.cashierUserId) || { orders: 0, revenue: 0 };
    cur.orders += 1;
    cur.revenue = round2(cur.revenue + Number(s.totalAmount || 0));
    salesByUser.set(s.cashierUserId, cur);
  }

  const employees = (baseData?.businessMemberships || []).map((m) => ({
    membershipId: m.id,
    userId: m.userId,
    fullName: m.user?.fullName || "Employee",
    email: m.user?.email || "",
    branchId: m.branchId,
    isActive: m.isActive,
    performance: salesByUser.get(m.userId) || { orders: 0, revenue: 0 },
    salary: perms.canViewSalaries ? salaries[m.userId] || null : null,
  }));

  return {
    entitlement,
    permissions: perms,
    employees,
    branches: baseData?.branches || [],
    shifts,
    attendance: attendance.slice(0, 60),
    leaves: leaves.slice(0, 40),
    payrolls: payrolls.slice(0, 40),
    drawers: drawers.slice(0, 30),
  };
}

export async function getSuperAdminHrOverview() {
  const [bizData, att, pay, lvs] = await Promise.all([
    executeAdminGraphql(`query { businesses { id name status } businessSubscriptions { businessId planCode status createdAt } }`, {}),
    listAuditByType("HR_ATTENDANCE"),
    listAuditByType("HR_PAYROLL"),
    listAuditByType("HR_LEAVE"),
  ]);
  const latestSub = new Map();
  for (const s of [...(bizData?.businessSubscriptions || [])].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))) {
    if (!latestSub.has(s.businessId)) latestSub.set(s.businessId, s);
  }
  const countBy = (arr) => {
    const m = new Map();
    for (const r of arr) m.set(r.businessId, (m.get(r.businessId) || 0) + 1);
    return m;
  };
  const attMap = countBy(att);
  const payMap = countBy(pay);
  const lvsMap = countBy(lvs);

  return {
    totals: {
      totalAttendanceLogs: att.length,
      totalLeaves: lvs.length,
      totalPayrollsGenerated: pay.length,
    },
    businesses: (bizData?.businesses || [])
      .filter((b) => b.status !== "ARCHIVED")
      .map((b) => ({
        businessId: b.id,
        businessName: b.name,
        planCode: latestSub.get(b.id)?.planCode || "FREE",
        attendanceLogs: attMap.get(b.id) || 0,
        leaves: lvsMap.get(b.id) || 0,
        payrolls: payMap.get(b.id) || 0,
      })),
  };
}
