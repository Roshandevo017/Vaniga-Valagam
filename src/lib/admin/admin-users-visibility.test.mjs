import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { buildPlatformUserRows } from "@/lib/admin/service";

test("buildPlatformUserRows preserves 140+ users including recently registered owners and strips authUid", () => {
  const users = [];
  const businesses = [];
  const memberships = [];
  const userRoles = [];

  for (let i = 1; i <= 140; i += 1) {
    const uid = `user-${i}`;
    const bid = `biz-${i}`;
    const mid = `mem-${i}`;
    const createdAt = new Date(Date.UTC(2026, 0, 1) + i * 86_400_000).toISOString();
    users.push({
      id: uid,
      authUid: `firebase-secret-${i}`,
      fullName: `Owner ${i}`,
      email: `owner${i}@example.com`,
      phone: `9000000${String(i).padStart(3, "0")}`,
      isSuperAdmin: false,
      isActive: true,
      createdAt,
      lastLoginAt: createdAt,
    });
    businesses.push({
      id: bid,
      name: `Shop ${i}`,
      slug: `shop-${i}`,
      businessType: "Grocery",
      status: i === 140 ? "PENDING" : "ACTIVE",
      isActive: i !== 140,
      createdAt,
    });
    memberships.push({ id: mid, userId: uid, businessId: bid, business: businesses[i - 1] });
    userRoles.push({ membershipId: mid, userId: uid, businessId: bid, role: { code: "BUSINESS_OWNER" } });
  }

  const res = buildPlatformUserRows({
    users,
    businesses,
    memberships,
    userRoles,
    accountType: "OWNERS",
    page: 1,
    pageSize: 20,
  });

  assert.equal(res.summary.totalUsers, 140);
  assert.equal(res.summary.ownerCount, 140);
  assert.equal(res.total, 140);
  assert.equal(res.pagedUsers[0].id, "user-140"); // newest owner appears first!
  assert.equal(res.pagedUsers[0].ownedBusinessCount, 1);
  assert.equal(res.pagedUsers[0].ownedBusinesses[0].status, "PENDING");
  assert.equal("authUid" in res.pagedUsers[0], false); // never leak authUid!

  // Check pagination does not omit records across all 7 pages
  const seen = new Set();
  for (let p = 1; p <= 7; p += 1) {
    const pageRes = buildPlatformUserRows({
      users,
      businesses,
      memberships,
      userRoles,
      accountType: "OWNERS",
      page: p,
      pageSize: 20,
    });
    for (const u of pageRes.pagedUsers) seen.add(u.id);
  }
  assert.equal(seen.size, 140);
});

