import { redirect } from "next/navigation";
import { canAccessPath, getDefaultRouteForRole } from "@/lib/auth/rbac";
import { getServerSession } from "@/lib/auth/session";
import { ProtectedShell } from "@/components/auth/ProtectedShell";
import { PurchaseManagementClient } from "@/components/purchase/PurchaseManagementClient";

export default async function PurchasesDashboardPage() {
  const session = await getServerSession();
  if (!session.authenticated) {
    redirect("/login?reason=unauthenticated&next=/dashboard/purchases");
  }
  if (
    !canAccessPath("/dashboard/purchases", session.user.role, session.user.permissions)
  ) {
    redirect(`${getDefaultRouteForRole(session.user.role)}?denied=1`);
  }

  return (
    <ProtectedShell
      session={session}
      pageTitle="Purchase Management"
      pageSubtitle="Create purchase orders, approve procurement, receive stock, and record supplier payments."
    >
      <PurchaseManagementClient />
    </ProtectedShell>
  );
}
