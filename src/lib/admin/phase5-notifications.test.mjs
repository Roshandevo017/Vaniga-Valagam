import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  buildGovernanceNotificationRecord,
  computeGovernanceNotificationStats,
  GOVERNANCE_EVENTS,
  isDeliveryRetryEligible,
  resolveGovernanceEventMeta,
  retryGovernanceNotification,
} from "@/lib/admin/governanceNotifications";
import { renderEmailTemplate } from "@/lib/email/templates";

test("All 7 governance notification events resolve metadata and correct action URLs", () => {
  const expectedEvents = [
    "BUSINESS_CREATED",
    "BUSINESS_APPROVED",
    "BUSINESS_REJECTED",
    "BUSINESS_SUSPENDED",
    "BUSINESS_BLOCKED",
    "BUSINESS_REACTIVATED",
    "BUSINESS_MARKED_PENDING",
  ];

  for (const ev of expectedEvents) {
    assert.ok(GOVERNANCE_EVENTS[ev], `Missing event definition: ${ev}`);
    const meta = resolveGovernanceEventMeta(ev, "Demo Store", "Policy review");
    assert.equal(meta.eventType, ev);
    assert.match(meta.message, /Demo Store/);
    assert.match(meta.message, /Policy review/);
    assert.ok(meta.title.length > 0);
    assert.ok(meta.actionUrl.startsWith("/"));

    // Corresponding email template renders safely with HTML escaping
    const rendered = renderEmailTemplate(meta.template, {
      ownerName: "Owner <script>",
      businessName: 'Store "A&B"',
      reason: "Check <b>docs</b>",
      eventTime: "2026-12-29T10:00:00.000Z",
      actionUrl: meta.actionUrl,
    });
    assert.match(rendered.subject, /Store "A&B"/);
    assert.doesNotMatch(rendered.html, /<script>/);
    assert.match(rendered.html, /&lt;script&gt;/);
    assert.match(rendered.text, /Check <b>docs<\/b>/);
  }

  // Non-operational statuses point to support/status URL instead of /dashboard
  assert.match(resolveGovernanceEventMeta("BUSINESS_REJECTED", "X").actionUrl, /\/contact/);
  assert.match(resolveGovernanceEventMeta("BUSINESS_SUSPENDED", "X").actionUrl, /\/contact/);
  assert.match(resolveGovernanceEventMeta("BUSINESS_BLOCKED", "X").actionUrl, /\/contact/);
  // Operational statuses point to /dashboard
  assert.equal(resolveGovernanceEventMeta("BUSINESS_APPROVED", "X").actionUrl, "/dashboard");
  assert.equal(resolveGovernanceEventMeta("BUSINESS_REACTIVATED", "X").actionUrl, "/dashboard");
});

test("Delivery tracking records separate IN_APP and EMAIL outcomes and enforce retry eligibility", () => {
  const inAppSent = buildGovernanceNotificationRecord({
    eventId: "ev-1",
    businessId: "b-1",
    businessName: "Store 1",
    ownerId: "o-1",
    ownerName: "Ravi",
    ownerEmail: "ravi@example.com",
    eventType: "BUSINESS_APPROVED",
    channel: "IN_APP",
    deliveryStatus: "SENT",
    retryEligible: false,
    idempotencyKey: "k1",
    actionUrl: "/dashboard",
  });
  const emailFailed = buildGovernanceNotificationRecord({
    eventId: "ev-1",
    businessId: "b-1",
    businessName: "Store 1",
    ownerId: "o-1",
    ownerName: "Ravi",
    ownerEmail: "ravi@example.com",
    eventType: "BUSINESS_APPROVED",
    channel: "EMAIL",
    deliveryStatus: "FAILED",
    failureReason: "SMTP timeout",
    retryEligible: true,
    idempotencyKey: "k2",
    actionUrl: "/dashboard",
  });
  const missingEmail = buildGovernanceNotificationRecord({
    eventId: "ev-2",
    businessId: "b-2",
    businessName: "Store 2",
    ownerId: "o-2",
    ownerName: "NoMail",
    ownerEmail: null,
    eventType: "BUSINESS_REJECTED",
    channel: "EMAIL",
    deliveryStatus: "FAILED",
    failureReason: "Owner email address is missing or invalid.",
    retryEligible: false,
    idempotencyKey: "k3",
    actionUrl: "/contact?topic=application-status",
  });
  const emailSkipped = buildGovernanceNotificationRecord({
    eventId: "ev-3",
    businessId: "b-3",
    businessName: "Store 3",
    ownerId: "o-3",
    ownerName: "Skip",
    ownerEmail: "s@example.com",
    eventType: "BUSINESS_CREATED",
    channel: "EMAIL",
    deliveryStatus: "SKIPPED",
    retryEligible: false,
    idempotencyKey: "k4",
    actionUrl: "/dashboard",
  });

  // Successful IN_APP does NOT mark EMAIL as SENT or block EMAIL retry
  assert.equal(inAppSent.deliveryStatus, "SENT");
  assert.equal(isDeliveryRetryEligible(inAppSent), false);
  assert.equal(isDeliveryRetryEligible(emailFailed), true);
  assert.equal(isDeliveryRetryEligible(missingEmail), false);
  assert.equal(isDeliveryRetryEligible(emailSkipped), false);

  const stats = computeGovernanceNotificationStats([
    inAppSent,
    emailFailed,
    missingEmail,
    emailSkipped,
  ]);
  assert.deepEqual(stats, { total: 4, sent: 1, failed: 2, pending: 0, skipped: 1 });
});

