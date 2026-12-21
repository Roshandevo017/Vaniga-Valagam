import { redirect } from "next/navigation";
import { canAccessPath, getDefaultRouteForRole } from "@/lib/auth/rbac";
import { getServerSession } from "@/lib/auth/session";
import { ProtectedShell } from "@/components/auth/ProtectedShell";
import { AccountingDashboardClient } from "@/components/accounting/AccountingDashboardClient";

export default async function AccountingPage() {
  const session = await getServerSession();
  if (!session.authenticated) redirect("/login?reason=unauthenticated&next=/dashboard/accounting");
  if (!canAccessPath("/dashboard/accounting", session.user.role, session.user.permissions)) {
    redirect(`${getDefaultRouteForRole(session.user.role)}?denied=1`);
  }
  return (
    <ProtectedShell
      session={session}
      pageTitle="Accounting & ERP"
      pageSubtitle="Chart of Accounts, double-entry journals, P&L, Balance Sheet, Trial Balance, bank reconciliation, and Tally/Zoho exports."
    >
      <AccountingDashboardClient />
    </ProtectedShell>
  );
}
