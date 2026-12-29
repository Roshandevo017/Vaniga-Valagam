import { validateDateRange } from "@/lib/admin/inputValidation";
import crypto from "node:crypto";
import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";
import { recordPlatformAudit } from "@/lib/admin/service";
import {
  emitBusinessNotifications,
  emitSuperAdminNotifications,
} from "@/lib/notifications/service";

export const TICKET_STATUSES = [
  "OPEN",
  "IN_PROGRESS",
  "WAITING_FOR_USER",
  "RESOLVED",
  "CLOSED",
];
export const TICKET_PRIORITIES = ["LOW", "MEDIUM", "HIGH", "CRITICAL", "URGENT"];
export const BUSINESS_TICKET_PRIORITIES = ["LOW", "MEDIUM", "HIGH", "CRITICAL"];
export const TICKET_CATEGORIES = [
  "TECHNICAL_ISSUE",
  "BILLING",
  "SUBSCRIPTION",
  "GST",
  "POS",
  "INVENTORY",
  "ACCOUNT_ACCESS",
  "FEATURE_REQUEST",
  "OTHER",
  "GENERAL",
];
export const SUPPORT_RELATED_MODULES = [
  "DASHBOARD",
  "POS",
  "INVENTORY",
  "PRODUCTS",
  "PURCHASES",
  "CUSTOMERS",
  "SUPPLIERS",
  "EXPENSES",
  "REPORTS",
  "GST",
  "OFFERS",
  "BRANCHES",
  "EMPLOYEES",
  "SUBSCRIPTION",
  "ACCOUNT",
  "OTHER",
];
export const ANNOUNCEMENT_TYPES = ["INFO", "SUCCESS", "WARNING", "CRITICAL"];
export const ANNOUNCEMENT_AUDIENCES = ["ALL", "SELECTED_BUSINESSES", "PLAN"];
export const ANNOUNCEMENT_STATUSES = [
  "DRAFT",
  "SCHEDULED",
  "PUBLISHED",
  "EXPIRED",
  "INACTIVE",
];

const UUID_REGEX = /^(?:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|[0-9a-f]{32})$/i;

const globalForSupport = globalThis;
if (!globalForSupport.__vvSupportLocks) {
  globalForSupport.__vvSupportLocks = new Map();
}
if (!globalForSupport.__vvSupportIdempotency) {
  globalForSupport.__vvSupportIdempotency = new Map();
}

const SUPPORT_IDEMPOTENCY_TTL_MS = 5 * 60 * 1000;
const SUPPORT_IDEMPOTENCY_MAX = 500;

async function withSupportTicketLock(ticketId, fn) {
  const locks = globalForSupport.__vvSupportLocks;
  const previous = locks.get(ticketId) || Promise.resolve();
  let release;
  const next = new Promise((resolve) => {
    release = resolve;
  });
  const chained = previous.then(() => next);
  locks.set(ticketId, chained);
  try {
    await previous;
    return await fn();
  } finally {
    release();
    if (locks.get(ticketId) === chained) {
      locks.delete(ticketId);
    }
  }
}

function getIdempotentSupportResult(key) {
  if (!key) return null;
  const entry = globalForSupport.__vvSupportIdempotency.get(key);
  if (!entry) return null;
  if (entry.expiresAtMs <= Date.now()) {
    globalForSupport.__vvSupportIdempotency.delete(key);
    return null;
  }
  return entry.value;
}

function setIdempotentSupportResult(key, value) {
  if (!key) return;
  const store = globalForSupport.__vvSupportIdempotency;
  if (store.size >= SUPPORT_IDEMPOTENCY_MAX) {
    const oldest = store.keys().next().value;
    if (oldest !== undefined) store.delete(oldest);
  }
  store.set(key, { value, expiresAtMs: Date.now() + SUPPORT_IDEMPOTENCY_TTL_MS });
}

async function runNotificationWithRetry(fn) {
  try {
    const res = await fn();
    if (Array.isArray(res) && res.length === 0) {
      // Retry once if transient failure returned empty array
      return await fn().catch(() => []);
    }
    return res;
  } catch {
    return await fn().catch(() => []);
  }
}

function isValidUuid(v) {
  return typeof v === "string" && UUID_REGEX.test(v.trim());
}

