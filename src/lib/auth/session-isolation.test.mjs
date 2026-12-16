import test from "node:test";
import assert from "node:assert/strict";
import { AUTH_CONFIG } from "./config.js";
import { BRAND_NAME, BRAND_FIRST_WORD, BRAND_SECOND_WORD } from "../brand.js";

test("Customer and business session cookies are strictly distinct", () => {
  assert.ok(AUTH_CONFIG.sessionCookieName);
  assert.ok(AUTH_CONFIG.customerSessionCookieName);
  assert.notEqual(
    AUTH_CONFIG.sessionCookieName,
    AUTH_CONFIG.customerSessionCookieName
  );
});

test("Official brand name is exactly Vaniga Valagam with separate words", () => {
  assert.equal(BRAND_FIRST_WORD, "Vaniga");
  assert.equal(BRAND_SECOND_WORD, "Valagam");
  assert.equal(BRAND_NAME, "Vaniga Valagam");
});
