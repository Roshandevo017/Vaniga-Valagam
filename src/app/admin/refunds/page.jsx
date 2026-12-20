import { redirect } from "next/navigation";
import { canAccessPath, getDefaultRouteForRole } from "@/lib/auth/rbac";
import { getServerSession } from "@/lib/auth/session";
import { ProtectedShell } from "@/components/auth/ProtectedShell";
import { AdminRefundsClient } from "@/components/admin/finance/AdminRefundsClient";

export default async function AdminRefundsPage() {
  const session = await getServerSession();
  if (!session.authenticated) redirect("/login?reason=unauthenticated&next=/admin/refunds");
  if (!canAccessPath("/admin", session.user.role, session.user.permissions)) redirect(`${getDefaultRouteForRole(session.user.role)}?denied=1`);
  return (
    <ProtectedShell session={session} pageTitle="Refund Management" pageSubtitle="Review refund requests, enforce gateway-only dispatch, and maintain refund history.">
      <AdminRefundsClient />
    </ProtectedShell>
  );
}
