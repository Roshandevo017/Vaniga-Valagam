import { redirect } from "next/navigation";
import { canAccessPath, getDefaultRouteForRole } from "@/lib/auth/rbac";
import { getServerSession } from "@/lib/auth/session";
import { ProtectedShell } from "@/components/auth/ProtectedShell";
import { AdminRenewalForecastClient } from "@/components/admin/intelligence/IntelligenceClients";

export default async function Page() {
  const session = await getServerSession();
  if (!session.authenticated) redirect("/login?reason=unauthenticated&next=/admin/renewal-forecast");
  if (!canAccessPath("/admin", session.user.role, session.user.permissions)) redirect(`${getDefaultRouteForRole(session.user.role)}?denied=1`);
  return <ProtectedShell session={session} pageTitle="Subscription Renewal Forecast" pageSubtitle="Upcoming renewals and estimated revenue based on active plan pricing."><AdminRenewalForecastClient /></ProtectedShell>;
}
