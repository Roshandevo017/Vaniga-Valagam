import { redirect } from "next/navigation";
import { canAccessPath, getDefaultRouteForRole } from "@/lib/auth/rbac";
import { getServerSession } from "@/lib/auth/session";
import { ProtectedShell } from "@/components/auth/ProtectedShell";
import { AdminSubscriptionsClient } from "@/components/admin/AdminSubscriptionsClient";

export default async function AdminSubscriptionsPage() {
  const session = await getServerSession();
  if (!session.authenticated) {
    redirect("/login?reason=unauthenticated&next=/admin/subscriptions");
  }
  if (!canAccessPath("/admin", session.user.role, session.user.permissions)) {
    redirect(`${getDefaultRouteForRole(session.user.role)}?denied=1`);
  }

  return (
    <ProtectedShell
      session={session}
      pageTitle="Subscription Oversight"
      pageSubtitle="Review and manage tenant subscription plans, quotas, and statuses."
    >
      <AdminSubscriptionsClient />
    </ProtectedShell>
  );
}
