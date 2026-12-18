import { PublicCartProvider } from "@/components/shop/PublicCartContext";
import { getPublicShopBySlug } from "@/lib/shop/public-service";

export async function generateMetadata({ params }) {
  const { businessSlug } = await params;
  const res = await getPublicShopBySlug(businessSlug);
  const faviconUrl = res.ok ? res.data?.shop?.faviconUrl : "";
  if (!faviconUrl) return {};
  return {
    icons: {
      icon: faviconUrl,
    },
  };
}

export default async function PublicShopLayout({ children, params }) {
  const { businessSlug } = await params;
  return <PublicCartProvider key={businessSlug} businessSlug={businessSlug}>{children}</PublicCartProvider>;
}
