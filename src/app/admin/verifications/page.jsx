import { redirect } from "next/navigation";
import { canAccessPath, getDefaultRouteForRole } from "@/lib/auth/rbac";
import { getServerSession } from "@/lib/auth/session";
import { ProtectedShell } from "@/components/auth/ProtectedShell";
import { AdminVerificationsClient } from "@/components/admin/AdminVerificationsClient";

export default async function AdminVerificationsPage() {
  const session = await getServerSession();
  if (!session.authenticated) {
    redirect("/login?reason=unauthenticated&next=/admin/verifications");
  }
  if (!canAccessPath("/admin", session.user.role, session.user.permissions)) {
    redirect(`${getDefaultRouteForRole(session.user.role)}?denied=1`);
  }

  return (
    <ProtectedShell
      session={session}
      pageTitle="Business Verification & Approvals"
      pageSubtitle="Review registration details, GST/verification info, approve, reject, or suspend businesses."
    >
      <AdminVerificationsClient />
    </ProtectedShell>
  );
}
