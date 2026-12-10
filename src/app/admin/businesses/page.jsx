import { redirect } from "next/navigation";
import { canAccessPath, getDefaultRouteForRole } from "@/lib/auth/rbac";
import { getServerSession } from "@/lib/auth/session";
import { ProtectedShell } from "@/components/auth/ProtectedShell";
import { AdminBusinessesClient } from "@/components/admin/AdminBusinessesClient";

export default async function AdminBusinessesPage() {
  const session = await getServerSession();
  if (!session.authenticated) {
    redirect("/login?reason=unauthenticated&next=/admin/businesses");
  }
  if (!canAccessPath("/admin", session.user.role, session.user.permissions)) {
    redirect(`${getDefaultRouteForRole(session.user.role)}?denied=1`);
  }

  return (
    <ProtectedShell
      session={session}
      pageTitle="Registered Businesses"
      pageSubtitle="Search, inspect, and manage tenant business accounts."
    >
      <AdminBusinessesClient />
    </ProtectedShell>
  );
}
