import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  buildOwnerBusinessPortfolio,
  getOwnerBusinessPortfolio,
} from "@/lib/admin/ownerPortfolio";

const OWNER_USER = {
  id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  authUid: "firebase-secret-uid",
  fullName: "Ravi Kumar",
  email: "ravi@example.com",
  phone: "9876543210",
  isActive: true,
  isSuperAdmin: false,
  createdAt: "2026-01-01T00:00:00.000Z",
  lastLoginAt: "2026-12-20T10:00:00.000Z",
};

test("buildOwnerBusinessPortfolio handles owner with multiple businesses, maps branches/subscriptions/GST/audits, and strips authUid", () => {
  const b1 = {
    id: "11111111-1111-4111-8111-111111111111",
    name: "Alpha Mart",
    slug: "alpha-mart",
    businessType: "Grocery",
    city: "Chennai",
    state: "Tamil Nadu",
    status: "ACTIVE",
    isActive: true,
    taxIdentifier: "33ABCDE1234F1Z5",
    gstRegistrationType: "REGULAR",
    createdAt: "2026-05-01T00:00:00.000Z",
  };
  const b2 = {
    id: "22222222-2222-4222-8222-222222222222",
    name: "Beta Pharmacy",
    slug: "beta-pharmacy",
    businessType: "Pharmacy",
    city: "Madurai",
    state: "Tamil Nadu",
    status: "PENDING",
    isActive: false,
    createdAt: "2026-06-01T00:00:00.000Z",
  };
  const b3EmployeeOnly = {
    id: "33333333-3333-4333-8333-333333333333",
    name: "Gamma Store",
    slug: "gamma-store",
    businessType: "Electronics",
    city: "Coimbatore",
    status: "ACTIVE",
    isActive: true,
    createdAt: "2026-07-01T00:00:00.000Z",
  };

  const memberships = [
    { id: "m1", businessId: b1.id, business: b1 },
    { id: "m2", businessId: b2.id, business: b2 },
    { id: "m3", businessId: b3EmployeeOnly.id, business: b3EmployeeOnly },
  ];
  const userRoles = [
    { membershipId: "m1", role: { code: "BUSINESS_OWNER" } },
    { membershipId: "m2", role: { code: "BUSINESS_OWNER" } },
    { membershipId: "m3", role: { code: "EMPLOYEE" } }, // must be excluded!
  ];

  const branchesByBusiness = new Map([
    [
      b1.id,
      [
        { id: "br1", isActive: true },
        { id: "br2", isActive: true },
        { id: "br3", isActive: false },
      ],
    ],
    [b2.id, [{ id: "br4", isActive: true }]],
  ]);

  const subscriptionsByBusiness = new Map([
    [
      b1.id,
      [
        { id: "s-old", planCode: "FREE", status: "EXPIRED", createdAt: "2026-01-01T00:00:00.000Z" },
        { id: "s-new", planCode: "PREMIUM", billingCycle: "ANNUAL", status: "ACTIVE", endsAt: "2027-01-01T00:00:00.000Z", createdAt: "2026-06-01T00:00:00.000Z" },
      ],
    ],
  ]);

  const gstByBusiness = new Map([
    [
      b1.id,
      [
        { id: "g1", gstin: "33ABCDE1234F1Z5", legalName: "Alpha Mart Pvt Ltd", state: "Tamil Nadu", registrationType: "REGULAR", isActive: true },
      ],
    ],
  ]);

  const auditsByBusiness = new Map([
    [
      b1.id,
      [
        { id: "a1", action: "BUSINESS_APPROVED", summary: "Approved Alpha Mart", reason: "Verified", result: "SUCCESS", createdAt: "2026-05-02T00:00:00.000Z" },
      ],
    ],
  ]);

  const portfolio = buildOwnerBusinessPortfolio({
    user: OWNER_USER,
    memberships,
    userRoles,
    branchesByBusiness,
    subscriptionsByBusiness,
    gstByBusiness,
    auditsByBusiness,
  });

  // Never expose authUid
  assert.equal("authUid" in portfolio.owner, false);
  // Employee-only business excluded
  assert.equal(portfolio.summary.totalBusinesses, 2);
  assert.equal(portfolio.summary.approved, 1);
  assert.equal(portfolio.summary.pending, 1);
  assert.equal(portfolio.summary.totalBranches, 4);
  assert.equal(portfolio.summary.activeBranches, 3);
  assert.equal(portfolio.summary.inactiveBranches, 1);

  const alpha = portfolio.businesses.find((b) => b.id === b1.id);
  assert.equal(alpha.subscription.planCode, "PREMIUM");
  assert.equal(alpha.subscription.status, "ACTIVE");
  assert.equal(alpha.gst.status, "ACTIVE");
  assert.equal(alpha.branches.active, 2);
  assert.equal(alpha.branches.inactive, 1);
  assert.equal(alpha.recentAudits.length, 1);

  const beta = portfolio.businesses.find((b) => b.id === b2.id);
  assert.equal(beta.subscription, null);
  assert.equal(beta.gst.status, "NOT_REGISTERED");

  // Status filter
  const pendingOnly = buildOwnerBusinessPortfolio({
    user: OWNER_USER,
    memberships,
    userRoles,
    status: "PENDING",
  });
  assert.equal(pendingOnly.total, 1);
  assert.equal(pendingOnly.businesses[0].id, b2.id);

  // Search filter
  const searchMadurai = buildOwnerBusinessPortfolio({
    user: OWNER_USER,
    memberships,
    userRoles,
    search: "madurai",
  });
  assert.equal(searchMadurai.total, 1);
  assert.equal(searchMadurai.businesses[0].id, b2.id);

  // Pagination
  const paged = buildOwnerBusinessPortfolio({
    user: OWNER_USER,
    memberships,
    userRoles,
    page: 2,
    pageSize: 1,
  });
  assert.equal(paged.total, 2);
  assert.equal(paged.businesses.length, 1);
  assert.equal(paged.page, 2);
});

