import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  computeVerificationBucket,
  formatVerificationsCsv,
  reviewBusinessVerification,
  validateVerificationTransition,
} from "@/lib/admin/platformManagement";

test("computeVerificationBucket separates BLOCKED from SUSPENDED", () => {
  assert.equal(computeVerificationBucket({ status: "PENDING", isActive: false }), "PENDING");
  assert.equal(computeVerificationBucket({ status: "ACTIVE", isActive: true }), "APPROVED");
  assert.equal(computeVerificationBucket({ status: "REJECTED", isActive: false }), "REJECTED");
  assert.equal(computeVerificationBucket({ status: "SUSPENDED", isActive: false }), "SUSPENDED");
  assert.equal(computeVerificationBucket({ status: "BLOCKED", isActive: false }), "BLOCKED");
  assert.equal(computeVerificationBucket({ status: "ARCHIVED", isActive: false }), "ARCHIVED");
  assert.notEqual(
    computeVerificationBucket({ status: "BLOCKED", isActive: false }),
    computeVerificationBucket({ status: "SUSPENDED", isActive: false })
  );
});

test("validateVerificationTransition enforces valid transitions, duplicates, and stale expectedStatus", () => {
  // Valid transitions
  assert.equal(validateVerificationTransition("PENDING", "APPROVE", "PENDING").ok, true);
  assert.equal(validateVerificationTransition("PENDING", "REJECT", "PENDING").ok, true);
  assert.equal(validateVerificationTransition("PENDING", "SUSPEND", "PENDING").ok, true);
  assert.equal(validateVerificationTransition("PENDING", "BLOCK", "PENDING").ok, true);
  assert.equal(validateVerificationTransition("ACTIVE", "SUSPEND", "ACTIVE").ok, true);
  assert.equal(validateVerificationTransition("ACTIVE", "BLOCK", "ACTIVE").ok, true);
  assert.equal(validateVerificationTransition("REJECTED", "APPROVE", "REJECTED").ok, true);
  assert.equal(validateVerificationTransition("REJECTED", "MARK_PENDING", "REJECTED").ok, true);
  assert.equal(validateVerificationTransition("REJECTED", "BLOCK", "REJECTED").ok, true);
  assert.equal(validateVerificationTransition("SUSPENDED", "REACTIVATE", "SUSPENDED").ok, true);
  assert.equal(validateVerificationTransition("SUSPENDED", "BLOCK", "SUSPENDED").ok, true);
  assert.equal(validateVerificationTransition("BLOCKED", "REACTIVATE", "BLOCKED").ok, true);

  // Duplicate actions rejected with 409
  const dupApprove = validateVerificationTransition("ACTIVE", "APPROVE");
  assert.equal(dupApprove.ok, false);
  assert.equal(dupApprove.status, 409);
  assert.equal(dupApprove.code, "DUPLICATE_ACTION");

  const dupReject = validateVerificationTransition("REJECTED", "REJECT");
  assert.equal(dupReject.ok, false);
  assert.equal(dupReject.status, 409);
  assert.equal(dupReject.code, "DUPLICATE_ACTION");

  const dupBlock = validateVerificationTransition("BLOCKED", "BLOCK");
  assert.equal(dupBlock.ok, false);
  assert.equal(dupBlock.status, 409);
  assert.equal(dupBlock.code, "DUPLICATE_ACTION");

  // Invalid transitions rejected with 409
  const activeReject = validateVerificationTransition("ACTIVE", "REJECT");
  assert.equal(activeReject.ok, false);
  assert.equal(activeReject.status, 409);
  assert.equal(activeReject.code, "INVALID_TRANSITION");

  const archivedApprove = validateVerificationTransition("ARCHIVED", "APPROVE");
  assert.equal(archivedApprove.ok, false);
  assert.equal(archivedApprove.status, 409);
  assert.equal(archivedApprove.code, "INVALID_TRANSITION");

  const blockedSuspend = validateVerificationTransition("BLOCKED", "SUSPEND");
  assert.equal(blockedSuspend.ok, false);
  assert.equal(blockedSuspend.status, 409);

  // Stale expectedStatus rejected with 409 STALE_STATUS_CONFLICT
  const stale = validateVerificationTransition("SUSPENDED", "APPROVE", "PENDING");
  assert.equal(stale.ok, false);
  assert.equal(stale.status, 409);
  assert.equal(stale.code, "STALE_STATUS_CONFLICT");

  // Unknown action rejected with 422
  const invalid = validateVerificationTransition("PENDING", "DELETE_FOREVER");
  assert.equal(invalid.ok, false);
  assert.equal(invalid.status, 422);
  assert.equal(invalid.code, "VALIDATION_ERROR");
});

