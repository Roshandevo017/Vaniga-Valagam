import { redirect } from "next/navigation";
import { canAccessPath, getDefaultRouteForRole } from "@/lib/auth/rbac";
import { getServerSession } from "@/lib/auth/session";
import { ProtectedShell } from "@/components/auth/ProtectedShell";
import { AdminPlanBuilderClient } from "@/components/admin/config/AdminPlanBuilderClient";

export default async function Page() {
  const session = await getServerSession();
  if (!session.authenticated) redirect("/login?reason=unauthenticated&next=/admin/plans");
  if (!canAccessPath("/admin", session.user.role, session.user.permissions)) redirect(`${getDefaultRouteForRole(session.user.role)}?denied=1`);
  return <ProtectedShell session={session} pageTitle="Subscription Plan Builder" pageSubtitle="Configure SaaS plans, pricing, quotas, and features without altering existing subscriptions."><AdminPlanBuilderClient /></ProtectedShell>;
}