function parseJsonArray(raw) {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function computeEffectiveAnnouncementStatus(ann, nowMs = Date.now()) {
  const stored = String(ann?.status || "DRAFT").toUpperCase();
  if (stored === "DRAFT") return "DRAFT";
  if (stored === "INACTIVE") return "INACTIVE";

  const endsMs = ann?.endsAt ? new Date(ann.endsAt).getTime() : null;
  const startsMs = ann?.startsAt ? new Date(ann.startsAt).getTime() : null;

  if (endsMs !== null && !Number.isNaN(endsMs) && endsMs <= nowMs) {
    return "EXPIRED";
  }
  if (startsMs !== null && !Number.isNaN(startsMs) && startsMs > nowMs) {
    return "SCHEDULED";
  }
  return "PUBLISHED";
}

// ============================================================================
// SUPPORT TICKETS (SUPER ADMIN + TENANT-ISOLATED BUSINESS API)
// ============================================================================

const Q_ADMIN_TICKETS = `
  query AdminSupportTickets {
    supportTickets {
      id
      ticketNumber
      businessId
      createdByUserId
      subject
      description
      category
      priority
      status
      attachmentUrl
      lastMessageAt
      createdAt
      updatedAt
      business { id name email phone city }
      createdBy { id fullName email phone }
    }
  }
`;

export async function listAdminSupportTickets({
  search = "",
  status = "ALL",
  category = "ALL",
  priority = "ALL",
  fromDate = "",
  toDate = "",
  sort = "updated_desc",
  page = 1,
  pageSize = 15,
} = {}) {
  const data = await executeAdminGraphql(Q_ADMIN_TICKETS, {});
  const raw = data?.supportTickets || [];

  const categoriesSet = new Set();
  for (const t of raw) {
    if (t.category) categoriesSet.add(String(t.category).toUpperCase());
  }

  const fromMs = fromDate ? new Date(`${fromDate}T00:00:00.000Z`).getTime() : null;
  const toMs = toDate ? new Date(`${toDate}T23:59:59.999Z`).getTime() : null;

  let rows = raw.map((t) => ({
    id: t.id,
    ticketNumber: t.ticketNumber,
    businessId: t.businessId,
    businessName: t.business?.name || "Unknown Business",
    businessEmail: t.business?.email || "-",
    submittedByName: t.createdBy?.fullName || "Unknown User",
    submittedByEmail: t.createdBy?.email || "-",
    subject: t.subject,
    category: String(t.category || "GENERAL").toUpperCase(),
    priority: String(t.priority || "MEDIUM").toUpperCase(),
    status: String(t.status || "OPEN").toUpperCase(),
    lastMessageAt: t.lastMessageAt || t.updatedAt,
    createdAt: t.createdAt,
    updatedAt: t.updatedAt,
  }));

  const q = String(search || "").trim().toLowerCase();
  if (q) {
    rows = rows.filter((r) =>
      [r.id, r.ticketNumber, r.businessName, r.subject, r.submittedByName, r.submittedByEmail]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    );
  }
  if (status !== "ALL") rows = rows.filter((r) => r.status === String(status).toUpperCase());
  if (category !== "ALL") rows = rows.filter((r) => r.category === String(category).toUpperCase());
  if (priority !== "ALL") rows = rows.filter((r) => r.priority === String(priority).toUpperCase());
  if (fromMs !== null) rows = rows.filter((r) => new Date(r.createdAt).getTime() >= fromMs);
  if (toMs !== null) rows = rows.filter((r) => new Date(r.createdAt).getTime() <= toMs);

  const priorityRank = { URGENT: 4, HIGH: 3, MEDIUM: 2, LOW: 1 };
  rows.sort((a, b) => {
    if (sort === "created_desc") return String(b.createdAt).localeCompare(String(a.createdAt));
    if (sort === "created_asc") return String(a.createdAt).localeCompare(String(b.createdAt));
    if (sort === "priority_desc") return (priorityRank[b.priority] || 0) - (priorityRank[a.priority] || 0);
    return String(b.lastMessageAt).localeCompare(String(a.lastMessageAt));
  });

  const total = rows.length;
  const pSize = Math.min(100, Math.max(1, Number(pageSize) || 15));
  const pNum = Math.max(1, Number(page) || 1);

  return {
    tickets: rows.slice((pNum - 1) * pSize, pNum * pSize),
    total,
    page: pNum,
    pageSize: pSize,
    categories: Array.from(categoriesSet).sort(),
  };
}

const Q_TICKET_DETAIL = `
  query TicketDetail($ticketId: UUID!) {
    supportTicket(id: $ticketId) {
      id
      ticketNumber
      businessId
      createdByUserId
      subject
      description
      category
      priority
      status
      attachmentUrl
      lastMessageAt
      createdAt
      updatedAt
      business { id name email phone city state }
      createdBy { id fullName email phone }
    }
    supportTicketMessages(where: { ticketId: { eq: $ticketId } }) {
      id
      ticketId
      businessId
      senderUserId
      senderRole
      message
      isInternalNote
      attachmentUrl
      createdAt
      sender { id fullName email }
    }
  }
`;

export async function getAdminSupportTicketDetail(ticketId) {
  if (!isValidUuid(ticketId)) return null;
  const data = await executeAdminGraphql(Q_TICKET_DETAIL, { ticketId });
  if (!data?.supportTicket) return null;

  const messages = [...(data.supportTicketMessages || [])].sort((a, b) =>
    String(a.createdAt).localeCompare(String(b.createdAt))
  );

  return {
    ticket: data.supportTicket,
    messages,
  };
}

export async function updateAdminSupportTicket(session, ticketId, body) {
  if (!isValidUuid(ticketId)) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Invalid ticketId." };
  }

  return withSupportTicketLock(ticketId, async () => {
    const existing = await getAdminSupportTicketDetail(ticketId);
    if (!existing) {
      return { ok: false, status: 404, code: "NOT_FOUND", message: "Support ticket not found." };
    }

    if (
      body?.expectedUpdatedAt &&
      String(body.expectedUpdatedAt) !== String(existing.ticket.updatedAt)
    ) {
      return {
        ok: false,
        status: 409,
        code: "CONFLICT",
        message: "This ticket was updated by another user. Refreshing latest state.",
      };
    }

    const nextStatus = body?.status ? String(body.status).trim().toUpperCase() : existing.ticket.status;
    const nextPriority = body?.priority ? String(body.priority).trim().toUpperCase() : existing.ticket.priority;

    if (!TICKET_STATUSES.includes(nextStatus)) {
      return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Invalid ticket status." };
    }
    if (!TICKET_PRIORITIES.includes(nextPriority)) {
      return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Invalid ticket priority." };
    }

    if (nextStatus === existing.ticket.status && nextPriority === existing.ticket.priority) {
      return { ok: true, detail: existing };
    }

    const nowIso = new Date().toISOString();
    await executeAdminGraphql(
      `mutation UpdateTicket($id: UUID!, $status: String!, $priority: String!, $updatedAt: Timestamp!) {
        supportTicket_update(id: $id, data: { status: $status, priority: $priority, updatedAt: $updatedAt })
      }`,
      { id: ticketId, status: nextStatus, priority: nextPriority, updatedAt: nowIso }
    );

    await recordPlatformAudit({
      actorUserId: session.user.id,
      action: "SUPPORT_TICKET_UPDATED",
      targetType: "SUPPORT_TICKET",
      targetId: ticketId,
      businessName: existing.ticket.business?.name || null,
      summary: `Updated ticket ${existing.ticket.ticketNumber} (${nextStatus}, ${nextPriority})`,
    }).catch((err) => console.error("Support audit log failed:", err));

    if (nextStatus !== existing.ticket.status) {
      const statusTitle =
        nextStatus === "WAITING_FOR_USER"
          ? `Information Requested on Ticket ${existing.ticket.ticketNumber}`
          : nextStatus === "RESOLVED"
          ? `Support Ticket ${existing.ticket.ticketNumber} Resolved`
          : nextStatus === "CLOSED"
          ? `Support Ticket ${existing.ticket.ticketNumber} Closed`
          : `Support Ticket ${existing.ticket.ticketNumber} Updated`;
      await runNotificationWithRetry(() =>
        emitBusinessNotifications({
          businessId: existing.ticket.businessId,
          type: "BUSINESS",
          title: statusTitle,
          message: `Ticket "${existing.ticket.subject}" status changed to ${nextStatus.replace(/_/g, " ")}.`,
          referenceType: "SUPPORT_TICKET",
          referenceId: ticketId,
          actionUrl: `/dashboard/support/${ticketId}`,
          targetUserIds: [existing.ticket.createdByUserId],
          eventKey: `admin-status:${ticketId}:${nextStatus}:${nowIso}`,
        })
      );
    }

    return { ok: true, detail: await getAdminSupportTicketDetail(ticketId) };
  });
}

