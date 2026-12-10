import { redirect } from "next/navigation";
import { canAccessPath, getDefaultRouteForRole } from "@/lib/auth/rbac";
import { getServerSession } from "@/lib/auth/session";
import { ProtectedShell } from "@/components/auth/ProtectedShell";
import { InventoryManagementClient } from "@/components/inventory/InventoryManagementClient";

export default async function InventoryDashboardPage() {
  const session = await getServerSession();
  if (!session.authenticated) {
    redirect("/login?reason=unauthenticated&next=/dashboard/inventory");
  }
  if (
    !canAccessPath("/dashboard/inventory", session.user.role, session.user.permissions)
  ) {
    redirect(`${getDefaultRouteForRole(session.user.role)}?denied=1`);
  }

  return (
    <ProtectedShell
      session={session}
      pageTitle="Inventory Management"
      pageSubtitle="Track stock on hand, adjustments, inter-branch transfers, low-stock alerts, and movement history."
    >
      <InventoryManagementClient />
    </ProtectedShell>
  );
}
