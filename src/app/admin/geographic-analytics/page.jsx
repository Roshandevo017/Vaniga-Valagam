import { redirect } from "next/navigation";
import { canAccessPath, getDefaultRouteForRole } from "@/lib/auth/rbac";
import { getServerSession } from "@/lib/auth/session";
import { ProtectedShell } from "@/components/auth/ProtectedShell";
import { AdminGeoAnalyticsClient } from "@/components/admin/intelligence/IntelligenceClients";

export default async function Page() {
  const session = await getServerSession();
  if (!session.authenticated) redirect("/login?reason=unauthenticated&next=/admin/geographic-analytics");
  if (!canAccessPath("/admin", session.user.role, session.user.permissions)) redirect(`${getDefaultRouteForRole(session.user.role)}?denied=1`);
  return <ProtectedShell session={session} pageTitle="Geographic Analytics" pageSubtitle="Interactive map of branches and regional business distribution."><AdminGeoAnalyticsClient /></ProtectedShell>;
}
