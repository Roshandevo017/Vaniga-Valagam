import { hasPermission, USER_ROLES } from "@/lib/auth/rbac";
import { isValidUuid } from "@/lib/branch/service";
import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";

export const PRODUCT_TYPES = ["SIMPLE", "VARIANT"];
export const PRODUCT_UNITS = ["PCS", "KG", "G", "L", "ML", "BOX", "PACK", "DOZEN", "SET"];
export const PRODUCT_TAX_CLASSIFICATIONS = ["TAXABLE", "EXEMPT", "ZERO_RATED", "NON_GST"];
export const GST_SLAB_RATES = [0, 0.25, 3, 5, 12, 18, 28];
const SKU_REGEX = /^[A-Z0-9._-]{2,64}$/;
const HSN_CODE_REGEX = /^[0-9]{4,8}$/;

const CATEGORY_FIELDS = `
  id
  businessId
  name
  description
  isActive
  createdAt
  updatedAt
`;

const PRODUCT_FIELDS = `
  id
  businessId
  branchId
  categoryId
  name
  sku
  barcode
  description
  brand
  unit
  productType
  costPrice
  sellingPrice
  taxRate
  taxInclusive
  hsnCode
  taxClassification
  imageUrl
  variantsJson
  isActive
  createdAt
  updatedAt
  category {
    id
    name
  }
  branch {
    id
    code
    name
  }
`;

const Q_LIST_CATEGORIES = `
  query ListProductCategoriesByBusiness($businessId: UUID!) {
    productCategories(where: { businessId: { eq: $businessId } }) {
      ${CATEGORY_FIELDS}
    }
  }
`;

const Q_GET_CATEGORY = `
  query GetProductCategory($id: UUID!) {
    productCategory(id: $id) {
      ${CATEGORY_FIELDS}
    }
  }
`;

const Q_FIND_CATEGORY_BY_NAME = `
  query FindCategoryByName($businessId: UUID!, $name: String!) {
    productCategories(
      where: {
        _and: [
          { businessId: { eq: $businessId } },
          { name: { eq: $name } }
        ]
      }
      limit: 1
    ) {
      id
      name
    }
  }
`;

const M_CREATE_CATEGORY = `
  mutation CreateProductCategory(
    $businessId: UUID!
    $name: String!
    $description: String
    $isActive: Boolean!
  ) {
    productCategory_insert(
      data: {
        businessId: $businessId
        name: $name
        description: $description
        isActive: $isActive
      }
    )
  }
`;

const M_UPDATE_CATEGORY = `
  mutation UpdateProductCategory(
    $id: UUID!
    $name: String!
    $description: String
    $isActive: Boolean!
    $updatedAt: Timestamp!
  ) {
    productCategory_update(
      id: $id
      data: {
        name: $name
        description: $description
        isActive: $isActive
        updatedAt: $updatedAt
      }
    )
  }
`;

const Q_LIST_PRODUCTS = `
  query ListProductsByBusiness($businessId: UUID!) {
    products(where: { businessId: { eq: $businessId } }) {
      ${PRODUCT_FIELDS}
    }
    productCategories(where: { businessId: { eq: $businessId } }) {
      ${CATEGORY_FIELDS}
    }
    branches(where: { businessId: { eq: $businessId } }) {
      id
      code
      name
      isActive
    }
  }
`;

const Q_GET_PRODUCT = `
  query GetProductById($id: UUID!) {
    product(id: $id) {
      ${PRODUCT_FIELDS}
    }
  }
`;

const Q_FIND_DUPLICATE_PRODUCT = `
  query FindDuplicateProduct($businessId: UUID!, $sku: String!, $barcode: String!) {
    bySku: products(
      where: {
        _and: [
          { businessId: { eq: $businessId } },
          { sku: { eq: $sku } }
        ]
      }
      limit: 1
    ) {
      id
      sku
    }
    byBarcode: products(
      where: {
        _and: [
          { businessId: { eq: $businessId } },
          { barcode: { eq: $barcode } }
        ]
      }
      limit: 1
    ) {
      id
      barcode
    }
  }
`;

const Q_GET_BRANCH = `
  query GetBranchForProduct($id: UUID!) {
    branch(id: $id) {
      id
      businessId
      code
      name
    }
  }
`;

