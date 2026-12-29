import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { USER_ROLES } from "../auth/rbac.js";
import { renderEmailTemplate, EMAIL_TEMPLATE_NAMES } from "../email/templates.js";

function readRepoFile(relPath) {
  return fs.readFileSync(path.resolve(process.cwd(), relPath), "utf8");
}

test("Multi-business schema supports 1 owner -> N businesses -> M branches without new table", () => {
  const schema = readRepoFile("dataconnect/schema/schema.gql");
  assert.match(schema, /type\s+UserProfile\s+@table\(name:\s*"user_profiles"\)/);
  assert.match(schema, /authUid:\s*String!\s+@unique/);
  assert.match(
    schema,
    /type\s+BusinessMembership[\s\S]*?@unique\(fields:\s*\["businessId",\s*"userId"\]\)/
  );
  assert.match(schema, /@index\(fields:\s*\["userId",\s*"isActive"\]\)/);
  assert.match(schema, /type\s+Branch[\s\S]*?@unique\(fields:\s*\["businessId",\s*"code"\]\)/);
});

test("Add New Business backend enforces BUSINESS_OWNER authorization and rejects impersonation", () => {
  const service = readRepoFile("src/lib/business/createBusiness.js");
  const route = readRepoFile("src/app/api/v1/business/create/route.js");

  // Strict BUSINESS_OWNER check
  assert.match(service, /session\.user\.role\s*!==\s*USER_ROLES\.BUSINESS_OWNER/);
  assert.match(service, /session\.impersonation\?\.active/);
  assert.match(route, /canSessionCreateBusiness\(session\)/);

  // Rate limiting & idempotency
  assert.match(route, /checkRateLimit\(`business:create:\$\{session\.user\.id\}:\$\{ip\}`/);
  assert.match(route, /x-idempotency-key/);
  assert.match(service, /BIZ_CREATE_IDEMP:/);
  assert.match(service, /inFlightCreations\.get\(idemConfigKey\)/);

  // Atomic mutation must NOT create a new Auth user or UserProfile
  assert.match(service, /mutation AddBusinessForExistingOwner/);
  assert.match(service, /business_insert\(/);
  assert.match(service, /branch_insert\(/);
  assert.match(service, /role_insert\(/);
  assert.match(service, /businessMembership_insert\(/);
  assert.match(service, /userRole_insert\(/);
  assert.match(service, /businessSubscription_insert\(/);
  assert.doesNotMatch(service, /userProfile_insert\(/);
  assert.doesNotMatch(service, /createUser\(/);

  // Allowlist validation rejects unknown privilege-escalation fields
  assert.match(service, /const unknown = Object\.keys\(body \|\| \{\}\)\.filter/);
  for (const forbidden of ['"userId"', '"ownerId"', '"businessId"', '"role"']) {
    assert.ok(!service.includes(`  ${forbidden},`), `Allowlist must not accept ${forbidden}`);
  }

  // Must invalidate auth context cache & audit log
  assert.match(service, /invalidateAuthContextCache\(profile\.authUid\)/);
  assert.match(service, /action:\s*"BUSINESS_CREATED"/);

  // New additional businesses must enter Super Admin PENDING approval queue
  assert.match(service, /status:\s*"PENDING"/);
  assert.match(service, /isActive:\s*false/);
  assert.match(route, /approvalStatus:\s*result\.business\?\.status \|\| "PENDING"/);
  assert.match(route, /switched:\s*false/);
});

test("Super Admin approval notifies owner and invalidates cached auth context", () => {
  const pm = readRepoFile("src/lib/admin/platformManagement.js");
  assert.match(pm, /mutation UpdateBusinessVerificationStatus/);
  assert.match(pm, /dispatchBusinessGovernanceNotifications/);
  const gn = readRepoFile("src/lib/admin/governanceNotifications.js");
  assert.match(gn, /invalidateAuthContextCache\(owner\.authUid\)/);
  assert.match(gn, /notification_insert/);
  assert.match(gn, /referenceType:\s*"BUSINESS_VERIFICATION"/);
});

test("Business switcher separates approved businesses from pending/rejected applications", () => {
  const workspace = readRepoFile("src/lib/auth/workspace.js");
  const switcher = readRepoFile("src/components/workspace/WorkspaceSwitcher.jsx");
  const menu = readRepoFile("src/components/workspace/WorkspaceSwitcherMenu.jsx");

  assert.match(workspace, /statusReason/);
  assert.match(workspace, /pendingApplications/);
  assert.match(switcher, /pendingApplications/);
  assert.match(menu, /Pending Approval/);
  assert.match(menu, /Rejected/);
  assert.match(menu, /app\.statusReason/);
});

test("Announcement dismissal handles duplicate unique constraint safely and coalesces concurrency", () => {
  const support = readRepoFile("src/lib/admin/support.js");
  const banners = readRepoFile("src/components/dashboard/DashboardAnnouncementBanners.jsx");

  assert.match(support, /announcement_dismissals_announcementId_userId_businessId_uidx/);
  assert.match(support, /inFlightDismissals\.get\(key\)/);
  assert.match(support, /isAnnouncementDismissalUniqueConflict\(err\)/);
  assert.match(support, /throw err;/);
  assert.match(support, /alreadyDismissed:\s*true/);
  assert.match(banners, /sentDismissKeys/);
});

test("Forgot password enforces email-only recovery and rejects unsupported phone option", () => {
  const forgot = readRepoFile("src/app/api/v1/auth/forgot-password/route.js");
  const forgotPage = readRepoFile("src/app/forgot-password/page.jsx");

  assert.match(forgot, /auth:forgot:\$\{ip\}/);
  assert.match(forgot, /auth:forgot:acct:\$\{targetEmail\}/);
  assert.match(forgot, /Phone OTP password reset is not enabled/);
  assert.doesNotMatch(forgot, /findUserProfileByPhone/);
  assert.match(forgotPage, /type="email"/);
  assert.match(forgotPage, /Registered Email Address/);
  assert.doesNotMatch(forgotPage, /authentication\.emailOrPhone/);
});

test("Business switching revokes previous JTI, rate-limits, and enriches business metadata", () => {
  const workspace = readRepoFile("src/lib/auth/workspace.js");
  const switchRoute = readRepoFile("src/app/api/v1/workspace/switch/route.js");
  const store = readRepoFile("src/lib/auth/store.js");

  assert.match(switchRoute, /checkRateLimit\(`workspace:switch:\$\{session\.user\.id\}:\$\{ip\}`/);
  assert.match(workspace, /invalidateAuthContextCache\(profile\.authUid\)/);

  // Previous session JTI revocation in all switch paths
  const revokeCalls = workspace.match(/revokeSessionId\(session\.jti/g) || [];
  assert.ok(revokeCalls.length >= 3, "All workspace switch branches must revoke prior session JTI");

  // Business category & logo fetched in workspace and auth store
  assert.match(workspace, /businessType/);
  assert.match(workspace, /logoUrl/);
  assert.match(store, /businessType/);
  assert.match(store, /logoUrl/);
});

test("Add New Business UI is gated strictly to non-impersonating BUSINESS_OWNER", () => {
  const page = readRepoFile("src/app/dashboard/business/new/page.jsx");
  const switcher = readRepoFile("src/components/workspace/WorkspaceSwitcher.jsx");
  const menu = readRepoFile("src/components/workspace/WorkspaceSwitcherMenu.jsx");
  const shell = readRepoFile("src/components/auth/ProtectedShell.jsx");

  assert.match(page, /session\.user\?\.role\s*!==\s*USER_ROLES\.BUSINESS_OWNER/);
  assert.match(page, /session\.impersonation\?\.active/);

  // Switcher visible even when owner has only 1 business
  assert.match(switcher, /const isOwner = session\.user\?\.role === USER_ROLES\.BUSINESS_OWNER/);
  assert.match(switcher, /canCreateBusiness/);
  assert.match(switcher, /\/dashboard\/business\/new/);

  // Menu shows category and Add New Business button
  assert.match(menu, /biz\.businessType/);
  assert.match(menu, /Add New Business/);

  // ProtectedShell shows business logo with initials fallback and keys content by business+branch
  assert.match(shell, /session\.business\?\.logoUrl/);
  assert.match(shell, /\$\{session\.business\.id\}:\$\{session\.branchScope === "ALL"/);
});

test("Branch switching and cross-business isolation remain enforced", () => {
  const session = readRepoFile("src/lib/auth/session.js");
  const branchSwitch = readRepoFile("src/app/api/v1/auth/switch-branch/route.js");

  assert.match(session, /You do not have access to the requested branch\./);
  assert.match(session, /if \(session\?\.branchScope !== "ALL" && session\?\.activeBranch\?\.id\)/);
  assert.match(branchSwitch, /Only Business Owners and Business Admins can view all branches\./);
  assert.match(branchSwitch, /revokeSessionId\(session\.jti/);
  assert.equal(USER_ROLES.BUSINESS_OWNER, "BUSINESS_OWNER");
});

test("Password reset enforces rate limiting, session revocation, and non-enumerating responses", () => {
  const forgot = readRepoFile("src/app/api/v1/auth/forgot-password/route.js");
  const reset = readRepoFile("src/app/api/v1/auth/reset-password/route.js");
  const forgotPage = readRepoFile("src/app/forgot-password/page.jsx");

  assert.match(forgot, /auth:forgot:\$\{ip\}/);
  assert.match(forgot, /auth:forgot:acct:\$\{targetEmail\}/);
  assert.match(forgot, /sendFirebasePasswordReset/);

  assert.match(reset, /confirmFirebasePasswordReset/);
  assert.match(reset, /revokeRefreshTokens/);
  assert.match(reset, /revokeAllUserSessions/);
  assert.match(reset, /password_reset_success/);

  // No legacy dev token preview leak, includes lost-email recovery link
  assert.doesNotMatch(forgotPage, /devPreviewResetToken/);
  assert.match(forgotPage, /\/contact\?topic=account-recovery/);
});

test("Password reset success email template exists, escapes HTML, and notes session sign-out", () => {
  assert.ok(EMAIL_TEMPLATE_NAMES.includes("password_reset_success"));
  const rendered = renderEmailTemplate("password_reset_success", {
    ownerName: "Arun <script>alert(1)</script>",
    resetAt: "2026-12-29T06:00:00.000Z",
  });
  assert.equal(rendered.category, "security");
  assert.ok(rendered.subject.includes("Password Was Changed"));
  assert.ok(rendered.html.includes("&lt;script&gt;"));
  assert.ok(!rendered.html.includes("<script>"));
  assert.ok(rendered.text.includes("signed out"));
});