export async function replyToSupportTicketAsAdmin(session, ticketId, body) {
  if (!isValidUuid(ticketId)) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Invalid ticketId." };
  }
  const message = String(body?.message || "").trim();
  if (!message) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Reply message is required." };
  }

  const isInternalNote = Boolean(body?.isInternalNote);
  const idempKey = body?.idempotencyKey
    ? `admin-reply:${ticketId}:${session.user.id}:${String(body.idempotencyKey).slice(0, 80)}`
    : null;

  return withSupportTicketLock(ticketId, async () => {
    const cached = getIdempotentSupportResult(idempKey);
    if (cached) return cached;

    const existing = await getAdminSupportTicketDetail(ticketId);
    if (!existing) {
      return { ok: false, status: 404, code: "NOT_FOUND", message: "Support ticket not found." };
    }

    const nowMs = Date.now();
    const recentDup = existing.messages.find(
      (m) =>
        m.senderUserId === session.user.id &&
        Boolean(m.isInternalNote) === isInternalNote &&
        String(m.message || "").trim() === message &&
        nowMs - new Date(m.createdAt).getTime() < 10_000
    );
    if (recentDup) {
      return {
        ok: false,
        status: 409,
        code: "DUPLICATE_MESSAGE",
        message: "Duplicate reply prevented.",
      };
    }

    const nextStatus = body?.status ? String(body.status).trim().toUpperCase() : existing.ticket.status;
    if (!TICKET_STATUSES.includes(nextStatus)) {
      return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Invalid ticket status." };
    }

    const nowIso = new Date().toISOString();
    await executeAdminGraphql(
      `mutation InsertAdminReplyAndTouchTicket(
        $ticketId: UUID! $businessId: UUID! $senderUserId: UUID! $senderRole: String!
        $message: String! $isInternalNote: Boolean! $attachmentUrl: String
        $status: String! $lastMessageAt: Timestamp! $updatedAt: Timestamp!
      ) {
        supportTicketMessage_insert(data: {
          ticketId: $ticketId businessId: $businessId senderUserId: $senderUserId senderRole: $senderRole
          message: $message isInternalNote: $isInternalNote attachmentUrl: $attachmentUrl
        })
        supportTicket_update(id: $ticketId, data: { status: $status, lastMessageAt: $lastMessageAt, updatedAt: $updatedAt })
      }`,
      {
        ticketId,
        businessId: existing.ticket.businessId,
        senderUserId: session.user.id,
        senderRole: "SUPER_ADMIN",
        message,
        isInternalNote,
        attachmentUrl: body?.attachmentUrl ? String(body.attachmentUrl).trim() : null,
        status: nextStatus,
        lastMessageAt: nowIso,
        updatedAt: nowIso,
      }
    );

    await recordPlatformAudit({
      actorUserId: session.user.id,
      action: isInternalNote ? "SUPPORT_INTERNAL_NOTE_ADDED" : "SUPPORT_TICKET_REPLIED",
      targetType: "SUPPORT_TICKET",
      targetId: ticketId,
      businessName: existing.ticket.business?.name || null,
      summary: isInternalNote
        ? `Added private internal note on ${existing.ticket.ticketNumber}`
        : `Replied to support ticket ${existing.ticket.ticketNumber}`,
    }).catch((err) => console.error("Support reply audit log failed:", err));

    // Only notify the business user for public replies (never for internal notes)
    if (!isInternalNote) {
      await runNotificationWithRetry(() =>
        emitBusinessNotifications({
          businessId: existing.ticket.businessId,
          type: "BUSINESS",
          title:
            nextStatus === "WAITING_FOR_USER"
              ? `Information Requested on Ticket ${existing.ticket.ticketNumber}`
              : `New Reply on Ticket ${existing.ticket.ticketNumber}`,
          message: `Platform support replied to "${existing.ticket.subject}".`,
          referenceType: "SUPPORT_TICKET",
          referenceId: ticketId,
          actionUrl: `/dashboard/support/${ticketId}`,
          targetUserIds: [existing.ticket.createdByUserId],
          eventKey: `admin-reply:${ticketId}:${idempKey || nowIso}`,
        })
      );
    }

    const result = { ok: true, detail: await getAdminSupportTicketDetail(ticketId) };
    setIdempotentSupportResult(idempKey, result);
    return result;
  });
}

export function canAccessBusinessSupport(session) {
  if (!session?.authenticated || !session?.business?.id || !session?.user) return false;
  const perms = session.user.permissions || [];
  if (perms.includes("*") || perms.includes("support:read") || perms.includes("business:read")) {
    return true;
  }
  const modSupport = session.user.modulePermissions?.SUPPORT;
  if (modSupport && modSupport.isVisible && modSupport.canView) {
    return true;
  }
  return false;
}

export function canManageBusinessSupport(session) {
  if (!canAccessBusinessSupport(session)) return false;
  const perms = session.user.permissions || [];
  if (perms.includes("*") || perms.includes("support:write") || perms.includes("business:write")) {
    return true;
  }
  const modSupport = session.user.modulePermissions?.SUPPORT;
  if (modSupport && (modSupport.canCreate || modSupport.canEdit)) {
    return true;
  }
  return false;
}

function sanitizeBusinessAttachmentUrl(rawUrl, businessId) {
  if (!rawUrl) return null;
  const trimmed = String(rawUrl).trim().slice(0, 500);
  if (!trimmed) return null;
  const expectedPrefix = `/api/v1/support/attachments/${businessId}/`;
  if (!trimmed.startsWith(expectedPrefix)) {
    return { valid: false, message: "Invalid or unauthorized attachment URL." };
  }
  const filePart = trimmed.slice(expectedPrefix.length);
  if (!/^[a-f0-9-]+\.(png|jpg|jpeg|webp|gif|pdf|txt)$/i.test(filePart)) {
    return { valid: false, message: "Invalid attachment filename." };
  }
  return { valid: true, url: trimmed };
}

