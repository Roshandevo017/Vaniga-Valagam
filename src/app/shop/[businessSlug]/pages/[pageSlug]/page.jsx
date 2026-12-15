import StoreFrame from "@/components/shop/StoreFrame";
import { notFound } from "next/navigation";
import { parseSafePageBlocks } from "@/lib/shop/pages";
import { getPublicStorePageBySlug } from "@/lib/shop/public-service";
import { buildCanonicalUrl } from "@/lib/shop/seo";

export async function generateMetadata({ params }) {
  const { businessSlug, pageSlug } = await params;
  const res = await getPublicStorePageBySlug(businessSlug, pageSlug);
  if (!res.ok) {
    return {
      title: "Page Not Found | Vaniga Valagam",
      robots: { index: false, follow: false },
    };
  }

  const { shop, page } = res.data;
  const seo = shop.seo || {};
  const title = page.seoTitle || `${page.title} | ${shop.shopName}`;
  const description = page.seoDescription || shop.tagline || shop.description || "";
  const canonical = buildCanonicalUrl(
    seo.canonicalBaseUrl,
    `/shop/${shop.slug}/pages/${page.slug}`
  );
  const canIndex = Boolean(seo.allowIndexing !== false && !page.noIndex);
  const ogImage = seo.ogImageUrl || shop.bannerUrl || shop.logoUrl || undefined;

  return {
    title,
    description,
    alternates: { canonical },
    robots: { index: canIndex, follow: canIndex },
    openGraph: {
      title,
      description,
      url: canonical,
      siteName: shop.shopName,
      type: "article",
      ...(ogImage ? { images: [{ url: ogImage }] } : {}),
    },
  };
}

export default async function PublicStoreCustomPage({ params, searchParams }) {
  const { businessSlug, pageSlug } = await params;
  const res = await getPublicStorePageBySlug(businessSlug, pageSlug);
  if (!res.ok) {
    notFound();
  }

  const { shop, page } = res.data;
  const blocks = parseSafePageBlocks(page.content);

  return (
    <StoreFrame slug={shop.slug} searchParams={searchParams}><div className="mx-auto max-w-4xl px-4 py-8"><article className="space-y-4 rounded-[var(--radius-xl)] border border-border bg-surface p-6 shadow-[var(--shadow-card)] sm:p-8">
        <header className="border-b border-border pb-4">
          <h1 className="text-2xl font-bold text-ink sm:text-3xl">{page.title}</h1>
          {page.seoDescription ? (
            <p className="mt-2 text-sm text-ink-muted">{page.seoDescription}</p>
          ) : null}
        </header>

        <div className="space-y-3 text-sm leading-relaxed text-ink-muted">
          {blocks.map((block, idx) => {
            if (block.type === "h1") {
              return (
                <h2 key={idx} className="pt-2 text-xl font-bold text-ink">
                  {block.text}
                </h2>
              );
            }
            if (block.type === "h2") {
              return (
                <h3 key={idx} className="pt-2 text-base font-semibold text-ink">
                  {block.text}
                </h3>
              );
            }
            if (block.type === "list") {
              return (
                <ul key={idx} className="list-disc space-y-1 pl-5">
                  {block.items.map((item, itemIdx) => (
                    <li key={itemIdx}>{item}</li>
                  ))}
                </ul>
              );
            }
            return <p key={idx}>{block.text}</p>;
          })}
        </div>
      </article></div></StoreFrame>
  );
}
