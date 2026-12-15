export const DEFAULT_STORE_SEO = {
  metaTitle: "",
  metaDescription: "",
  metaKeywords: "",
  canonicalBaseUrl: "",
  ogTitle: "",
  ogDescription: "",
  ogImageUrl: "",
  allowIndexing: true,
  includeProductsInSitemap: true,
  includePagesInSitemap: true,
  includeCategoriesInSitemap: true,
};

function cleanSingleLine(value, maxLen) {
  if (value === null || value === undefined) return "";
  return String(value).replace(/\r\n/g, " ").replace(/\n+/g, " ").trim().slice(0, maxLen);
}

export function isValidSafeHttpOrRelativeUrl(value) {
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

export function normalizeCanonicalBaseUrl(value) {
  const trimmed = cleanSingleLine(value, 255);
  if (!trimmed) return "";
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    return `${parsed.origin}${parsed.pathname.replace(/\/+$/, "")}`;
  } catch {
    return null;
  }
}

export function normalizeStoreSeo(rawSeo) {
  const src = rawSeo && typeof rawSeo === "object" ? rawSeo : {};
  const normalizedBase = normalizeCanonicalBaseUrl(src.canonicalBaseUrl || "");
  return {
    metaTitle: cleanSingleLine(src.metaTitle || "", 120),
    metaDescription: cleanSingleLine(src.metaDescription || "", 160),
    metaKeywords: cleanSingleLine(src.metaKeywords || "", 200),
    canonicalBaseUrl: normalizedBase || "",
    ogTitle: cleanSingleLine(src.ogTitle || "", 120),
    ogDescription: cleanSingleLine(src.ogDescription || "", 200),
    ogImageUrl: cleanSingleLine(src.ogImageUrl || "", 500),
    allowIndexing: src.allowIndexing !== false,
    includeProductsInSitemap: src.includeProductsInSitemap !== false,
    includePagesInSitemap: src.includePagesInSitemap !== false,
    includeCategoriesInSitemap: src.includeCategoriesInSitemap !== false,
  };
}

export function validateStoreSeoPayload(input) {
  const fieldErrors = {};
  const metaTitle = cleanSingleLine(input?.metaTitle || "", 120);
  const metaDescription = cleanSingleLine(input?.metaDescription || "", 160);
  const metaKeywords = cleanSingleLine(input?.metaKeywords || "", 200);
  const rawCanonical = cleanSingleLine(input?.canonicalBaseUrl || "", 255);
  const ogTitle = cleanSingleLine(input?.ogTitle || "", 120);
  const ogDescription = cleanSingleLine(input?.ogDescription || "", 200);
  const ogImageUrl = cleanSingleLine(input?.ogImageUrl || "", 500);

  let canonicalBaseUrl = "";
  if (rawCanonical) {
    const normalized = normalizeCanonicalBaseUrl(rawCanonical);
    if (!normalized) {
      fieldErrors.canonicalBaseUrl =
        "Canonical base URL must be a valid http:// or https:// URL (e.g. https://shop.example.com).";
    } else {
      canonicalBaseUrl = normalized;
    }
  }

  if (ogImageUrl && !isValidSafeHttpOrRelativeUrl(ogImageUrl)) {
    fieldErrors.ogImageUrl = "Open Graph image URL must start with http://, https://, or /.";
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
      metaTitle,
      metaDescription,
      metaKeywords,
      canonicalBaseUrl,
      ogTitle,
      ogDescription,
      ogImageUrl,
      allowIndexing: input?.allowIndexing !== false,
      includeProductsInSitemap: input?.includeProductsInSitemap !== false,
      includePagesInSitemap: input?.includePagesInSitemap !== false,
      includeCategoriesInSitemap: input?.includeCategoriesInSitemap !== false,
    },
  };
}

export function getPlatformBaseUrl() {
  const raw =
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.APP_BASE_URL ||
    "http://localhost:3000";
  return String(raw).replace(/\/+$/, "");
}

export function buildCanonicalUrl(customBaseUrl, routePath) {
  const base = normalizeCanonicalBaseUrl(customBaseUrl) || getPlatformBaseUrl();
  const cleanPath = `/${String(routePath || "").replace(/^\/+/, "").replace(/\/+$/, "")}`;
  return `${base}${cleanPath === "/" ? "" : cleanPath}`;
}

export function buildProductJsonLd({ shop, product, canonicalUrl }) {
  if (!shop || !product) return null;
  const images = [product.imageUrl, ...(product.galleryImages || [])].filter(Boolean);
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.seoTitle || product.name,
    description:
      product.seoDescription ||
      product.description ||
      `${product.name} available at ${shop.shopName}`,
    sku: product.sku || undefined,
    category: product.category || undefined,
    image: images.length > 0 ? images : undefined,
    brand: {
      "@type": "Brand",
      name: shop.shopName,
    },
    offers: {
      "@type": "Offer",
      url: canonicalUrl,
      priceCurrency: shop.currency || "INR",
      price: Number(product.sellingPrice || 0).toFixed(2),
      availability: product.inStock
        ? "https://schema.org/InStock"
        : "https://schema.org/OutOfStock",
      seller: {
        "@type": "Organization",
        name: shop.shopName,
      },
    },
  };
}
