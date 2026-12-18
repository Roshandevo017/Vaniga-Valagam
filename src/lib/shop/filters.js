/**
 * Category-specific product attribute extraction, facet computation,
 * filtering (OR within group, AND across groups), sorting, and URL sync.
 */

import {
  getStoreTypeTemplate,
  STORE_TYPE_ATTRIBUTE_DEFINITIONS,
} from "./store-types.js";

export const ATTRIBUTE_LABELS = {
  ...Object.fromEntries(
    Object.entries(STORE_TYPE_ATTRIBUTE_DEFINITIONS).map(([k, def]) => [k, def.label])
  ),
  ram: "RAM",
  storage: "Internal Storage",
  processorBrand: "Processor Manufacturer",
  processorModel: "Processor Model",
  processor: "Processor",
  displayType: "Display Type",
  displaySize: "Display Size",
  resolution: "Resolution",
  refreshRate: "Refresh Rate",
  batteryCapacity: "Battery Capacity",
  batteryType: "Battery Type",
  chargingSpeed: "Charging Speed",
  rearCamera: "Rear Camera",
  frontCamera: "Front Camera",
  network: "Network",
  color: "Color",
  gpu: "Graphics (GPU)",
  screenSize: "Screen Size",
  os: "Operating System",
  waterResistance: "Water Resistance",
  simType: "SIM Configuration",
  expandableStorage: "Expandable Storage",
  accessoryType: "Accessory Type",
  compatibility: "Compatibility",
  connectivity: "Connectivity",
  warranty: "Warranty",
  condition: "Condition",
  emiEligible: "EMI Eligibility",
};

const CATEGORY_SPECS_MAP = [
  {
    match: /(mobile|smartphone|phone|handset)/i,
    keys: [
      "ram",
      "storage",
      "processorBrand",
      "processorModel",
      "processor",
      "displayType",
      "displaySize",
      "resolution",
      "refreshRate",
      "batteryCapacity",
      "batteryType",
      "chargingSpeed",
      "rearCamera",
      "frontCamera",
      "network",
      "os",
      "waterResistance",
      "simType",
      "expandableStorage",
      "color",
      "warranty",
      "condition",
    ],
  },
  {
    match: /(laptop|notebook|computer|desktop|pc)/i,
    keys: [
      "processorBrand",
      "processorModel",
      "processor",
      "gpu",
      "ram",
      "storage",
      "screenSize",
      "displaySize",
      "resolution",
      "os",
      "color",
      "warranty",
      "condition",
    ],
  },
  {
    match: /(smartwatch|watch|wearable)/i,
    keys: [
      "displayType",
      "displaySize",
      "batteryCapacity",
      "connectivity",
      "waterResistance",
      "os",
      "color",
      "warranty",
      "condition",
    ],
  },
  {
    match: /(accessor|charger|cable|audio|headphone|earbud|speaker|case|cover)/i,
    keys: ["accessoryType", "compatibility", "connectivity", "color", "warranty", "condition"],
  },
];

const VARIANT_LEVEL_KEYS = new Set(["color", "ram", "storage"]);

export const EMPTY_FILTER_STATE = {
  categoryId: "",
  branchId: "",
  brands: [],
  minPrice: "",
  maxPrice: "",
  minDiscount: "",
  inStockOnly: false,
  minRating: "",
  onOfferOnly: false,
  newArrivalsOnly: false,
  bestsellersOnly: false,
  emiOnly: false,
  attributes: {},
  sort: "",
};

export function getAllowedAttributeKeysForCategory(categoryName = "", storeTypeId = null) {
  const name = String(categoryName || "").trim();
  if (name) {
    for (const entry of CATEGORY_SPECS_MAP) {
      if (entry.match.test(name)) {
        return entry.keys;
      }
    }
  }
  if (storeTypeId) {
    const tpl = getStoreTypeTemplate(storeTypeId);
    if (tpl?.filterKeys?.length) {
      return tpl.filterKeys;
    }
  }
  if (!name) return null; // null = allow any present attribute across all categories
  // For other retail categories, allow generic non-phone-specific attributes if present
  return ["color", "size", "material", "connectivity", "compatibility", "accessoryType", "os", "screenSize"];
}

