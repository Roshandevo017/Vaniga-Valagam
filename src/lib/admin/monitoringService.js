import { invalidInput } from "@/lib/admin/inputValidation";
import crypto from "node:crypto";
import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";
import { getAdminAuth } from "@/lib/firebase/admin";
import { getSanitizedEmailStatus } from "@/lib/email/config";
import { recordPlatformAudit } from "@/lib/admin/service";
import { revokeSessionId } from "@/lib/auth/store";
import { isValidUuid } from "@/lib/branch/service";
import {
  getPlatformConfigRecord,
  upsertPlatformConfigRecord,
} from "@/lib/admin/platformConfigStore";

// ---------------------------------------------------------------------------
// 1. System Health Monitor
// ---------------------------------------------------------------------------

export async function getSystemHealthMonitor(session, { recordSnapshot = false } = {}) {
  const checkedAt = new Date().toISOString();

  // Live Data Connect check
  let dcStatus = "HEALTHY";
  let dcLatencyMs = null;
  let dcError = null;
  const dcStart = Date.now();
  try {
    await executeAdminGraphql(`query HealthPing { businesses(limit: 1) { id } }`, {});
    dcLatencyMs = Date.now() - dcStart;
  } catch (err) {
    dcStatus = "DOWN";
    dcLatencyMs = Date.now() - dcStart;
    dcError = String(err?.message || "Data Connect unreachable").slice(0, 200);
  }

  // Live Firebase Auth check
  let authStatus = "HEALTHY";
  let authError = null;
  try {
    await getAdminAuth().listUsers(1);
  } catch (err) {
    authStatus = "DEGRADED";
    authError = String(err?.message || "Firebase Auth check failed").slice(0, 200);
  }

  // Email config status (no secrets exposed)
  const emailCfg = getSanitizedEmailStatus();
  const emailStatus = emailCfg.configured ? "HEALTHY" : "UNCONFIGURED";

  const overallStatus =
    dcStatus === "DOWN"
      ? "DOWN"
      : authStatus !== "HEALTHY" || emailStatus !== "HEALTHY"
      ? "DEGRADED"
      : "HEALTHY";

  const details = {
    dataconnect: { status: dcStatus, latencyMs: dcLatencyMs, error: dcError },
    firebaseAuth: { status: authStatus, error: authError },
    emailService: { status: emailStatus, provider: emailCfg.provider, sandbox: emailCfg.sandbox },
    runtime: {
      nodeVersion: process.version,
      uptimeSeconds: Math.round(process.uptime()),
      memoryRssMb: Math.round(process.memoryUsage().rss / (1024 * 1024)),
    },
  };

  if (recordSnapshot) {
    try {
      await executeAdminGraphql(
        `mutation InsertHealthSnapshot(
          $overallStatus: String!
          $dataConnectStatus: String!
          $dataConnectLatencyMs: Int
          $authStatus: String!
          $emailStatus: String!
          $detailsJson: String
          $checkedByUserId: UUID
        ) {
          platformHealthSnapshot_insert(
            data: {
              overallStatus: $overallStatus
              dataConnectStatus: $dataConnectStatus
              dataConnectLatencyMs: $dataConnectLatencyMs
              authStatus: $authStatus
              emailStatus: $emailStatus
              detailsJson: $detailsJson
              checkedByUserId: $checkedByUserId
            }
          )
        }`,
        {
          overallStatus,
          dataConnectStatus: dcStatus,
          dataConnectLatencyMs: dcLatencyMs,
          authStatus,
          emailStatus,
          detailsJson: JSON.stringify(details),
          checkedByUserId: session?.user?.id || null,
        }
      );
    } catch {
      // Non-blocking snapshot write
    }
  }

  const [histData, errData] = await Promise.all([
    executeAdminGraphql(
      `query GetHealthSnapshots {
        platformHealthSnapshots(orderBy: [{ createdAt: DESC }], limit: 30) {
          id overallStatus dataConnectStatus dataConnectLatencyMs authStatus emailStatus createdAt
        }
      }`,
      {}
    ).catch(() => ({ platformHealthSnapshots: [] })),
    executeAdminGraphql(
      `query GetRecentErrorCount {
        platformErrorLogs(orderBy: [{ createdAt: DESC }], limit: 50) { id severity createdAt }
      }`,
      {}
    ).catch(() => ({ platformErrorLogs: [] })),
  ]);

  const cutoff24h = Date.now() - 24 * 60 * 60 * 1000;
  const errors24h = (errData?.platformErrorLogs || []).filter(
    (e) => e.createdAt && new Date(e.createdAt).getTime() >= cutoff24h
  ).length;

  return {
    checkedAt,
    overallStatus,
    services: details,
    errors24h,
    history: histData?.platformHealthSnapshots || [],
  };
}

