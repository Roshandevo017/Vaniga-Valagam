import { redirect } from "next/navigation";
import { canAccessPath, getDefaultRouteForRole } from "@/lib/auth/rbac";
import { getServerSession } from "@/lib/auth/session";
import { ProtectedShell } from "@/components/auth/ProtectedShell";
import { EmployeeManagementClient } from "@/components/employee/EmployeeManagementClient";

export default async function EmployeesDashboardPage() {
  const session = await getServerSession();
  if (!session.authenticated) {
    redirect("/login?reason=unauthenticated&next=/dashboard/employees");
  }
  if (
    !canAccessPath("/dashboard/employees", session.user.role, session.user.permissions)
  ) {
    redirect(`${getDefaultRouteForRole(session.user.role)}?denied=1`);
  }

  return (
    <ProtectedShell
      session={session}
      pageTitle="Employee Management"
      pageSubtitle="Manage staff accounts, branch assignments, and role-based permissions."
    >
      <EmployeeManagementClient currentUserId={session.user.id} />
    </ProtectedShell>
  );
}
