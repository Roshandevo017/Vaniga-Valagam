import { redirect } from "next/navigation";
import { canAccessPath, getDefaultRouteForRole } from "@/lib/auth/rbac";
import { getServerSession } from "@/lib/auth/session";
import { ProtectedShell } from "@/components/auth/ProtectedShell";
import { AdminRevenueClient } from "@/components/admin/finance/AdminRevenueClient";

export default async function AdminRevenuePage() {
  const session = await getServerSession();
  if (!session.authenticated) redirect("/login?reason=unauthenticated&next=/admin/revenue");
  if (!canAccessPath("/admin", session.user.role, session.user.permissions)) redirect(`${getDefaultRouteForRole(session.user.role)}?denied=1`);
  return (
    <ProtectedShell session={session} pageTitle="Revenue Analytics" pageSubtitle="Track real SaaS revenue, collected vs pending totals, trends, and plan share.">
      <AdminRevenueClient />
    </ProtectedShell>
  );
}
