import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";

function parseJsonSafe(raw, fallback = null) {
  if (!raw || typeof raw !== "string") return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

const SENSITIVE_KEY_PATTERN =
  /password|secret|token|apikey|api_key|privatekey|private_key|authorization|cookie|credential|card|cvv|pin|ssn/i;

/**
 * Strips sensitive fields and redacts bearer/token strings from logs or metadata.
 */
export function sanitizeForLog(input, depth = 0) {
  if (depth > 4) return "[TRUNCATED]";
  if (input === null || input === undefined) return input;
  if (typeof input === "string") {
    return input
      .replace(/Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi, "Bearer [REDACTED]")
      .replace(/sk_(live|test)_[A-Za-z0-9]+/g, "sk_$1_[REDACTED]")
      .replace(/rzp_(live|test)_[A-Za-z0-9]+/g, "rzp_$1_[REDACTED]")
      .slice(0, 2000);
  }
  if (Array.isArray(input)) {
    return input.slice(0, 50).map((item) => sanitizeForLog(item, depth + 1));
  }
  if (typeof input === "object") {
    const out = {};
    for (const [k, v] of Object.entries(input)) {
      out[k] = SENSITIVE_KEY_PATTERN.test(k) ? "[REDACTED]" : sanitizeForLog(v, depth + 1);
    }
    return out;
  }
  return input;
}

export async function getPlatformConfigRecord(configKey, defaultValue = null) {
  const data = await executeAdminGraphql(
    `query GetPlatformConfig($configKey: String!) {
      platformConfigs(where: { configKey: { eq: $configKey } }, limit: 1) {
        id
        configKey
        category
        valueJson
        version
        updatedByUserId
        createdAt
        updatedAt
      }
    }`,
    { configKey }
  );
  const row = data?.platformConfigs?.[0] || null;
  if (!row) {
    return { exists: false, configKey, value: defaultValue, version: 0, updatedAt: null, updatedByUserId: null };
  }
  return {
    exists: true,
    id: row.id,
    configKey: row.configKey,
    category: row.category,
    value: parseJsonSafe(row.valueJson, defaultValue),
    version: row.version || 1,
    updatedByUserId: row.updatedByUserId || null,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export async function upsertPlatformConfigRecord({
  configKey,
  category,
  value,
  updatedByUserId = null,
}) {
  const existing = await getPlatformConfigRecord(configKey, null);
  const valueJson = JSON.stringify(value ?? {});
  const now = new Date().toISOString();

  if (existing.exists && existing.id) {
    const nextVersion = Number(existing.version || 1) + 1;
    await executeAdminGraphql(
      `mutation UpdatePlatformConfig(
        $id: UUID!
        $category: String!
        $valueJson: String!
        $version: Int!
        $updatedByUserId: UUID
        $updatedAt: Timestamp!
      ) {
        platformConfig_update(
          id: $id
          data: {
            category: $category
            valueJson: $valueJson
            version: $version
            updatedByUserId: $updatedByUserId
            updatedAt: $updatedAt
          }
        )
      }`,
      {
        id: existing.id,
        category: String(category).slice(0, 40),
        valueJson,
        version: nextVersion,
        updatedByUserId: updatedByUserId || null,
        updatedAt: now,
      }
    );
    return { configKey, category, value, version: nextVersion, updatedAt: now };
  }

  await executeAdminGraphql(
    `mutation InsertPlatformConfig(
      $configKey: String!
      $category: String!
      $valueJson: String!
      $version: Int!
      $updatedByUserId: UUID
    ) {
      platformConfig_insert(
        data: {
          configKey: $configKey
          category: $category
          valueJson: $valueJson
          version: $version
          updatedByUserId: $updatedByUserId
        }
      )
    }`,
    {
      configKey: String(configKey).slice(0, 80),
      category: String(category).slice(0, 40),
      valueJson,
      version: 1,
      updatedByUserId: updatedByUserId || null,
    }
  );
  return { configKey, category, value, version: 1, updatedAt: now };
}

export async function recordPlatformErrorLog({
  source = "BACKEND",
  module = "PLATFORM",
  errorType = "EXCEPTION",
  severity = "ERROR",
  message,
  stackTrace = null,
  path = null,
  statusCode = 500,
}) {
  try {
    await executeAdminGraphql(
      `mutation InsertPlatformErrorLog(
        $source: String!
        $module: String!
        $errorType: String!
        $severity: String!
        $message: String!
        $stackTrace: String
        $path: String
        $statusCode: Int
      ) {
        platformErrorLog_insert(
          data: {
            source: $source
            module: $module
            errorType: $errorType
            severity: $severity
            message: $message
            stackTrace: $stackTrace
            path: $path
            statusCode: $statusCode
          }
        )
      }`,
      {
        source: String(source).slice(0, 40),
        module: String(module).slice(0, 60),
        errorType: String(errorType).slice(0, 80),
        severity: ["INFO", "WARNING", "ERROR", "CRITICAL"].includes(String(severity).toUpperCase())
          ? String(severity).toUpperCase()
          : "ERROR",
        message: String(sanitizeForLog(message || "Unknown error")).slice(0, 500),
        stackTrace: stackTrace ? String(sanitizeForLog(stackTrace)).slice(0, 8000) : null,
        path: path ? String(path).slice(0, 255) : null,
        statusCode: Number.isFinite(Number(statusCode)) ? Number(statusCode) : null,
      }
    );
  } catch (err) {
    console.error("recordPlatformErrorLog failed:", err?.message || err);
  }
}

export async function recordPlatformApiMetric({
  method = "GET",
  endpoint,
  statusCode = 200,
  durationMs = 0,
}) {
  try {
    const code = Number(statusCode) || 200;
    await executeAdminGraphql(
      `mutation InsertPlatformApiMetric(
        $method: String!
        $endpoint: String!
        $statusCode: Int!
        $durationMs: Int!
        $isError: Boolean!
      ) {
        platformApiMetric_insert(
          data: {
            method: $method
            endpoint: $endpoint
            statusCode: $statusCode
            durationMs: $durationMs
            isError: $isError
          }
        )
      }`,
      {
        method: String(method || "GET").toUpperCase().slice(0, 12),
        endpoint: String(endpoint || "/unknown").slice(0, 180),
        statusCode: code,
        durationMs: Math.max(0, Math.round(Number(durationMs) || 0)),
        isError: code >= 400,
      }
    );
  } catch {
    // Non-blocking telemetry
  }
}

export async function recordPlatformSecurityEvent({
  eventType,
  severity = "MEDIUM",
  userId = null,
  businessId = null,
  identifierMasked = null,
  summary,
  metadata = null,
}) {
  try {
    await executeAdminGraphql(
      `mutation InsertPlatformSecurityEvent(
        $eventType: String!
        $severity: String!
        $status: String!
        $userId: UUID
        $businessId: UUID
        $identifierMasked: String
        $summary: String!
        $metadataJson: String
      ) {
        platformSecurityEvent_insert(
          data: {
            eventType: $eventType
            severity: $severity
            status: $status
            userId: $userId
            businessId: $businessId
            identifierMasked: $identifierMasked
            summary: $summary
            metadataJson: $metadataJson
          }
        )
      }`,
      {
        eventType: String(eventType || "SECURITY_ALERT").slice(0, 60),
        severity: ["LOW", "MEDIUM", "HIGH", "CRITICAL"].includes(String(severity).toUpperCase())
          ? String(severity).toUpperCase()
          : "MEDIUM",
        status: "OPEN",
        userId: userId || null,
        businessId: businessId || null,
        identifierMasked: identifierMasked ? String(identifierMasked).slice(0, 120) : null,
        summary: String(sanitizeForLog(summary || "Security event recorded")).slice(0, 300),
        metadataJson: metadata ? JSON.stringify(sanitizeForLog(metadata)) : null,
      }
    );
  } catch (err) {
    console.error("recordPlatformSecurityEvent failed:", err?.message || err);
  }
}

/**
 * Wraps an Admin API handler to automatically capture real API telemetry & sanitized exceptions.
 */
export function withApiTelemetry(moduleName, endpoint, handler) {
  return async function wrapped(request, context) {
    const start = Date.now();
    const method = request?.method || "GET";
    try {
      const response = await handler(request, context);
      const durationMs = Date.now() - start;
      const status = response?.status || 200;
      recordPlatformApiMetric({ method, endpoint, statusCode: status, durationMs });
      if (status >= 500) {
        recordPlatformErrorLog({
          source: "API",
          module: moduleName,
          errorType: `HTTP_${status}`,
          severity: "ERROR",
          message: `API ${method} ${endpoint} returned ${status}`,
          path: endpoint,
          statusCode: status,
        });
      }
      return response;
    } catch (err) {
      const durationMs = Date.now() - start;
      recordPlatformApiMetric({ method, endpoint, statusCode: 500, durationMs });
      recordPlatformErrorLog({
        source: "API",
        module: moduleName,
        errorType: err?.name || "UNHANDLED_EXCEPTION",
        severity: "CRITICAL",
        message: err?.message || "Unhandled API exception",
        stackTrace: err?.stack || null,
        path: endpoint,
        statusCode: 500,
      });
      throw err;
    }
  };
}