export function extractProductAttributes(product) {
  const attrs = {};
  const rawAttrs = product?.attributes;
  if (rawAttrs && typeof rawAttrs === "object" && !Array.isArray(rawAttrs)) {
    for (const [key, val] of Object.entries(rawAttrs)) {
      if (val !== null && val !== undefined && String(val).trim() !== "") {
        attrs[key] = String(val).trim();
      }
    }
  }

  const variants = Array.isArray(product?.variants) ? product.variants : [];
  const variantAttrSets = {};
  for (const v of variants) {
    if (!v || typeof v !== "object") continue;
    const sources = [
      v.attributes && typeof v.attributes === "object" ? v.attributes : {},
      {
        color: v.color,
        ram: v.ram,
        storage: v.storage,
      },
    ];
    for (const src of sources) {
      for (const [k, val] of Object.entries(src)) {
        const clean = val !== null && val !== undefined ? String(val).trim() : "";
        if (!clean) continue;
        if (!variantAttrSets[k]) variantAttrSets[k] = new Set();
        variantAttrSets[k].add(clean);
      }
    }
  }

  return { productAttrs: attrs, variantAttrSets, variants };
}

function matchesVariantConditions(product, selectedAttributes) {
  const entries = Object.entries(selectedAttributes || {}).filter(
    ([, values]) => Array.isArray(values) && values.length > 0
  );
  if (!entries.length) return true;

  const { productAttrs, variants } = extractProductAttributes(product);
  const variantConditions = entries.filter(([k]) => VARIANT_LEVEL_KEYS.has(k));
  const productConditions = entries.filter(([k]) => !VARIANT_LEVEL_KEYS.has(k));

  // All product-level attribute conditions must match (AND across groups, OR within group)
  for (const [key, allowedValues] of productConditions) {
    const prodVal = productAttrs[key];
    if (!prodVal || !allowedValues.includes(prodVal)) {
      return false;
    }
  }

  if (!variantConditions.length) return true;

  // If product has variants with variant-level attributes, at least one variant must satisfy ALL variant conditions
  if (variants.length > 0) {
    const anyVariantHasFields = variants.some(
      (v) =>
        v &&
        typeof v === "object" &&
        (v.color || v.ram || v.storage || (v.attributes && Object.keys(v.attributes).length > 0))
    );
    if (anyVariantHasFields) {
      return variants.some((v) => {
        if (!v || typeof v !== "object") return false;
        return variantConditions.every(([key, allowedValues]) => {
          const val = String(v.attributes?.[key] ?? v[key] ?? productAttrs[key] ?? "").trim();
          return Boolean(val) && allowedValues.includes(val);
        });
      });
    }
  }

  // Fallback to product-level attributes when no variant-level fields exist
  return variantConditions.every(([key, allowedValues]) => {
    const prodVal = productAttrs[key];
    return Boolean(prodVal) && allowedValues.includes(prodVal);
  });
}

export function getProductRating(product, ratingsMap) {
  const entry = ratingsMap?.[product.id];
  if (entry && entry.count > 0) {
    return entry.sum / entry.count;
  }
  return Number(product.averageRating || 0);
}

export function getProductDiscountPercent(product) {
  const base = Number(product?.baseSellingPrice || 0);
  const sell = Number(product?.sellingPrice || 0);
  if (base > sell && base > 0) {
    return Math.floor(((base - sell) * 100) / base);
  }
  return 0;
}

export function isProductNewArrival(product, windowDays = 30) {
  if (product?.isNewArrival) return true;
  const createdMs = Date.parse(product?.createdAt || "");
  if (!Number.isFinite(createdMs)) return false;
  return Date.now() - createdMs <= windowDays * 24 * 60 * 60 * 1000;
}

