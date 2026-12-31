import assert from "node:assert/strict";
import test from "node:test";
import {
  isPhoneAuthSmsAllowed,
  mapPhoneAuthError,
  normalizeAuthPhone,
} from "../firebase/phoneAuth.js";

test("normalizeAuthPhone normalizes Indian 10-digit numbers to E.164", () => {
  assert.equal(normalizeAuthPhone("9876543210"), "+919876543210");
  assert.equal(normalizeAuthPhone("+91 98765 43210"), "+919876543210");
  assert.equal(normalizeAuthPhone(""), null);
  assert.equal(normalizeAuthPhone("12345"), null);
});

test("isPhoneAuthSmsAllowed defaults to false under Spark plan", () => {
  const prev = process.env.NEXT_PUBLIC_FIREBASE_PHONE_AUTH_ENABLED;
  delete process.env.NEXT_PUBLIC_FIREBASE_PHONE_AUTH_ENABLED;
  assert.equal(isPhoneAuthSmsAllowed(), false);
  process.env.NEXT_PUBLIC_FIREBASE_PHONE_AUTH_ENABLED = "true";
  assert.equal(isPhoneAuthSmsAllowed(), true);
  if (prev === undefined) delete process.env.NEXT_PUBLIC_FIREBASE_PHONE_AUTH_ENABLED;
  else process.env.NEXT_PUBLIC_FIREBASE_PHONE_AUTH_ENABLED = prev;
});

test("mapPhoneAuthError maps Firebase Phone Auth errors cleanly", () => {
  assert.match(mapPhoneAuthError({ code: "auth/credential-already-in-use" }), /already linked/i);
  assert.match(mapPhoneAuthError({ code: "auth/invalid-verification-code" }), /invalid/i);
  assert.match(mapPhoneAuthError({ code: "auth/code-expired" }), /expired/i);
  assert.match(mapPhoneAuthError({ code: "auth/quota-exceeded" }), /quota/i);
  assert.match(mapPhoneAuthError({ code: "auth/too-many-requests" }), /Too many/i);
  assert.match(mapPhoneAuthError({ code: "auth/captcha-check-failed" }), /Security verification/i);
});
