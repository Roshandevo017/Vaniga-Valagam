import { redirect } from "next/navigation";
import { canAccessPath, getDefaultRouteForRole } from "@/lib/auth/rbac";
import { getServerSession } from "@/lib/auth/session";
import { ProtectedShell } from "@/components/auth/ProtectedShell";
import { SupplierManagementClient } from "@/components/supplier/SupplierManagementClient";

export default async function SuppliersDashboardPage() {
  const session = await getServerSession();
  if (!session.authenticated) {
    redirect("/login?reason=unauthenticated&next=/dashboard/suppliers");
  }
  if (
    !canAccessPath("/dashboard/suppliers", session.user.role, session.user.permissions)
  ) {
    redirect(`${getDefaultRouteForRole(session.user.role)}?denied=1`);
  }

  return (
    <ProtectedShell
      session={session}
      pageTitle="Supplier Management"
      pageSubtitle="Manage vendors, tax IDs, outstanding balances, and procurement notes."
    >
      <SupplierManagementClient />
    </ProtectedShell>
  );
}
