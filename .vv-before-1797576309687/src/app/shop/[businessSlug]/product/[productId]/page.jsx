import StoreFrame from "@/components/shop/StoreFrame";
import { notFound } from "next/navigation";
import { getPublicProductById } from "@/lib/shop/public-service";
import { buildCanonicalUrl, buildProductJsonLd } from "@/lib/shop/seo";
import PublicProductDetailClient from "@/components/shop/PublicProductDetailClient";

export async function generateMetadata({ params, searchParams }) {
  const { businessSlug, productId } = await params;
  const branch = (await searchParams)?.branch;
  const res = await getPublicProductById(businessSlug, productId, branch);
  if (!res.ok) {
    return {
      title: "Product Not Found | Vaniga Valagam",
      robots: { index: false, follow: false },
    };
  }

  const { shop, product } = res.data;
  const seo = shop.seo || {};
  const title = product.seoTitle || `${product.name} | ${shop.shopName}`;
  const description =
    product.seoDescription ||
    product.description ||
    `Buy ${product.name} online from ${shop.shopName}.`;
  const canonical = buildCanonicalUrl(
    seo.canonicalBaseUrl,
    `/shop/${shop.slug}/product/${product.id}`
  );
  const ogImage = product.imageUrl || seo.ogImageUrl || shop.logoUrl || undefined;
  const allowIndexing = seo.allowIndexing !== false;

  return {
    title,
    description,
    ...(product.seoKeywords ? { keywords: product.seoKeywords } : {}),
    alternates: { canonical },
    robots: { index: allowIndexing, follow: allowIndexing },
    openGraph: {
      title,
      description,
      url: canonical,
      siteName: shop.shopName,
      type: "website",
      ...(ogImage ? { images: [{ url: ogImage }] } : {}),
    },
  };
}

export default async function PublicProductPage({ params, searchParams }) {
  const { businessSlug, productId } = await params;
  const branch = (await searchParams)?.branch;
  const res = await getPublicProductById(businessSlug, productId, branch);
  if (!res.ok) {
    notFound();
  }

  const { shop, product } = res.data;
  const canonicalUrl = buildCanonicalUrl(
    shop.seo?.canonicalBaseUrl,
    `/shop/${shop.slug}/product/${product.id}`
  );
  const jsonLd = buildProductJsonLd({ shop, product, canonicalUrl });

  return (
    <>
      {jsonLd ? (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
        />
      ) : null}
      <StoreFrame detail={productId} slug={businessSlug} searchParams={searchParams}><PublicProductDetailClient productId={productId} /></StoreFrame>
    </>
  );
}
