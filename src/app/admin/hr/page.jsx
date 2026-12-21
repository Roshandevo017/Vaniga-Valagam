import { redirect } from "next/navigation";
import { canAccessPath, getDefaultRouteForRole } from "@/lib/auth/rbac";
import { getServerSession } from "@/lib/auth/session";
import { ProtectedShell } from "@/components/auth/ProtectedShell";
import { AdminHrClient } from "@/components/admin/hr/AdminHrClient";

export default async function AdminHrPage() {
  const session = await getServerSession();
  if (!session.authenticated) redirect("/login?reason=unauthenticated&next=/admin/hr");
  if (!canAccessPath("/admin", session.user.role, session.user.permissions)) {
    redirect(`${getDefaultRouteForRole(session.user.role)}?denied=1`);
  }
  return (
    <ProtectedShell
      session={session}
      pageTitle="HR Suite Monitor"
      pageSubtitle="Privacy-safe aggregate HR, attendance, leave, and payroll adoption across businesses."
    >
      <AdminHrClient />
    </ProtectedShell>
  );
}
