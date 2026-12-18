import test from "node:test";
import assert from "node:assert/strict";
import {
  MAX_COMPARE_ITEMS,
  buildCompareRows,
  getCompareStorageKey,
  sanitizeCompareIds,
  toggleCompareProductId,
} from "./compare.js";

test("getCompareStorageKey scopes compare state to businessSlug", () => {
  assert.notEqual(getCompareStorageKey("mobile-hub"), getCompareStorageKey("fashion-villa"));
  assert.equal(getCompareStorageKey("Mobile Hub!"), "vv-compare:mobilehub");
});

test("toggleCompareProductId prevents duplicates, removes existing, and enforces max count", () => {
  let state = { ids: [] };
  for (let i = 1; i <= MAX_COMPARE_ITEMS; i += 1) {
    state = toggleCompareProductId(state.ids, `p${i}`);
    assert.equal(state.action, "added");
  }
  assert.equal(state.ids.length, MAX_COMPARE_ITEMS);

  const overLimit = toggleCompareProductId(state.ids, "p99");
  assert.equal(overLimit.action, "limit_reached");
  assert.equal(overLimit.ids.length, MAX_COMPARE_ITEMS);

  const removed = toggleCompareProductId(state.ids, "p2");
  assert.equal(removed.action, "removed");
  assert.deepEqual(removed.ids, ["p1", "p3", "p4"]);
});

test("sanitizeCompareIds filters out products from unrelated businesses", () => {
  const validForBusiness = new Set(["p1", "p3"]);
  assert.deepEqual(sanitizeCompareIds(["p1", "p1", "other-biz-p2", "p3"], validForBusiness), ["p1", "p3"]);
});

test("buildCompareRows highlights differences and shows 'Not specified' for missing specs", () => {
  const rows = buildCompareRows([
    {
      id: "p1",
      brandName: "Volt",
      categoryName: "Phones",
      inStock: true,
      availableStock: 4,
      specifications: { RAM: "8 GB", Storage: "128 GB" },
    },
    {
      id: "p2",
      brandName: "Volt",
      categoryName: "Phones",
      inStock: false,
      availableStock: 0,
      specifications: { RAM: "12 GB" },
    },
  ]);

  const brandRow = rows.find((r) => r.key === "brand");
  const ramRow = rows.find((r) => r.key === "spec:RAM");
  const storageRow = rows.find((r) => r.key === "spec:Storage");
  const warrantyRow = rows.find((r) => r.key === "warranty");

  assert.equal(brandRow.hasDifference, false);
  assert.equal(ramRow.hasDifference, true);
  assert.deepEqual(storageRow.values, ["128 GB", "Not specified"]);
  assert.deepEqual(warrantyRow.values, ["Not specified", "Not specified"]);
});
