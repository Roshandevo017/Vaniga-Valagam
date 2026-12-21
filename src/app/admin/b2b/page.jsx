import { redirect } from "next/navigation";
import { canAccessPath, getDefaultRouteForRole } from "@/lib/auth/rbac";
import { getServerSession } from "@/lib/auth/session";
import { ProtectedShell } from "@/components/auth/ProtectedShell";
import { AdminB2bClient } from "@/components/admin/b2b/AdminB2bClient";

export default async function AdminB2bPage() {
  const session = await getServerSession();
  if (!session.authenticated) redirect("/login?reason=unauthenticated&next=/admin/b2b");
  if (!canAccessPath("/admin", session.user.role, session.user.permissions)) {
    redirect(`${getDefaultRouteForRole(session.user.role)}?denied=1`);
  }
  return (
    <ProtectedShell
      session={session}
      pageTitle="B2B Wholesale Monitor"
      pageSubtitle="Monitor B2B wholesale adoption, dealers, quotations, and bulk pickup orders across businesses."
    >
      <AdminB2bClient />
    </ProtectedShell>
  );
}
