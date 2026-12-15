import { Suspense } from "react";
import { CustomerAuthCard } from "@/components/shop/CustomerAuthPages";

export const metadata = {
  title: "Reset Password | Vaniga Valagam",
};

export default function StandaloneCustomerForgotPasswordPage() {
  return (
    <Suspense fallback={null}>
      <CustomerAuthCard mode="forgot-password" basePath="/customer" />
    </Suspense>
  );
}
