import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateHaversineKm,
  formatStraightLineDistance,
  getBranchManualKey,
  getBranchStorageKey,
  isLocationCacheStale,
  isValidCoordinates,
  resolveAutoBranchSelection,
  revalidateCartForBranch,
  sortBranchesWithDistance,
} from "./location.js";

test("isValidCoordinates rejects null, NaN, out-of-range, and (0,0)", () => {
  assert.equal(isValidCoordinates(null, 77), false);
  assert.equal(isValidCoordinates(10, undefined), false);
  assert.equal(isValidCoordinates(95, 77), false);
  assert.equal(isValidCoordinates(10, 185), false);
  assert.equal(isValidCoordinates(0, 0), false);
  assert.equal(isValidCoordinates(9.9252, 78.1198), true); // Madurai
});

test("calculateHaversineKm computes accurate straight-line distance", () => {
  // Madurai (9.9252, 78.1198) to Dindigul (10.3624, 77.9695) ~ 51.3 km
  const km = calculateHaversineKm(9.9252, 78.1198, 10.3624, 77.9695);
  assert.ok(km > 48 && km < 55, `Expected ~51 km, got ${km}`);
  assert.equal(calculateHaversineKm(95, 78, 10, 77), null);
});

test("sortBranchesWithDistance marks nearest branch and preserves Main Branch", () => {
  const branches = [
    { id: "b1", name: "Theni", coordinates: { lat: 10.0104, lng: 77.4768 } },
    { id: "b2", name: "Madurai", coordinates: { lat: 9.9252, lng: 78.1198 } },
    { id: "b3", name: "Dindigul", coordinates: null },
  ];
  const { branches: sorted, nearestBranchId } = sortBranchesWithDistance(
    branches,
    { lat: 9.93, lng: 78.12 },
    "b1"
  );
  assert.equal(nearestBranchId, "b2");
  assert.equal(sorted[0].id, "b2");
  assert.equal(sorted[0].isNearest, true);
  assert.equal(sorted[1].id, "b1");
  assert.equal(sorted[1].isMainBranch, true);
  assert.equal(sorted[2].id, "b3");
  assert.equal(sorted[2].distanceKm, null);
});

test("getBranchStorageKey scopes remembered branch to business slug", () => {
  assert.equal(getBranchStorageKey("abc-mobiles"), "vv-branch:abc-mobiles");
  assert.equal(getBranchStorageKey("xyz-mobiles"), "vv-branch:xyz-mobiles");
  assert.notEqual(getBranchStorageKey("abc-mobiles"), getBranchStorageKey("xyz-mobiles"));
});

test("formatStraightLineDistance clearly indicates straight-line distance", () => {
  assert.match(formatStraightLineDistance(0.45), /straight-line/);
  assert.match(formatStraightLineDistance(3.2), /3\.2 km straight-line/);
});

test("isLocationCacheStale expires cached GPS coordinates after TTL", () => {
  const now = 1_700_000_000_000;
  assert.equal(isLocationCacheStale({ timestamp: now - 60_000 }, 600_000, now), false);
  assert.equal(isLocationCacheStale({ timestamp: now - 700_000 }, 600_000, now), true);
  assert.equal(isLocationCacheStale(null, 600_000, now), true);
});

test("resolveAutoBranchSelection selects nearest active branch from GPS when no manual branch is set", () => {
  const branches = [
    { id: "b-theni", code: "THN", name: "Theni", coordinates: { lat: 10.0104, lng: 77.4768 }, isMainBranch: true },
    { id: "b-madurai", code: "MDU", name: "Madurai", coordinates: { lat: 9.9252, lng: 78.1198 }, isMainBranch: false },
  ];
  const res = resolveAutoBranchSelection({
    activeBranches: branches,
    userCoords: { lat: 9.93, lng: 78.12 },
    mainBranchId: "b-theni",
  });
  assert.equal(res.branchId, "b-madurai");
  assert.equal(res.reason, "nearest_gps");
  assert.equal(res.isManual, false);
});

test("resolveAutoBranchSelection never overwrites a manually selected branch with GPS", () => {
  const branches = [
    { id: "b-theni", code: "THN", name: "Theni", coordinates: { lat: 10.0104, lng: 77.4768 }, isMainBranch: true },
    { id: "b-madurai", code: "MDU", name: "Madurai", coordinates: { lat: 9.9252, lng: 78.1198 }, isMainBranch: false },
  ];
  const res = resolveAutoBranchSelection({
    activeBranches: branches,
    rememberedBranchId: "b-theni",
    isManualSelection: true,
    userCoords: { lat: 9.93, lng: 78.12 },
    mainBranchId: "b-theni",
  });
  assert.equal(res.branchId, "b-theni");
  assert.equal(res.reason, "manual_selection");
  assert.equal(res.isManual, true);
});

