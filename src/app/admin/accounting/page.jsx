import { redirect } from "next/navigation";
import { canAccessPath, getDefaultRouteForRole } from "@/lib/auth/rbac";
import { getServerSession } from "@/lib/auth/session";
import { ProtectedShell } from "@/components/auth/ProtectedShell";
import { AdminAccountingClient } from "@/components/admin/accounting/AdminAccountingClient";

export default async function AdminAccountingPage() {
  const session = await getServerSession();
  if (!session.authenticated) redirect("/login?reason=unauthenticated&next=/admin/accounting");
  if (!canAccessPath("/admin", session.user.role, session.user.permissions)) {
    redirect(`${getDefaultRouteForRole(session.user.role)}?denied=1`);
  }
  return (
    <ProtectedShell
      session={session}
      pageTitle="Accounting & ERP Monitor"
      pageSubtitle="Tenant-isolated monitoring for accounting module availability and journal usage."
    >
      <AdminAccountingClient />
    </ProtectedShell>
  );
}
