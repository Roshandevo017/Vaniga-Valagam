import crypto from "node:crypto";
import { getSessionSecret } from "./config";

const SCRYPT_KEYLEN = 64;

/**
 * Hashes a password with a per-user 16-byte random salt using Node's scrypt.
 * Format: scrypt$<hexSalt>$<hexDerivedKey>
 */
export function hashPassword(plainPassword) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(plainPassword, salt, SCRYPT_KEYLEN).toString("hex");
  return `scrypt$${salt}$${derived}`;
}

/**
 * Verifies a plain-text password against a stored scrypt hash using timingSafeEqual.
 */
export function verifyPassword(plainPassword, storedHash) {
  if (!plainPassword || !storedHash || typeof storedHash !== "string") {
    return false;
  }
  const parts = storedHash.split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") {
    return false;
  }
  const [, salt, originalHex] = parts;
  const derived = crypto.scryptSync(plainPassword, salt, SCRYPT_KEYLEN);
  const original = Buffer.from(originalHex, "hex");
  if (derived.length !== original.length) {
    return false;
  }
  return crypto.timingSafeEqual(derived, original);
}

/**
 * Generates a cryptographically random token and its SHA-256 digest.
 */
export function generateResetToken() {
  const rawToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = hashToken(rawToken);
  return { rawToken, tokenHash };
}

export function hashToken(rawToken) {
  return crypto.createHash("sha256").update(String(rawToken)).digest("hex");
}

function toBase64Url(input) {
  return Buffer.from(input)
    .toString("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}

function fromBase64Url(input) {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/");
  return Buffer.from(padded, "base64").toString("utf8");
}

/**
 * Signs a compact HMAC-SHA256 session token (header.payload.signature).
 */
export function signSessionToken(payload) {
  const header = toBase64Url(JSON.stringify({ alg: "HS256", typ: "VV_SESSION" }));
  const body = toBase64Url(JSON.stringify(payload));
  const data = `${header}.${body}`;
  const sig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(data)
    .digest("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
  return `${data}.${sig}`;
}

/**
 * Verifies an HMAC-SHA256 session token and checks expiration.
 * Returns { valid: true, payload } or { valid: false, reason }.
 */
export function verifySessionToken(token) {
  if (!token || typeof token !== "string") {
    return { valid: false, reason: "missing" };
  }
  const parts = token.split(".");
  if (parts.length !== 3) {
    return { valid: false, reason: "malformed" };
  }
  const [header, body, sig] = parts;
  const data = `${header}.${body}`;
  const expectedSig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(data)
    .digest("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return { valid: false, reason: "invalid_signature" };
  }

  try {
    const payload = JSON.parse(fromBase64Url(body));
    const nowSec = Math.floor(Date.now() / 1000);
    if (!payload.exp || payload.exp <= nowSec) {
      return { valid: false, reason: "expired" };
    }
    return { valid: true, payload };
  } catch {
    return { valid: false, reason: "malformed" };
  }
}