const M_CREATE_PRODUCT = `
  mutation CreateProduct(
    $businessId: UUID!
    $branchId: UUID
    $categoryId: UUID
    $name: String!
    $sku: String!
    $barcode: String
    $description: String
    $brand: String
    $unit: String!
    $productType: String!
    $costPrice: Float!
    $sellingPrice: Float!
    $taxRate: Float
    $taxInclusive: Boolean!
    $hsnCode: String
    $taxClassification: String!
    $imageUrl: String
    $variantsJson: String
    $isActive: Boolean!
  ) {
    product_insert(
      data: {
        businessId: $businessId
        branchId: $branchId
        categoryId: $categoryId
        name: $name
        sku: $sku
        barcode: $barcode
        description: $description
        brand: $brand
        unit: $unit
        productType: $productType
        costPrice: $costPrice
        sellingPrice: $sellingPrice
        taxRate: $taxRate
        taxInclusive: $taxInclusive
        hsnCode: $hsnCode
        taxClassification: $taxClassification
        imageUrl: $imageUrl
        variantsJson: $variantsJson
        isActive: $isActive
      }
    )
  }
`;

const M_UPDATE_PRODUCT = `
  mutation UpdateProduct(
    $id: UUID!
    $branchId: UUID
    $categoryId: UUID
    $name: String!
    $sku: String!
    $barcode: String
    $description: String
    $brand: String
    $unit: String!
    $productType: String!
    $costPrice: Float!
    $sellingPrice: Float!
    $taxRate: Float
    $taxInclusive: Boolean!
    $hsnCode: String
    $taxClassification: String!
    $imageUrl: String
    $variantsJson: String
    $isActive: Boolean!
    $updatedAt: Timestamp!
  ) {
    product_update(
      id: $id
      data: {
        branchId: $branchId
        categoryId: $categoryId
        name: $name
        sku: $sku
        barcode: $barcode
        description: $description
        brand: $brand
        unit: $unit
        productType: $productType
        costPrice: $costPrice
        sellingPrice: $sellingPrice
        taxRate: $taxRate
        taxInclusive: $taxInclusive
        hsnCode: $hsnCode
        taxClassification: $taxClassification
        imageUrl: $imageUrl
        variantsJson: $variantsJson
        isActive: $isActive
        updatedAt: $updatedAt
      }
    )
  }
`;

const ALLOWED_CATEGORY_FIELDS = new Set(["name", "description", "isActive"]);
const ALLOWED_PRODUCT_FIELDS = new Set([
  "name",
  "sku",
  "barcode",
  "description",
  "categoryId",
  "branchId",
  "brand",
  "unit",
  "productType",
  "costPrice",
  "sellingPrice",
  "taxRate",
  "taxInclusive",
  "hsnCode",
  "taxClassification",
  "imageUrl",
  "variants",
  "isActive",
]);

export function getProductPermissionsForSession(session) {
  const perms = session?.user?.permissions || [];
  const canRead =
    hasPermission(perms, "inventory:read") || hasPermission(perms, "inventory:write");
  const canWrite = hasPermission(perms, "inventory:write");
  const role = session?.user?.role;
  const isBusinessWide =
    role === USER_ROLES.BUSINESS_OWNER || role === USER_ROLES.BUSINESS_ADMIN;

  return { canRead, canWrite, isBusinessWide };
}

export function canAccessProductForSession(session, product) {
  if (!session?.authenticated || !session?.business?.id || !product) {
    return false;
  }
  const perms = getProductPermissionsForSession(session);
  if (!perms.canRead) return false;
  if (product.businessId !== session.business.id) return false;
  if (perms.isBusinessWide) return true;
  if (!product.branchId) return true;
  const allowed = new Set((session.authorizedBranches || []).map((b) => b.id));
  return allowed.has(product.branchId);
}

function parseVariantsJson(raw) {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function normalizeProductRecord(p) {
  if (!p) return null;
  return {
    ...p,
    taxClassification: p.taxClassification || "TAXABLE",
    variants: parseVariantsJson(p.variantsJson),
  };
}

export function validateCategoryPayload(body, existing = null) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { valid: false, message: "Invalid category payload." };
  }
  const unknown = Object.keys(body).filter((k) => !ALLOWED_CATEGORY_FIELDS.has(k));
  if (unknown.length > 0) {
    return { valid: false, message: "Unexpected fields in category payload." };
  }
  if (existing && Object.keys(body).length === 0) {
    return { valid: false, message: "At least one field must be provided to update." };
  }

  const name = String(
    body.name !== undefined ? body.name : existing?.name || ""
  ).trim();
  if (name.length < 2 || name.length > 100) {
    return { valid: false, message: "Category name must be between 2 and 100 characters." };
  }

  const rawDesc =
    body.description !== undefined ? body.description : existing?.description;
  const description = rawDesc ? String(rawDesc).trim() : "";
  if (description.length > 300) {
    return { valid: false, message: "Description cannot exceed 300 characters." };
  }

  const isActive =
    body.isActive !== undefined ? body.isActive : existing ? existing.isActive : true;
  if (typeof isActive !== "boolean") {
    return { valid: false, message: "Category status (isActive) must be a boolean." };
  }

  return {
    valid: true,
    data: {
      name,
      description: description || null,
      isActive,
    },
  };
}

