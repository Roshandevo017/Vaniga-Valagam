import { Suspense } from "react";
import { CustomerAuthCard } from "@/components/shop/CustomerAuthPages";

export const metadata = {
  title: "Customer Sign In | Vaniga Valagam",
};

export default function StandaloneCustomerLoginPage() {
  return (
    <Suspense fallback={null}>
      <CustomerAuthCard mode="login" basePath="/customer" />
    </Suspense>
  );
}
