import { redirect } from "next/navigation";
import { canAccessPath, getDefaultRouteForRole } from "@/lib/auth/rbac";
import { getServerSession } from "@/lib/auth/session";
import { ProtectedShell } from "@/components/auth/ProtectedShell";
import { NotificationsClient } from "@/components/notifications/NotificationsClient";

export default async function NotificationsPage() {
  const session = await getServerSession();
  if (!session.authenticated) {
    redirect("/login?reason=unauthenticated&next=/dashboard/notifications");
  }
  if (
    !canAccessPath(
      "/dashboard/notifications",
      session.user.role,
      session.user.permissions
    )
  ) {
    redirect(`${getDefaultRouteForRole(session.user.role)}?denied=1`);
  }

  return (
    <ProtectedShell
      session={session}
      pageTitle="Notification Center"
      pageSubtitle="View alerts, sales and purchase updates, and manage your notification preferences."
    >
      <NotificationsClient />
    </ProtectedShell>
  );
}