// ---------------------------------------------------------------------------
// 2. Error & Exception Logs
// ---------------------------------------------------------------------------

export async function listPlatformErrorLogs({
  search = "",
  module = "ALL",
  severity = "ALL",
  errorType = "ALL",
  limit = 100,
} = {}) {
  const data = await executeAdminGraphql(
    `query GetErrorLogs($limit: Int!) {
      platformErrorLogs(orderBy: [{ createdAt: DESC }], limit: $limit) {
        id source module errorType severity message stackTrace path statusCode createdAt
      }
    }`,
    { limit: Math.min(200, Math.max(1, Number(limit) || 100)) }
  );

  const all = data?.platformErrorLogs || [];
  const modules = Array.from(new Set(all.map((e) => e.module).filter(Boolean))).sort();
  const errorTypes = Array.from(new Set(all.map((e) => e.errorType).filter(Boolean))).sort();

  let rows = all;
  if (module !== "ALL") rows = rows.filter((e) => e.module === module);
  if (severity !== "ALL") rows = rows.filter((e) => e.severity === severity);
  if (errorType !== "ALL") rows = rows.filter((e) => e.errorType === errorType);
  if (search.trim()) {
    const q = search.trim().toLowerCase();
    rows = rows.filter(
      (e) =>
        e.message?.toLowerCase().includes(q) ||
        e.path?.toLowerCase().includes(q) ||
        e.errorType?.toLowerCase().includes(q)
    );
  }

  return {
    logs: rows,
    modules,
    errorTypes,
    counts: {
      total: all.length,
      critical: all.filter((e) => e.severity === "CRITICAL").length,
      error: all.filter((e) => e.severity === "ERROR").length,
      warning: all.filter((e) => e.severity === "WARNING").length,
    },
  };
}

// ---------------------------------------------------------------------------
// 3. Security Monitoring
// ---------------------------------------------------------------------------

export async function getSecurityMonitoring({ status = "ALL", severity = "ALL" } = {}) {
  const [secData, auditData] = await Promise.all([
    executeAdminGraphql(
      `query GetSecurityEvents {
        platformSecurityEvents(orderBy: [{ createdAt: DESC }], limit: 150) {
          id eventType severity status userId businessId identifierMasked summary metadataJson resolutionNote resolvedByUserId resolvedAt createdAt updatedAt
        }
      }`,
      {}
    ),
    executeAdminGraphql(
      `query GetSecurityRelatedAudits {
        platformAuditLogs(orderBy: [{ createdAt: DESC }], limit: 60) {
          id action targetType summary reason result createdAt actor { fullName email }
        }
      }`,
      {}
    ),
  ]);

  const all = secData?.platformSecurityEvents || [];
  let events = all;
  if (status !== "ALL") events = events.filter((e) => e.status === status);
  if (severity !== "ALL") events = events.filter((e) => e.severity === severity);

  const authEvents = (auditData?.platformAuditLogs || []).filter((a) =>
    ["USER_SUSPENDED", "USER_RESET_SENT", "SESSION_REVOKED", "BUSINESS_SUSPENDED", "BUSINESS_BLOCKED", "IMPERSONATION_START"].includes(a.action)
  );

  return {
    events,
    authAuditSignals: authEvents,
    counts: {
      total: all.length,
      open: all.filter((e) => e.status === "OPEN").length,
      investigating: all.filter((e) => e.status === "INVESTIGATING").length,
      highOrCritical: all.filter((e) => ["HIGH", "CRITICAL"].includes(e.severity) && e.status === "OPEN").length,
      resolved: all.filter((e) => e.status === "RESOLVED").length,
    },
  };
}

