import { getPublicShopBySlug } from "@/lib/shop/public-service";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }) {
  const { businessSlug } = await params;
  const res = await getPublicShopBySlug(businessSlug, null, true);
  const faviconUrl = res.ok ? res.data?.shop?.faviconUrl : "";
  if (!faviconUrl) return {};
  return {
    icons: {
      icon: faviconUrl,
    },
  };
}

export default async function PublicShopLayout({ children, params }) {
  return children;
}
