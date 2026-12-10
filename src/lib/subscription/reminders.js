import { sendTransactionalEmail } from "../email/service.js";

export const REMINDER_TARGET_TYPE = "SUBSCRIPTION_REMINDER";
export const MAX_REMINDER_ATTEMPTS = 3;

const Q_REMINDER_SCAN_DATA = `
  query GetSubscriptionReminderScanData {
    businessSubscriptions {
      id
      businessId
      planCode
      billingCycle
      status
      startsAt
      endsAt
      trialEndsAt
      cancelledAt
      createdAt
      updatedAt
    }
    businesses {
      id
      name
      email
      timezone
      isActive
      status
    }
    subscriptionPlans {
      code
      name
      price
      annualPrice
    }
    userRoles(where: { role: { code: { eq: "BUSINESS_OWNER" } } }) {
      businessId
      user {
        id
        authUid
        email
        fullName
        isActive
      }
    }
    platformAuditLogs(where: { targetType: { eq: "SUBSCRIPTION_REMINDER" } }) {
      id
      action
      targetId
      reason
      result
      summary
      metadataJson
      createdAt
    }
  }
`;

const M_INSERT_REMINDER_LOG = `
  mutation InsertSubscriptionReminderLog(
    $action: String!
    $targetId: UUID!
    $businessName: String
    $reason: String!
    $result: String!
    $summary: String!
    $metadataJson: String!
  ) {
    platformAuditLog_insert(
      data: {
        action: $action
        targetType: "SUBSCRIPTION_REMINDER"
        targetId: $targetId
        businessName: $businessName
        reason: $reason
        result: $result
        summary: $summary
        metadataJson: $metadataJson
      }
    )
  }
`;

function resolveSafeTimeZone(timeZone) {
  const candidate = String(timeZone || "Asia/Kolkata").trim() || "Asia/Kolkata";
  try {
    new Intl.DateTimeFormat("en-CA", { timeZone: candidate }).format(new Date());
    return candidate;
  } catch {
    return "UTC";
  }
}

/**
 * Formats any Date/ISO string into YYYY-MM-DD in the given IANA timezone.
 */
export function getLocalDateKey(dateInput, timeZone = "Asia/Kolkata") {
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(d.getTime())) return null;
  const tz = resolveSafeTimeZone(timeZone);
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(d);
  const year = parts.find((p) => p.type === "year")?.value;
  const month = parts.find((p) => p.type === "month")?.value;
  const day = parts.find((p) => p.type === "day")?.value;
  if (!year || !month || !day) return null;
  return `${year}-${month}-${day}`;
}

export function formatDisplayDate(dateInput, timeZone = "Asia/Kolkata") {
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(d.getTime())) return "-";
  const tz = resolveSafeTimeZone(timeZone);
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: tz,
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(d);
}

/**
 * Returns calendar-day difference: (targetLocalDate - nowLocalDate) in days.
 */
export function diffCalendarDays(targetDateInput, nowDateInput, timeZone = "Asia/Kolkata") {
  const targetKey = getLocalDateKey(targetDateInput, timeZone);
  const nowKey = getLocalDateKey(nowDateInput, timeZone);
  if (!targetKey || !nowKey) return null;

  const [ty, tm, td] = targetKey.split("-").map(Number);
  const [ny, nm, nd] = nowKey.split("-").map(Number);
  const targetUtc = Date.UTC(ty, tm - 1, td);
  const nowUtc = Date.UTC(ny, nm - 1, nd);
  return Math.round((targetUtc - nowUtc) / 86_400_000);
}

/**
 * Pure classifier for a business's current subscription.
 * Returns null if no reminder is due on `nowDate`.
 */
