import { redirect } from "next/navigation";
import { canAccessPath, getDefaultRouteForRole } from "@/lib/auth/rbac";
import { getServerSession } from "@/lib/auth/session";
import { ProtectedShell } from "@/components/auth/ProtectedShell";
import { AdminMessagingClient } from "@/components/admin/messaging/AdminMessagingClient";

export default async function AdminMessagingPage() {
  const session = await getServerSession();
  if (!session.authenticated) {
    redirect("/login?reason=unauthenticated&next=/admin/messaging");
  }
  if (!canAccessPath("/admin", session.user.role, session.user.permissions)) {
    redirect(`${getDefaultRouteForRole(session.user.role)}?denied=1`);
  }
  return (
    <ProtectedShell
      session={session}
      pageTitle="WhatsApp Messaging Engine"
      pageSubtitle="Global provider configuration, business integration status, usage analytics, template approvals, and delivery health."
    >
      <AdminMessagingClient />
    </ProtectedShell>
  );
}
