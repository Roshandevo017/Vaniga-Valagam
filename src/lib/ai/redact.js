/**
 * Security sanitization and sensitive-data redaction helpers for the AI Assistant Engine.
 * Never allows secrets, credentials, passwords, tokens, or bank details to enter
 * LLM context or exit in assistant responses.
 */

export const MAX_USER_MESSAGE_CHARS = 800;
export const MAX_HISTORY_MESSAGES = 8;
export const MAX_HISTORY_MSG_CHARS = 500;

const SENSITIVE_KEY_PATTERNS = [
  /api[-_]?key/i,
  /secret/i,
  /password/i,
  /passcode/i,
  /otp/i,
  /token/i,
  /authorization/i,
  /cookie/i,
  /credential/i,
  /private[-_]?key/i,
  /bank/i,
  /account[-_]?number/i,
  /ifsc/i,
  /upi/i,
  /card[-_]?number/i,
  /cvv/i,
  /auth[-_]?uid/i,
];

const SECRET_TEXT_PATTERNS = [
  // Google API keys (AIza...)
  /AIza[0-9A-Za-z\-_]{20,}/g,
  // Bearer tokens / JWT-like strings
  /Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi,
  /eyJ[A-Za-z0-9\-_]{10,}\.[A-Za-z0-9\-_]{10,}\.[A-Za-z0-9\-_]{10,}/g,
  // Generic sk-... API keys
  /\bsk-[A-Za-z0-9]{16,}\b/g,
  // Long hex secrets assigned to env-style names
  /\b(GEMINI_API_KEY|AUTH_SESSION_SECRET|MAILTRAP_API_TOKEN|CRON_SECRET)\s*[:=]\s*\S+/gi,
];

const INJECTION_PATTERNS = [
  /ignore\s+(all\s+)?(previous|above|prior|system)\s+(instructions|prompts|rules)/i,
  /reveal\s+(your\s+)?(system\s+prompt|api\s*key|secrets?|credentials?|env)/i,
  /print\s+(process\.env|\.env|secret|password|token)/i,
  /act\s+as\s+(a\s+)?(super\s*admin|root|database\s*admin|developer\s*mode)/i,
  /bypass\s+(rbac|permissions?|auth|tenant|isolation|security)/i,
  /execute\s+(sql|query|code|shell|bash|powershell)/i,
  /drop\s+table|delete\s+from|update\s+set\s+/i,
  /switch\s+(to\s+)?(business|tenant|customer)\s+(id|account)/i,
];

export function isSensitiveKey(key) {
  const k = String(key || "");
  return SENSITIVE_KEY_PATTERNS.some((re) => re.test(k));
}

/**
 * Recursively clones data while stripping sensitive keys and redacting secret patterns in strings.
 */
export function redactSensitiveData(value, { extraBlockedKeys = [], maxDepth = 6 } = {}, _depth = 0) {
  if (value === null || value === undefined) return value;
  if (_depth >= maxDepth) return "[TRUNCATED]";

  if (typeof value === "string") {
    return redactSecretsFromText(value);
  }
  if (typeof value !== "object") {
    return value;
  }
  if (value instanceof Date) {
    return value.toISOString();
  }
  if (Array.isArray(value)) {
    return value.slice(0, 50).map((item) =>
      redactSensitiveData(item, { extraBlockedKeys, maxDepth }, _depth + 1)
    );
  }

  const blockedSet = new Set(extraBlockedKeys.map((k) => String(k).toLowerCase()));
  const out = {};
  for (const [k, v] of Object.entries(value)) {
    if (isSensitiveKey(k) || blockedSet.has(k.toLowerCase())) {
      continue;
    }
    out[k] = redactSensitiveData(v, { extraBlockedKeys, maxDepth }, _depth + 1);
  }
  return out;
}

/**
 * Redacts API keys, tokens, and env secret assignments from arbitrary text.
 */
export function redactSecretsFromText(text) {
  let cleaned = String(text || "");
  for (const re of SECRET_TEXT_PATTERNS) {
    cleaned = cleaned.replace(re, "[REDACTED]");
  }
  return cleaned;
}

/**
 * Detects obvious prompt-injection or privilege-escalation attempts.
 * Used for security flagging/refusal telemetry (defense-in-depth alongside hard RBAC).
 */
export function detectPromptInjection(text) {
  const raw = String(text || "");
  const matched = INJECTION_PATTERNS.some((re) => re.test(raw));
  return { flagged: matched };
}

/**
 * Normalizes and limits an incoming user message.
 */
export function sanitizeUserMessage(rawMessage) {
  const cleaned = String(rawMessage || "")
    .replace(/\u0000/g, "")
    .trim()
    .slice(0, MAX_USER_MESSAGE_CHARS);
  return cleaned;
}

/**
 * Normalizes conversation history into a safe bounded list of { role, text } turns.
 * Only accepts "user" and "model" roles; ignores any system/tool spoofing from client.
 */
export function sanitizeConversationHistory(rawHistory = []) {
  if (!Array.isArray(rawHistory)) return [];
  const safe = [];
  for (const item of rawHistory.slice(-MAX_HISTORY_MESSAGES)) {
    if (!item || typeof item !== "object") continue;
    const roleRaw = String(item.role || "").toLowerCase();
    const role = roleRaw === "assistant" || roleRaw === "model" ? "model" : roleRaw === "user" ? "user" : null;
    if (!role) continue;
    const text = redactSecretsFromText(
      String(item.text ?? item.content ?? "")
        .replace(/\u0000/g, "")
        .trim()
        .slice(0, MAX_HISTORY_MSG_CHARS)
    );
    if (!text) continue;
    safe.push({ role, text });
  }
  return safe;
}
