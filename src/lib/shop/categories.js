const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CATEGORY_SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function isValidUuid(value) {
  return UUID_REGEX.test(String(value || "").trim());
}

export function slugifyCategoryName(name) {
  return String(name || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export const CATEGORY_PUBLICATION_STATUSES = ["DRAFT", "PUBLISHED"];

function cleanText(value, maxLen) {
  if (value === null || value === undefined) return "";
  return String(value).replace(/\r\n/g, " ").replace(/\n+/g, " ").trim().slice(0, maxLen);
}

export function isValidSafeCategoryUrl(value) {
  if (!value) return true;
  const trimmed = String(value).trim();
  if (trimmed.startsWith("/")) return !trimmed.startsWith("//");
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function normalizeCategoryMetadataMap(rawMap) {
  if (!rawMap || typeof rawMap !== "object" || Array.isArray(rawMap)) return {};
  const result = {};
  for (const [catId, entry] of Object.entries(rawMap)) {
    if (!isValidUuid(catId) || !entry || typeof entry !== "object") continue;
    const pub = String(entry.publicationStatus || "PUBLISHED")
      .trim()
      .toUpperCase();
    result[catId] = {
      parentCategoryId:
        entry.parentCategoryId && isValidUuid(entry.parentCategoryId) && entry.parentCategoryId !== catId
          ? String(entry.parentCategoryId)
          : null,
      imageUrl: cleanText(entry.imageUrl || "", 500),
      sortOrder: Number.isFinite(Number(entry.sortOrder)) ? Number(entry.sortOrder) : 0,
      isFeatured: Boolean(entry.isFeatured),
      isVisibleOnStorefront: entry.isVisibleOnStorefront !== false,
      publicationStatus: CATEGORY_PUBLICATION_STATUSES.includes(pub) ? pub : "PUBLISHED",
      slug: cleanText(entry.slug || "", 80).toLowerCase(),
      seoTitle: cleanText(entry.seoTitle || "", 120),
      seoDescription: cleanText(entry.seoDescription || "", 160),
      seoKeywords: cleanText(entry.seoKeywords || "", 200),
    };
  }
  return result;
}

function wouldCreateCycle(categoryId, candidateParentId, metaMap) {
  if (!categoryId || !candidateParentId) return false;
  if (categoryId === candidateParentId) return true;
  const visited = new Set([categoryId]);
  let current = candidateParentId;
  let guard = 0;
  while (current && guard < 50) {
    if (visited.has(current)) return true;
    visited.add(current);
    current = metaMap?.[current]?.parentCategoryId || null;
    guard += 1;
  }
  return false;
}

export function validateStorefrontCategoryPayload(
  input,
  allCategories = [],
  metaMap = {},
  editingCategoryId = null
) {
  const fieldErrors = {};
  const name = cleanText(input?.name || "", 100);
  const description = cleanText(input?.description || "", 300) || null;
  const isActive = input?.isActive !== false;
  const rawParentId = input?.parentCategoryId ? String(input.parentCategoryId).trim() : null;
  const imageUrl = cleanText(input?.imageUrl || "", 500);
  const isFeatured = Boolean(input?.isFeatured);
  const isVisibleOnStorefront = input?.isVisibleOnStorefront !== false;
  const publicationStatus = String(input?.publicationStatus || "PUBLISHED")
    .trim()
    .toUpperCase();
  const slug = String(input?.slug || slugifyCategoryName(name))
    .trim()
    .toLowerCase();
  const seoTitle = cleanText(input?.seoTitle || "", 120);
  const seoDescription = cleanText(input?.seoDescription || "", 160);
  const seoKeywords = cleanText(input?.seoKeywords || "", 200);
  const sortOrder =
    input?.sortOrder !== undefined && input?.sortOrder !== null && input?.sortOrder !== ""
      ? Number(input.sortOrder)
      : allCategories.length;

  if (name.length < 2 || name.length > 100) {
    fieldErrors.name = "Category name must be between 2 and 100 characters.";
  }
  if (slug && (slug.length < 2 || slug.length > 80 || !CATEGORY_SLUG_REGEX.test(slug))) {
    fieldErrors.slug = "Category slug must be 2-80 lowercase letters, numbers, or hyphens.";
  } else if (slug) {
    const dupSlug = allCategories.find(
      (c) => c.id !== editingCategoryId && metaMap?.[c.id]?.slug === slug
    );
    if (dupSlug) {
      fieldErrors.slug = `Category "${dupSlug.name}" already uses the slug "${slug}".`;
    }
  }

  if (rawParentId) {
    if (!isValidUuid(rawParentId)) {
      fieldErrors.parentCategoryId = "Invalid parent category identifier.";
    } else if (editingCategoryId && rawParentId === editingCategoryId) {
      fieldErrors.parentCategoryId = "A category cannot be its own parent.";
    } else if (!allCategories.some((c) => c.id === rawParentId)) {
      fieldErrors.parentCategoryId = "Selected parent category does not belong to this business.";
    } else if (editingCategoryId && wouldCreateCycle(editingCategoryId, rawParentId, metaMap)) {
      fieldErrors.parentCategoryId = "Selected parent category would create a circular hierarchy.";
    }
  }

  if (imageUrl && !isValidSafeCategoryUrl(imageUrl)) {
    fieldErrors.imageUrl = "Category image URL must start with http://, https://, or /.";
  }

  if (!CATEGORY_PUBLICATION_STATUSES.includes(publicationStatus)) {
    fieldErrors.publicationStatus = "Publication status must be DRAFT or PUBLISHED.";
  }

  if (!Number.isInteger(sortOrder) || sortOrder < 0 || sortOrder > 999) {
    fieldErrors.sortOrder = "Display order must be an integer between 0 and 999.";
  }

  if (Object.keys(fieldErrors).length > 0) {
    return {
      ok: false,
      status: 422,
      code: "VALIDATION_ERROR",
      message: Object.values(fieldErrors)[0],
      fieldErrors,
    };
  }

  return {
    ok: true,
    data: {
      name,
      description,
      isActive,
      meta: {
        parentCategoryId: rawParentId || null,
        imageUrl,
        sortOrder,
        isFeatured,
        isVisibleOnStorefront,
        publicationStatus,
        slug,
        seoTitle,
        seoDescription,
        seoKeywords,
      },
    },
  };
}

export function mergeCategoriesWithStorefrontMeta(
  productCategories = [],
  products = [],
  rawMetaMap = {}
) {
  const metaMap = normalizeCategoryMetadataMap(rawMetaMap);
  const categoryNameMap = new Map(productCategories.map((c) => [c.id, c.name]));

  const countsByCategory = new Map();
  for (const p of products) {
    if (!p.categoryId) continue;
    const curr = countsByCategory.get(p.categoryId) || {
      total: 0,
      active: 0,
      published: 0,
    };
    curr.total += 1;
    if (p.isActive !== false) curr.active += 1;
    if (p.isActive !== false && p.isPublished) curr.published += 1;
    countsByCategory.set(p.categoryId, curr);
  }

  const childCountMap = new Map();
  for (const c of productCategories) {
    const parentId = metaMap[c.id]?.parentCategoryId;
    if (parentId && categoryNameMap.has(parentId)) {
      childCountMap.set(parentId, (childCountMap.get(parentId) || 0) + 1);
    }
  }

  return productCategories
    .map((c, index) => {
      const meta = metaMap[c.id] || {
        parentCategoryId: null,
        imageUrl: "",
        sortOrder: index,
        isFeatured: false,
        isVisibleOnStorefront: true,
        publicationStatus: "PUBLISHED",
      };
      const counts = countsByCategory.get(c.id) || { total: 0, active: 0, published: 0 };
      const childCount = childCountMap.get(c.id) || 0;
      const validParentId =
        meta.parentCategoryId && categoryNameMap.has(meta.parentCategoryId)
          ? meta.parentCategoryId
          : null;

      return {
        id: c.id,
        businessId: c.businessId,
        name: c.name,
        description: c.description || "",
        isActive: c.isActive !== false,
        parentCategoryId: validParentId,
        parentName: validParentId ? categoryNameMap.get(validParentId) || null : null,
        imageUrl: meta.imageUrl || "",
        sortOrder: meta.sortOrder,
        isFeatured: Boolean(meta.isFeatured),
        isVisibleOnStorefront: Boolean(meta.isVisibleOnStorefront),
        publicationStatus: meta.publicationStatus,
        slug: meta.slug || slugifyCategoryName(c.name),
        seoTitle: meta.seoTitle || "",
        seoDescription: meta.seoDescription || "",
        seoKeywords: meta.seoKeywords || "",
        totalProductCount: counts.total,
        activeProductCount: counts.active,
        publishedProductCount: counts.published,
        childCount,
        canDelete: counts.total === 0 && childCount === 0,
        hasActiveDependencies: counts.active > 0 || childCount > 0,
        createdAt: c.createdAt || null,
        updatedAt: c.updatedAt || null,
      };
    })
    .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
}
