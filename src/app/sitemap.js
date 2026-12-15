import { getAllPublishedShopsForSitemap } from "@/lib/shop/public-service";
import { buildCanonicalUrl, getPlatformBaseUrl } from "@/lib/shop/seo";

export const dynamic = "force-dynamic";

export default async function sitemap() {
  const baseUrl = getPlatformBaseUrl();
  const seenUrls = new Set();
  const entries = [];

  const pushUnique = (url, lastModified, changeFrequency, priority) => {
    if (!url || seenUrls.has(url)) return;
    seenUrls.add(url);
    entries.push({
      url,
      lastModified: lastModified ? new Date(lastModified) : new Date(),
      changeFrequency,
      priority,
    });
  };

  pushUnique(`${baseUrl}/`, new Date(), "weekly", 1.0);

  const shops = await getAllPublishedShopsForSitemap();
  for (const shop of shops) {
    const storeUrl = buildCanonicalUrl(shop.customBase, `/shop/${shop.slug}`);
    pushUnique(storeUrl, shop.updatedAt, "daily", 0.9);

    for (const page of shop.pages || []) {
      const pageUrl = buildCanonicalUrl(
        shop.customBase,
        `/shop/${shop.slug}/pages/${page.slug}`
      );
      pushUnique(pageUrl, page.updatedAt || shop.updatedAt, "weekly", 0.7);
    }

    for (const product of shop.products || []) {
      const prodUrl = buildCanonicalUrl(
        shop.customBase,
        `/shop/${shop.slug}/product/${product.id}`
      );
      pushUnique(prodUrl, product.updatedAt || shop.updatedAt, "daily", 0.8);
    }
  }

  return entries;
}
