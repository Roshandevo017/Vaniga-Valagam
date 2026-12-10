import { redirect } from "next/navigation";
import { canAccessPath, getDefaultRouteForRole } from "@/lib/auth/rbac";
import { getServerSession } from "@/lib/auth/session";
import { ProtectedShell } from "@/components/auth/ProtectedShell";
import { CustomerManagementClient } from "@/components/crm/CustomerManagementClient";

export default async function CustomersDashboardPage() {
  const session = await getServerSession();
  if (!session.authenticated) {
    redirect("/login?reason=unauthenticated&next=/dashboard/customers");
  }
  if (
    !canAccessPath("/dashboard/customers", session.user.role, session.user.permissions)
  ) {
    redirect(`${getDefaultRouteForRole(session.user.role)}?denied=1`);
  }

  return (
    <ProtectedShell
      session={session}
      pageTitle="Customer CRM"
      pageSubtitle="Manage customer profiles, segmentation, loyalty points, and purchase summaries."
    >
      <CustomerManagementClient />
    </ProtectedShell>
  );
}