export async function updateSecurityEventStatus(session, eventId, body) {
  if (!isValidUuid(eventId)) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Invalid eventId." };
  }
  const nextStatus = String(body?.status || "").toUpperCase();
  if (!["OPEN", "INVESTIGATING", "RESOLVED", "DISMISSED"].includes(nextStatus)) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Invalid incident status." };
  }
  const note = body?.resolutionNote ? String(body.resolutionNote).trim().slice(0, 300) : null;
  const now = new Date().toISOString();

  const updated = await executeAdminGraphql(
    `mutation UpdateSecurityEvent(
      $id: UUID!
      $status: String!
      $resolutionNote: String
      $resolvedByUserId: UUID
      $resolvedAt: Timestamp
      $updatedAt: Timestamp!
    ) {
      platformSecurityEvent_updateMany(
        where: { id: { eq: $id } }
        data: {
          status: $status
          resolutionNote: $resolutionNote
          resolvedByUserId: $resolvedByUserId
          resolvedAt: $resolvedAt
          updatedAt: $updatedAt
        }
      )
    }`,
    {
      id: eventId,
      status: nextStatus,
      resolutionNote: note,
      resolvedByUserId: ["RESOLVED", "DISMISSED"].includes(nextStatus) ? session.user.id : null,
      resolvedAt: ["RESOLVED", "DISMISSED"].includes(nextStatus) ? now : null,
      updatedAt: now,
    }
  );

  if (updated.platformSecurityEvent_updateMany === 0) {
    return { ok: false, status: 404, code: "NOT_FOUND", message: "Security event not found." };
  }

  await recordPlatformAudit({
    actorUserId: session.user.id,
    action: "SECURITY_INCIDENT_UPDATED",
    targetType: "SECURITY_EVENT",
    targetId: eventId,
    reason: note,
    summary: `Updated security incident status to ${nextStatus}`,
  });

  return { ok: true, ...(await getSecurityMonitoring()) };
}

// ---------------------------------------------------------------------------
// 4. Login Sessions
// ---------------------------------------------------------------------------

export async function listLoginSessions({ status = "ALL", search = "" } = {}) {
  const data = await executeAdminGraphql(
    `query GetSessionRecords {
      userSessionRecords(orderBy: [{ loginAt: DESC }], limit: 150) {
        id sessionJti userId businessId businessName roleCode userAgent status loginAt lastSeenAt revokedAt
        user { id fullName email isSuperAdmin }
      }
      userProfiles(orderBy: [{ lastLoginAt: DESC }], limit: 100) {
        id fullName email isSuperAdmin isActive lastLoginAt
      }
    }`,
    {}
  );

  const all = data?.userSessionRecords || [];
  let sessions = all;
  if (status !== "ALL") sessions = sessions.filter((s) => s.status === status);
  if (search.trim()) {
    const q = search.trim().toLowerCase();
    sessions = sessions.filter(
      (s) =>
        s.user?.fullName?.toLowerCase().includes(q) ||
        s.user?.email?.toLowerCase().includes(q) ||
        s.businessName?.toLowerCase().includes(q)
    );
  }

  return {
    sessions,
    recentLogins: (data?.userProfiles || []).filter((u) => u.lastLoginAt),
    counts: {
      total: all.length,
      active: all.filter((s) => s.status === "ACTIVE").length,
      revoked: all.filter((s) => s.status === "REVOKED").length,
    },
  };
}