// Business-scoped Support Ticket functions (strictly isolated to session.business.id, no internal notes)
export async function listBusinessSupportTickets(
  session,
  {
    search = "",
    status = "ALL",
    category = "ALL",
    priority = "ALL",
    page = 1,
    pageSize = 10,
  } = {}
) {
  const businessId = session?.business?.id;
  if (!businessId) {
    return {
      tickets: [],
      total: 0,
      page: 1,
      pageSize: 10,
      summary: {
        total: 0,
        open: 0,
        inProgress: 0,
        waitingForUser: 0,
        resolved: 0,
        closed: 0,
      },
      recentTickets: [],
    };
  }

  const data = await executeAdminGraphql(
    `query BizTickets($businessId: UUID!) {
      supportTickets(where: { businessId: { eq: $businessId } }) {
        id ticketNumber businessId createdByUserId subject description category priority status
        attachmentUrl lastMessageAt createdAt updatedAt
        createdBy { id fullName email }
      }
    }`,
    { businessId }
  );

  const allSorted = [...(data?.supportTickets || [])]
    .map((t) => ({
      ...t,
      category: String(t.category || "GENERAL").toUpperCase(),
      priority: String(t.priority || "MEDIUM").toUpperCase(),
      status: String(t.status || "OPEN").toUpperCase(),
      submittedByName: t.createdBy?.fullName || "Business User",
    }))
    .sort((a, b) =>
      String(b.lastMessageAt || b.updatedAt).localeCompare(
        String(a.lastMessageAt || a.updatedAt)
      )
    );

  const summary = {
    total: allSorted.length,
    open: allSorted.filter((t) => t.status === "OPEN").length,
    inProgress: allSorted.filter((t) => t.status === "IN_PROGRESS").length,
    waitingForUser: allSorted.filter((t) => t.status === "WAITING_FOR_USER").length,
    resolved: allSorted.filter((t) => t.status === "RESOLVED").length,
    closed: allSorted.filter((t) => t.status === "CLOSED").length,
  };

  let filtered = allSorted;
  const q = String(search || "").trim().toLowerCase();
  if (q) {
    filtered = filtered.filter((t) =>
      [t.ticketNumber, t.subject, t.category, t.priority, t.submittedByName]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    );
  }
  if (status && status !== "ALL") {
    const st = String(status).toUpperCase();
    filtered = filtered.filter((t) => t.status === st);
  }
  if (category && category !== "ALL") {
    const cat = String(category).toUpperCase();
    filtered = filtered.filter((t) => t.category === cat);
  }
  if (priority && priority !== "ALL") {
    const pr = String(priority).toUpperCase();
    filtered = filtered.filter((t) => t.priority === pr);
  }

  const pSize = Math.min(50, Math.max(1, Number(pageSize) || 10));
  const pNum = Math.max(1, Number(page) || 1);
  const total = filtered.length;

  return {
    tickets: filtered.slice((pNum - 1) * pSize, pNum * pSize),
    total,
    page: pNum,
    pageSize: pSize,
    summary,
    recentTickets: allSorted.slice(0, 5),
  };
}

export async function createBusinessSupportTicket(session, body) {
  const businessId = session?.business?.id;
  const userId = session?.user?.id;
  if (!businessId || !userId) {
    return { ok: false, status: 403, code: "FORBIDDEN", message: "Active business context is required." };
  }
  if (!canManageBusinessSupport(session)) {
    return { ok: false, status: 403, code: "FORBIDDEN", message: "You do not have permission to create support tickets." };
  }

  const subject = String(body?.subject || "").trim();
  const rawDescription = String(body?.description || "").trim();
  const category = String(body?.category || "OTHER").trim().toUpperCase();
  const priority = String(body?.priority || "MEDIUM").trim().toUpperCase();
  const relatedModule = body?.relatedModule ? String(body.relatedModule).trim().toUpperCase() : "";

  if (!subject || subject.length < 3) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Subject must be at least 3 characters." };
  }
  if (!rawDescription || rawDescription.length < 10) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Description must be at least 10 characters." };
  }
  if (!TICKET_CATEGORIES.includes(category)) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Invalid ticket category." };
  }
  if (!TICKET_PRIORITIES.includes(priority)) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Invalid priority." };
  }
  if (relatedModule && !SUPPORT_RELATED_MODULES.includes(relatedModule)) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Invalid related module." };
  }

  const attachCheck = sanitizeBusinessAttachmentUrl(body?.attachmentUrl, businessId);
  if (attachCheck && attachCheck.valid === false) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: attachCheck.message };
  }

  const idempKey = body?.idempotencyKey
    ? `create-ticket:${businessId}:${userId}:${String(body.idempotencyKey).slice(0, 80)}`
    : null;
  const cachedCreate = getIdempotentSupportResult(idempKey);
  if (cachedCreate) return cachedCreate;

  const description = relatedModule
    ? `[Related Module: ${relatedModule}]\n\n${rawDescription}`
    : rawDescription;

  // Prevent accidental duplicate ticket submission within 10 seconds
  const recentCheck = await executeAdminGraphql(
    `query CheckRecentDupTicket($businessId: UUID!) {
      supportTickets(where: { businessId: { eq: $businessId } }) {
        id ticketNumber createdByUserId subject description createdAt
      }
    }`,
    { businessId }
  ).catch(() => null);
  const nowMs = Date.now();
  const duplicateTicket = (recentCheck?.supportTickets || []).find(
    (t) =>
      t.createdByUserId === userId &&
      t.subject === subject.slice(0, 200) &&
      t.description === description &&
      nowMs - new Date(t.createdAt).getTime() < 10_000
  );
  if (duplicateTicket) {
    return {
      ok: false,
      status: 409,
      code: "DUPLICATE_TICKET",
      message: `Duplicate ticket submission prevented (already recorded as ${duplicateTicket.ticketNumber}).`,
    };
  }

  const ticketNumber = `TKT-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${crypto
    .randomBytes(3)
    .toString("hex")
    .toUpperCase()}`;

  const res = await executeAdminGraphql(
    `mutation InsertBizTicket(
      $ticketNumber: String! $businessId: UUID! $createdByUserId: UUID!
      $subject: String! $description: String! $category: String! $priority: String! $attachmentUrl: String
    ) {
      supportTicket_insert(data: {
        ticketNumber: $ticketNumber businessId: $businessId createdByUserId: $createdByUserId
        subject: $subject description: $description category: $category priority: $priority
        status: "OPEN" attachmentUrl: $attachmentUrl
      })
    }`,
    {
      ticketNumber,
      businessId,
      createdByUserId: userId,
      subject: subject.slice(0, 200),
      description,
      category: category.slice(0, 50),
      priority,
      attachmentUrl: attachCheck?.url || null,
    }
  );

  const ticketId = res?.supportTicket_insert?.id;

  await recordPlatformAudit({
    actorUserId: userId,
    action: "SUPPORT_TICKET_CREATED",
    targetType: "SUPPORT_TICKET",
    targetId: ticketId || ticketNumber,
    businessName: session.business?.name || null,
    summary: `Business submitted support ticket ${ticketNumber} (${category}, ${priority})`,
  }).catch(() => {});

  if (ticketId) {
    await emitBusinessNotifications({
      businessId,
      type: "BUSINESS",
      title: `Support Ticket ${ticketNumber} Created`,
      message: `Your support request "${subject.slice(0, 100)}" has been submitted.`,
      referenceType: "SUPPORT_TICKET",
      referenceId: ticketId,
      actionUrl: `/dashboard/support/${ticketId}`,
      targetUserIds: [userId],
      eventKey: `biz-create:${ticketId}`,
    }).catch(() => {});
    await emitSuperAdminNotifications({
      title: `New Support Ticket ${ticketNumber}`,
      message: `${session.business?.name || "A business"} submitted "${subject.slice(0, 100)}" (${priority}).`,
      referenceType: "SUPPORT_TICKET",
      referenceId: ticketId,
      actionUrl: `/admin/support?ticketId=${ticketId}`,
      eventKey: `admin-new-ticket:${ticketId}`,
    }).catch(() => {});
  }

  const result = { ok: true, ticketId, ticketNumber };
  setIdempotentSupportResult(idempKey, result);
  return result;
}