test("buildPlatformUserRows accurately classifies multi-business owners vs customers vs employees", () => {
  const bActive = {
    id: "b-active",
    name: "Alpha Mart",
    slug: "alpha-mart",
    businessType: "Supermarket",
    status: "ACTIVE",
    isActive: true,
    createdAt: "2026-10-01T00:00:00.000Z",
  };
  const bPending = {
    id: "b-pending",
    name: "Beta Pharmacy",
    slug: "beta-pharmacy",
    businessType: "Pharmacy",
    status: "PENDING",
    isActive: false,
    createdAt: "2026-12-28T00:00:00.000Z",
  };

  const users = [
    { id: "u-owner", authUid: "fb-1", fullName: "Roshan Owner", email: "roshan@example.com", phone: "9876543210", isActive: true, createdAt: "2026-12-29T07:00:00.000Z", lastLoginAt: "2026-12-29T07:10:00.000Z" },
    { id: "u-emp", authUid: "fb-2", fullName: "Cashier One", email: "cashier@example.com", phone: "9876543211", isActive: true, createdAt: "2026-12-20T00:00:00.000Z" },
    { id: "u-cust", authUid: "fb-3", fullName: "Shopper One", email: "shopper@example.com", phone: "9876543212", isActive: true, createdAt: "2026-12-21T00:00:00.000Z" },
  ];
  const memberships = [
    { id: "m1", userId: "u-owner", businessId: bActive.id, business: bActive },
    { id: "m2", userId: "u-owner", businessId: bPending.id, business: bPending },
    { id: "m3", userId: "u-emp", businessId: bActive.id, business: bActive },
  ];
  const userRoles = [
    { membershipId: "m1", role: { code: "BUSINESS_OWNER" } },
    { membershipId: "m2", role: { code: "BUSINESS_OWNER" } },
    { membershipId: "m3", role: { code: "CASHIER" } },
  ];
  const customerRecords = [
    { id: "c1", authUserId: "u-cust", businessId: bActive.id, business: bActive, phone: "9876543212", totalOrders: 3, totalSpent: 1500 },
  ];
  const subscriptions = [
    { id: "s1", businessId: bActive.id, planCode: "PREMIUM", status: "ACTIVE", createdAt: "2026-11-01T00:00:00.000Z" },
  ];
  const branches = [
    { id: "br1", businessId: bActive.id, isActive: true },
    { id: "br2", businessId: bActive.id, isActive: false },
  ];

  const ownersOnly = buildPlatformUserRows({
    users,
    businesses: [bActive, bPending],
    memberships,
    userRoles,
    customerRecords,
    subscriptions,
    branches,
    accountType: "OWNERS",
  });

  assert.equal(ownersOnly.summary.ownerCount, 1);
  assert.equal(ownersOnly.total, 1);
  const owner = ownersOnly.pagedUsers[0];
  assert.equal(owner.id, "u-owner");
  assert.equal(owner.isOwner, true);
  assert.equal(owner.ownedBusinessCount, 2);
  assert.equal(owner.primaryRole, "BUSINESS_OWNER");
  const alpha = owner.ownedBusinesses.find((b) => b.businessId === "b-active");
  assert.equal(alpha.planCode, "PREMIUM");
  assert.equal(alpha.branchCount, 2);
  assert.equal(alpha.verificationStatus, "APPROVED");

  // Search by business name
  const byBizName = buildPlatformUserRows({
    users,
    businesses: [bActive, bPending],
    memberships,
    userRoles,
    customerRecords,
    search: "beta pharmacy",
  });
  assert.equal(byBizName.total, 1);
  assert.equal(byBizName.pagedUsers[0].id, "u-owner");

  // Filter by businessStatus: PENDING
  const pendingBizOwners = buildPlatformUserRows({
    users,
    businesses: [bActive, bPending],
    memberships,
    userRoles,
    customerRecords,
    businessStatus: "PENDING",
  });
  assert.equal(pendingBizOwners.total, 1);
  assert.equal(pendingBizOwners.pagedUsers[0].id, "u-owner");

  // Date range filter
  const dateFiltered = buildPlatformUserRows({
    users,
    businesses: [bActive, bPending],
    memberships,
    userRoles,
    customerRecords,
    fromDate: "2026-12-25",
  });
  assert.equal(dateFiltered.total, 1);
  assert.equal(dateFiltered.pagedUsers[0].id, "u-owner");
});

test("service.js and /api/v1/admin/users avoid Data Connect 100-row cap and enforce Super Admin auth", () => {
  const serviceSrc = fs.readFileSync(
    path.resolve(process.cwd(), "src/lib/admin/service.js"),
    "utf8"
  );
  assert.match(serviceSrc, /fetchAllCollectionPages/);
  assert.match(serviceSrc, /userProfiles\(limit:\s*\$limit,\s*offset:\s*\$offset/);
  assert.match(serviceSrc, /businessMemberships\(limit:\s*\$limit,\s*offset:\s*\$offset/);
  assert.match(serviceSrc, /userRoles\(limit:\s*\$limit,\s*offset:\s*\$offset\)/);
  assert.match(serviceSrc, /businesses\(limit:\s*500,\s*orderBy:\s*\[\{\s*createdAt:\s*DESC\s*\}\]\)/);

  const routeSrc = fs.readFileSync(
    path.resolve(process.cwd(), "src/app/api/v1/admin/users/route.js"),
    "utf8"
  );
  assert.match(routeSrc, /assertSuperAdminSession\(session\)/);
  assert.match(routeSrc, /businessStatus:/);
  assert.match(routeSrc, /fromDate:/);
  assert.match(routeSrc, /sortBy:/);
});
