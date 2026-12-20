import { redirect } from "next/navigation";
import { canAccessPath, getDefaultRouteForRole } from "@/lib/auth/rbac";
import { getServerSession } from "@/lib/auth/session";
import { ProtectedShell } from "@/components/auth/ProtectedShell";
import { AdminTaxesClient } from "@/components/admin/finance/AdminTaxesClient";

export default async function AdminTaxesPage() {
  const session = await getServerSession();
  if (!session.authenticated) redirect("/login?reason=unauthenticated&next=/admin/taxes");
  if (!canAccessPath("/admin", session.user.role, session.user.permissions)) redirect(`${getDefaultRouteForRole(session.user.role)}?denied=1`);
  return (
    <ProtectedShell session={session} pageTitle="Tax Management" pageSubtitle="Configure prospective SaaS billing tax rates while preserving historical invoice math.">
      <AdminTaxesClient />
    </ProtectedShell>
  );
}
