import StoreFrame from "@/components/shop/StoreFrame";
import { CustomerAccountView } from "@/components/shop/CustomerAccountPages";

export default async function CustomerAccountPage({ params, searchParams }) {
  const { businessSlug } = await params;
  return (
    <StoreFrame slug={businessSlug} searchParams={searchParams}>
      <CustomerAccountView section="overview" />
    </StoreFrame>
  );
}