export async function getBusinessSupportTicketDetail(session, ticketId) {
  const businessId = session?.business?.id;
  if (!businessId || !isValidUuid(ticketId)) return null;

  const detail = await getAdminSupportTicketDetail(ticketId);
  if (!detail || detail.ticket.businessId !== businessId) return null;

  return {
    ticket: detail.ticket,
    // Internal admin notes MUST NEVER be exposed to business users
    messages: detail.messages.filter((m) => !m.isInternalNote),
  };
}

export async function replyToSupportTicketAsBusiness(session, ticketId, body) {
  const businessId = session?.business?.id;
  const userId = session?.user?.id;
  if (!businessId || !userId || !isValidUuid(ticketId)) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Invalid ticket or business context." };
  }
  if (!canManageBusinessSupport(session)) {
    return { ok: false, status: 403, code: "FORBIDDEN", message: "You do not have permission to reply to support tickets." };
  }

  const message = String(body?.message || "").trim();
  if (!message) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Reply message is required." };
  }

  const attachCheck = sanitizeBusinessAttachmentUrl(body?.attachmentUrl, businessId);
  if (attachCheck && attachCheck.valid === false) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: attachCheck.message };
  }

  const idempKey = body?.idempotencyKey
    ? `biz-reply:${ticketId}:${userId}:${String(body.idempotencyKey).slice(0, 80)}`
    : null;

  return withSupportTicketLock(ticketId, async () => {
    const cached = getIdempotentSupportResult(idempKey);
    if (cached) return cached;

    const detail = await getAdminSupportTicketDetail(ticketId);
    if (!detail || detail.ticket.businessId !== businessId) {
      return { ok: false, status: 404, code: "NOT_FOUND", message: "Support ticket not found." };
    }

    if (String(detail.ticket.status).toUpperCase() === "CLOSED") {
      return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Closed tickets cannot receive replies. Create a new ticket if you need further help." };
    }

    const nowMs = Date.now();
    const recentDup = detail.messages.find(
      (m) =>
        m.senderUserId === userId &&
        !m.isInternalNote &&
        String(m.message || "").trim() === message &&
        nowMs - new Date(m.createdAt).getTime() < 10_000
    );
    if (recentDup) {
      return {
        ok: false,
        status: 409,
        code: "DUPLICATE_MESSAGE",
        message: "Duplicate reply prevented.",
      };
    }

    const currentStatus = String(detail.ticket.status || "OPEN").toUpperCase();
    const nextStatus =
      currentStatus === "WAITING_FOR_USER" || currentStatus === "RESOLVED"
        ? "OPEN"
        : currentStatus;

    const nowIso = new Date().toISOString();
    await executeAdminGraphql(
      `mutation InsertBizReplyAndTouchTicket(
        $ticketId: UUID! $businessId: UUID! $senderUserId: UUID! $message: String! $attachmentUrl: String
        $status: String! $lastMessageAt: Timestamp! $updatedAt: Timestamp!
      ) {
        supportTicketMessage_insert(data: {
          ticketId: $ticketId businessId: $businessId senderUserId: $senderUserId senderRole: "BUSINESS_USER"
          message: $message isInternalNote: false attachmentUrl: $attachmentUrl
        })
        supportTicket_update(id: $ticketId, data: { status: $status, lastMessageAt: $lastMessageAt, updatedAt: $updatedAt })
      }`,
      {
        ticketId,
        businessId,
        senderUserId: userId,
        message,
        attachmentUrl: attachCheck?.url || null,
        status: nextStatus,
        lastMessageAt: nowIso,
        updatedAt: nowIso,
      }
    );

    await recordPlatformAudit({
      actorUserId: userId,
      action: "SUPPORT_TICKET_REPLIED_BY_BUSINESS",
      targetType: "SUPPORT_TICKET",
      targetId: ticketId,
      businessName: session.business?.name || null,
      summary: `Business user replied to ticket ${detail.ticket.ticketNumber}${nextStatus !== currentStatus ? ` (status -> ${nextStatus})` : ""}`,
    }).catch(() => {});

    await runNotificationWithRetry(() =>
      emitSuperAdminNotifications({
        title: `Customer Reply on ${detail.ticket.ticketNumber}`,
        message: `${session.business?.name || "Business user"} replied to "${detail.ticket.subject}"${attachCheck?.url ? " with an attachment" : ""}.`,
        referenceType: "SUPPORT_TICKET",
        referenceId: ticketId,
        actionUrl: `/admin/support?ticketId=${ticketId}`,
        eventKey: `biz-reply-admin:${ticketId}:${idempKey || nowIso}`,
      })
    );

    const result = { ok: true, detail: await getBusinessSupportTicketDetail(session, ticketId) };
    setIdempotentSupportResult(idempKey, result);
    return result;
  });
}

