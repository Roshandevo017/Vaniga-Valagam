import { getSessionSecret } from "./config";

function base64UrlToUint8Array(base64Url) {
  const padded = base64Url.replace(/-/g, "+").replace(/_/g, "/");
  const padLength = (4 - (padded.length % 4)) % 4;
  const base64 = padded + "=".repeat(padLength);
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function decodePayload(base64Url) {
  const bytes = base64UrlToUint8Array(base64Url);
  const json = new TextDecoder().decode(bytes);
  return JSON.parse(json);
}

/**
 * Edge-compatible HMAC-SHA256 session token verifier using Web Crypto API.
 */
export async function verifySessionTokenEdge(token) {
  if (!token || typeof token !== "string") {
    return { valid: false, reason: "missing" };
  }
  const parts = token.split(".");
  if (parts.length !== 3) {
    return { valid: false, reason: "malformed" };
  }

  const [header, body, sig] = parts;
  const encoder = new TextEncoder();

  try {
    const key = await crypto.subtle.importKey(
      "raw",
      encoder.encode(getSessionSecret()),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["verify"]
    );

    const signatureBytes = base64UrlToUint8Array(sig);
    const dataBytes = encoder.encode(`${header}.${body}`);
    const isValidSig = await crypto.subtle.verify("HMAC", key, signatureBytes, dataBytes);

    if (!isValidSig) {
      return { valid: false, reason: "invalid_signature" };
    }

    const payload = decodePayload(body);
    const nowSec = Math.floor(Date.now() / 1000);
    if (!payload.exp || payload.exp <= nowSec) {
      return { valid: false, reason: "expired" };
    }

    return { valid: true, payload };
  } catch {
    return { valid: false, reason: "malformed" };
  }
}