test("retryGovernanceNotification validates deliveryId and blocks concurrent retries", async () => {
  const bad = await retryGovernanceNotification({}, "not-a-uuid");
  assert.equal(bad.ok, false);
  assert.equal(bad.status, 422);

  const deliveryId = "55555555-5555-4555-8555-555555555555";
  globalThis.__vvGovNotifRetryLock = globalThis.__vvGovNotifRetryLock || new Set();
  globalThis.__vvGovNotifRetryLock.add(deliveryId);
  try {
    const busy = await retryGovernanceNotification(
      { user: { id: "66666666-6666-4666-8666-666666666666" } },
      deliveryId
    );
    assert.equal(busy.ok, false);
    assert.equal(busy.status, 409);
    assert.equal(busy.code, "CONCURRENT_RETRY");
  } finally {
    globalThis.__vvGovNotifRetryLock.delete(deliveryId);
  }
});

test("Phase 5 APIs enforce assertSuperAdminSession, rate limiting, and owner recipient scoping", () => {
  const listApi = fs.readFileSync(
    path.resolve(process.cwd(), "src/app/api/v1/admin/notifications/route.js"),
    "utf8"
  );
  assert.match(listApi, /assertSuperAdminSession\(session\)/);

  const retryApi = fs.readFileSync(
    path.resolve(process.cwd(), "src/app/api/v1/admin/notifications/[deliveryId]/retry/route.js"),
    "utf8"
  );
  assert.match(retryApi, /assertSuperAdminSession\(session\)/);
  assert.match(retryApi, /checkRateLimit/);
  assert.match(retryApi, /rateLimitExceededResponse/);

  const pageSrc = fs.readFileSync(
    path.resolve(process.cwd(), "src/app/admin/notifications/page.jsx"),
    "utf8"
  );
  assert.match(pageSrc, /canAccessPath\("\/admin"/);

  const serviceSrc = fs.readFileSync(
    path.resolve(process.cwd(), "src/lib/admin/governanceNotifications.js"),
    "utf8"
  );
  assert.match(serviceSrc, /hasExistingDelivery/);
  assert.match(serviceSrc, /GetVerifiedBusinessOwnersForGovNotif/);
  assert.match(serviceSrc, /GOVERNANCE_NOTIFICATION_RETRY/);

  // Existing registration & multi-business policies intact
  const registerSrc = fs.readFileSync(
    path.resolve(process.cwd(), "src/lib/auth/register.js"),
    "utf8"
  );
  assert.match(registerSrc, /isActive:\s*true/);
  const createBizSrc = fs.readFileSync(
    path.resolve(process.cwd(), "src/lib/business/createBusiness.js"),
    "utf8"
  );
  assert.match(createBizSrc, /status:\s*"PENDING"/);
  assert.match(createBizSrc, /dispatchBusinessGovernanceNotifications/);
});