function validateNormalizedProductFields(candidate) {
  const name = String(candidate.name || "").trim();
  if (name.length < 2 || name.length > 160) {
    return { valid: false, message: "Product name must be between 2 and 160 characters." };
  }

  const sku = String(candidate.sku || "").trim().toUpperCase();
  if (!SKU_REGEX.test(sku)) {
    return {
      valid: false,
      message: "SKU must be 2–64 characters (A–Z, 0–9, dot, hyphen, underscore).",
    };
  }

  const barcode = candidate.barcode ? String(candidate.barcode).trim() : "";
  if (barcode && (barcode.length < 3 || barcode.length > 64)) {
    return { valid: false, message: "Barcode must be between 3 and 64 characters." };
  }

  const description = candidate.description ? String(candidate.description).trim() : "";
  if (description.length > 4000) {
    return { valid: false, message: "Description cannot exceed 4000 characters." };
  }

  const brand = candidate.brand ? String(candidate.brand).trim() : "";
  if (brand.length > 100) {
    return { valid: false, message: "Brand cannot exceed 100 characters." };
  }

  const unit = String(candidate.unit || "PCS").trim().toUpperCase();
  if (unit.length < 1 || unit.length > 30) {
    return { valid: false, message: "Unit must be between 1 and 30 characters." };
  }

  const productType = String(candidate.productType || "SIMPLE").trim().toUpperCase();
  if (!PRODUCT_TYPES.includes(productType)) {
    return { valid: false, message: "Product type must be SIMPLE or VARIANT." };
  }

  if (candidate.costPrice === "" || candidate.costPrice === null) {
    return { valid: false, message: "Cost price must be a non-negative number." };
  }
  const costPrice = Number(candidate.costPrice ?? 0);
  if (!Number.isFinite(costPrice) || costPrice < 0) {
    return { valid: false, message: "Cost price must be a non-negative number." };
  }

  if (candidate.sellingPrice === "" || candidate.sellingPrice === null) {
    return { valid: false, message: "Selling price must be a non-negative number." };
  }
  const sellingPrice = Number(candidate.sellingPrice ?? 0);
  if (!Number.isFinite(sellingPrice) || sellingPrice < 0) {
    return { valid: false, message: "Selling price must be a non-negative number." };
  }
  if (costPrice > sellingPrice && !candidate.allowBelowCost) {
    return { valid: false, message: "Selling price cannot be less than cost price." };
  }

  const hsnCode = candidate.hsnCode ? String(candidate.hsnCode).trim() : "";
  if (hsnCode && !HSN_CODE_REGEX.test(hsnCode)) {
    return {
      valid: false,
      message: "HSN/SAC code must be 4 to 8 digits (e.g. 1006 or 85171300).",
    };
  }

  const taxClassification = String(candidate.taxClassification || "TAXABLE")
    .trim()
    .toUpperCase();
  if (!PRODUCT_TAX_CLASSIFICATIONS.includes(taxClassification)) {
    return {
      valid: false,
      message: "Tax classification must be TAXABLE, EXEMPT, ZERO_RATED, or NON_GST.",
    };
  }

  let taxRate = null;
  if (
    candidate.taxRate !== undefined &&
    candidate.taxRate !== null &&
    candidate.taxRate !== ""
  ) {
    const parsedTax = Number(candidate.taxRate);
    if (!Number.isFinite(parsedTax) || parsedTax < 0 || parsedTax > 100) {
      return { valid: false, message: "Tax rate must be between 0 and 100." };
    }
    taxRate = Math.round(parsedTax * 100) / 100;
  }

  if (taxClassification !== "TAXABLE") {
    if (taxRate !== null && taxRate > 0) {
      return {
        valid: false,
        message:
          "Exempt, Zero-Rated, and Non-GST products cannot have a GST rate greater than 0%.",
      };
    }
    taxRate = 0;
  }

  const taxInclusive =
    taxClassification === "TAXABLE" ? Boolean(candidate.taxInclusive) : false;

  const imageUrl = candidate.imageUrl ? String(candidate.imageUrl).trim() : "";
  if (imageUrl) {
    if (imageUrl.length > 500) {
      return { valid: false, message: "Image URL cannot exceed 500 characters." };
    }
    if (!imageUrl.startsWith("/") || imageUrl.startsWith("//")) {
      try {
        const parsed = new URL(imageUrl);
        if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
          return { valid: false, message: "Image URL must use http, https, or a relative path." };
        }
      } catch {
        return { valid: false, message: "Enter a valid image URL." };
      }
    }
  }

  const categoryId = candidate.categoryId ? String(candidate.categoryId).trim() : null;
  if (categoryId && !isValidUuid(categoryId)) {
    return { valid: false, message: "Invalid category ID format." };
  }

  const branchId = candidate.branchId ? String(candidate.branchId).trim() : null;
  if (branchId && !isValidUuid(branchId)) {
    return { valid: false, message: "Invalid branch ID format." };
  }

  let normalizedVariants = [];
  if (productType === "VARIANT") {
    if (!Array.isArray(candidate.variants) || candidate.variants.length === 0) {
      return {
        valid: false,
        message: "Variant products must include at least one variation.",
      };
    }
    const seenSkus = new Set();
    const seenBarcodes = new Set();
    for (const v of candidate.variants) {
      const vName = String(v?.name || "").trim();
      const vSku = String(v?.sku || "").trim().toUpperCase();
      const vBarcode = v?.barcode ? String(v.barcode).trim() : null;
      const vCost = Number(v?.costPrice ?? costPrice);
      const vSell = Number(v?.sellingPrice ?? sellingPrice);
      if (vName.length < 1 || vName.length > 80) {
        return { valid: false, message: "Each variant must have a name (1–80 chars)." };
      }
      if (!SKU_REGEX.test(vSku) || seenSkus.has(vSku)) {
        return {
          valid: false,
          message: "Each variant must have a unique valid SKU.",
        };
      }
      if (vBarcode) {
        if (seenBarcodes.has(vBarcode)) {
          return {
            valid: false,
            message: `Duplicate variant barcode "${vBarcode}". Each variant barcode must be unique.`,
          };
        }
        seenBarcodes.add(vBarcode);
      }
      if (!Number.isFinite(vCost) || vCost < 0 || !Number.isFinite(vSell) || vSell < 0) {
        return {
          valid: false,
          message: "Variant prices must be non-negative numbers.",
        };
      }
      if (vCost > vSell && !candidate.allowBelowCost) {
        return {
          valid: false,
          message: `Variant "${vName}" selling price cannot be less than cost price.`,
        };
      }
      seenSkus.add(vSku);
      normalizedVariants.push({
        name: vName,
        sku: vSku,
        barcode: vBarcode,
        costPrice: vCost,
        sellingPrice: vSell,
      });
    }
  }

  if (typeof candidate.isActive !== "boolean") {
    return { valid: false, message: "Product status (isActive) must be a boolean." };
  }

  return {
    valid: true,
    data: {
      name,
      sku,
      barcode: barcode || null,
      description: description || null,
      brand: brand || null,
      unit,
      productType,
      costPrice,
      sellingPrice,
      taxRate,
      taxInclusive,
      hsnCode: hsnCode || null,
      taxClassification,
      imageUrl: imageUrl || null,
      categoryId,
      branchId,
      variantsJson:
        productType === "VARIANT" ? JSON.stringify(normalizedVariants) : null,
      isActive: candidate.isActive,
    },
  };
}

