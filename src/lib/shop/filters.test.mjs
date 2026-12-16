import test from "node:test";
import assert from "node:assert/strict";
import {
  computeFilterFacets,
  EMPTY_FILTER_STATE,
  filterProducts,
  getProductDiscountPercent,
  parseFiltersFromSearchParams,
  serializeFiltersToSearchParams,
  sortProducts,
} from "./filters.js";

const SAMPLE_PRODUCTS = [
  {
    id: "p1",
    name: "Galaxy S24",
    brand: "Samsung",
    categoryId: "cat-mob",
    sellingPrice: 74999,
    baseSellingPrice: 79999,
    inStock: true,
    attributes: { ram: "8GB", storage: "256GB", network: "5G", displayType: "AMOLED" },
    variants: [
      { id: "v1", color: "Black", ram: "8GB", storage: "256GB" },
      { id: "v2", color: "Violet", ram: "12GB", storage: "512GB" },
    ],
  },
  {
    id: "p2",
    name: "iPhone 15",
    brand: "Apple",
    categoryId: "cat-mob",
    sellingPrice: 69900,
    baseSellingPrice: 69900,
    inStock: false,
    attributes: { ram: "6GB", storage: "128GB", network: "5G", displayType: "OLED" },
    variants: [{ id: "v3", color: "Blue", ram: "6GB", storage: "128GB" }],
  },
  {
    id: "p3",
    name: "ThinkPad X1",
    brand: "Lenovo",
    categoryId: "cat-lap",
    sellingPrice: 125000,
    baseSellingPrice: 125000,
    inStock: true,
    attributes: { processor: "Intel i7", ram: "16GB", gpu: "Integrated", os: "Windows 11" },
    variants: [],
  },
];

test("filterProducts applies OR within group and AND across groups", () => {
  const filtered = filterProducts(SAMPLE_PRODUCTS, {
    ...EMPTY_FILTER_STATE,
    brands: ["Samsung", "Apple"],
    inStockOnly: true,
    onOfferOnly: true,
  });
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].id, "p1");
});

test("filterProducts matches same eligible variant for multiple variant-level conditions", () => {
  // Black + 8GB exists on v1 -> matches p1
  const match = filterProducts(SAMPLE_PRODUCTS, {
    ...EMPTY_FILTER_STATE,
    attributes: { color: ["Black"], ram: ["8GB"] },
  });
  assert.equal(match.length, 1);

  // Black + 12GB does NOT exist on the same variant (Black is 8GB, Violet is 12GB)
  const mismatch = filterProducts(SAMPLE_PRODUCTS, {
    ...EMPTY_FILTER_STATE,
    attributes: { color: ["Black"], ram: ["12GB"] },
  });
  assert.equal(mismatch.length, 0);
});

test("computeFilterFacets scopes attribute groups to category", () => {
  const mobFacets = computeFilterFacets(
    SAMPLE_PRODUCTS.filter((p) => p.categoryId === "cat-mob"),
    "Mobiles"
  );
  const mobKeys = mobFacets.attributeGroups.map((g) => g.key);
  assert.ok(mobKeys.includes("ram"));
  assert.ok(mobKeys.includes("network"));
  assert.ok(!mobKeys.includes("gpu"));

  const lapFacets = computeFilterFacets(
    SAMPLE_PRODUCTS.filter((p) => p.categoryId === "cat-lap"),
    "Laptops"
  );
  const lapKeys = lapFacets.attributeGroups.map((g) => g.key);
  assert.ok(lapKeys.includes("gpu"));
  assert.ok(!lapKeys.includes("network"));
});

test("URL filter serialization round-trips cleanly", () => {
  const state = {
    ...EMPTY_FILTER_STATE,
    categoryId: "cat-mob",
    brands: ["Samsung"],
    minPrice: "10000",
    inStockOnly: true,
    attributes: { ram: ["8GB", "12GB"] },
    sort: "low",
  };
  const params = serializeFiltersToSearchParams(state, "?branch=madurai");
  assert.equal(params.get("branch"), "madurai");
  const parsed = parseFiltersFromSearchParams(params);
  assert.deepEqual(parsed.brands, ["Samsung"]);
  assert.deepEqual(parsed.attributes.ram, ["8GB", "12GB"]);
  assert.equal(parsed.inStockOnly, true);
  assert.equal(parsed.sort, "low");
});

test("discount filter, facets, and discount sort work accurately", () => {
  const discounted = [
    { id: "d1", name: "Item A", sellingPrice: 800, baseSellingPrice: 1000, inStock: true, isBestseller: true }, // 20%
    { id: "d2", name: "Item B", sellingPrice: 500, baseSellingPrice: 1000, inStock: true, attributes: { emiEligible: "Yes" } }, // 50%
    { id: "d3", name: "Item C", sellingPrice: 1000, baseSellingPrice: 1000, inStock: true }, // 0%
  ];
  assert.equal(getProductDiscountPercent(discounted[0]), 20);
  assert.equal(getProductDiscountPercent(discounted[1]), 50);

  const min30 = filterProducts(discounted, { ...EMPTY_FILTER_STATE, minDiscount: "30" });
  assert.deepEqual(min30.map((p) => p.id), ["d2"]);

  const emiOnly = filterProducts(discounted, { ...EMPTY_FILTER_STATE, emiOnly: true });
  assert.deepEqual(emiOnly.map((p) => p.id), ["d2"]);

  const bestsellers = filterProducts(discounted, { ...EMPTY_FILTER_STATE, bestsellersOnly: true });
  assert.deepEqual(bestsellers.map((p) => p.id), ["d1"]);

  const sorted = sortProducts(discounted, "discount");
  assert.deepEqual(sorted.map((p) => p.id), ["d2", "d1", "d3"]);

  const facets = computeFilterFacets(discounted);
  assert.equal(facets.discountCounts[10], 2);
  assert.equal(facets.discountCounts[30], 1);
  assert.equal(facets.bestsellersCount, 1);
  assert.equal(facets.emiCount, 1);
});