export function classifySubscriptionReminder(sub, { planPrice = null, timeZone = "Asia/Kolkata", nowDate = new Date() } = {}) {
  if (!sub) return null;
  const status = String(sub.status || "").toUpperCase();
  const planCode = String(sub.planCode || "").toUpperCase();

  // Never send reminders for cancelled, pending, or already-settled plans
  if (status === "CANCELLED" || status === "PENDING" || status === "EXPIRED") {
    return null;
  }

  const scheduledDate = getLocalDateKey(nowDate, timeZone);
  if (!scheduledDate) return null;

  if (status === "TRIAL") {
    const expiryIso = sub.trialEndsAt || sub.endsAt;
    if (!expiryIso) return null;
    const daysRemaining = diffCalendarDays(expiryIso, nowDate, timeZone);
    if (daysRemaining === null) return null;

    if (daysRemaining === 2) {
      return {
        reminderType: "TRIAL_2D",
        template: "trial_reminder",
        daysRemaining: 2,
        wasTrial: true,
        expiryIso,
        scheduledDate,
        idempotencyKey: `TRIAL_2D:${scheduledDate}`,
      };
    }
    if (daysRemaining === 1) {
      return {
        reminderType: "TRIAL_1D",
        template: "trial_reminder",
        daysRemaining: 1,
        wasTrial: true,
        expiryIso,
        scheduledDate,
        idempotencyKey: `TRIAL_1D:${scheduledDate}`,
      };
    }
    if (daysRemaining <= 0 || new Date(expiryIso).getTime() <= nowDate.getTime()) {
      const expiryDateKey = getLocalDateKey(expiryIso, timeZone) || scheduledDate;
      return {
        reminderType: "SUBSCRIPTION_EXPIRED",
        template: "subscription_expired",
        daysRemaining: 0,
        wasTrial: true,
        expiryIso,
        scheduledDate: expiryDateKey,
        idempotencyKey: `SUBSCRIPTION_EXPIRED:${expiryDateKey}`,
      };
    }
    return null;
  }

  if (status === "ACTIVE") {
    // Free plans do not receive paid renewal or expiry reminders
    if (planCode === "FREE" || (planPrice !== null && Number(planPrice) <= 0)) {
      return null;
    }
    const expiryIso = sub.endsAt;
    if (!expiryIso) return null;
    const daysRemaining = diffCalendarDays(expiryIso, nowDate, timeZone);
    if (daysRemaining === null) return null;

    if (daysRemaining === 4) {
      return {
        reminderType: "PAID_4D",
        template: "paid_renewal_reminder",
        daysRemaining: 4,
        wasTrial: false,
        expiryIso,
        scheduledDate,
        idempotencyKey: `PAID_4D:${scheduledDate}`,
      };
    }
    if (daysRemaining === 2) {
      return {
        reminderType: "PAID_2D",
        template: "paid_renewal_reminder",
        daysRemaining: 2,
        wasTrial: false,
        expiryIso,
        scheduledDate,
        idempotencyKey: `PAID_2D:${scheduledDate}`,
      };
    }
    if (daysRemaining <= 0 || new Date(expiryIso).getTime() <= nowDate.getTime()) {
      const expiryDateKey = getLocalDateKey(expiryIso, timeZone) || scheduledDate;
      return {
        reminderType: "SUBSCRIPTION_EXPIRED",
        template: "subscription_expired",
        daysRemaining: 0,
        wasTrial: false,
        expiryIso,
        scheduledDate: expiryDateKey,
        idempotencyKey: `SUBSCRIPTION_EXPIRED:${expiryDateKey}`,
      };
    }
  }

  return null;
}

