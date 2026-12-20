import { redirect } from "next/navigation";
import { canAccessPath, getDefaultRouteForRole } from "@/lib/auth/rbac";
import { getServerSession } from "@/lib/auth/session";
import { ProtectedShell } from "@/components/auth/ProtectedShell";
import { AdminTenantsClient } from "@/components/admin/AdminTenantsClient";

export default async function AdminTenantsPage() {
  const session = await getServerSession();
  if (!session.authenticated) {
    redirect("/login?reason=unauthenticated&next=/admin/tenants");
  }
  if (!canAccessPath("/admin", session.user.role, session.user.permissions)) {
    redirect(`${getDefaultRouteForRole(session.user.role)}?denied=1`);
  }

  return (
    <ProtectedShell
      session={session}
      pageTitle="Tenant Management"
      pageSubtitle="Centralized multi-tenant directory, usage oversight, and lifecycle controls."
    >
      <AdminTenantsClient />
    </ProtectedShell>
  );
}
