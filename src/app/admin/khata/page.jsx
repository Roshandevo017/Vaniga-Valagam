import { redirect } from "next/navigation";
import { canAccessPath, getDefaultRouteForRole } from "@/lib/auth/rbac";
import { getServerSession } from "@/lib/auth/session";
import { ProtectedShell } from "@/components/auth/ProtectedShell";
import { AdminKhataClient } from "@/components/admin/khata/AdminKhataClient";

export default async function AdminKhataPage() {
  const session = await getServerSession();
  if (!session.authenticated) {
    redirect("/login?reason=unauthenticated&next=/admin/khata");
  }
  if (!canAccessPath("/admin", session.user.role, session.user.permissions)) {
    redirect(`${getDefaultRouteForRole(session.user.role)}?denied=1`);
  }

  return (
    <ProtectedShell
      session={session}
      pageTitle="Khata Usage Monitor"
      pageSubtitle="Privacy-safe aggregate analytics for Digital Khata adoption and transaction volume across businesses."
    >
      <AdminKhataClient />
    </ProtectedShell>
  );
}