export function isProductEmiEligible(product) {
  const raw = product?.attributes?.emiEligible ?? product?.emiEligible;
  if (typeof raw === "boolean") return raw;
  const str = String(raw || "").trim().toLowerCase();
  return str === "true" || str === "yes" || str === "1" || str === "available";
}

export function filterProducts(products = [], filterState = EMPTY_FILTER_STATE, options = {}) {
  const { categories = [], ratingsMap = null, query = "" } = options;
  const q = String(query || "").trim().toLowerCase();

  let scopedCategoryIds = null;
  if (filterState.categoryId) {
    scopedCategoryIds = new Set([filterState.categoryId]);
    for (const id of scopedCategoryIds) {
      for (const c of categories) {
        if (c.parentCategoryId === id) scopedCategoryIds.add(c.id);
      }
    }
  }

  const minP = filterState.minPrice !== "" && filterState.minPrice !== null ? Number(filterState.minPrice) : null;
  const maxP = filterState.maxPrice !== "" && filterState.maxPrice !== null ? Number(filterState.maxPrice) : null;
  const minD = filterState.minDiscount !== "" && filterState.minDiscount !== null ? Number(filterState.minDiscount) : null;
  const minR = filterState.minRating !== "" && filterState.minRating !== null ? Number(filterState.minRating) : null;
  const brands = Array.isArray(filterState.brands) ? filterState.brands : [];

  return products.filter((p) => {
    if (scopedCategoryIds && !scopedCategoryIds.has(p.categoryId)) return false;

    if (q) {
      const hay = [p.name, p.description, p.category, p.brand, p.sku]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }

    if (brands.length > 0 && !brands.includes(p.brand)) return false;

    if (filterState.branchId) {
      const availAtBranch = Array.isArray(p.branchAvailability)
        ? p.branchAvailability.some((b) => b.branchId === filterState.branchId && b.inStock)
        : false;
      if (!availAtBranch) return false;
    }

    if (filterState.inStockOnly && !p.inStock) return false;

    if (filterState.onOfferOnly && !(Number(p.baseSellingPrice || 0) > Number(p.sellingPrice || 0))) {
      return false;
    }

    if (minD !== null && Number.isFinite(minD) && minD > 0) {
      if (getProductDiscountPercent(p) < minD) return false;
    }

    if (filterState.newArrivalsOnly && !isProductNewArrival(p)) return false;

    if (filterState.bestsellersOnly && !p.isBestseller) return false;

    if (filterState.emiOnly && !isProductEmiEligible(p)) return false;

    if (minP !== null && Number.isFinite(minP) && Number(p.sellingPrice || 0) < minP) return false;
    if (maxP !== null && Number.isFinite(maxP) && Number(p.sellingPrice || 0) > maxP) return false;

    if (minR !== null && Number.isFinite(minR)) {
      const avg = getProductRating(p, ratingsMap);
      if (avg < minR) return false;
    }

    if (!matchesVariantConditions(p, filterState.attributes)) return false;

    return true;
  });
}

export function sortProducts(products = [], sort = "", ratingsMap = null) {
  const list = [...products];
  if (!sort) return list;

  if (sort === "new") {
    return list.sort((a, b) => Date.parse(b.createdAt || 0) - Date.parse(a.createdAt || 0));
  }
  if (sort === "low") {
    return list.sort((a, b) => Number(a.sellingPrice || 0) - Number(b.sellingPrice || 0));
  }
  if (sort === "high") {
    return list.sort((a, b) => Number(b.sellingPrice || 0) - Number(a.sellingPrice || 0));
  }
  if (sort === "discount") {
    return list.sort((a, b) => getProductDiscountPercent(b) - getProductDiscountPercent(a));
  }
  if (sort === "rating") {
    return list.sort((a, b) => getProductRating(b, ratingsMap) - getProductRating(a, ratingsMap));
  }
  if (sort === "popular") {
    return list.sort(
      (a, b) =>
        Number(Boolean(b.isBestseller)) - Number(Boolean(a.isBestseller)) ||
        (ratingsMap?.[b.id]?.count || 0) - (ratingsMap?.[a.id]?.count || 0) ||
        getProductRating(b, ratingsMap) - getProductRating(a, ratingsMap)
    );
  }
  return list;
}