export function validateProductCreatePayload(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { valid: false, message: "Invalid product payload." };
  }
  const unknown = Object.keys(body).filter((k) => !ALLOWED_PRODUCT_FIELDS.has(k));
  if (unknown.length > 0) {
    return { valid: false, message: "Unexpected fields in product payload." };
  }

  return validateNormalizedProductFields({
    ...body,
    unit: body.unit ?? "PCS",
    productType: body.productType ?? "SIMPLE",
    taxInclusive: body.taxInclusive ?? false,
    taxClassification: body.taxClassification ?? "TAXABLE",
    isActive: body.isActive ?? true,
  });
}

export function validateProductUpdatePayload(body, existing) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { valid: false, message: "Invalid product update payload." };
  }
  const unknown = Object.keys(body).filter((k) => !ALLOWED_PRODUCT_FIELDS.has(k));
  if (unknown.length > 0) {
    return { valid: false, message: "Unexpected fields in product update payload." };
  }
  if (Object.keys(body).length === 0) {
    return { valid: false, message: "At least one field must be provided to update." };
  }

  return validateNormalizedProductFields({
    name: body.name !== undefined ? body.name : existing.name,
    sku: body.sku !== undefined ? body.sku : existing.sku,
    barcode: body.barcode !== undefined ? body.barcode : existing.barcode,
    description: body.description !== undefined ? body.description : existing.description,
    brand: body.brand !== undefined ? body.brand : existing.brand,
    unit: body.unit !== undefined ? body.unit : existing.unit,
    productType: body.productType !== undefined ? body.productType : existing.productType,
    costPrice: body.costPrice !== undefined ? body.costPrice : existing.costPrice,
    sellingPrice: body.sellingPrice !== undefined ? body.sellingPrice : existing.sellingPrice,
    taxRate: body.taxRate !== undefined ? body.taxRate : existing.taxRate,
    taxInclusive: body.taxInclusive !== undefined ? body.taxInclusive : existing.taxInclusive,
    hsnCode: body.hsnCode !== undefined ? body.hsnCode : existing.hsnCode,
    taxClassification:
      body.taxClassification !== undefined
        ? body.taxClassification
        : existing.taxClassification || "TAXABLE",
    imageUrl: body.imageUrl !== undefined ? body.imageUrl : existing.imageUrl,
    categoryId: body.categoryId !== undefined ? body.categoryId : existing.categoryId,
    branchId: body.branchId !== undefined ? body.branchId : existing.branchId,
    variants:
      body.variants !== undefined
        ? body.variants
        : parseVariantsJson(existing.variantsJson),
    isActive: body.isActive !== undefined ? body.isActive : existing.isActive,
  });
}

