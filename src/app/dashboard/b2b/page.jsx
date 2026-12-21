import { redirect } from "next/navigation";
import { canAccessPath, getDefaultRouteForRole } from "@/lib/auth/rbac";
import { getServerSession } from "@/lib/auth/session";
import { ProtectedShell } from "@/components/auth/ProtectedShell";
import { B2bDashboardClient } from "@/components/b2b/B2bDashboardClient";

export default async function B2bPage() {
  const session = await getServerSession();
  if (!session.authenticated) redirect("/login?reason=unauthenticated&next=/dashboard/b2b");
  if (!canAccessPath("/dashboard/b2b", session.user.role, session.user.permissions)) {
    redirect(`${getDefaultRouteForRole(session.user.role)}?denied=1`);
  }
  return (
    <ProtectedShell
      session={session}
      pageTitle="B2B Wholesale & Dealers"
      pageSubtitle="Dealer accounts, MOQ bulk pricing rules, quotations (PDF), and bulk in-store pickup orders."
    >
      <B2bDashboardClient />
    </ProtectedShell>
  );
}
