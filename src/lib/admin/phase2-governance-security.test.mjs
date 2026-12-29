import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  assertSuperAdminSession,
  resolveBusinessAuditAction,
} from "@/lib/admin/service";

function collectRouteFiles(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectRouteFiles(full));
    } else if (entry.name === "route.js") {
      results.push(full);
    }
  }
  return results;
}

test("assertSuperAdminSession enforces auth, role, isSuperAdmin, platform:manage, and non-impersonation", () => {
  const validSuperAdmin = {
    authenticated: true,
    impersonation: { active: false },
    user: {
      id: "00000000-0000-4000-8000-000000000001",
      role: "SUPER_ADMIN",
      isSuperAdmin: true,
      permissions: ["*", "platform:manage"],
    },
  };
  assert.deepEqual(assertSuperAdminSession(validSuperAdmin), { ok: true });

  // Unauthenticated
  const unauth = assertSuperAdminSession({ authenticated: false });
  assert.equal(unauth.ok, false);
  assert.equal(unauth.status, 401);

  // Non-admin (Business Owner)
  const owner = assertSuperAdminSession({
    authenticated: true,
    impersonation: { active: false },
    user: {
      id: "00000000-0000-4000-8000-000000000002",
      role: "BUSINESS_OWNER",
      isSuperAdmin: false,
      permissions: ["business:read", "business:write"],
    },
  });
  assert.equal(owner.ok, false);
  assert.equal(owner.status, 403);

  // Impersonated Super Admin session
  const impersonated = assertSuperAdminSession({
    ...validSuperAdmin,
    impersonation: { active: true, businessId: "00000000-0000-4000-8000-000000000009" },
  });
  assert.equal(impersonated.ok, false);
  assert.equal(impersonated.status, 403);

  // Missing platform:manage permission
  const noPerm = assertSuperAdminSession({
    authenticated: true,
    impersonation: { active: false },
    user: {
      id: "00000000-0000-4000-8000-000000000003",
      role: "SUPER_ADMIN",
      isSuperAdmin: true,
      permissions: ["business:read"],
    },
  });
  assert.equal(noPerm.ok, false);
  assert.equal(noPerm.status, 403);

  // Missing isSuperAdmin flag
  const noFlag = assertSuperAdminSession({
    authenticated: true,
    impersonation: { active: false },
    user: {
      id: "00000000-0000-4000-8000-000000000004",
      role: "SUPER_ADMIN",
      isSuperAdmin: false,
      permissions: ["*", "platform:manage"],
    },
  });
  assert.equal(noFlag.ok, false);
  assert.equal(noFlag.status, 403);
});

test("All admin API routes (except impersonation/exit) use assertSuperAdminSession", () => {
  const adminApiRoot = path.resolve(process.cwd(), "src/app/api/v1/admin");
  const routes = collectRouteFiles(adminApiRoot);
  assert.equal(routes.length >= 72, true);

  for (const routeFile of routes) {
    const rel = path.relative(adminApiRoot, routeFile).replace(/\\/g, "/");
    const src = fs.readFileSync(routeFile, "utf8");
    if (rel === "impersonation/exit/route.js") {
      assert.match(src, /session\.impersonation\?\.active/);
    } else {
      assert.match(
        src,
        /assertSuperAdminSession\(/,
        `Admin route ${rel} must enforce assertSuperAdminSession`
      );
    }
  }
});

test("resolveBusinessAuditAction maps all governance transitions accurately", () => {
  assert.equal(resolveBusinessAuditAction("ACTIVE", "ACTIVE"), "BUSINESS_UPDATED");
  assert.equal(resolveBusinessAuditAction("PENDING", "ACTIVE"), "BUSINESS_APPROVED");
  assert.equal(resolveBusinessAuditAction("SUSPENDED", "ACTIVE"), "BUSINESS_REACTIVATED");
  assert.equal(resolveBusinessAuditAction("BLOCKED", "ACTIVE"), "BUSINESS_REACTIVATED");
  assert.equal(resolveBusinessAuditAction("REJECTED", "ACTIVE"), "BUSINESS_REACTIVATED");
  assert.equal(resolveBusinessAuditAction("PENDING", "REJECTED"), "BUSINESS_REJECTED");
  assert.equal(resolveBusinessAuditAction("ACTIVE", "SUSPENDED"), "BUSINESS_SUSPENDED");
  assert.equal(resolveBusinessAuditAction("ACTIVE", "BLOCKED"), "BUSINESS_BLOCKED");
  assert.equal(resolveBusinessAuditAction("ACTIVE", "ARCHIVED"), "BUSINESS_ARCHIVED");
  assert.equal(resolveBusinessAuditAction("REJECTED", "PENDING"), "BUSINESS_MARKED_PENDING");

  // Never mis-map PENDING or REJECTED to BUSINESS_ARCHIVED
  assert.notEqual(resolveBusinessAuditAction("ACTIVE", "PENDING"), "BUSINESS_ARCHIVED");
  assert.notEqual(resolveBusinessAuditAction("ACTIVE", "REJECTED"), "BUSINESS_ARCHIVED");
});

test("Phase 2 audit consistency invariants across register, createBusiness, service, and platformManagement", () => {
  const serviceSrc = fs.readFileSync(
    path.resolve(process.cwd(), "src/lib/admin/service.js"),
    "utf8"
  );
  assert.match(serviceSrc, /resolveBusinessAuditAction\(biz\.status,\s*nextStatus\)/);
  assert.match(serviceSrc, /changedFields/);
  assert.match(serviceSrc, /required:\s*statusChanged/);
  assert.match(serviceSrc, /if\s*\(required\)\s*\{[\s\S]*throw lastErr/);

  const pmSrc = fs.readFileSync(
    path.resolve(process.cwd(), "src/lib/admin/platformManagement.js"),
    "utf8"
  );
  assert.match(pmSrc, /auditAction:\s*"BUSINESS_REACTIVATED"/);
  assert.match(pmSrc, /required:\s*true/);
  assert.match(pmSrc, /changedFields/);

  const registerSrc = fs.readFileSync(
    path.resolve(process.cwd(), "src/lib/auth/register.js"),
    "utf8"
  );
  // Preserves initial activation policy
  assert.match(registerSrc, /isActive:\s*true/);
  // Idempotent BUSINESS_CREATED audit check & insert
  assert.match(registerSrc, /FindBusinessCreatedAudit/);
  assert.match(registerSrc, /action:\s*"BUSINESS_CREATED"/);
  // No circular import from admin/service
  assert.doesNotMatch(registerSrc, /from\s+["']@\/lib\/admin\/service["']/);

  const createBizSrc = fs.readFileSync(
    path.resolve(process.cwd(), "src/lib/business/createBusiness.js"),
    "utf8"
  );
  assert.match(createBizSrc, /status:\s*"PENDING"/);
  assert.match(createBizSrc, /isActive:\s*false/);
  assert.match(createBizSrc, /action:\s*"BUSINESS_CREATED"/);
});
