import { redirect } from "next/navigation";
import { canAccessPath, getDefaultRouteForRole } from "@/lib/auth/rbac";
import { getServerSession } from "@/lib/auth/session";
import { ProtectedShell } from "@/components/auth/ProtectedShell";
import { AdminTemplatesClient } from "@/components/admin/config/SaasConfigClients";

export default async function Page() {
  const session = await getServerSession();
  if (!session.authenticated) redirect("/login?reason=unauthenticated&next=/admin/notification-templates");
  if (!canAccessPath("/admin", session.user.role, session.user.permissions)) redirect(`${getDefaultRouteForRole(session.user.role)}?denied=1`);
  return <ProtectedShell session={session} pageTitle="Notification Templates" pageSubtitle="Edit email templates, preview variable tokens, and preserve version history."><AdminTemplatesClient /></ProtectedShell>;
}
