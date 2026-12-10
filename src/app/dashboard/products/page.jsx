import { redirect } from "next/navigation";
import { canAccessPath, getDefaultRouteForRole } from "@/lib/auth/rbac";
import { getServerSession } from "@/lib/auth/session";
import { ProtectedShell } from "@/components/auth/ProtectedShell";
import { ProductManagementClient } from "@/components/product/ProductManagementClient";

export default async function ProductsDashboardPage() {
  const session = await getServerSession();
  if (!session.authenticated) {
    redirect("/login?reason=unauthenticated&next=/dashboard/products");
  }
  if (
    !canAccessPath("/dashboard/products", session.user.role, session.user.permissions)
  ) {
    redirect(`${getDefaultRouteForRole(session.user.role)}?denied=1`);
  }

  return (
    <ProtectedShell
      session={session}
      pageTitle="Product Management"
      pageSubtitle="Manage products, categories, pricing, tax rates, and variations."
    >
      <ProductManagementClient />
    </ProtectedShell>
  );
}
