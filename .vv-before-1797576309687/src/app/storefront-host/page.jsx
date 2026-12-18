import { PublicCartProvider } from "@/components/shop/PublicCartContext";
import { cache } from "react";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";
import { resolveStorefrontHost } from "@/lib/shop/domain";
import ShopPage, { generateMetadata as shopMetadata } from "../shop/[businessSlug]/page";
import HomePage, { metadata as landingMetadata } from "../page";

const resolveShop = cache(async () => {
  const request = await headers();
  const domain = resolveStorefrontHost(request.get("x-forwarded-host") || request.get("host"));
  if (domain.type !== "custom") notFound();
  const data = await executeAdminGraphql(`query ActiveStoreHost($host: String!) {
    storeDomains(where: { hostname: {eq: $host} }, limit: 1) {
      businessId isActive verificationStatus sslStatus
    }
  }`, { host: domain.host });
  const record = data.storeDomains?.[0];
  if (!record) return null;
  if (!record.isActive || record.verificationStatus !== "VERIFIED" || record.sslStatus !== "ACTIVE") notFound();
  const shop = await executeAdminGraphql(`query ShopForHost($id: UUID!) {
    onlineShops(where: {businessId: {eq: $id}}, limit: 1) { slug }
  }`, { id: record.businessId });
  const businessSlug = shop.onlineShops?.[0]?.slug;
  if (!businessSlug) notFound();
  return { businessSlug };
});

export async function generateMetadata() {
  const params = await resolveShop();
  return params ? shopMetadata({ params }) : landingMetadata;
}

export default async function StorefrontHost({ searchParams }) {
  const params = await resolveShop();
  return params ? <PublicCartProvider key={params.businessSlug} businessSlug={params.businessSlug}><ShopPage params={params} searchParams={searchParams} /></PublicCartProvider> : <HomePage />;
}
