import { redirect } from "next/navigation";
import { canAccessPath, getDefaultRouteForRole } from "@/lib/auth/rbac";
import { getServerSession } from "@/lib/auth/session";
import { ProtectedShell } from "@/components/auth/ProtectedShell";
import { NotificationDetailClient } from "@/components/notifications/NotificationDetailClient";

export default async function NotificationDetailPage({ params }) {
  const resolvedParams = await params;
  const notificationId = resolvedParams?.notificationId;
  const session = await getServerSession();
  if (!session.authenticated) {
    redirect(
      `/login?reason=unauthenticated&next=/dashboard/notifications/${notificationId}`
    );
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
      pageTitle="Notification Details"
      pageSubtitle="Review full alert information and related activity."
    >
      <NotificationDetailClient notificationId={notificationId} />
    </ProtectedShell>
  );
}
