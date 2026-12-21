import { redirect } from "next/navigation";
import { canAccessPath, getDefaultRouteForRole } from "@/lib/auth/rbac";
import { getServerSession } from "@/lib/auth/session";
import { ProtectedShell } from "@/components/auth/ProtectedShell";
import { AdminLoyaltyClient } from "@/components/admin/loyalty/AdminLoyaltyClient";

export default async function AdminLoyaltyPage() {
  const session = await getServerSession();
  if (!session.authenticated) redirect("/login?reason=unauthenticated&next=/admin/loyalty");
  if (!canAccessPath("/admin", session.user.role, session.user.permissions)) {
    redirect(`${getDefaultRouteForRole(session.user.role)}?denied=1`);
  }
  return (
    <ProtectedShell
      session={session}
      pageTitle="Loyalty & Rewards Monitor"
      pageSubtitle="Business-wise gift card, wallet, and referral suite usage analytics."
    >
      <AdminLoyaltyClient />
    </ProtectedShell>
  );
}
