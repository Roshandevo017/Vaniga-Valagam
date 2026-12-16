import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateHaversineKm,
  formatStraightLineDistance,
  getBranchStorageKey,
  isLocationCacheStale,
  isValidCoordinates,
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