export function computeFilterFacets(products = [], categoryName = "", storeTypeId = null) {
  const brandCounts = new Map();
  const attributeCounts = new Map();
  let minPrice = Infinity;
  let maxPrice = 0;
  let inStockCount = 0;
  let offerCount = 0;
  let newArrivalsCount = 0;
  let bestsellersCount = 0;
  let emiCount = 0;
  const discountCounts = { 10: 0, 20: 0, 30: 0, 50: 0 };

  const allowedKeys = getAllowedAttributeKeysForCategory(categoryName, storeTypeId);

  for (const p of products) {
    const price = Number(p.sellingPrice || 0);
    if (Number.isFinite(price)) {
      if (price < minPrice) minPrice = price;
      if (price > maxPrice) maxPrice = price;
    }
    if (p.inStock) inStockCount++;
    if (Number(p.baseSellingPrice || 0) > price) offerCount++;
    if (isProductNewArrival(p)) newArrivalsCount++;
    if (p.isBestseller) bestsellersCount++;
    if (isProductEmiEligible(p)) emiCount++;
    const discPct = getProductDiscountPercent(p);
    if (discPct >= 10) discountCounts[10]++;
    if (discPct >= 20) discountCounts[20]++;
    if (discPct >= 30) discountCounts[30]++;
    if (discPct >= 50) discountCounts[50]++;
    if (p.brand) {
      brandCounts.set(p.brand, (brandCounts.get(p.brand) || 0) + 1);
    }

    const { productAttrs, variantAttrSets } = extractProductAttributes(p);
    const allKeysForProduct = new Set([
      ...Object.keys(productAttrs),
      ...Object.keys(variantAttrSets),
    ]);

    for (const key of allKeysForProduct) {
      if (allowedKeys && !allowedKeys.includes(key)) continue;
      if (!attributeCounts.has(key)) attributeCounts.set(key, new Map());
      const valMap = attributeCounts.get(key);

      const vals = new Set();
      if (productAttrs[key]) vals.add(productAttrs[key]);
      if (variantAttrSets[key]) {
        for (const v of variantAttrSets[key]) vals.add(v);
      }
      for (const v of vals) {
        valMap.set(v, (valMap.get(v) || 0) + 1);
      }
    }
  }

  const brands = Array.from(brandCounts.entries())
    .map(([value, count]) => ({ value, count }))
    .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value));

  const attributeGroups = [];
  const orderedKeys = allowedKeys
    ? allowedKeys.filter((k) => attributeCounts.has(k))
    : Array.from(attributeCounts.keys());

  for (const key of orderedKeys) {
    const valMap = attributeCounts.get(key);
    if (!valMap || valMap.size === 0) continue;
    const options = Array.from(valMap.entries())
      .map(([value, count]) => ({ value, count }))
      .sort((a, b) => a.value.localeCompare(b.value, undefined, { numeric: true }));
    attributeGroups.push({
      key,
      label: ATTRIBUTE_LABELS[key] || key,
      options,
    });
  }

  return {
    brands,
    attributeGroups,
    priceRange: {
      min: minPrice === Infinity ? 0 : Math.floor(minPrice),
      max: maxPrice === 0 ? 0 : Math.ceil(maxPrice),
    },
    inStockCount,
    offerCount,
    newArrivalsCount,
    bestsellersCount,
    emiCount,
    discountCounts,
  };
}

