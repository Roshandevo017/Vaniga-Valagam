import StoreFrame from "@/components/shop/StoreFrame";
import ProductCompareClient from "@/components/shop/ProductCompareClient";

export default async function ComparePage({ params, searchParams }) {
  const { businessSlug } = await params;
  return (
    <StoreFrame slug={businessSlug} searchParams={searchParams}>
      <ProductCompareClient />
    </StoreFrame>
  );
}