test("resolveAutoBranchSelection recalculates nearest branch when user location changes", () => {
  const branches = [
    { id: "b-theni", code: "THN", name: "Theni", coordinates: { lat: 10.0104, lng: 77.4768 }, isMainBranch: true },
    { id: "b-madurai", code: "MDU", name: "Madurai", coordinates: { lat: 9.9252, lng: 78.1198 }, isMainBranch: false },
  ];
  const nearMadurai = resolveAutoBranchSelection({
    activeBranches: branches,
    rememberedBranchId: "b-theni",
    isManualSelection: false,
    userCoords: { lat: 9.926, lng: 78.12 },
    mainBranchId: "b-theni",
  });
  assert.equal(nearMadurai.branchId, "b-madurai");

  const nearTheni = resolveAutoBranchSelection({
    activeBranches: branches,
    rememberedBranchId: "b-madurai",
    isManualSelection: false,
    userCoords: { lat: 10.01, lng: 77.48 },
    mainBranchId: "b-theni",
  });
  assert.equal(nearTheni.branchId, "b-theni");
});

test("resolveAutoBranchSelection falls back to main branch when GPS is unavailable and scopes manual key", () => {
  const branches = [
    { id: "b1", code: "B1", name: "Branch 1", coordinates: null, isMainBranch: false },
    { id: "b2", code: "B2", name: "Main Branch", coordinates: null, isMainBranch: true },
  ];
  const res = resolveAutoBranchSelection({
    activeBranches: branches,
    userCoords: null,
    mainBranchId: "b2",
  });
  assert.equal(res.branchId, "b2");
  assert.equal(res.reason, "fallback_main");
  assert.notEqual(getBranchManualKey("store-a"), getBranchManualKey("store-b"));
});

test("resolveAutoBranchSelection overrides manual selection when explicitRefresh is true", () => {
  const branches = [
    { id: "b-theni", code: "THN", name: "Theni", coordinates: { lat: 10.0104, lng: 77.4768 }, isMainBranch: true, isActive: true },
    { id: "b-madurai", code: "MDU", name: "Madurai", coordinates: { lat: 9.9252, lng: 78.1198 }, isMainBranch: false, isActive: true },
  ];
  const res = resolveAutoBranchSelection({
    activeBranches: branches,
    rememberedBranchId: "b-theni",
    isManualSelection: true,
    explicitRefresh: true,
    userCoords: { lat: 9.926, lng: 78.12 },
    mainBranchId: "b-theni",
  });
  assert.equal(res.branchId, "b-madurai");
  assert.equal(res.reason, "explicit_location_refresh");
  assert.equal(res.isManual, false);
});

test("sortBranchesWithDistance and resolveAutoBranchSelection exclude inactive branches", () => {
  const branches = [
    { id: "b-closed", code: "CLS", name: "Closed Nearest", coordinates: { lat: 9.9255, lng: 78.12 }, isMainBranch: false, isActive: false },
    { id: "b-open", code: "OPN", name: "Open Farther", coordinates: { lat: 10.0104, lng: 77.4768 }, isMainBranch: true, isActive: true },
  ];
  const sorted = sortBranchesWithDistance(branches, { lat: 9.9252, lng: 78.1198 });
  assert.equal(sorted.branches.length, 1);
  assert.equal(sorted.branches[0].id, "b-open");

  const res = resolveAutoBranchSelection({
    activeBranches: branches,
    userCoords: { lat: 9.9252, lng: 78.1198 },
    mainBranchId: "b-open",
  });
  assert.equal(res.branchId, "b-open");
});

test("revalidateCartForBranch updates stock, prices, and marks invalid items after branch switch", () => {
  const cartItems = [
    { productId: "p1", name: "Phone A", quantity: 2, sellingPrice: 10000 },
    { productId: "p2", name: "Charger B", quantity: 3, sellingPrice: 500 },
    { productId: "p3", name: "Case C", quantity: 1, sellingPrice: 300 },
  ];
  const branchProducts = [
    { id: "p1", sellingPrice: 9500, availableStock: 5, inStock: true, availabilityMode: "IN_STOCK", maxOrderQuantity: 4 },
    { id: "p2", sellingPrice: 500, availableStock: 1, inStock: true, availabilityMode: "IN_STOCK", maxOrderQuantity: 1 },
  ];
  const revalidated = revalidateCartForBranch(cartItems, branchProducts);
  assert.equal(revalidated.items.length, 3);
  assert.equal(revalidated.blocked, true);
  assert.equal(revalidated.invalidCount, 2);
  assert.equal(revalidated.items[0].invalid, false);
  assert.equal(revalidated.items[0].sellingPrice, 9500);
  assert.equal(revalidated.items[1].invalid, true);
  assert.equal(revalidated.items[1].availableStock, 1);
  assert.equal(revalidated.items[2].invalid, true);
  assert.equal(revalidated.items[2].inStock, false);
  assert.equal(revalidated.subtotal, 9500 * 2 + 500 * 3 + 300 * 1);
});
