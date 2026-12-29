import crypto from "node:crypto";
import { isValidUuid } from "@/lib/branch/service";
import { invalidateAuthContextCache } from "@/lib/auth/store";
import { getEmailConfig } from "@/lib/email/config";
import { sendTransactionalEmail } from "@/lib/email/service";
import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";

export const GOVERNANCE_NOTIFICATION_TARGET_TYPE = "GOVERNANCE_NOTIFICATION";

export const GOVERNANCE_EVENTS = {
  BUSINESS_CREATED: {
    statusLabel: "Pending Review",
    title: "Business Application Submitted",
    template: "business_created",
    actionUrl: "/dashboard",
  },
  BUSINESS_APPROVED: {
    statusLabel: "Approved",
    title: "Business Application Approved",
    template: "business_approved",
    actionUrl: "/dashboard",
  },
  BUSINESS_REJECTED: {
    statusLabel: "Rejected",
    title: "Business Application Rejected",
    template: "business_rejected",
    actionUrl: "/contact?topic=application-status",
  },
  BUSINESS_SUSPENDED: {
    statusLabel: "Suspended",
    title: "Business Suspended",
    template: "business_suspended",
    actionUrl: "/contact?topic=application-status",
  },
  BUSINESS_BLOCKED: {
    statusLabel: "Blocked",
    title: "Business Blocked",
    template: "business_blocked",
    actionUrl: "/contact?topic=application-status",
  },
  BUSINESS_REACTIVATED: {
    statusLabel: "Reactivated",
    title: "Business Reactivated",
    template: "business_reactivated",
    actionUrl: "/dashboard",
  },
  BUSINESS_MARKED_PENDING: {
    statusLabel: "Pending Review",
    title: "Business Moved to Pending Review",
    template: "business_marked_pending",
    actionUrl: "/dashboard",
  },
};

const globalForGovNotif = globalThis;
if (!globalForGovNotif.__vvGovNotifRetryLock) {
  globalForGovNotif.__vvGovNotifRetryLock = new Set();
}