export async function updateBusinessSupportTicketStatus(session, ticketId, body) {
  const businessId = session?.business?.id;
  const userId = session?.user?.id;
  if (!businessId || !userId || !isValidUuid(ticketId)) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Invalid ticket or business context." };
  }
  if (!canManageBusinessSupport(session)) {
    return { ok: false, status: 403, code: "FORBIDDEN", message: "You do not have permission to update support tickets." };
  }

  return withSupportTicketLock(ticketId, async () => {
    const detail = await getAdminSupportTicketDetail(ticketId);
    if (!detail || detail.ticket.businessId !== businessId) {
      return { ok: false, status: 404, code: "NOT_FOUND", message: "Support ticket not found." };
    }

    if (
      body?.expectedUpdatedAt &&
      String(body.expectedUpdatedAt) !== String(detail.ticket.updatedAt)
    ) {
      return {
        ok: false,
        status: 409,
        code: "CONFLICT",
        message: "This ticket was updated by another user. Refreshing latest state.",
      };
    }

    const currentStatus = String(detail.ticket.status || "OPEN").toUpperCase();
    const nextStatus = String(body?.status || "").trim().toUpperCase();

    if (nextStatus === "CLOSED") {
      if (currentStatus === "CLOSED") {
        return { ok: true, detail: await getBusinessSupportTicketDetail(session, ticketId) };
      }
    } else if (nextStatus === "OPEN") {
      if (currentStatus !== "RESOLVED") {
        return {
          ok: false,
          status: 422,
          code: "VALIDATION_ERROR",
          message: "Only resolved tickets can be reopened.",
        };
      }
    } else {
      return {
        ok: false,
        status: 422,
        code: "VALIDATION_ERROR",
        message: "Business users can only close a ticket or reopen a resolved ticket.",
      };
    }

    const nowIso = new Date().toISOString();
    await executeAdminGraphql(
      `mutation UpdateBizTicketStatus($id: UUID!, $status: String!, $updatedAt: Timestamp!) {
        supportTicket_update(id: $id, data: { status: $status, updatedAt: $updatedAt })
      }`,
      { id: ticketId, status: nextStatus, updatedAt: nowIso }
    );

    await recordPlatformAudit({
      actorUserId: userId,
      action: nextStatus === "CLOSED" ? "SUPPORT_TICKET_CLOSED_BY_BUSINESS" : "SUPPORT_TICKET_REOPENED_BY_BUSINESS",
      targetType: "SUPPORT_TICKET",
      targetId: ticketId,
      businessName: session.business?.name || null,
      summary: `Business ${nextStatus === "CLOSED" ? "closed" : "reopened"} ticket ${detail.ticket.ticketNumber}`,
    }).catch(() => {});

    await runNotificationWithRetry(() =>
      emitBusinessNotifications({
        businessId,
        type: "BUSINESS",
        title: `Support Ticket ${detail.ticket.ticketNumber} ${nextStatus === "CLOSED" ? "Closed" : "Reopened"}`,
        message: `Ticket "${detail.ticket.subject}" was ${nextStatus === "CLOSED" ? "closed" : "reopened"}.`,
        referenceType: "SUPPORT_TICKET",
        referenceId: ticketId,
        actionUrl: `/dashboard/support/${ticketId}`,
        targetUserIds: [detail.ticket.createdByUserId, userId].filter(Boolean),
        eventKey: `biz-status:${ticketId}:${nextStatus}:${nowIso}`,
      })
    );

    await runNotificationWithRetry(() =>
      emitSuperAdminNotifications({
        title: `Ticket ${detail.ticket.ticketNumber} ${nextStatus === "CLOSED" ? "Closed" : "Reopened"} by Business`,
        message: `${session.business?.name || "Business user"} ${nextStatus === "CLOSED" ? "closed" : "reopened"} "${detail.ticket.subject}".`,
        referenceType: "SUPPORT_TICKET",
        referenceId: ticketId,
        actionUrl: `/admin/support?ticketId=${ticketId}`,
        eventKey: `admin-biz-status:${ticketId}:${nextStatus}:${nowIso}`,
      })
    );

    return { ok: true, detail: await getBusinessSupportTicketDetail(session, ticketId) };
  });
}

// ============================================================================
// PLATFORM ANNOUNCEMENTS (SUPER ADMIN + BUSINESS DASHBOARD BANNERS)
// ============================================================================

const Q_ADMIN_ANNOUNCEMENTS = `
  query AdminAnnouncements {
    platformAnnouncements {
      id
      title
      message
      announcementType
      targetAudience
      targetBusinessIdsJson
      targetPlanCode
      isDismissible
      status
      startsAt
      endsAt
      createdByUserId
      createdAt
      updatedAt
      createdBy { id fullName email }
    }
    businesses { id name status }
    subscriptionPlans { id code name isActive }
  }
`;

export async function listAdminAnnouncements({
  search = "",
  status = "ALL",
  type = "ALL",
  page = 1,
  pageSize = 15,
} = {}) {
  const data = await executeAdminGraphql(Q_ADMIN_ANNOUNCEMENTS, {});
  const nowMs = Date.now();

  let rows = (data?.platformAnnouncements || [])
    .map((a) => ({
      ...a,
      targetBusinessIds: parseJsonArray(a.targetBusinessIdsJson),
      effectiveStatus: computeEffectiveAnnouncementStatus(a, nowMs),
      createdByName: a.createdBy?.fullName || "Super Admin",
    }))
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));

  const q = String(search || "").trim().toLowerCase();
  if (q) {
    rows = rows.filter((r) =>
      [r.title, r.message, r.createdByName, r.targetPlanCode]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    );
  }
  if (status !== "ALL") {
    const st = String(status).toUpperCase();
    rows = rows.filter((r) => r.effectiveStatus === st);
  }
  if (type !== "ALL") {
    const tp = String(type).toUpperCase();
    rows = rows.filter((r) => String(r.announcementType).toUpperCase() === tp);
  }

  const total = rows.length;
  const pSize = Math.min(100, Math.max(1, Number(pageSize) || 15));
  const pNum = Math.max(1, Number(page) || 1);

  return {
    announcements: rows.slice((pNum - 1) * pSize, pNum * pSize),
    total,
    page: pNum,
    pageSize: pSize,
    businesses: (data?.businesses || [])
      .filter((b) => b.status !== "ARCHIVED")
      .map((b) => ({ id: b.id, name: b.name }))
      .sort((a, b) => a.name.localeCompare(b.name)),
    plans: (data?.subscriptionPlans || [])
      .filter((p) => p.isActive)
      .map((p) => ({ code: p.code, name: p.name })),
  };
}

