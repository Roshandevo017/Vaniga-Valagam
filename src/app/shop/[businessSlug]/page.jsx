import StoreFrame from "@/components/shop/StoreFrame";
import { getPublicShopBySlug } from "@/lib/shop/public-service";
import { buildCanonicalUrl } from "@/lib/shop/seo";

export async function generateMetadata({ params }) {
  const { businessSlug } = await params;
  const res = await getPublicShopBySlug(businessSlug, null, true);
  if (!res.ok) {
    return {
      title: "Shop Not Found | Vaniga Valagam",
      robots: { index: false, follow: false },
    };
  }

  const { shop } = res.data;
  const seo = shop.seo || {};
  const title = seo.metaTitle || `${shop.shopName} | Storefront`;
  const description = seo.metaDescription || shop.tagline || shop.description || "Discover products and nearby branch availability.";
  const canonical = buildCanonicalUrl(seo.canonicalBaseUrl, `/shop/${shop.slug}`);
  const ogTitle = seo.ogTitle || title;
  const ogDescription = seo.ogDescription || description;
  const ogImage = seo.ogImageUrl || shop.bannerUrl || shop.logoUrl || undefined;
  const allowIndexing = seo.allowIndexing !== false;

  return {
    title,
    description,
    ...(seo.metaKeywords ? { keywords: seo.metaKeywords } : {}),
    alternates: { canonical },
    robots: { index: allowIndexing, follow: allowIndexing },
    openGraph: {
      title: ogTitle,
      description: ogDescription,
      url: canonical,
      siteName: shop.shopName,
      type: "website",
      ...(ogImage ? { images: [{ url: ogImage }] } : {}),
    },
  };
}

export default async function PublicShopPage({ params, searchParams }) {
  const { businessSlug } = await params;
  return <StoreFrame slug={businessSlug} searchParams={searchParams} home />;
}
