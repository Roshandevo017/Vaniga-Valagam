import { Suspense } from "react";
import { CustomerAuthCard } from "@/components/shop/CustomerAuthPages";

export const metadata = {
  title: "Create Customer Account | Vaniga Valagam",
};

export default function StandaloneCustomerRegisterPage() {
  return (
    <Suspense fallback={null}>
      <CustomerAuthCard mode="register" basePath="/customer" />
    </Suspense>
  );
}
