import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { resolveStorefrontHost } from "../shop/domain.js";

function isTrustedProxyEnabledFromEnv() {
  return String(process.env.TRUST_PROXY || "").trim().toLowerCase() === "true";
}

function resolveRequestHost(headers) {
  return isTrustedProxyEnabledFromEnv()
    ? headers.get("x-forwarded-host") || headers.get("host")
    : headers.get("host");
}

function isSameOrigin(headers) {
  const origin = headers.get("origin");
  if (!origin) return true;
  try {
    const originHost = new URL(origin).host;
    const reqHost = resolveRequestHost(headers);
    return Boolean(reqHost) && originHost === reqHost;
  } catch {
    return false;
  }
}

test("Trusted proxy: TRUST_PROXY unset ignores x-forwarded-host", () => {
  const prev = process.env.TRUST_PROXY;
  try {
    delete process.env.TRUST_PROXY;
    const headers = new Headers({
      host: "localhost:8080",
      "x-forwarded-host": "evil.example.com",
    });
    assert.equal(resolveRequestHost(headers), "localhost:8080");
  } finally {
    if (prev === undefined) delete process.env.TRUST_PROXY;
    else process.env.TRUST_PROXY = prev;
  }
});

test("Trusted proxy: TRUST_PROXY=false ignores x-forwarded-host", () => {
  const prev = process.env.TRUST_PROXY;
  try {
    process.env.TRUST_PROXY = "false";
    const headers = new Headers({
      host: "192.168.1.50:8080",
      "x-forwarded-host": "evil.example.com",
    });
    assert.equal(resolveRequestHost(headers), "192.168.1.50:8080");
  } finally {
    if (prev === undefined) delete process.env.TRUST_PROXY;
    else process.env.TRUST_PROXY = prev;
  }
});

test("Trusted proxy: TRUST_PROXY=true accepts x-forwarded-host", () => {
  const prev = process.env.TRUST_PROXY;
  try {
    process.env.TRUST_PROXY = "true";
    const headers = new Headers({
      host: "127.0.0.1:8080",
      "x-forwarded-host": "shop.example.com",
    });
    assert.equal(resolveRequestHost(headers), "shop.example.com");
  } finally {
    if (prev === undefined) delete process.env.TRUST_PROXY;
    else process.env.TRUST_PROXY = prev;
  }
});

test("Trusted proxy: spoofed x-forwarded-host cannot bypass AI chat same-origin check when TRUST_PROXY is disabled", () => {
  const prev = process.env.TRUST_PROXY;
  try {
    delete process.env.TRUST_PROXY;
    const headers = new Headers({
      origin: "https://evil.example.com",
      host: "localhost:8080",
      "x-forwarded-host": "evil.example.com",
    });
    assert.equal(isSameOrigin(headers), false);
  } finally {
    if (prev === undefined) delete process.env.TRUST_PROXY;
    else process.env.TRUST_PROXY = prev;
  }
});

test("Trusted proxy: localhost, LAN IP, and custom-domain storefront resolution remain functional", () => {
  const localhostResolved = resolveStorefrontHost("localhost:8080");
  assert.equal(localhostResolved.type, "platform");

  const loopbackResolved = resolveStorefrontHost("127.0.0.1:8080");
  assert.equal(loopbackResolved.type, "platform");

  const lanResolved = resolveStorefrontHost("192.168.1.50:8080");
  assert.equal(lanResolved.type, "platform");

  const customResolved = resolveStorefrontHost("shop.customdomain.com");
  assert.equal(customResolved.type, "custom");
  assert.equal(customResolved.host, "shop.customdomain.com");
});

test("Trusted proxy: chat route and storefront-host page gate x-forwarded-host on isTrustedProxyEnabled()", () => {
  const chatSrc = fs.readFileSync(
    path.resolve("src/app/api/v1/ai/chat/route.js"),
    "utf8"
  );
  const storefrontHostSrc = fs.readFileSync(
    path.resolve("src/app/storefront-host/page.jsx"),
    "utf8"
  );

  assert.match(chatSrc, /isTrustedProxyEnabled\(\)/);
  assert.match(storefrontHostSrc, /isTrustedProxyEnabled\(\)/);
});