export async function listCategoriesForBusiness(businessId, options = {}) {
  const data = await executeAdminGraphql(Q_LIST_CATEGORIES, { businessId });
  let categories = data?.productCategories || [];

  const search = String(options.search || "").trim().toLowerCase();
  if (search) {
    categories = categories.filter((c) =>
      [c.name, c.description]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(search))
    );
  }

  const status = String(options.status || "all").trim().toLowerCase();
  if (status === "active") categories = categories.filter((c) => c.isActive);
  if (status === "inactive") categories = categories.filter((c) => !c.isActive);

  categories.sort((a, b) => String(a.name).localeCompare(String(b.name)));
  return categories;
}

export async function getCategoryById(id) {
  const data = await executeAdminGraphql(Q_GET_CATEGORY, { id });
  return data?.productCategory || null;
}

export async function findCategoryByName(businessId, name) {
  const data = await executeAdminGraphql(Q_FIND_CATEGORY_BY_NAME, { businessId, name });
  return data?.productCategories?.[0] || null;
}

export async function createCategoryForBusiness(businessId, data) {
  const res = await executeAdminGraphql(M_CREATE_CATEGORY, {
    businessId,
    name: data.name,
    description: data.description,
    isActive: data.isActive,
  });
  const id = res?.productCategory_insert?.id;
  return id ? getCategoryById(id) : null;
}

export async function updateCategoryById(id, data) {
  await executeAdminGraphql(M_UPDATE_CATEGORY, {
    id,
    name: data.name,
    description: data.description,
    isActive: data.isActive,
    updatedAt: new Date().toISOString(),
  });
  return getCategoryById(id);
}

export async function validateProductRelations(businessId, categoryId, branchId) {
  if (categoryId) {
    const cat = await getCategoryById(categoryId);
    if (!cat || cat.businessId !== businessId) {
      return { ok: false, status: 403, message: "Selected category does not belong to this business." };
    }
  }
  if (branchId) {
    const brData = await executeAdminGraphql(Q_GET_BRANCH, { id: branchId });
    const branch = brData?.branch || null;
    if (!branch || branch.businessId !== businessId) {
      return { ok: false, status: 403, message: "Selected branch does not belong to this business." };
    }
  }
  return { ok: true };
}

export async function findDuplicateProduct(businessId, sku, barcode, excludeId = null) {
  const data = await executeAdminGraphql(Q_FIND_DUPLICATE_PRODUCT, {
    businessId,
    sku,
    barcode: barcode || "__no_barcode__",
  });

  const skuMatch = (data?.bySku || []).find((p) => p.id !== excludeId);
  if (skuMatch) {
    return {
      duplicate: true,
      message: `SKU "${sku}" is already used by another product in this business.`,
    };
  }

  if (barcode) {
    const bcMatch = (data?.byBarcode || []).find((p) => p.id !== excludeId);
    if (bcMatch) {
      return {
        duplicate: true,
        message: `Barcode "${barcode}" is already used by another product in this business.`,
      };
    }
  }

  return { duplicate: false };
}

