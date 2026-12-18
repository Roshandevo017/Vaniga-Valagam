export const MAX_COMPARE_ITEMS = 4;

export function getCompareStorageKey(businessSlug) {
  const safeSlug = String(businessSlug || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-_]/g, "");
  return `vv-compare:${safeSlug || "default"}`;
}

export function sanitizeCompareIds(rawIds, validProductIds = null, maxItems = MAX_COMPARE_ITEMS) {
  if (!Array.isArray(rawIds)) return [];
  const validSet = validProductIds instanceof Set ? validProductIds : null;
  const seen = new Set();
  const out = [];
  for (const raw of rawIds) {
    const id = String(raw || "").trim();
    if (!id || seen.has(id)) continue;
    if (validSet && !validSet.has(id)) continue;
    seen.add(id);
    out.push(id);
    if (out.length >= maxItems) break;
  }
  return out;
}

export function toggleCompareProductId(currentIds = [], productId, maxItems = MAX_COMPARE_ITEMS) {
  const id = String(productId || "").trim();
  const list = sanitizeCompareIds(currentIds, null, maxItems);
  if (!id) return { ids: list, action: "noop" };

  if (list.includes(id)) {
    return {
      ids: list.filter((item) => item !== id),
      action: "removed",
    };
  }
  if (list.length >= maxItems) {
    return {
      ids: list,
      action: "limit_reached",
    };
  }
  return {
    ids: [...list, id],
    action: "added",
  };
}

function formatCompareValue(val) {
  if (val === undefined || val === null) return "Not specified";
  const str = String(val).trim();
  return str.length > 0 ? str : "Not specified";
}

function getProductSpecsMap(product) {
  const specs = {};
  if (product?.specifications && typeof product.specifications === "object" && !Array.isArray(product.specifications)) {
    for (const [k, v] of Object.entries(product.specifications)) {
      const key = String(k || "").trim();
      if (key) specs[key] = formatCompareValue(v);
    }
  }
  if (Array.isArray(product?.specs)) {
    for (const entry of product.specs) {
      if (entry && typeof entry === "object") {
        const key = String(entry.label || entry.name || entry.key || "").trim();
        if (key) specs[key] = formatCompareValue(entry.value);
      }
    }
  }
  if (product?.attributes && typeof product.attributes === "object" && !Array.isArray(product.attributes)) {
    for (const [k, v] of Object.entries(product.attributes)) {
      const key = String(k || "").trim();
      if (key && !(key in specs)) specs[key] = formatCompareValue(v);
    }
  }
  return specs;
}

export function buildCompareRows(products = []) {
  const list = Array.isArray(products) ? products : [];
  if (!list.length) return [];

  const rows = [
    {
      key: "brand",
      label: "Brand",
      values: list.map((p) => formatCompareValue(p.brandName || p.brand)),
    },
    {
      key: "category",
      label: "Category",
      values: list.map((p) => formatCompareValue(p.categoryName)),
    },
    {
      key: "availability",
      label: "Availability",
      values: list.map((p) =>
        p.inStock
          ? Number(p.availableStock) > 0
            ? `In stock (${p.availableStock} available)`
            : "In stock"
          : "Out of stock"
      ),
    },
    {
      key: "discount",
      label: "Discount",
      values: list.map((p) =>
        Number(p.discountPct) > 0 ? `${Math.round(Number(p.discountPct))}% OFF` : "Not specified"
      ),
    },
    {
      key: "rating",
      label: "Rating",
      values: list.map((p) =>
        Number(p.averageRating) > 0
          ? `${Number(p.averageRating).toFixed(1)} / 5 (${Number(p.reviewCount || 0)})`
          : "Not specified"
      ),
    },
    {
      key: "warranty",
      label: "Warranty",
      values: list.map((p) => formatCompareValue(p.warranty || p.warrantySummary)),
    },
    {
      key: "variant",
      label: "Variant / Options",
      values: list.map((p) =>
        formatCompareValue(
          Array.isArray(p.variants) && p.variants.length
            ? p.variants.map((v) => v.name || v.label || v).join(", ")
            : p.variantSummary || p.sku
        )
      ),
    },
  ];

  const specMaps = list.map(getProductSpecsMap);
  const specKeys = [];
  const seenSpecKeys = new Set();
  for (const map of specMaps) {
    for (const key of Object.keys(map)) {
      if (!seenSpecKeys.has(key)) {
        seenSpecKeys.add(key);
        specKeys.push(key);
      }
    }
  }

  for (const specKey of specKeys) {
    rows.push({
      key: `spec:${specKey}`,
      label: specKey,
      values: specMaps.map((m) => formatCompareValue(m[specKey])),
    });
  }

  return rows.map((row) => {
    const distinct = new Set(row.values);
    return {
      ...row,
      hasDifference: list.length > 1 && distinct.size > 1,
    };
  });
}