function parseJsonSafe(raw) {
  if (!raw || typeof raw !== "string") return {};
  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

export function resolveGovernanceEventMeta(eventType, businessName, reason = null) {
  const key = String(eventType || "").trim().toUpperCase();
  const base = GOVERNANCE_EVENTS[key];
  if (!base) return null;
  const cleanName = String(businessName || "Your Business").trim();
  const cleanReason = reason ? String(reason).trim().slice(0, 255) : null;
  const message = cleanReason
    ? `"${cleanName}" is now ${base.statusLabel}. Reason: ${cleanReason}`
    : `"${cleanName}" is now ${base.statusLabel}.`;
  return {
    eventType: key,
    statusLabel: base.statusLabel,
    title: base.title,
    template: base.template,
    actionUrl: base.actionUrl,
    message: message.slice(0, 500),
    reason: cleanReason,
  };
}

export function isDeliveryRetryEligible(record) {
  if (!record) return false;
  const status = String(record.deliveryStatus || record.result || "").toUpperCase();
  if (status === "SENT" || status === "SUCCESS") return false;
  if (record.retryEligible === false) return false;
  return status === "FAILED";
}

export function computeGovernanceNotificationStats(items = []) {
  return {
    total: items.length,
    sent: items.filter((i) => i.deliveryStatus === "SENT").length,
    failed: items.filter((i) => i.deliveryStatus === "FAILED").length,
    pending: items.filter((i) => i.deliveryStatus === "PENDING").length,
    skipped: items.filter((i) => i.deliveryStatus === "SKIPPED").length,
  };
}

export function buildGovernanceNotificationRecord({
  eventId,
  businessId,
  businessName,
  ownerId,
  ownerName,
  ownerEmail,
  eventType,
  channel,
  deliveryStatus,
  attemptCount = 1,
  lastAttemptedAt,
  deliveredAt = null,
  failureReason = null,
  retryEligible = false,
  idempotencyKey,
  actionUrl,
  reason = null,
  parentDeliveryId = null,
  retriedByUserId = null,
  retryReason = null,
}) {
  return {
    eventId,
    businessId,
    businessName: businessName || null,
    ownerId,
    ownerName: ownerName || null,
    ownerEmail: ownerEmail || null,
    eventType,
    channel,
    deliveryStatus,
    attemptCount: Number(attemptCount) || 1,
    lastAttemptedAt: lastAttemptedAt || new Date().toISOString(),
    deliveredAt: deliveredAt || null,
    failureReason: failureReason ? String(failureReason).slice(0, 300) : null,
    retryEligible: Boolean(retryEligible && deliveryStatus === "FAILED"),
    idempotencyKey,
    actionUrl: actionUrl || "/dashboard",
    reason: reason ? String(reason).slice(0, 255) : null,
    parentDeliveryId: parentDeliveryId || null,
    retriedByUserId: retriedByUserId || null,
    retryReason: retryReason ? String(retryReason).slice(0, 255) : null,
  };
}

async function persistDeliveryLog({ actorUserId = null, record }) {
  const resultField =
    record.deliveryStatus === "SENT"
      ? "SENT"
      : record.deliveryStatus === "FAILED"
      ? "FAILED"
      : record.deliveryStatus === "SKIPPED"
      ? "SKIPPED"
      : "PENDING";

  const summary = `${record.channel} ${record.eventType} for "${record.businessName || record.businessId}" → ${resultField}`.slice(0, 255);

  const res = await executeAdminGraphql(
    `mutation InsertGovernanceNotificationLog(
      $actorUserId: UUID
      $action: String!
      $targetType: String!
      $targetId: UUID
      $businessName: String
      $reason: String
      $result: String!
      $summary: String!
      $metadataJson: String!
    ) {
      platformAuditLog_insert(
        data: {
          actorUserId: $actorUserId
          action: $action
          targetType: $targetType
          targetId: $targetId
          businessName: $businessName
          reason: $reason
          result: $result
          summary: $summary
          metadataJson: $metadataJson
        }
      )
    }`,
    {
      actorUserId: actorUserId || null,
      action: `${record.eventType}_${record.channel}`.slice(0, 60),
      targetType: GOVERNANCE_NOTIFICATION_TARGET_TYPE,
      targetId: record.businessId || null,
      businessName: record.businessName ? String(record.businessName).slice(0, 150) : null,
      reason: record.idempotencyKey ? String(record.idempotencyKey).slice(0, 255) : null,
      result: resultField,
      summary,
      metadataJson: JSON.stringify(record),
    }
  );
  return res?.platformAuditLog_insert?.id || null;
}

async function hasExistingDelivery(businessId, idempotencyKey) {
  if (!idempotencyKey || !businessId) return false;
  try {
    const data = await executeAdminGraphql(
      `query FindExistingGovNotif($businessId: UUID!, $reason: String!) {
        platformAuditLogs(
          where: {
            _and: [
              { targetType: { eq: "GOVERNANCE_NOTIFICATION" } }
              { targetId: { eq: $businessId } }
              { reason: { eq: $reason } }
            ]
          }
          limit: 1
        ) {
          id
          result
        }
      }`,
      { businessId, reason: String(idempotencyKey).slice(0, 255) }
    );
    return (data?.platformAuditLogs || []).length > 0;
  } catch {
    return false;
  }
}

async function sendInAppGovernanceNotice({
  businessId,
  ownerId,
  meta,
}) {
  const nowIso = new Date().toISOString();
  try {
    await executeAdminGraphql(
      `mutation InsertGovernanceInAppNotification(
        $businessId: UUID!
        $recipientUserId: UUID!
        $type: String!
        $title: String!
        $message: String!
        $referenceId: UUID
        $actionUrl: String
      ) {
        notification_insert(
          data: {
            businessId: $businessId
            recipientUserId: $recipientUserId
            type: $type
            title: $title
            message: $message
            referenceType: "BUSINESS_VERIFICATION"
            referenceId: $referenceId
            actionUrl: $actionUrl
            isRead: false
          }
        )
      }`,
      {
        businessId,
        recipientUserId: ownerId,
        type: meta.eventType,
        title: meta.title,
        message: meta.message,
        referenceId: businessId,
        actionUrl: meta.actionUrl,
      }
    );
    return { ok: true, deliveredAt: nowIso, failureReason: null, retryEligible: false };
  } catch (err) {
    return {
      ok: false,
      deliveredAt: null,
      failureReason: err?.message || "Failed to insert in-app notification.",
      retryEligible: true,
    };
  }
}

async function sendEmailGovernanceNotice({
  businessId,
  businessName,
  ownerId,
  ownerName,
  ownerEmail,
  meta,
  idempotencyKey,
  actorUserId = null,
}) {
  const nowIso = new Date().toISOString();
  const cleanEmail = ownerEmail ? String(ownerEmail).trim().toLowerCase() : "";
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return {
      status: "FAILED",
      deliveredAt: null,
      failureReason: "Owner email address is missing or invalid.",
      retryEligible: false,
    };
  }

  const emailConfig = getEmailConfig();
  if (!emailConfig.configured) {
    return {
      status: "SKIPPED",
      deliveredAt: null,
      failureReason: "Email provider is not configured.",
      retryEligible: false,
    };
  }

  try {
    const res = await sendTransactionalEmail({
      toEmail: cleanEmail,
      toName: ownerName || "Business Owner",
      template: meta.template,
      variables: {
        ownerName: ownerName || "Business Owner",
        businessName,
        reason: meta.reason || "",
        eventTime: nowIso,
        actionUrl: meta.actionUrl,
      },
      dedupeKey: idempotencyKey,
      businessId,
      actorUserId: actorUserId || ownerId,
      skipAudit: true,
    });

    if (res?.ok) {
      return { status: "SENT", deliveredAt: nowIso, failureReason: null, retryEligible: false };
    }
    return {
      status: res?.skipped ? "SKIPPED" : "FAILED",
      deliveredAt: null,
      failureReason: res?.error || res?.reason || "Email delivery failed.",
      retryEligible: !res?.skipped,
    };
  } catch (err) {
    return {
      status: "FAILED",
      deliveredAt: null,
      failureReason: err?.message || "Email delivery exception.",
      retryEligible: true,
    };
  }
}

