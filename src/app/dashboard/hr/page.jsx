import { redirect } from "next/navigation";
import { canAccessPath, getDefaultRouteForRole } from "@/lib/auth/rbac";
import { getServerSession } from "@/lib/auth/session";
import { ProtectedShell } from "@/components/auth/ProtectedShell";
import { HrDashboardClient } from "@/components/hr/HrDashboardClient";

export default async function HrPage() {
  const session = await getServerSession();
  if (!session.authenticated) redirect("/login?reason=unauthenticated&next=/dashboard/hr");
  if (!canAccessPath("/dashboard/hr", session.user.role, session.user.permissions)) {
    redirect(`${getDefaultRouteForRole(session.user.role)}?denied=1`);
  }
  return (
    <ProtectedShell
      session={session}
      pageTitle="HR, Attendance, Shifts & Payroll"
      pageSubtitle="Employee check-in/out, shift rosters, leaves, protected payroll with payslip PDFs, and POS cash drawer reconciliation."
    >
      <HrDashboardClient />
    </ProtectedShell>
  );
}