export async function revokeLoginSession(session, recordId) {
  if (!isValidUuid(recordId)) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Invalid session record ID." };
  }
  const data = await executeAdminGraphql(
    `query GetSessionRec($id: UUID!) {
      userSessionRecord(id: $id) { id sessionJti userId status user { email } }
    }`,
    { id: recordId }
  );
  const rec = data?.userSessionRecord;
  if (!rec) return { ok: false, status: 404, code: "NOT_FOUND", message: "Session record not found." };

  await revokeSessionId(rec.sessionJti, {
    userId: rec.userId,
    revokedByUserId: session.user.id,
  });
  await executeAdminGraphql(
    `mutation RevokeSessionRec($id: UUID!, $revokedAt: Timestamp!, $revokedByUserId: UUID) {
      userSessionRecord_update(
        id: $id
        data: { status: "REVOKED", revokedAt: $revokedAt, revokedByUserId: $revokedByUserId }
      )
    }`,
    { id: recordId, revokedAt: new Date().toISOString(), revokedByUserId: session.user.id }
  );

  await recordPlatformAudit({
    actorUserId: session.user.id,
    action: "SESSION_REVOKED",
    targetType: "SESSION",
    targetId: rec.userId,
    summary: `Revoked session for ${rec.user?.email || rec.userId}`,
  });

  return { ok: true, ...(await listLoginSessions()) };
}

// ---------------------------------------------------------------------------
// 5. Audit Logs (Tamper-evident SHA-256 digest per entry)
// ---------------------------------------------------------------------------

const SENSITIVE_META_KEY_RE = /(password|secret|token|apikey|api_key|authorization|cookie|credential)/i;

export function sanitizeAuditMetadata(raw) {
  if (!raw || typeof raw !== "object") return null;
  if (Array.isArray(raw)) {
    return raw.map((item) =>
      item && typeof item === "object" ? sanitizeAuditMetadata(item) : item
    );
  }
  const clean = {};
  for (const [k, v] of Object.entries(raw)) {
    if (SENSITIVE_META_KEY_RE.test(k)) {
      clean[k] = "[REDACTED]";
    } else if (v && typeof v === "object") {
      clean[k] = sanitizeAuditMetadata(v);
    } else {
      clean[k] = v;
    }
  }
  return clean;
}

export function parseSafeAuditMetadata(metadataJson) {
  if (!metadataJson || typeof metadataJson !== "string") return null;
  try {
    const parsed = JSON.parse(metadataJson);
    return sanitizeAuditMetadata(parsed);
  } catch {
    return null;
  }
}

export function computeAuditIntegrityHash(row) {
  const hashPayload = `${row.id}|${row.action}|${row.targetType}|${row.targetId || ""}|${row.actorUserId || ""}|${row.createdAt}|${row.summary}`;
  return crypto.createHash("sha256").update(hashPayload).digest("hex").slice(0, 16);
}