function parseMetadata(raw) {
  try {
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function evaluateReminderIdempotency(existingLogs = [], idempotencyKey) {
  const matching = existingLogs.filter((l) => l.reason === idempotencyKey);
  const alreadySent = matching.some((l) => l.result === "SUCCESS");
  if (alreadySent) {
    return { shouldSend: false, reason: "ALREADY_SENT", previousAttempts: matching.length };
  }
  const failedAttempts = matching.filter((l) => l.result === "FAILED").length;
  if (failedAttempts >= MAX_REMINDER_ATTEMPTS) {
    return {
      shouldSend: false,
      reason: "MAX_RETRIES_EXCEEDED",
      previousAttempts: failedAttempts,
    };
  }
  return {
    shouldSend: true,
    reason: null,
    previousAttempts: failedAttempts,
  };
}

export async function resolveOwnerRecipient(business, ownerRoles = [], { requireVerified = false, getAuthUser = null } = {}) {
  const activeOwner = ownerRoles.find((r) => r?.user?.isActive !== false && r?.user?.email);
  const user = activeOwner?.user || null;

  if (user?.authUid && typeof getAuthUser === "function") {
    try {
      const authRecord = await getAuthUser(user.authUid);
      if (authRecord?.email) {
        if (requireVerified && !authRecord.emailVerified) {
          return { ok: false, reason: "OWNER_EMAIL_UNVERIFIED", email: null, fullName: user.fullName || "" };
        }
        return {
          ok: true,
          email: authRecord.email,
          fullName: user.fullName || authRecord.displayName || "Business Owner",
          verified: Boolean(authRecord.emailVerified),
          userId: user.id,
        };
      }
    } catch {
      // Fallback to stored profile email if Firebase Auth lookup is unavailable
    }
  }

  if (requireVerified) {
    return { ok: false, reason: "OWNER_EMAIL_UNVERIFIED", email: null, fullName: user?.fullName || "" };
  }

  const fallbackEmail = String(user?.email || business?.email || "").trim();
  if (!fallbackEmail || !fallbackEmail.includes("@")) {
    return { ok: false, reason: "MISSING_OWNER_EMAIL", email: null, fullName: user?.fullName || "" };
  }

  return {
    ok: true,
    email: fallbackEmail,
    fullName: user?.fullName || "Business Owner",
    verified: false,
    userId: user?.id || null,
  };
}

/**
 * Runs the subscription reminder scan & dispatch job in batches.
 * Accepts optional `deps` for deterministic unit testing.
 */
export async function runSubscriptionReminderJob({
  referenceDate = new Date(),
  batchSize = 20,
  dryRun = false,
  deps = {},
} = {}) {
  const nowDate = referenceDate instanceof Date ? referenceDate : new Date(referenceDate);
  const safeBatchSize = Math.max(1, Math.min(100, Number(batchSize) || 20));
  const requireVerified =
    deps.requireVerified !== undefined
      ? Boolean(deps.requireVerified)
      : process.env.SUBSCRIPTION_REQUIRE_VERIFIED_EMAIL === "true";

  const graphqlExec =
    deps.executeGraphql ||
    (async (query, vars) => {
      const { executeAdminGraphql } = await import("../firebase/dataconnectAdmin.js");
      return executeAdminGraphql(query, vars);
    });

  const emailSender = deps.sendEmail || sendTransactionalEmail;
  const notifyInApp =
    deps.notifyInApp ||
    (async (payload) => {
      try {
        const { createNotification } = await import("../notifications/service.js");
        await createNotification(payload);
      } catch {
        // Non-blocking in-app notification
      }
    });

  let getAuthUser = deps.getAuthUser || null;
  if (!getAuthUser && !deps.skipAuthLookup) {
    try {
      const { getAdminAuth } = await import("../firebase/admin.js");
      const auth = getAdminAuth();
      getAuthUser = (uid) => auth.getUser(uid);
    } catch {
      getAuthUser = null;
    }
  }

  const scan = await graphqlExec(Q_REMINDER_SCAN_DATA, {});
  const allSubs = scan?.businessSubscriptions || [];
  const businessesById = new Map((scan?.businesses || []).map((b) => [b.id, b]));
  const plansByCode = new Map(
    (scan?.subscriptionPlans || []).map((p) => [String(p.code).toUpperCase(), p])
  );
  const ownerRolesByBiz = new Map();
  for (const r of scan?.userRoles || []) {
    if (!ownerRolesByBiz.has(r.businessId)) ownerRolesByBiz.set(r.businessId, []);
    ownerRolesByBiz.get(r.businessId).push(r);
  }
  const logsBySubId = new Map();
  for (const log of scan?.platformAuditLogs || []) {
    if (!log?.targetId) continue;
    if (!logsBySubId.has(log.targetId)) logsBySubId.set(log.targetId, []);
    logsBySubId.get(log.targetId).push(log);
  }

  // Group subscriptions by business and pick the latest active/trial subscription per business
  // so stale/superseded subscriptions never emit reminders.
  const subsByBusiness = new Map();
  for (const s of allSubs) {
    if (!s?.businessId) continue;
    if (!subsByBusiness.has(s.businessId)) subsByBusiness.set(s.businessId, []);
    subsByBusiness.get(s.businessId).push(s);
  }

  const candidates = [];
  for (const [businessId, list] of subsByBusiness.entries()) {
    const biz = businessesById.get(businessId);
    if (!biz || biz.isActive === false || biz.status === "ARCHIVED" || biz.status === "BLOCKED") {
      continue;
    }
    const sorted = [...list].sort((a, b) =>
      String(b.createdAt || "").localeCompare(String(a.createdAt || ""))
    );
    const current = sorted.find((s) => s.status === "ACTIVE" || s.status === "TRIAL");
    if (!current) continue;

    const planDef = plansByCode.get(String(current.planCode || "").toUpperCase()) || null;
    const planPrice = planDef ? Number(planDef.price ?? 0) : null;
    const classification = classifySubscriptionReminder(current, {
      planPrice,
      timeZone: biz.timezone || "Asia/Kolkata",
      nowDate,
    });
    if (!classification) continue;

    candidates.push({
      sub: current,
      business: biz,
      planName: planDef?.name || current.planCode,
      classification,
    });
  }

  const summary = {
    scannedBusinesses: subsByBusiness.size,
    dueCount: candidates.length,
    sentCount: 0,
    skippedAlreadySent: 0,
    skippedMaxRetries: 0,
    skippedMissingEmail: 0,
    failedCount: 0,
    dryRun: Boolean(dryRun),
    results: [],
  };

  for (let i = 0; i < candidates.length; i += safeBatchSize) {
    const batch = candidates.slice(i, i + safeBatchSize);
    for (const item of batch) {
      const { sub, business, planName, classification } = item;
      const existingLogs = logsBySubId.get(sub.id) || [];
      const idemp = evaluateReminderIdempotency(existingLogs, classification.idempotencyKey);

      if (!idemp.shouldSend) {
        if (idemp.reason === "ALREADY_SENT") summary.skippedAlreadySent += 1;
        else summary.skippedMaxRetries += 1;
        summary.results.push({
          subscriptionId: sub.id,
          businessId: business.id,
          reminderType: classification.reminderType,
          status: idemp.reason,
        });
        continue;
      }

      const recipient = await resolveOwnerRecipient(
        business,
        ownerRolesByBiz.get(business.id) || [],
        { requireVerified, getAuthUser }
      );

      const attemptNumber = idemp.previousAttempts + 1;

      if (!recipient.ok) {
        summary.skippedMissingEmail += 1;
        if (!dryRun) {
          await graphqlExec(M_INSERT_REMINDER_LOG, {
            action: "SUBSCRIPTION_REMINDER_FAILED",
            targetId: sub.id,
            businessName: business.name,
            reason: classification.idempotencyKey,
            result: "FAILED",
            summary: `Skipped ${classification.reminderType}: ${recipient.reason}`,
            metadataJson: JSON.stringify({
              subscriptionId: sub.id,
              businessId: business.id,
              reminderType: classification.reminderType,
              scheduledDate: classification.scheduledDate,
              status: "FAILED",
              attempts: attemptNumber,
              error: recipient.reason,
              expiryIso: classification.expiryIso,
            }),
          }).catch(() => null);
        }
        summary.results.push({
          subscriptionId: sub.id,
          businessId: business.id,
          reminderType: classification.reminderType,
          status: recipient.reason,
        });
        continue;
      }

      if (dryRun) {
        summary.results.push({
          subscriptionId: sub.id,
          businessId: business.id,
          reminderType: classification.reminderType,
          template: classification.template,
          scheduledDate: classification.scheduledDate,
          status: "DRY_RUN_WOULD_SEND",
        });
        continue;
      }

      const expiryDisplay = formatDisplayDate(
        classification.expiryIso,
        business.timezone || "Asia/Kolkata"
      );

      const emailRes = await emailSender({
        toEmail: recipient.email,
        toName: recipient.fullName,
        template: classification.template,
        variables: {
          ownerName: recipient.fullName,
          businessName: business.name,
          planName,
          daysRemaining: classification.daysRemaining,
          expiryDate: expiryDisplay,
          wasTrial: classification.wasTrial,
        },
        dedupeKey: `${sub.id}:${classification.idempotencyKey}`,
        businessId: business.id,
        skipAudit: true,
      });

      if (emailRes.ok) {
        summary.sentCount += 1;
        await graphqlExec(M_INSERT_REMINDER_LOG, {
          action: "SUBSCRIPTION_REMINDER_SENT",
          targetId: sub.id,
          businessName: business.name,
          reason: classification.idempotencyKey,
          result: "SUCCESS",
          summary: `Sent ${classification.reminderType} (${planName})`,
          metadataJson: JSON.stringify({
            subscriptionId: sub.id,
            businessId: business.id,
            reminderType: classification.reminderType,
            scheduledDate: classification.scheduledDate,
            status: "SENT",
            attempts: attemptNumber,
            messageId: emailRes.messageId || null,
            expiryIso: classification.expiryIso,
          }),
        });

        if (recipient.userId) {
          await notifyInApp({
            businessId: business.id,
            recipientUserId: recipient.userId,
            type: "BUSINESS",
            title:
              classification.reminderType === "SUBSCRIPTION_EXPIRED"
                ? `${planName} Subscription Expired`
                : `Subscription Reminder (${classification.daysRemaining}d left)`,
            message:
              classification.reminderType === "SUBSCRIPTION_EXPIRED"
                ? `Your ${planName} plan expired on ${expiryDisplay}.`
                : `Your ${planName} plan expires in ${classification.daysRemaining} day(s) on ${expiryDisplay}.`,
            referenceType: REMINDER_TARGET_TYPE,
            referenceId: sub.id,
            actionUrl: "/dashboard/subscription",
          });
        }

        summary.results.push({
          subscriptionId: sub.id,
          businessId: business.id,
          reminderType: classification.reminderType,
          status: "SENT",
          messageId: emailRes.messageId || null,
        });
      } else {
        summary.failedCount += 1;
        const safeErr = String(emailRes.error || "Email delivery failed").slice(0, 200);
        await graphqlExec(M_INSERT_REMINDER_LOG, {
          action: "SUBSCRIPTION_REMINDER_FAILED",
          targetId: sub.id,
          businessName: business.name,
          reason: classification.idempotencyKey,
          result: "FAILED",
          summary: `Failed ${classification.reminderType}: ${safeErr}`.slice(0, 250),
          metadataJson: JSON.stringify({
            subscriptionId: sub.id,
            businessId: business.id,
            reminderType: classification.reminderType,
            scheduledDate: classification.scheduledDate,
            status: "FAILED",
            attempts: attemptNumber,
            error: safeErr,
            expiryIso: classification.expiryIso,
          }),
        }).catch(() => null);

        summary.results.push({
          subscriptionId: sub.id,
          businessId: business.id,
          reminderType: classification.reminderType,
          status: "FAILED",
          error: safeErr,
        });
      }
    }
  }

  return summary;
}
