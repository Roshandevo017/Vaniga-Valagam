import StoreFrame from "@/components/shop/StoreFrame";
import StoreContactClient from "@/components/shop/StoreContactClient";

export default async function StoreContactPage({ params, searchParams }) {
  const { businessSlug } = await params;
  return (
    <StoreFrame slug={businessSlug} searchParams={searchParams}>
      <StoreContactClient />
    </StoreFrame>
  );
}