test("reviewBusinessVerification rejects concurrent in-flight reviews with 409", async () => {
  const businessId = "11111111-1111-4111-8111-111111111111";
  globalThis.__vvVerifyInFlight = globalThis.__vvVerifyInFlight || new Set();
  globalThis.__vvVerifyInFlight.add(businessId);
  try {
    const res = await reviewBusinessVerification(
      { user: { id: "22222222-2222-4222-8222-222222222222" } },
      businessId,
      { action: "APPROVE", expectedStatus: "PENDING" }
    );
    assert.equal(res.ok, false);
    assert.equal(res.status, 409);
    assert.equal(res.code, "CONCURRENT_REVIEW");
  } finally {
    globalThis.__vvVerifyInFlight.delete(businessId);
  }
});

test("formatVerificationsCsv escapes quotes and neutralizes CSV formula injection", () => {
  const csv = formatVerificationsCsv([
    {
      name: '=SUM(A1:A2) "Test"',
      slug: "sum-test",
      ownerName: "+Admin",
      ownerEmail: "owner@example.com",
      verificationStatus: "BLOCKED",
      city: "Chennai",
      state: "Tamil Nadu",
      businessType: "Grocery",
      planCode: "BASIC",
      branchCount: 3,
      hasGstin: true,
      createdAt: "2026-12-29T10:00:00.000Z",
    },
  ]);

  const lines = csv.split("\n");
  assert.equal(lines.length, 2);
  assert.match(lines[0], /"Business Name"/);
  assert.match(lines[1], /"'=SUM\(A1:A2\) ""Test"""/);
  assert.match(lines[1], /"'\+Admin"/);
  assert.match(lines[1], /"BLOCKED"/);
  assert.match(lines[1], /"Chennai"/);
  assert.match(lines[1], /"2026-12-29"/);
  // Ensure sensitive tax identifier is not dumped into CSV
  assert.doesNotMatch(lines[0], /GSTIN Number|taxIdentifier|Password|Token/i);
});

test("Phase 3 routes and UI enforce Super Admin auth, filters, CSV export, and owner isolation", () => {
  const listRoute = fs.readFileSync(
    path.resolve(process.cwd(), "src/app/api/v1/admin/verifications/route.js"),
    "utf8"
  );
  assert.match(listRoute, /assertSuperAdminSession\(session\)/);
  assert.match(listRoute, /city:/);
  assert.match(listRoute, /businessType:/);
  assert.match(listRoute, /planCode:/);
  assert.match(listRoute, /fromDate:/);
  assert.match(listRoute, /toDate:/);
  assert.match(listRoute, /formatVerificationsCsv/);
  assert.match(listRoute, /Content-Disposition.*business-applications\.csv/);

  const detailRoute = fs.readFileSync(
    path.resolve(process.cwd(), "src/app/api/v1/admin/verifications/[businessId]/route.js"),
    "utf8"
  );
  assert.match(detailRoute, /assertSuperAdminSession\(session\)/);

  const pmSrc = fs.readFileSync(
    path.resolve(process.cwd(), "src/lib/admin/platformManagement.js"),
    "utf8"
  );
  assert.match(pmSrc, /GetOwnerBusinessesForReview\(\$userId: UUID!\)/);
  assert.match(pmSrc, /isCurrent:\s*m\.business\.id === businessId/);

  const uiSrc = fs.readFileSync(
    path.resolve(process.cwd(), "src/components/admin/AdminVerificationsClient.jsx"),
    "utf8"
  );
  assert.match(uiSrc, /key:\s*"BLOCKED"/);
  assert.match(uiSrc, /expectedStatus:\s*detail\?\.business\?\.status/);
  assert.match(uiSrc, /Export CSV/);
  assert.match(uiSrc, /Current Application/);
  assert.match(uiSrc, /Block Business/);
});
