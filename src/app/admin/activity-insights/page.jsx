import { redirect } from "next/navigation";
import { canAccessPath, getDefaultRouteForRole } from "@/lib/auth/rbac";
import { getServerSession } from "@/lib/auth/session";
import { ProtectedShell } from "@/components/auth/ProtectedShell";
import { AdminActivityInsightsClient } from "@/components/admin/intelligence/IntelligenceClients";

export default async function Page() {
  const session = await getServerSession();
  if (!session.authenticated) redirect("/login?reason=unauthenticated&next=/admin/activity-insights");
  if (!canAccessPath("/admin", session.user.role, session.user.permissions)) redirect(`${getDefaultRouteForRole(session.user.role)}?denied=1`);
  return <ProtectedShell session={session} pageTitle="Platform Activity Insights" pageSubtitle="Login activity trends, module engagement, and historical comparisons."><AdminActivityInsightsClient /></ProtectedShell>;
}
