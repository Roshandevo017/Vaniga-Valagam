import { redirect } from "next/navigation";
import { canAccessPath, getDefaultRouteForRole } from "@/lib/auth/rbac";
import { getServerSession } from "@/lib/auth/session";
import { ProtectedShell } from "@/components/auth/ProtectedShell";
import { AdminPromotionsClient } from "@/components/admin/engagement/EngagementClients";

export default async function Page() {
  const session = await getServerSession();
  if (!session.authenticated) redirect("/login?reason=unauthenticated&next=/admin/promotions");
  if (!canAccessPath("/admin", session.user.role, session.user.permissions)) redirect(`${getDefaultRouteForRole(session.user.role)}?denied=1`);
  return <ProtectedShell session={session} pageTitle="Marketing & Promotions" pageSubtitle="Platform-level promotional campaigns isolated from tenant offers."><AdminPromotionsClient /></ProtectedShell>;
}
