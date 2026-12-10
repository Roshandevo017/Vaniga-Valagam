import { redirect } from "next/navigation";
import { canAccessPath, getDefaultRouteForRole } from "@/lib/auth/rbac";
import { getServerSession } from "@/lib/auth/session";
import { ProtectedShell } from "@/components/auth/ProtectedShell";
import { AdminBillingClient } from "@/components/admin/AdminBillingClient";

export default async function AdminBillingPage() {
  const session = await getServerSession();
  if (!session.authenticated) {
    redirect("/login?reason=unauthenticated&next=/admin/billing");
  }
  if (!canAccessPath("/admin", session.user.role, session.user.permissions)) {
    redirect(`${getDefaultRouteForRole(session.user.role)}?denied=1`);
  }

  return (
    <ProtectedShell
      session={session}
      pageTitle="Billing & Invoices"
      pageSubtitle="Monitor verified platform revenue, payment statuses, and GST invoices."
    >
      <AdminBillingClient />
    </ProtectedShell>
  );
}