/**
 * Fetches verified BUSINESS_OWNER recipients for a business, then dispatches
 * independent IN_APP and EMAIL notifications with durable delivery tracking.
 * Never swallows persistence failures silently and never treats IN_APP success as EMAIL success.
 */
export async function dispatchBusinessGovernanceNotifications({
  businessId,
  businessName,
  eventType,
  reason = null,
  actorUserId = null,
  eventKeySuffix = null,
  invalidateAuth = true,
}) {
  const meta = resolveGovernanceEventMeta(eventType, businessName, reason);
  if (!meta || !isValidUuid(businessId)) {
    return { ok: false, skipped: true, reason: "Invalid governance notification parameters." };
  }

  const ownerRes = await executeAdminGraphql(
    `query GetVerifiedBusinessOwnersForGovNotif($businessId: UUID!) {
      userRoles(where: { businessId: { eq: $businessId } }) {
        role { code }
        user {
          id
          authUid
          fullName
          email
          isActive
        }
      }
    }`,
    { businessId }
  );

  const seenOwnerIds = new Set();
  const owners = [];
  for (const ur of ownerRes?.userRoles || []) {
    if (String(ur?.role?.code || "").toUpperCase() !== "BUSINESS_OWNER") continue;
    if (!ur?.user?.id || seenOwnerIds.has(ur.user.id)) continue;
    seenOwnerIds.add(ur.user.id);
    owners.push(ur.user);
  }

  if (owners.length === 0) {
    return { ok: true, ownersCount: 0, deliveries: [] };
  }

  const eventId = crypto.randomUUID();
  const eventWindow = eventKeySuffix || new Date().toISOString().slice(0, 16);
  const deliveries = [];

  for (const owner of owners) {
    if (invalidateAuth && owner.authUid) {
      invalidateAuthContextCache(owner.authUid);
    }

    // 1. IN_APP channel
    const inAppKey = `gov:${meta.eventType}:${businessId}:${owner.id}:IN_APP:${eventWindow}`;
    const inAppExists = await hasExistingDelivery(businessId, inAppKey);
    if (!inAppExists) {
      const inAppResult = await sendInAppGovernanceNotice({
        businessId,
        ownerId: owner.id,
        meta,
      });
      const inAppRecord = buildGovernanceNotificationRecord({
        eventId,
        businessId,
        businessName,
        ownerId: owner.id,
        ownerName: owner.fullName,
        ownerEmail: owner.email,
        eventType: meta.eventType,
        channel: "IN_APP",
        deliveryStatus: inAppResult.ok ? "SENT" : "FAILED",
        attemptCount: 1,
        lastAttemptedAt: new Date().toISOString(),
        deliveredAt: inAppResult.deliveredAt,
        failureReason: inAppResult.failureReason,
        retryEligible: inAppResult.retryEligible,
        idempotencyKey: inAppKey,
        actionUrl: meta.actionUrl,
        reason: meta.reason,
      });
      const logId = await persistDeliveryLog({ actorUserId, record: inAppRecord }).catch((err) => {
        console.error("persistDeliveryLog (IN_APP) failed:", err?.message || err);
        return null;
      });
      deliveries.push({ id: logId, ...inAppRecord });
    }

    // 2. EMAIL channel (tracked independently from IN_APP)
    const emailKey = `gov:${meta.eventType}:${businessId}:${owner.id}:EMAIL:${eventWindow}`;
    const emailExists = await hasExistingDelivery(businessId, emailKey);
    if (!emailExists) {
      const emailResult = await sendEmailGovernanceNotice({
        businessId,
        businessName,
        ownerId: owner.id,
        ownerName: owner.fullName,
        ownerEmail: owner.email,
        meta,
        idempotencyKey: emailKey,
        actorUserId,
      });
      const emailRecord = buildGovernanceNotificationRecord({
        eventId,
        businessId,
        businessName,
        ownerId: owner.id,
        ownerName: owner.fullName,
        ownerEmail: owner.email,
        eventType: meta.eventType,
        channel: "EMAIL",
        deliveryStatus: emailResult.status,
        attemptCount: 1,
        lastAttemptedAt: new Date().toISOString(),
        deliveredAt: emailResult.deliveredAt,
        failureReason: emailResult.failureReason,
        retryEligible: emailResult.retryEligible,
        idempotencyKey: emailKey,
        actionUrl: meta.actionUrl,
        reason: meta.reason,
      });
      const logId = await persistDeliveryLog({ actorUserId, record: emailRecord }).catch((err) => {
        console.error("persistDeliveryLog (EMAIL) failed:", err?.message || err);
        return null;
      });
      deliveries.push({ id: logId, ...emailRecord });
    }
  }

  return { ok: true, eventId, ownersCount: owners.length, deliveries };
}