export async function listProductsForBusiness(businessId, options = {}) {
  const data = await executeAdminGraphql(Q_LIST_PRODUCTS, { businessId });
  let products = (data?.products || []).map(normalizeProductRecord);
  const categories = data?.productCategories || [];
  const branches = data?.branches || [];

  if (options.restrictToAuthorized && Array.isArray(options.authorizedBranchIds)) {
    const allowed = new Set(options.authorizedBranchIds);
    products = products.filter((p) => !p.branchId || allowed.has(p.branchId));
  }

  const summary = {
    totalProducts: products.length,
    activeProducts: products.filter((p) => p.isActive).length,
    variantProducts: products.filter((p) => p.productType === "VARIANT").length,
    totalCategories: categories.length,
  };

  const search = String(options.search || "").trim().toLowerCase();
  if (search) {
    products = products.filter((p) =>
      [p.name, p.sku, p.barcode, p.brand, p.category?.name]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(search))
    );
  }

  const categoryId = String(options.categoryId || "all").trim();
  if (categoryId && categoryId !== "all") {
    products = products.filter((p) => p.categoryId === categoryId);
  }

  const branchId = String(options.branchId || "all").trim();
  if (branchId && branchId !== "all") {
    products = products.filter((p) => p.branchId === branchId);
  }

  const productType = String(options.productType || "ALL").trim().toUpperCase();
  if (productType && productType !== "ALL") {
    products = products.filter((p) => p.productType === productType);
  }

  const status = String(options.status || "all").trim().toLowerCase();
  if (status === "active") products = products.filter((p) => p.isActive);
  if (status === "inactive") products = products.filter((p) => !p.isActive);

  products.sort((a, b) => String(a.name).localeCompare(String(b.name)));

  const pageSize = Math.min(Math.max(Number(options.pageSize) || 10, 1), 50);
  const totalCount = products.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const page = Math.min(Math.max(Number(options.page) || 1, 1), totalPages);
  const offset = (page - 1) * pageSize;

  return {
    products: products.slice(offset, offset + pageSize),
    pagination: { page, pageSize, totalCount, totalPages },
    summary,
    categories: categories.sort((a, b) => String(a.name).localeCompare(String(b.name))),
    branches:
      options.restrictToAuthorized && Array.isArray(options.authorizedBranchIds)
        ? branches.filter((b) => options.authorizedBranchIds.includes(b.id))
        : branches,
  };
}

export async function getProductById(id) {
  const data = await executeAdminGraphql(Q_GET_PRODUCT, { id });
  return normalizeProductRecord(data?.product || null);
}

export async function createProductForBusiness(businessId, data) {
  const res = await executeAdminGraphql(M_CREATE_PRODUCT, {
    businessId,
    branchId: data.branchId,
    categoryId: data.categoryId,
    name: data.name,
    sku: data.sku,
    barcode: data.barcode,
    description: data.description,
    brand: data.brand,
    unit: data.unit,
    productType: data.productType,
    costPrice: data.costPrice,
    sellingPrice: data.sellingPrice,
    taxRate: data.taxRate,
    taxInclusive: data.taxInclusive,
    hsnCode: data.hsnCode,
    taxClassification: data.taxClassification,
    imageUrl: data.imageUrl,
    variantsJson: data.variantsJson,
    isActive: data.isActive,
  });
  const id = res?.product_insert?.id;
  return id ? getProductById(id) : null;
}

export async function updateProductById(id, data) {
  await executeAdminGraphql(M_UPDATE_PRODUCT, {
    id,
    branchId: data.branchId,
    categoryId: data.categoryId,
    name: data.name,
    sku: data.sku,
    barcode: data.barcode,
    description: data.description,
    brand: data.brand,
    unit: data.unit,
    productType: data.productType,
    costPrice: data.costPrice,
    sellingPrice: data.sellingPrice,
    taxRate: data.taxRate,
    taxInclusive: data.taxInclusive,
    hsnCode: data.hsnCode,
    taxClassification: data.taxClassification,
    imageUrl: data.imageUrl,
    variantsJson: data.variantsJson,
    isActive: data.isActive,
    updatedAt: new Date().toISOString(),
  });
  return getProductById(id);
}
