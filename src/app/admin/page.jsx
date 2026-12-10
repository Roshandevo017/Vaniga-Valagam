import { redirect } from "next/navigation";
import { canAccessPath, getDefaultRouteForRole } from "@/lib/auth/rbac";
import { getServerSession } from "@/lib/auth/session";
import { ProtectedShell } from "@/components/auth/ProtectedShell";
import { AdminOverviewClient } from "@/components/admin/AdminOverviewClient";

export default async function SuperAdminPage() {
  const session = await getServerSession();
  if (!session.authenticated) {
    redirect("/login?reason=unauthenticated&next=/admin");
  }
  if (!canAccessPath("/admin", session.user.role, session.user.permissions)) {
    redirect(`${getDefaultRouteForRole(session.user.role)}?denied=1`);
  }

  return (
    <ProtectedShell
      session={session}
      pageTitle="Super Admin Platform Console"
      pageSubtitle="Platform-level governance, tenant lifecycle, subscription oversight, and audit activity."
    >
      <AdminOverviewClient />
    </ProtectedShell>
  );
}
