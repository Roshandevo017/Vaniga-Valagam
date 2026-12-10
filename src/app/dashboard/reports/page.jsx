import { redirect } from "next/navigation";
import { canAccessPath, getDefaultRouteForRole } from "@/lib/auth/rbac";
import { getServerSession } from "@/lib/auth/session";
import { ProtectedShell } from "@/components/auth/ProtectedShell";
import { ReportsAnalyticsClient } from "@/components/reports/ReportsAnalyticsClient";

export default async function ReportsDashboardPage() {
  const session = await getServerSession();
  if (!session.authenticated) {
    redirect("/login?reason=unauthenticated&next=/dashboard/reports");
  }
  if (
    !canAccessPath("/dashboard/reports", session.user.role, session.user.permissions)
  ) {
    redirect(`${getDefaultRouteForRole(session.user.role)}?denied=1`);
  }

  return (
    <ProtectedShell
      session={session}
      pageTitle="Reports & Analytics"
      pageSubtitle="Live sales, inventory, purchase, expense, and financial reports from actual records."
    >
      <ReportsAnalyticsClient />
    </ProtectedShell>
  );
}
