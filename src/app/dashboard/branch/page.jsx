import { redirect } from "next/navigation";
import { canAccessPath, getDefaultRouteForRole } from "@/lib/auth/rbac";
import { getServerSession } from "@/lib/auth/session";
import { ProtectedShell } from "@/components/auth/ProtectedShell";
import { BranchManagementClient } from "@/components/branch/BranchManagementClient";

export default async function BranchDashboardPage() {
  const session = await getServerSession();
  if (!session.authenticated) {
    redirect("/login?reason=unauthenticated&next=/dashboard/branch");
  }
  if (!canAccessPath("/dashboard/branch", session.user.role, session.user.permissions)) {
    redirect(`${getDefaultRouteForRole(session.user.role)}?denied=1`);
  }

  return (
    <ProtectedShell
      session={session}
      pageTitle="Branch Management"
      pageSubtitle="Create, inspect, and manage branches for your authorized business."
    >
      <BranchManagementClient />
    </ProtectedShell>
  );
}