function escapeAuditCsvCell(value) {
  let str = String(value ?? "");
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

export function formatAuditLogsCsv(logs = []) {
  const headers = [
    "Timestamp",
    "Action",
    "Target Type",
    "Business Name",
    "Business ID",
    "Actor Email",
    "Result",
    "Previous Status",
    "New Status",
    "Reason",
    "Summary",
    "Channel",
    "Attempt Count",
    "Integrity Hash",
  ];
  const rows = logs.map((l) => [
    l.createdAt || "",
    l.action || "",
    l.targetType || "",
    l.businessName || "",
    l.businessId || "",
    l.actor?.email || "System",
    l.result || "",
    l.details?.previousStatus || "",
    l.details?.newStatus || "",
    l.reason || "",
    l.summary || "",
    l.details?.channel || "",
    l.details?.attemptCount ?? "",
    l.integrityHash || "",
  ]);
  return [
    headers.map(escapeAuditCsvCell).join(","),
    ...rows.map((r) => r.map(escapeAuditCsvCell).join(",")),
  ].join("\n");
}

const AUDIT_UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function listEnhancedAuditLogs({
  search = "",
  businessId = "",
  targetId = "",
  businessName = "",
  actorUserId = "",
  action = "ALL",
  targetType = "ALL",
  result = "ALL",
  fromDate = "",
  toDate = "",
  page = 1,
  pageSize = 25,
  exportAll = false,
} = {}) {
  const effectiveTargetId = String(targetId || businessId || "").trim();
  const cleanTargetId = AUDIT_UUID_RE.test(effectiveTargetId) ? effectiveTargetId : null;
  const cleanActorId = AUDIT_UUID_RE.test(String(actorUserId || "").trim())
    ? String(actorUserId).trim()
    : null;
  const fromIso = fromDate && /^\d{4}-\d{2}-\d{2}$/.test(fromDate) ? `${fromDate}T00:00:00.000Z` : null;
  const toIso = toDate && /^\d{4}-\d{2}-\d{2}$/.test(toDate) ? `${toDate}T23:59:59.999Z` : null;

  const varDefs = [];
  const whereParts = [];
  const vars = {};

  if (action && action !== "ALL") {
    varDefs.push("$action: String!");
    whereParts.push("action: { eq: $action }");
    vars.action = action;
  }
  if (targetType && targetType !== "ALL") {
    varDefs.push("$targetType: String!");
    whereParts.push("targetType: { eq: $targetType }");
    vars.targetType = targetType;
  }
  if (cleanTargetId) {
    varDefs.push("$targetId: UUID!");
    whereParts.push("targetId: { eq: $targetId }");
    vars.targetId = cleanTargetId;
  }
  if (cleanActorId) {
    varDefs.push("$actorUserId: UUID!");
    whereParts.push("actorUserId: { eq: $actorUserId }");
    vars.actorUserId = cleanActorId;
  }
  if (result && result !== "ALL") {
    varDefs.push("$result: String!");
    whereParts.push("result: { eq: $result }");
    vars.result = String(result).trim().toUpperCase();
  }
  const createdParts = [];
  if (fromIso) {
    varDefs.push("$fromTs: Timestamp!");
    createdParts.push("ge: $fromTs");
    vars.fromTs = fromIso;
  }
  if (toIso) {
    varDefs.push("$toTs: Timestamp!");
    createdParts.push("le: $toTs");
    vars.toTs = toIso;
  }
  if (createdParts.length > 0) {
    whereParts.push(`createdAt: { ${createdParts.join(", ")} }`);
  }

  const safePage = Math.max(1, Number(page) || 1);
  const safeSize = Math.min(100, Math.max(1, Number(pageSize) || 25));
  const hasInMemoryTextFilter = Boolean(search.trim() || businessName.trim());

  // Use true DB-level limit/offset when no substring text filter is active.
  const queryLimit = exportAll ? 2000 : hasInMemoryTextFilter ? 1000 : safeSize + 1;
  const queryOffset = exportAll || hasInMemoryTextFilter ? 0 : (safePage - 1) * safeSize;

  varDefs.push("$limit: Int!");
  varDefs.push("$offset: Int!");
  vars.limit = queryLimit;
  vars.offset = queryOffset;

  const sig = `(${varDefs.join(", ")})`;
  const whereClause = whereParts.length > 0 ? `where: { ${whereParts.join(", ")} }, ` : "";

  const data = await executeAdminGraphql(
    `query GetAllAuditLogs${sig} {
      platformAuditLogs(${whereClause}orderBy: [{ createdAt: DESC }], limit: $limit, offset: $offset) {
        id actorUserId action targetType targetId businessName reason result summary metadataJson createdAt
        actor { id fullName email }
      }
      auditFacets: platformAuditLogs(orderBy: [{ createdAt: DESC }], limit: 500) {
        action targetType result
      }
    }`,
    vars
  );

  const raw = data?.platformAuditLogs || [];
  const facetSource = data?.auditFacets || raw;
  const actions = Array.from(new Set(facetSource.map((r) => r.action).filter(Boolean))).sort();
  const targetTypes = Array.from(new Set(facetSource.map((r) => r.targetType).filter(Boolean))).sort();
  const results = Array.from(new Set(facetSource.map((r) => r.result).filter(Boolean))).sort();

  const enrichRow = (r) => {
    const metadata = parseSafeAuditMetadata(r.metadataJson);
    const integrityHash = computeAuditIntegrityHash(r);
    const isBusinessTarget = [
      "BUSINESS",
      "BUSINESS_VERIFICATION",
      "GOVERNANCE_NOTIFICATION",
      "GOVERNANCE_NOTIFICATION_RETRY",
    ].includes(r.targetType);
    const resolvedBusinessId =
      metadata?.businessId || (isBusinessTarget && r.targetId ? r.targetId : null);
    const resolvedOwnerId = metadata?.ownerId || null;

    return {
      ...r,
      metadata,
      integrityHash,
      businessId: resolvedBusinessId,
      ownerId: resolvedOwnerId,
      details: {
        previousStatus: metadata?.previousStatus || null,
        newStatus: metadata?.newStatus || null,
        changedFields: Array.isArray(metadata?.changedFields) ? metadata.changedFields : [],
        notes: metadata?.notes || null,
        channel: metadata?.channel || null,
        deliveryStatus: metadata?.deliveryStatus || null,
        attemptCount: metadata?.attemptCount ?? null,
        failureReason: metadata?.failureReason || null,
        parentDeliveryId: metadata?.parentDeliveryId || null,
        outcome: metadata?.outcome || null,
      },
      links: {
        businessUrl: resolvedBusinessId ? `/admin/businesses/${resolvedBusinessId}` : null,
        ownerUrl: resolvedOwnerId ? `/admin/users/${resolvedOwnerId}` : null,
        verificationsUrl:
          isBusinessTarget && String(r.action || "").startsWith("BUSINESS_")
            ? "/admin/verifications"
            : null,
      },
    };
  };

  let rows = raw.map(enrichRow);

  if (businessName.trim()) {
    const bn = businessName.trim().toLowerCase();
    rows = rows.filter((r) => r.businessName && r.businessName.toLowerCase().includes(bn));
  }
  if (search.trim()) {
    const q = search.trim().toLowerCase();
    rows = rows.filter((r) =>
      [
        r.action,
        r.summary,
        r.businessName,
        r.businessId,
        r.ownerId,
        r.reason,
        r.result,
        r.actor?.fullName,
        r.actor?.email,
        r.integrityHash,
        r.details?.channel,
        r.details?.failureReason,
      ]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    );
  }

  if (exportAll) {
    return {
      logs: rows,
      total: rows.length,
      hasMore: false,
      page: 1,
      pageSize: rows.length,
      actions,
      targetTypes,
      results,
    };
  }

  if (hasInMemoryTextFilter) {
    const start = (safePage - 1) * safeSize;
    const paged = rows.slice(start, start + safeSize);
    return {
      logs: paged,
      total: rows.length,
      hasMore: start + safeSize < rows.length,
      page: safePage,
      pageSize: safeSize,
      actions,
      targetTypes,
      results,
    };
  }

  const hasMore = rows.length > safeSize;
  const paged = hasMore ? rows.slice(0, safeSize) : rows;
  return {
    logs: paged,
    total: hasMore ? queryOffset + paged.length + 1 : queryOffset + paged.length,
    hasMore,
    page: safePage,
    pageSize: safeSize,
    actions,
    targetTypes,
    results,
  };
}

// ---------------------------------------------------------------------------
// 6. Backup & Recovery
// ---------------------------------------------------------------------------

export async function getBackupAndRecoveryStatus() {
  const [histData, scheduleCfg] = await Promise.all([
    executeAdminGraphql(
      `query GetBackups {
        platformBackupRecords(orderBy: [{ createdAt: DESC }], limit: 50) {
          id backupType target status referenceId sizeBytes notes initiatedByUserId createdAt
        }
      }`,
      {}
    ),
    getPlatformConfigRecord("BACKUP_SCHEDULE", {
      enabled: true,
      frequency: "DAILY",
      retentionDays: 7,
      provider: "Cloud SQL Managed Backups (vanigavalagam-fdc)",
      notes: "Use Google Cloud Console / Cloud SQL point-in-time recovery to execute live production restores.",
    }),
  ]);

  const records = histData?.platformBackupRecords || [];
  return {
    schedule: scheduleCfg.value,
    records,
    counts: {
      total: records.length,
      completed: records.filter((r) => r.status === "COMPLETED").length,
      failed: records.filter((r) => r.status === "FAILED").length,
      restoreRequests: records.filter((r) => r.status === "RESTORE_REQUESTED").length,
    },
  };
}

export async function createBackupOrRecoveryRecord(session, body) {
  const actionType = String(body?.actionType || "").toUpperCase();

  if (actionType === "SCHEDULE_UPDATE") {
    const frequency = String(body.frequency || "").toUpperCase();
    if (typeof body.enabled !== "boolean" || !["HOURLY", "DAILY", "WEEKLY"].includes(frequency) ||
        !Number.isInteger(body.retentionDays) || body.retentionDays < 1 || body.retentionDays > 365) {
      return invalidInput("Provide a boolean enabled flag, a valid frequency and 1 to 365 retention days.");
    }
    const schedule = {
      enabled: body.enabled,
      frequency,
      retentionDays: body.retentionDays,
      provider: String(body?.provider || "Cloud SQL Managed Backups (vanigavalagam-fdc)").slice(0, 120),
      notes: String(body?.notes || "").slice(0, 300),
    };
    await upsertPlatformConfigRecord({
      configKey: "BACKUP_SCHEDULE",
      category: "MONITORING",
      value: schedule,
      updatedByUserId: session.user.id,
    });
    await recordPlatformAudit({
      actorUserId: session.user.id,
      action: "BACKUP_SCHEDULE_UPDATED",
      targetType: "BACKUP",
      summary: `Updated backup schedule (${schedule.frequency}, ${schedule.retentionDays}d retention)`,
    });
    return { ok: true, ...(await getBackupAndRecoveryStatus()) };
  }

  if (actionType === "LOG_BACKUP") {
    const target = String(body?.target || "fdcdb").slice(0, 80);
    const referenceId = String(body?.referenceId || `manual-${Date.now()}`).slice(0, 140);
    const status = ["COMPLETED", "FAILED", "SCHEDULED"].includes(String(body?.status || "").toUpperCase())
      ? String(body.status).toUpperCase()
      : "SCHEDULED";
    const notes = String(body?.notes || "Recorded backup verification checkpoint.").slice(0, 500);
    await executeAdminGraphql(
      `mutation InsertBackupRec($backupType: String!, $target: String!, $status: String!, $referenceId: String, $notes: String, $initiatedByUserId: UUID) {
        platformBackupRecord_insert(data: { backupType: $backupType, target: $target, status: $status, referenceId: $referenceId, notes: $notes, initiatedByUserId: $initiatedByUserId })
      }`,
      { backupType: "CLOUD_SQL_CHECKPOINT", target, status, referenceId, notes, initiatedByUserId: session.user.id }
    );
    await recordPlatformAudit({
      actorUserId: session.user.id,
      action: "BACKUP_RECORDED",
      targetType: "BACKUP",
      summary: `Recorded backup ${referenceId} (${status})`,
    });
    return { ok: true, ...(await getBackupAndRecoveryStatus()) };
  }

  if (actionType === "REQUEST_RESTORE") {
    if (String(body?.confirmation || "").trim() !== "CONFIRM_RESTORE") {
      return {
        ok: false,
        status: 422,
        code: "CONFIRMATION_REQUIRED",
        message: 'Type "CONFIRM_RESTORE" to log an approved recovery request. Production data is never overwritten automatically.',
      };
    }
    const targetRef = String(body?.referenceId || "").trim().slice(0, 140);
    const notes = String(body?.notes || "").trim().slice(0, 500);
    if (!targetRef || !notes) {
      return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Backup reference ID and recovery justification are required." };
    }
    await executeAdminGraphql(
      `mutation InsertRestoreReq($target: String!, $referenceId: String, $notes: String, $initiatedByUserId: UUID) {
        platformBackupRecord_insert(data: { backupType: "RESTORE_REQUEST", target: $target, status: "RESTORE_REQUESTED", referenceId: $referenceId, notes: $notes, initiatedByUserId: $initiatedByUserId })
      }`,
      { target: "fdcdb", referenceId: targetRef, notes, initiatedByUserId: session.user.id }
    );
    await recordPlatformAudit({
      actorUserId: session.user.id,
      action: "RESTORE_REQUESTED",
      targetType: "BACKUP",
      reason: notes,
      summary: `Submitted formal recovery request for backup ${targetRef}`,
    });
    return { ok: true, ...(await getBackupAndRecoveryStatus()) };
  }

  return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Unsupported backup action." };
}

// ---------------------------------------------------------------------------
// 7. API Monitoring
// ---------------------------------------------------------------------------

export async function getApiMonitoringAnalytics({ fromDate = "", toDate = "" } = {}) {
  const fromIso = fromDate ? `${fromDate}T00:00:00.000Z` : null;
  const toIso = toDate ? `${toDate}T23:59:59.999Z` : null;
  const fromMs = fromIso ? new Date(fromIso).getTime() : null;
  const toMs = toIso ? new Date(toIso).getTime() : null;

  const varDefs = [];
  const createdParts = [];
  const vars = {};
  if (fromIso) {
    varDefs.push("$fromTs: Timestamp!");
    createdParts.push("ge: $fromTs");
    vars.fromTs = fromIso;
  }
  if (toIso) {
    varDefs.push("$toTs: Timestamp!");
    createdParts.push("le: $toTs");
    vars.toTs = toIso;
  }
  const sig = varDefs.length > 0 ? `(${varDefs.join(", ")})` : "";
  const whereClause = createdParts.length > 0 ? `where: { createdAt: { ${createdParts.join(", ")} } }, ` : "";

  const data = await executeAdminGraphql(
    `query GetApiMetrics${sig} {
      platformApiMetrics(${whereClause}orderBy: [{ createdAt: DESC }], limit: 500) {
        id method endpoint statusCode durationMs isError createdAt
      }
    }`,
    vars
  );

  const rows = (data?.platformApiMetrics || []).filter((m) => {
    if (!m.createdAt) return true;
    const ms = new Date(m.createdAt).getTime();
    if (fromMs !== null && ms < fromMs) return false;
    if (toMs !== null && ms > toMs) return false;
    return true;
  });

  const endpointMap = new Map();
  const dayMap = new Map();
  let totalErrors = 0;
  let totalDuration = 0;

  for (const m of rows) {
    totalDuration += Number(m.durationMs || 0);
    if (m.isError) totalErrors += 1;

    const key = `${m.method} ${m.endpoint}`;
    if (!endpointMap.has(key)) {
      endpointMap.set(key, { key, method: m.method, endpoint: m.endpoint, requests: 0, errors: 0, totalMs: 0, maxMs: 0 });
    }
    const ep = endpointMap.get(key);
    ep.requests += 1;
    if (m.isError) ep.errors += 1;
    ep.totalMs += Number(m.durationMs || 0);
    ep.maxMs = Math.max(ep.maxMs, Number(m.durationMs || 0));

    const day = String(m.createdAt || "").slice(0, 10) || "Unknown";
    if (!dayMap.has(day)) dayMap.set(day, { date: day, requests: 0, errors: 0 });
    const dm = dayMap.get(day);
    dm.requests += 1;
    if (m.isError) dm.errors += 1;
  }

  const endpoints = Array.from(endpointMap.values())
    .map((e) => ({
      ...e,
      avgLatencyMs: Math.round(e.totalMs / Math.max(1, e.requests)),
      failureRate: Number(((e.errors / Math.max(1, e.requests)) * 100).toFixed(1)),
    }))
    .sort((a, b) => b.errors - a.errors || b.requests - a.requests);

  return {
    summary: {
      totalRequests: rows.length,
      totalErrors,
      errorRate: rows.length ? Number(((totalErrors / rows.length) * 100).toFixed(1)) : 0,
      avgLatencyMs: rows.length ? Math.round(totalDuration / rows.length) : 0,
    },
    endpoints,
    dailyTrend: Array.from(dayMap.values()).sort((a, b) => a.date.localeCompare(b.date)),
  };
}