export async function listGovernanceNotifications({
  search = "",
  businessId = "ALL",
  ownerId = "ALL",
  eventType = "ALL",
  channel = "ALL",
  status = "ALL",
  fromDate = "",
  toDate = "",
  page = 1,
  pageSize = 20,
} = {}) {
  const data = await executeAdminGraphql(
    `query ListGovernanceNotificationLogs {
      platformAuditLogs(
        where: { targetType: { eq: "GOVERNANCE_NOTIFICATION" } }
        orderBy: [{ createdAt: DESC }]
        limit: 500
      ) {
        id
        actorUserId
        action
        targetType
        targetId
        businessName
        reason
        result
        summary
        metadataJson
        createdAt
        actor { id fullName email }
      }
    }`,
    {}
  );

  const allItems = (data?.platformAuditLogs || []).map((row) => {
    const meta = parseJsonSafe(row.metadataJson);
    const deliveryStatus = String(meta.deliveryStatus || row.result || "PENDING").toUpperCase();
    return {
      id: row.id,
      eventId: meta.eventId || row.id,
      businessId: meta.businessId || row.targetId || null,
      businessName: meta.businessName || row.businessName || "-",
      ownerId: meta.ownerId || null,
      ownerName: meta.ownerName || "-",
      ownerEmail: meta.ownerEmail || null,
      eventType: meta.eventType || row.action || "-",
      channel: meta.channel || "IN_APP",
      deliveryStatus,
      attemptCount: Number(meta.attemptCount || 1),
      lastAttemptedAt: meta.lastAttemptedAt || row.createdAt,
      deliveredAt: meta.deliveredAt || null,
      failureReason: meta.failureReason || null,
      retryEligible: isDeliveryRetryEligible({
        deliveryStatus,
        retryEligible: meta.retryEligible,
      }),
      actionUrl: meta.actionUrl || "/dashboard",
      reason: meta.reason || null,
      parentDeliveryId: meta.parentDeliveryId || null,
      createdAt: row.createdAt,
    };
  });

  const stats = computeGovernanceNotificationStats(allItems);

  const filters = {
    events: Array.from(new Set(allItems.map((i) => i.eventType).filter(Boolean))).sort(),
    channels: Array.from(new Set(allItems.map((i) => i.channel).filter(Boolean))).sort(),
    businesses: Array.from(
      new Map(
        allItems
          .filter((i) => i.businessId)
          .map((i) => [i.businessId, { id: i.businessId, name: i.businessName }])
      ).values()
    ).sort((a, b) => String(a.name).localeCompare(String(b.name))),
    owners: Array.from(
      new Map(
        allItems
          .filter((i) => i.ownerId)
          .map((i) => [i.ownerId, { id: i.ownerId, name: i.ownerName }])
      ).values()
    ).sort((a, b) => String(a.name).localeCompare(String(b.name))),
  };

  const fromMs =
    fromDate && /^\d{4}-\d{2}-\d{2}$/.test(fromDate)
      ? new Date(`${fromDate}T00:00:00.000Z`).getTime()
      : null;
  const toMs =
    toDate && /^\d{4}-\d{2}-\d{2}$/.test(toDate)
      ? new Date(`${toDate}T23:59:59.999Z`).getTime()
      : null;

  let filtered = allItems;
  if (businessId && businessId !== "ALL") {
    filtered = filtered.filter((i) => i.businessId === businessId);
  }
  if (ownerId && ownerId !== "ALL") {
    filtered = filtered.filter((i) => i.ownerId === ownerId);
  }
  if (eventType && eventType !== "ALL") {
    filtered = filtered.filter((i) => i.eventType === eventType.toUpperCase());
  }
  if (channel && channel !== "ALL") {
    filtered = filtered.filter((i) => i.channel === channel.toUpperCase());
  }
  if (status && status !== "ALL") {
    filtered = filtered.filter((i) => i.deliveryStatus === status.toUpperCase());
  }
  if (fromMs !== null) {
    filtered = filtered.filter(
      (i) => i.lastAttemptedAt && new Date(i.lastAttemptedAt).getTime() >= fromMs
    );
  }
  if (toMs !== null) {
    filtered = filtered.filter(
      (i) => i.lastAttemptedAt && new Date(i.lastAttemptedAt).getTime() <= toMs
    );
  }
  const q = String(search || "").trim().toLowerCase();
  if (q) {
    filtered = filtered.filter((i) =>
      [i.businessName, i.ownerName, i.ownerEmail, i.eventType, i.channel, i.failureReason]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    );
  }

  const safePage = Math.max(1, Number(page) || 1);
  const safeSize = Math.min(100, Math.max(1, Number(pageSize) || 20));
  const start = (safePage - 1) * safeSize;

  return {
    items: filtered.slice(start, start + safeSize),
    total: filtered.length,
    page: safePage,
    pageSize: safeSize,
    stats,
    filters,
  };
}