test("buildOwnerBusinessPortfolio handles owner with one business and zero owned businesses", () => {
  const singleBiz = { id: "44444444-4444-4444-8444-444444444444", name: "Solo Shop", slug: "solo", status: "BLOCKED", isActive: false };
  const one = buildOwnerBusinessPortfolio({
    user: OWNER_USER,
    memberships: [{ id: "ms1", business: singleBiz }],
    userRoles: [{ membershipId: "ms1", role: { code: "BUSINESS_OWNER" } }],
  });
  assert.equal(one.summary.totalBusinesses, 1);
  assert.equal(one.summary.blocked, 1);

  // Customer-only / employee-only -> zero owned businesses
  const zero = buildOwnerBusinessPortfolio({
    user: OWNER_USER,
    memberships: [{ id: "ms2", business: singleBiz }],
    userRoles: [{ membershipId: "ms2", role: { code: "CASHIER" } }],
  });
  assert.equal(zero.summary.totalBusinesses, 0);
  assert.equal(zero.businesses.length, 0);
});

test("getOwnerBusinessPortfolio rejects invalid userId with 422", async () => {
  const res = await getOwnerBusinessPortfolio("not-a-valid-uuid");
  assert.equal(res.ok, false);
  assert.equal(res.status, 422);
  assert.equal(res.code, "VALIDATION_ERROR");
});

test("Phase 4 API route, /admin/users OWNERS tab, and portfolio UI wiring enforce Super Admin auth", () => {
  const apiSrc = fs.readFileSync(
    path.resolve(process.cwd(), "src/app/api/v1/admin/users/[userId]/businesses/route.js"),
    "utf8"
  );
  assert.match(apiSrc, /assertSuperAdminSession\(session\)/);
  assert.match(apiSrc, /getOwnerBusinessPortfolio/);

  const pageSrc = fs.readFileSync(
    path.resolve(process.cwd(), "src/app/admin/users/[userId]/page.jsx"),
    "utf8"
  );
  assert.match(pageSrc, /canAccessPath\("\/admin"/);
  assert.match(pageSrc, /AdminOwnerPortfolioClient/);

  const usersUiSrc = fs.readFileSync(
    path.resolve(process.cwd(), "src/components/admin/AdminUsersClient.jsx"),
    "utf8"
  );
  assert.match(usersUiSrc, /key:\s*"OWNERS"/);
  assert.match(usersUiSrc, /href=\{`\/admin\/users\/\$\{u\.id\}`\}/);

  const verifyUiSrc = fs.readFileSync(
    path.resolve(process.cwd(), "src/components/admin/AdminVerificationsClient.jsx"),
    "utf8"
  );
  assert.match(verifyUiSrc, /Full Owner Portfolio/);
});
