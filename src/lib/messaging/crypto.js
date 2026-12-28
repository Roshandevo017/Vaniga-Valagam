import crypto from "node:crypto";

const ALGO = "aes-256-gcm";
const PREFIX = "enc:v1:";

function getEncryptionKey() {
  const custom = String(process.env.MESSAGING_ENCRYPTION_KEY || "").trim();
  if (custom.length >= 16) {
    return crypto.createHash("sha256").update(`vv-messaging:${custom}`).digest();
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "MESSAGING_ENCRYPTION_KEY must be configured with at least 16 characters in production."
    );
  }
  // Development/test-only fallback; never falls back to AUTH_SESSION_SECRET.
  return crypto
    .createHash("sha256")
    .update("vv-messaging:dev-only-key-change-before-production-2026")
    .digest();
}

export function encryptSecret(plainText) {
  const raw = String(plainText ?? "").trim();
  if (!raw) return "";
  if (raw.startsWith(PREFIX)) return raw;
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGO, key, iv);
  const encrypted = Buffer.concat([cipher.update(raw, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${PREFIX}${iv.toString("base64")}:${tag.toString("base64")}:${encrypted.toString("base64")}`;
}

export function decryptSecret(cipherText) {
  const raw = String(cipherText ?? "").trim();
  if (!raw) return "";
  if (!raw.startsWith(PREFIX)) return raw;
  try {
    const key = getEncryptionKey();
    const parts = raw.slice(PREFIX.length).split(":");
    if (parts.length !== 3) return "";
    const [ivB64, tagB64, encB64] = parts;
    const decipher = crypto.createDecipheriv(
      ALGO,
      key,
      Buffer.from(ivB64, "base64")
    );
    decipher.setAuthTag(Buffer.from(tagB64, "base64"));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(encB64, "base64")),
      decipher.final(),
    ]);
    return decrypted.toString("utf8");
  } catch {
    return "";
  }
}

export function maskSecret(value) {
  const raw = String(value ?? "").trim();
  if (!raw) return "";
  if (raw.startsWith(PREFIX)) return "••••••••";
  if (raw.length <= 6) return "••••••";
  return `${raw.slice(0, 3)}••••••${raw.slice(-3)}`;
}

export function maskPhoneNumber(phone) {
  const raw = String(phone ?? "").trim();
  if (!raw) return "";
  if (raw.length <= 6) return raw;
  return `${raw.slice(0, 4)}••••${raw.slice(-3)}`;
}

export function timingSafeCompare(a, b) {
  const ba = Buffer.from(String(a ?? ""), "utf8");
  const bb = Buffer.from(String(b ?? ""), "utf8");
  if (ba.length !== bb.length) return false;
  return crypto.timingSafeEqual(ba, bb);
}

export function verifyMetaSignature(rawBody, signatureHeader, appSecret) {
  if (!appSecret || !signatureHeader) return false;
  const expected =
    "sha256=" +
    crypto
      .createHmac("sha256", String(appSecret))
      .update(rawBody)
      .digest("hex");
  return timingSafeCompare(expected, String(signatureHeader));
}
