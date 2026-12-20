import { redirect } from "next/navigation";
import { canAccessPath, getDefaultRouteForRole } from "@/lib/auth/rbac";
import { getServerSession } from "@/lib/auth/session";
import { ProtectedShell } from "@/components/auth/ProtectedShell";
import { AdminGatewaysClient } from "@/components/admin/finance/AdminGatewaysClient";

export default async function AdminGatewaysPage() {
  const session = await getServerSession();
  if (!session.authenticated) redirect("/login?reason=unauthenticated&next=/admin/gateways");
  if (!canAccessPath("/admin", session.user.role, session.user.permissions)) redirect(`${getDefaultRouteForRole(session.user.role)}?denied=1`);
  return (
    <ProtectedShell session={session} pageTitle="Payment Gateways" pageSubtitle="Manage activation and connection status for configured payment gateways.">
      <AdminGatewaysClient />
    </ProtectedShell>
  );
}
