import StoreFrame from "@/components/shop/StoreFrame";
import { CustomerAuthCard } from "@/components/shop/CustomerAuthPages";

export default async function CustomerLoginPage({ params, searchParams }) {
  const { businessSlug } = await params;
  return (
    <StoreFrame slug={businessSlug} searchParams={searchParams}>
      <CustomerAuthCard mode="login" />
    </StoreFrame>
  );
}
