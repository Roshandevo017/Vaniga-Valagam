import { redirect } from "next/navigation";
import { canAccessPath, getDefaultRouteForRole } from "@/lib/auth/rbac";
import { getServerSession } from "@/lib/auth/session";
import { ProtectedShell } from "@/components/auth/ProtectedShell";
import { SupplierDetailClient } from "@/components/supplier/SupplierDetailClient";

export default async function SupplierDetailPage({ params }) {
  const { supplierId } = await params;
  const session = await getServerSession();
  if (!session.authenticated) {
    redirect(`/login?reason=unauthenticated&next=/dashboard/suppliers/${supplierId}`);
  }
  if (
    !canAccessPath("/dashboard/suppliers", session.user.role, session.user.permissions)
  ) {
    redirect(`${getDefaultRouteForRole(session.user.role)}?denied=1`);
  }

  return (
    <ProtectedShell
      session={session}
      pageTitle="Supplier Profile"
      pageSubtitle="View vendor details, outstanding amounts, purchase history, and notes."
    >
      <SupplierDetailClient supplierId={supplierId} />
    </ProtectedShell>
  );
}
