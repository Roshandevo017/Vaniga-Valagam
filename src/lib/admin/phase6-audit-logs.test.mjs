import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import {
  computeAuditIntegrityHash,
  formatAuditLogsCsv,
  parseSafeAuditMetadata,
  sanitizeAuditMetadata,
} from "@/lib/admin/monitoringService";

test("computeAuditIntegrityHash preserves exact historical SHA-256 digest formula", () => {
  const row = {
    id: "11111111-1111-4111-8111-111111111111",
    action: "BUSINESS_APPROVED",
    targetType: "BUSINESS_VERIFICATION",
    targetId: "22222222-2222-4222-8222-222222222222",
    actorUserId: "33333333-3333-4333-8333-333333333333",
    createdAt: "2026-12-29T10:00:00.000Z",
    summary: 'BUSINESS APPROVED for "Demo Mart"',
  };
  const expected = crypto
    .createHash("sha256")
    .update(`${row.id}|${row.action}|${row.targetType}|${row.targetId}|${row.actorUserId}|${row.createdAt}|${row.summary}`)
    .digest("hex")
    .slice(0, 16);

  assert.equal(computeAuditIntegrityHash(row), expected);
});

test("parseSafeAuditMetadata handles invalid JSON and redacts sensitive keys", () => {
  assert.equal(parseSafeAuditMetadata("not-json{"), null);
  assert.equal(parseSafeAuditMetadata(null), null);

  const parsed = parseSafeAuditMetadata(
    JSON.stringify({
      previousStatus: "PENDING",
      newStatus: "ACTIVE",
      apiKey: "super-secret-key",
      nested: { password: "pw", accessToken: "tok", note: "safe" },
    })
  );

  assert.equal(parsed.previousStatus, "PENDING");
  assert.equal(parsed.newStatus, "ACTIVE");
  assert.equal(parsed.apiKey, "[REDACTED]");
  assert.equal(parsed.nested.password, "[REDACTED]");
  assert.equal(parsed.nested.accessToken, "[REDACTED]");
  assert.equal(parsed.nested.note, "safe");

  const arr = sanitizeAuditMetadata([{ secret: "x", ok: 1 }]);
  assert.equal(arr[0].secret, "[REDACTED]");
  assert.equal(arr[0].ok, 1);
});

test("formatAuditLogsCsv escapes quotes and neutralizes formula injection", () => {
  const csv = formatAuditLogsCsv([
    {
      createdAt: "2026-12-29T10:00:00.000Z",
      action: "BUSINESS_REJECTED",
      targetType: "BUSINESS_VERIFICATION",
      businessName: '=HYPERLINK("http://evil")',
      businessId: "22222222-2222-4222-8222-222222222222",
      actor: { email: "admin@example.com" },
      result: "SUCCESS",
      reason: '+cmd|"calc"',
      summary: "Rejected",
      details: { previousStatus: "PENDING", newStatus: "REJECTED", channel: "EMAIL", attemptCount: 2 },
      integrityHash: "abcdef0123456789",
    },
  ]);

  const lines = csv.split("\n");
  assert.equal(lines.length, 2);
  assert.match(lines[1], /"'=HYPERLINK\(""http:\/\/evil""\)"/);
  assert.match(lines[1], /"'\+cmd\|""calc"""/);
  assert.match(lines[1], /"PENDING"/);
  assert.match(lines[1], /"REJECTED"/);
  assert.match(lines[1], /"EMAIL"/);
  assert.doesNotMatch(lines[0], /metadata|password|token/i);
});

test("Phase 6 service, API route, and UI enforce server-side filters, pagination, deep links, and safe rendering", () => {
  const serviceSrc = fs.readFileSync(
    path.resolve(process.cwd(), "src/lib/admin/monitoringService.js"),
    "utf8"
  );
  assert.match(serviceSrc, /targetId:\s*\{\s*eq:\s*\$targetId\s*\}/);
  assert.match(serviceSrc, /actorUserId:\s*\{\s*eq:\s*\$actorUserId\s*\}/);
  assert.match(serviceSrc, /result:\s*\{\s*eq:\s*\$result\s*\}/);
  assert.match(serviceSrc, /limit:\s*\$limit,\s*offset:\s*\$offset/);
  assert.match(serviceSrc, /\/admin\/businesses\/\$\{resolvedBusinessId\}/);
  assert.match(serviceSrc, /\/admin\/users\/\$\{resolvedOwnerId\}/);
  assert.match(serviceSrc, /"GOVERNANCE_NOTIFICATION"/);
  assert.match(serviceSrc, /"GOVERNANCE_NOTIFICATION_RETRY"/);

  const routeSrc = fs.readFileSync(
    path.resolve(process.cwd(), "src/app/api/v1/admin/audit-logs/route.js"),
    "utf8"
  );
  assert.match(routeSrc, /assertSuperAdminSession\(session\)/);
  assert.match(routeSrc, /businessId:/);
  assert.match(routeSrc, /actorUserId:/);
  assert.match(routeSrc, /result:/);
  assert.match(routeSrc, /Cache-Control.*no-store/);
  assert.match(routeSrc, /formatAuditLogsCsv/);

  const uiSrc = fs.readFileSync(
    path.resolve(process.cwd(), "src/components/admin/monitoring/MonitoringClients.jsx"),
    "utf8"
  );
  assert.doesNotMatch(uiSrc, /dangerouslySetInnerHTML/);
  assert.match(uiSrc, /handleServerCsvExport/);
  assert.match(uiSrc, /Open Business/);
  assert.match(uiSrc, /Owner Portfolio/);
  assert.match(uiSrc, /data\?\.hasMore/);
});
