import { redirect } from "next/navigation";
import { canAccessPath, getDefaultRouteForRole } from "@/lib/auth/rbac";
import { getServerSession } from "@/lib/auth/session";
import { ProtectedShell } from "@/components/auth/ProtectedShell";
import { ProductDetailClient } from "@/components/product/ProductDetailClient";

export default async function ProductDetailPage({ params }) {
  const { productId } = await params;
  const session = await getServerSession();
  if (!session.authenticated) {
    redirect(`/login?reason=unauthenticated&next=/dashboard/products/${productId}`);
  }
  if (
    !canAccessPath("/dashboard/products", session.user.role, session.user.permissions)
  ) {
    redirect(`${getDefaultRouteForRole(session.user.role)}?denied=1`);
  }

  return (
    <ProtectedShell
      session={session}
      pageTitle="Product Details"
      pageSubtitle="Inspect and update product details, pricing, tax, and variations."
    >
      <ProductDetailClient productId={productId} />
    </ProtectedShell>
  );
}
