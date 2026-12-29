import { redirect } from "next/navigation";
import { canAccessPath, getDefaultRouteForRole } from "@/lib/auth/rbac";
import { getServerSession } from "@/lib/auth/session";
import { ProtectedShell } from "@/components/auth/ProtectedShell";
import { AdminGovernanceNotificationsClient } from "@/components/admin/AdminGovernanceNotificationsClient";

export default async function AdminNotificationsPage() {
  const session = await getServerSession();
  if (!session.authenticated) {
    redirect("/login?reason=unauthenticated&next=/admin/notifications");
  }
  if (!canAccessPath("/admin", session.user.role, session.user.permissions)) {
    redirect(`${getDefaultRouteForRole(session.user.role)}?denied=1`);
  }

  return (
    <ProtectedShell
      session={session}
      pageTitle="Business Notification Center"
      pageSubtitle="Monitor in-app and email governance notification deliveries across all businesses and retry eligible failures."
    >
      <AdminGovernanceNotificationsClient />
    </ProtectedShell>
  );
}