export function countActiveFilters(filterState = EMPTY_FILTER_STATE) {
  let count = 0;
  if (filterState.categoryId) count++;
  if (filterState.branchId) count++;
  count += (filterState.brands || []).length;
  if (filterState.minPrice !== "" && filterState.minPrice !== null) count++;
  if (filterState.maxPrice !== "" && filterState.maxPrice !== null) count++;
  if (filterState.minDiscount) count++;
  if (filterState.inStockOnly) count++;
  if (filterState.minRating) count++;
  if (filterState.onOfferOnly) count++;
  if (filterState.newArrivalsOnly) count++;
  if (filterState.bestsellersOnly) count++;
  if (filterState.emiOnly) count++;
  for (const vals of Object.values(filterState.attributes || {})) {
    if (Array.isArray(vals)) count += vals.length;
  }
  return count;
}

export function serializeFiltersToSearchParams(filterState, existingParams = null) {
  const params = new URLSearchParams(existingParams || "");
  // Clear previous filter keys
  for (const key of Array.from(params.keys())) {
    if (
      key === "brand" ||
      key === "branchFilter" ||
      key === "minPrice" ||
      key === "maxPrice" ||
      key === "minDiscount" ||
      key === "inStock" ||
      key === "rating" ||
      key === "offer" ||
      key === "newArrivals" ||
      key === "bestsellers" ||
      key === "emi" ||
      key === "sort" ||
      key.startsWith("attr_")
    ) {
      params.delete(key);
    }
  }

  if (filterState.categoryId) params.set("category", filterState.categoryId);
  if (filterState.branchId) params.set("branchFilter", filterState.branchId);
  if (filterState.brands?.length) params.set("brand", filterState.brands.join(","));
  if (filterState.minPrice !== "" && filterState.minPrice !== null) {
    params.set("minPrice", String(filterState.minPrice));
  }
  if (filterState.maxPrice !== "" && filterState.maxPrice !== null) {
    params.set("maxPrice", String(filterState.maxPrice));
  }
  if (filterState.minDiscount) params.set("minDiscount", String(filterState.minDiscount));
  if (filterState.inStockOnly) params.set("inStock", "1");
  if (filterState.minRating) params.set("rating", String(filterState.minRating));
  if (filterState.onOfferOnly) params.set("offer", "1");
  if (filterState.newArrivalsOnly) params.set("newArrivals", "1");
  if (filterState.bestsellersOnly) params.set("bestsellers", "1");
  if (filterState.emiOnly) params.set("emi", "1");
  if (filterState.sort) params.set("sort", filterState.sort);

  for (const [k, vals] of Object.entries(filterState.attributes || {})) {
    if (Array.isArray(vals) && vals.length > 0) {
      params.set(`attr_${k}`, vals.join(","));
    }
  }
  return params;
}

export function parseFiltersFromSearchParams(searchParams, defaultCategoryId = "") {
  const get = (k) => (searchParams?.get ? searchParams.get(k) : searchParams?.[k]) || "";
  const attributes = {};
  if (searchParams?.entries) {
    for (const [k, v] of searchParams.entries()) {
      if (k.startsWith("attr_") && v) {
        const attrKey = k.slice(5);
        attributes[attrKey] = v.split(",").map((s) => s.trim()).filter(Boolean);
      }
    }
  }

  const brandRaw = get("brand");
  return {
    categoryId: get("category") || defaultCategoryId || "",
    branchId: get("branchFilter") || "",
    brands: brandRaw ? brandRaw.split(",").map((s) => s.trim()).filter(Boolean) : [],
    minPrice: get("minPrice"),
    maxPrice: get("maxPrice"),
    minDiscount: get("minDiscount"),
    inStockOnly: get("inStock") === "1",
    minRating: get("rating"),
    onOfferOnly: get("offer") === "1",
    newArrivalsOnly: get("newArrivals") === "1",
    bestsellersOnly: get("bestsellers") === "1",
    emiOnly: get("emi") === "1",
    attributes,
    sort: get("sort"),
  };
}
