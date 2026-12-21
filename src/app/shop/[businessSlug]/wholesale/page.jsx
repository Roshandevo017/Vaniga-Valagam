import { B2bStorefrontClient } from "@/components/shop/B2bStorefrontClient";

export default async function WholesaleStorefrontPage({ params }) {
  const { businessSlug } = await params;
  return <B2bStorefrontClient businessSlug={businessSlug} />;
}
