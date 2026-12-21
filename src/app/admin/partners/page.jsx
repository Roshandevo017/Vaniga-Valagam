import { redirect } from "next/navigation";
import { canAccessPath, getDefaultRouteForRole } from "@/lib/auth/rbac";
import { getServerSession } from "@/lib/auth/session";
import { ProtectedShell } from "@/components/auth/ProtectedShell";
import { AdminPartnersClient } from "@/components/admin/partner/AdminPartnersClient";

export default async function AdminPartnersPage() {
  const session = await getServerSession();
  if (!session.authenticated) redirect("/login?reason=unauthenticated&next=/admin/partners");
  if (!canAccessPath("/admin", session.user.role, session.user.permissions)) {
    redirect(`${getDefaultRouteForRole(session.user.role)}?denied=1`);
  }
  return (
    <ProtectedShell
      session={session}
      pageTitle="Partners & Resellers"
      pageSubtitle="Approve partners, configure commission rules, sync verified subscription commissions, and process payouts."
    >
      <AdminPartnersClient />
    </ProtectedShell>
  );
}
