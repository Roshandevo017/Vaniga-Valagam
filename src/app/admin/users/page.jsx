import { redirect } from "next/navigation";
import { canAccessPath, getDefaultRouteForRole } from "@/lib/auth/rbac";
import { getServerSession } from "@/lib/auth/session";
import { ProtectedShell } from "@/components/auth/ProtectedShell";
import { AdminUsersClient } from "@/components/admin/AdminUsersClient";

export default async function AdminUsersPage() {
  const session = await getServerSession();
  if (!session.authenticated) {
    redirect("/login?reason=unauthenticated&next=/admin/users");
  }
  if (!canAccessPath("/admin", session.user.role, session.user.permissions)) {
    redirect(`${getDefaultRouteForRole(session.user.role)}?denied=1`);
  }

  return (
    <ProtectedShell
      session={session}
      pageTitle="Platform User Management"
      pageSubtitle="View platform users, business associations, and account status."
    >
      <AdminUsersClient />
    </ProtectedShell>
  );
}
