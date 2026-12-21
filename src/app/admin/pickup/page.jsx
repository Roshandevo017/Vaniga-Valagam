import { redirect } from "next/navigation";
import { canAccessPath, getDefaultRouteForRole } from "@/lib/auth/rbac";
import { getServerSession } from "@/lib/auth/session";
import { ProtectedShell } from "@/components/auth/ProtectedShell";
import { AdminPickupClient } from "@/components/admin/pickup/AdminPickupClient";

export default async function AdminPickupPage() {
  const session = await getServerSession();
  if (!session.authenticated) {
    redirect("/login?reason=unauthenticated&next=/admin/pickup");
  }
  if (!canAccessPath("/admin", session.user.role, session.user.permissions)) {
    redirect(`${getDefaultRouteForRole(session.user.role)}?denied=1`);
  }

  return (
    <ProtectedShell
      session={session}
      pageTitle="Store Pickup Monitor"
      pageSubtitle="Configure platform reservation policies and monitor store pickup adoption across businesses."
    >
      <AdminPickupClient />
    </ProtectedShell>
  );
}