function validateAnnouncementInput(body) {
  const title = String(body?.title || "").trim();
  const message = String(body?.message || "").trim();
  const announcementType = String(body?.announcementType || "INFO").trim().toUpperCase();
  const targetAudience = String(body?.targetAudience || "ALL").trim().toUpperCase();
  const targetBusinessIds = Array.isArray(body?.targetBusinessIds)
    ? body.targetBusinessIds.filter((id) => isValidUuid(id))
    : [];
  const targetPlanCode = body?.targetPlanCode ? String(body.targetPlanCode).trim().toUpperCase() : null;
  const isDismissible = body?.isDismissible !== undefined ? Boolean(body.isDismissible) : true;
  const mode = String(body?.mode || body?.status || "DRAFT").trim().toUpperCase();

  if (!title || !message) {
    return { ok: false, message: "Announcement title and message are required." };
  }
  if (!ANNOUNCEMENT_TYPES.includes(announcementType)) {
    return { ok: false, message: "Invalid announcement type." };
  }
  if (!ANNOUNCEMENT_AUDIENCES.includes(targetAudience)) {
    return { ok: false, message: "Invalid target audience." };
  }
  if (targetAudience === "SELECTED_BUSINESSES" && targetBusinessIds.length === 0) {
    return { ok: false, message: "Select at least one target business." };
  }
  if (targetAudience === "PLAN" && !targetPlanCode) {
    return { ok: false, message: "Select a subscription plan for plan-targeted announcements." };
  }

  const range = validateDateRange(body);
  if (!range.ok) return range;
  let { startsAt } = range;
  const { endsAt } = range;

  let status = "DRAFT";
  if (mode === "PUBLISH_NOW" || mode === "PUBLISHED") {
    status = "PUBLISHED";
    if (!startsAt) startsAt = new Date().toISOString();
  } else if (mode === "SCHEDULE" || mode === "SCHEDULED") {
    if (!startsAt || new Date(startsAt).getTime() <= Date.now()) {
      return { ok: false, message: "Scheduled announcements require a future start date and time." };
    }
    status = "SCHEDULED";
  } else if (mode === "INACTIVE") {
    status = "INACTIVE";
  }

  return {
    ok: true,
    data: {
      title: title.slice(0, 180),
      message,
      announcementType,
      targetAudience,
      targetBusinessIdsJson: JSON.stringify(targetBusinessIds),
      targetPlanCode: targetAudience === "PLAN" ? targetPlanCode : null,
      isDismissible,
      status,
      startsAt,
      endsAt,
    },
  };
}

export async function createAdminAnnouncement(session, body) {
  const validated = validateAnnouncementInput(body);
  if (!validated.ok) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: validated.message };
  }

  const v = validated.data;
  const res = await executeAdminGraphql(
    `mutation InsertAnnouncement(
      $title: String! $message: String! $announcementType: String! $targetAudience: String!
      $targetBusinessIdsJson: String $targetPlanCode: String $isDismissible: Boolean!
      $status: String! $startsAt: Timestamp $endsAt: Timestamp $createdByUserId: UUID!
    ) {
      platformAnnouncement_insert(data: {
        title: $title message: $message announcementType: $announcementType targetAudience: $targetAudience
        targetBusinessIdsJson: $targetBusinessIdsJson targetPlanCode: $targetPlanCode isDismissible: $isDismissible
        status: $status startsAt: $startsAt endsAt: $endsAt createdByUserId: $createdByUserId
      })
    }`,
    { ...v, createdByUserId: session.user.id }
  );

  await recordPlatformAudit({
    actorUserId: session.user.id,
    action: "ANNOUNCEMENT_CREATED",
    targetType: "ANNOUNCEMENT",
    targetId: res?.platformAnnouncement_insert?.id || null,
    summary: `Created ${v.status} announcement "${v.title}" (${v.announcementType}, ${v.targetAudience})`,
  });

  return { ok: true, id: res?.platformAnnouncement_insert?.id || null };
}

export async function updateAdminAnnouncement(session, announcementId, body) {
  if (!isValidUuid(announcementId)) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Invalid announcementId." };
  }

  const existingRes = await executeAdminGraphql(
    `query GetAnn($id: UUID!) { platformAnnouncement(id: $id) { id title message announcementType targetAudience targetBusinessIdsJson targetPlanCode isDismissible status startsAt endsAt } }`,
    { id: announcementId }
  );
  const existing = existingRes?.platformAnnouncement;
  if (!existing) {
    return { ok: false, status: 404, code: "NOT_FOUND", message: "Announcement not found." };
  }

  const action = body?.action ? String(body.action).trim().toUpperCase() : null;
  const nowIso = new Date().toISOString();

  if (action === "DEACTIVATE") {
    await executeAdminGraphql(
      `mutation DeactivateAnn($id: UUID!, $updatedAt: Timestamp!) {
        platformAnnouncement_update(id: $id, data: { status: "INACTIVE", updatedAt: $updatedAt })
      }`,
      { id: announcementId, updatedAt: nowIso }
    );
    await recordPlatformAudit({
      actorUserId: session.user.id,
      action: "ANNOUNCEMENT_DEACTIVATED",
      targetType: "ANNOUNCEMENT",
      targetId: announcementId,
      summary: `Deactivated announcement "${existing.title}"`,
    });
    return { ok: true };
  }

  if (action === "REACTIVATE" || action === "PUBLISH_NOW") {
    const startsAt = existing.startsAt || nowIso;
    await executeAdminGraphql(
      `mutation ReactivateAnn($id: UUID!, $startsAt: Timestamp, $updatedAt: Timestamp!) {
        platformAnnouncement_update(id: $id, data: { status: "PUBLISHED", startsAt: $startsAt, updatedAt: $updatedAt })
      }`,
      { id: announcementId, startsAt, updatedAt: nowIso }
    );
    await recordPlatformAudit({
      actorUserId: session.user.id,
      action: "ANNOUNCEMENT_PUBLISHED",
      targetType: "ANNOUNCEMENT",
      targetId: announcementId,
      summary: `Published/reactivated announcement "${existing.title}"`,
    });
    return { ok: true };
  }

  const validated = validateAnnouncementInput({
    title: body?.title ?? existing.title,
    message: body?.message ?? existing.message,
    announcementType: body?.announcementType ?? existing.announcementType,
    targetAudience: body?.targetAudience ?? existing.targetAudience,
    targetBusinessIds: body?.targetBusinessIds ?? parseJsonArray(existing.targetBusinessIdsJson),
    targetPlanCode: body?.targetPlanCode ?? existing.targetPlanCode,
    isDismissible: body?.isDismissible ?? existing.isDismissible,
    mode: body?.mode ?? body?.status ?? existing.status,
    startsAt: body?.startsAt !== undefined ? body.startsAt : existing.startsAt,
    endsAt: body?.endsAt !== undefined ? body.endsAt : existing.endsAt,
  });

  if (!validated.ok) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: validated.message };
  }

  const v = validated.data;
  await executeAdminGraphql(
    `mutation UpdateAnnouncement(
      $id: UUID! $title: String! $message: String! $announcementType: String! $targetAudience: String!
      $targetBusinessIdsJson: String $targetPlanCode: String $isDismissible: Boolean!
      $status: String! $startsAt: Timestamp $endsAt: Timestamp $updatedAt: Timestamp!
    ) {
      platformAnnouncement_update(id: $id, data: {
        title: $title message: $message announcementType: $announcementType targetAudience: $targetAudience
        targetBusinessIdsJson: $targetBusinessIdsJson targetPlanCode: $targetPlanCode isDismissible: $isDismissible
        status: $status startsAt: $startsAt endsAt: $endsAt updatedAt: $updatedAt
      })
    }`,
    { id: announcementId, ...v, updatedAt: nowIso }
  );

  await recordPlatformAudit({
    actorUserId: session.user.id,
    action: "ANNOUNCEMENT_UPDATED",
    targetType: "ANNOUNCEMENT",
    targetId: announcementId,
    summary: `Updated announcement "${v.title}" (${v.status})`,
  });

  return { ok: true };
}

