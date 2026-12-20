import { redirect } from "next/navigation";
import { canAccessPath, getDefaultRouteForRole } from "@/lib/auth/rbac";
import { getServerSession } from "@/lib/auth/session";
import { ProtectedShell } from "@/components/auth/ProtectedShell";
import { AdminFinancialReportsClient } from "@/components/admin/finance/AdminFinancialReportsClient";

export default async function AdminFinancialReportsPage() {
  const session = await getServerSession();
  if (!session.authenticated) redirect("/login?reason=unauthenticated&next=/admin/financial-reports");
  if (!canAccessPath("/admin", session.user.role, session.user.permissions)) redirect(`${getDefaultRouteForRole(session.user.role)}?denied=1`);
  return (
    <ProtectedShell session={session} pageTitle="Financial Reports" pageSubtitle="Generate downloadable revenue, payment, refund, and tax reports from live records.">
      <AdminFinancialReportsClient />
    </ProtectedShell>
  );
}