export async function retryGovernanceNotification(session, deliveryId, { reason = "" } = {}) {
  if (!isValidUuid(deliveryId)) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Invalid deliveryId." };
  }

  if (globalForGovNotif.__vvGovNotifRetryLock.has(deliveryId)) {
    return {
      ok: false,
      status: 409,
      code: "CONCURRENT_RETRY",
      message: "A retry for this notification is already in progress.",
    };
  }

  globalForGovNotif.__vvGovNotifRetryLock.add(deliveryId);
  try {
    const data = await executeAdminGraphql(
      `query GetGovNotifById($id: UUID!) {
        platformAuditLog(id: $id) {
          id
          targetType
          targetId
          businessName
          result
          metadataJson
        }
      }`,
      { id: deliveryId }
    );
    const row = data?.platformAuditLog;
    if (!row || row.targetType !== GOVERNANCE_NOTIFICATION_TARGET_TYPE) {
      return { ok: false, status: 404, code: "NOT_FOUND", message: "Notification delivery record not found." };
    }

    const meta = parseJsonSafe(row.metadataJson);
    const currentStatus = String(meta.deliveryStatus || row.result || "").toUpperCase();
    if (currentStatus === "SENT" || currentStatus === "SUCCESS") {
      return {
        ok: false,
        status: 409,
        code: "ALREADY_DELIVERED",
        message: "This notification was already delivered successfully and cannot be retried.",
      };
    }

    if (!isDeliveryRetryEligible({ deliveryStatus: currentStatus, retryEligible: meta.retryEligible })) {
      return {
        ok: false,
        status: 422,
        code: "NOT_RETRYABLE",
        message: "This notification is not eligible for retry.",
      };
    }

    const metaEvent = resolveGovernanceEventMeta(meta.eventType, meta.businessName || row.businessName, meta.reason);
    if (!metaEvent || !meta.ownerId || !meta.businessId) {
      return {
        ok: false,
        status: 422,
        code: "INVALID_METADATA",
        message: "Original notification metadata is incomplete.",
      };
    }

    const nextAttempt = Number(meta.attemptCount || 1) + 1;
    const retryKey = `gov-retry:${deliveryId}:attempt:${nextAttempt}`;
    const cleanRetryReason = reason ? String(reason).trim().slice(0, 255) : "Manual Super Admin retry";
    let retryResult;

    if (meta.channel === "IN_APP") {
      const r = await sendInAppGovernanceNotice({
        businessId: meta.businessId,
        ownerId: meta.ownerId,
        meta: metaEvent,
      });
      retryResult = {
        status: r.ok ? "SENT" : "FAILED",
        deliveredAt: r.deliveredAt,
        failureReason: r.failureReason,
        retryEligible: r.retryEligible,
      };
    } else if (meta.channel === "EMAIL") {
      retryResult = await sendEmailGovernanceNotice({
        businessId: meta.businessId,
        businessName: meta.businessName || row.businessName,
        ownerId: meta.ownerId,
        ownerName: meta.ownerName,
        ownerEmail: meta.ownerEmail,
        meta: metaEvent,
        idempotencyKey: retryKey,
        actorUserId: session?.user?.id || null,
      });
    } else {
      return {
        ok: false,
        status: 422,
        code: "UNSUPPORTED_CHANNEL",
        message: `Retry is not supported for channel ${meta.channel}.`,
      };
    }

    const newRecord = buildGovernanceNotificationRecord({
      eventId: meta.eventId || deliveryId,
      businessId: meta.businessId,
      businessName: meta.businessName || row.businessName,
      ownerId: meta.ownerId,
      ownerName: meta.ownerName,
      ownerEmail: meta.ownerEmail,
      eventType: metaEvent.eventType,
      channel: meta.channel,
      deliveryStatus: retryResult.status,
      attemptCount: nextAttempt,
      lastAttemptedAt: new Date().toISOString(),
      deliveredAt: retryResult.deliveredAt,
      failureReason: retryResult.failureReason,
      retryEligible: retryResult.retryEligible,
      idempotencyKey: retryKey,
      actionUrl: metaEvent.actionUrl,
      reason: meta.reason,
      parentDeliveryId: deliveryId,
      retriedByUserId: session?.user?.id || null,
      retryReason: cleanRetryReason,
    });

    const newLogId = await persistDeliveryLog({
      actorUserId: session?.user?.id || null,
      record: newRecord,
    });

    // Audit the retry action itself.
    await executeAdminGraphql(
      `mutation InsertRetryAudit(
        $actorUserId: UUID
        $targetId: UUID
        $businessName: String
        $reason: String
        $result: String!
        $summary: String!
        $metadataJson: String!
      ) {
        platformAuditLog_insert(
          data: {
            actorUserId: $actorUserId
            action: "GOVERNANCE_NOTIFICATION_RETRY"
            targetType: "GOVERNANCE_NOTIFICATION_RETRY"
            targetId: $targetId
            businessName: $businessName
            reason: $reason
            result: $result
            summary: $summary
            metadataJson: $metadataJson
          }
        )
      }`,
      {
        actorUserId: session?.user?.id || null,
        targetId: meta.businessId,
        businessName: String(meta.businessName || row.businessName || "").slice(0, 150),
        reason: cleanRetryReason,
        result: retryResult.status === "SENT" ? "SUCCESS" : "FAILED",
        summary: `Retried ${meta.channel} ${metaEvent.eventType} notification (attempt ${nextAttempt}) → ${retryResult.status}`.slice(0, 255),
        metadataJson: JSON.stringify({
          deliveryId,
          newLogId,
          channel: meta.channel,
          eventType: metaEvent.eventType,
          attemptCount: nextAttempt,
          outcome: retryResult.status,
          failureReason: retryResult.failureReason || null,
        }),
      }
    ).catch(() => null);

    return { ok: true, delivery: { id: newLogId, ...newRecord } };
  } finally {
    globalForGovNotif.__vvGovNotifRetryLock.delete(deliveryId);
  }
}