export async function deleteAdminAnnouncement(session, announcementId) {
  if (!isValidUuid(announcementId)) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Invalid announcementId." };
  }
  const existingRes = await executeAdminGraphql(
    `query GetAnnDel($id: UUID!) { platformAnnouncement(id: $id) { id title } }`,
    { id: announcementId }
  );
  if (!existingRes?.platformAnnouncement) {
    return { ok: false, status: 404, code: "NOT_FOUND", message: "Announcement not found." };
  }

  await executeAdminGraphql(
    `mutation DeleteAnn($id: UUID!) { platformAnnouncement_delete(id: $id) }`,
    { id: announcementId }
  );

  await recordPlatformAudit({
    actorUserId: session.user.id,
    action: "ANNOUNCEMENT_DELETED",
    targetType: "ANNOUNCEMENT",
    targetId: announcementId,
    summary: `Deleted announcement "${existingRes.platformAnnouncement.title}"`,
  });

  return { ok: true };
}

const Q_ACTIVE_BUSINESS_ANNOUNCEMENTS = `
  query ActiveBusinessAnnouncements($businessId: UUID!, $userId: UUID!) {
    platformAnnouncements {
      id
      title
      message
      announcementType
      targetAudience
      targetBusinessIdsJson
      targetPlanCode
      isDismissible
      status
      startsAt
      endsAt
      createdAt
    }
    businessSubscriptions(where: { businessId: { eq: $businessId } }) {
      id
      planCode
      status
      createdAt
    }
    announcementDismissals(
      where: {
        _and: [
          { businessId: { eq: $businessId } },
          { userId: { eq: $userId } }
        ]
      }
    ) {
      announcementId
    }
  }
`;

export async function getActiveAnnouncementsForBusinessSession(session) {
  const businessId = session?.business?.id;
  const userId = session?.user?.id;
  if (!businessId || !userId) return [];

  const data = await executeAdminGraphql(Q_ACTIVE_BUSINESS_ANNOUNCEMENTS, { businessId, userId });
  const dismissedIds = new Set((data?.announcementDismissals || []).map((d) => d.announcementId));

  const subs = [...(data?.businessSubscriptions || [])].sort((a, b) =>
    String(b.createdAt).localeCompare(String(a.createdAt))
  );
  const currentSub = subs.find((s) => s.status === "ACTIVE" || s.status === "TRIAL") || subs[0] || null;
  const businessPlanCode = currentSub?.planCode ? String(currentSub.planCode).toUpperCase() : null;
  const nowMs = Date.now();

  return (data?.platformAnnouncements || [])
    .filter((a) => {
      if (computeEffectiveAnnouncementStatus(a, nowMs) !== "PUBLISHED") return false;
      if (a.isDismissible && dismissedIds.has(a.id)) return false;

      const audience = String(a.targetAudience || "ALL").toUpperCase();
      if (audience === "ALL") return true;
      if (audience === "SELECTED_BUSINESSES") {
        return parseJsonArray(a.targetBusinessIdsJson).includes(businessId);
      }
      if (audience === "PLAN") {
        return Boolean(businessPlanCode && a.targetPlanCode && businessPlanCode === String(a.targetPlanCode).toUpperCase());
      }
      return false;
    })
    .sort((a, b) => String(b.startsAt || b.createdAt).localeCompare(String(a.startsAt || a.createdAt)));
}

const globalForDismiss = globalThis;
if (!globalForDismiss.__vvDismissInFlight) {
  globalForDismiss.__vvDismissInFlight = new Map();
}
const inFlightDismissals = globalForDismiss.__vvDismissInFlight;

export function isAnnouncementDismissalUniqueConflict(err) {
  const msg = String(err?.message || err || "");
  if (msg.includes("announcement_dismissals_announcementId_userId_businessId_uidx")) {
    return true;
  }
  const lower = msg.toLowerCase();
  const isUniqueErr =
    lower.includes("23505") ||
    lower.includes("unique constraint") ||
    lower.includes("duplicate key");
  const isDismissalTable =
    lower.includes("announcement_dismissal") ||
    lower.includes("announcementdismissal");
  return isUniqueErr && isDismissalTable;
}

const Q_CHECK_DISMISSAL = `
  query CheckDismissal($announcementId: UUID!, $userId: UUID!, $businessId: UUID!) {
    announcementDismissals(
      where: {
        _and: [
          { announcementId: { eq: $announcementId } },
          { userId: { eq: $userId } },
          { businessId: { eq: $businessId } }
        ]
      },
      limit: 1
    ) { id }
  }
`;

export async function dismissAnnouncementForBusinessSession(session, announcementId) {
  const businessId = session?.business?.id;
  const userId = session?.user?.id;
  if (!businessId || !userId || !isValidUuid(announcementId)) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Invalid announcementId or business context." };
  }

  const key = `${announcementId}:${userId}:${businessId}`;
  const inFlight = inFlightDismissals.get(key);
  if (inFlight) {
    return inFlight;
  }

  const promise = (async () => {
    const existing = await executeAdminGraphql(Q_CHECK_DISMISSAL, {
      announcementId,
      userId,
      businessId,
    });
    if (existing?.announcementDismissals?.length) {
      return { ok: true, alreadyDismissed: true };
    }

    try {
      await executeAdminGraphql(
        `mutation InsertDismissal($announcementId: UUID!, $userId: UUID!, $businessId: UUID!) {
          announcementDismissal_insert(data: { announcementId: $announcementId, userId: $userId, businessId: $businessId })
        }`,
        { announcementId, userId, businessId }
      );
      return { ok: true, alreadyDismissed: false };
    } catch (err) {
      // Only treat verified unique-constraint conflicts on this exact dismissal
      // record as idempotent success; rethrow all other database errors.
      if (isAnnouncementDismissalUniqueConflict(err)) {
        const recheck = await executeAdminGraphql(Q_CHECK_DISMISSAL, {
          announcementId,
          userId,
          businessId,
        }).catch(() => null);
        if (recheck?.announcementDismissals?.length) {
          return { ok: true, alreadyDismissed: true };
        }
      }
      throw err;
    }
  })();

  inFlightDismissals.set(key, promise);
  try {
    return await promise;
  } finally {
    inFlightDismissals.delete(key);
  }
}
