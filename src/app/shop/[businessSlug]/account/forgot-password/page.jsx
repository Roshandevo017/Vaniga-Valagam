import StoreFrame from "@/components/shop/StoreFrame";
import { CustomerAuthCard } from "@/components/shop/CustomerAuthPages";

export default async function CustomerForgotPasswordPage({ params, searchParams }) {
  const { businessSlug } = await params;
  return (
    <StoreFrame slug={businessSlug} searchParams={searchParams}>
      <CustomerAuthCard mode="forgot-password" />
    </StoreFrame>
  );
}
