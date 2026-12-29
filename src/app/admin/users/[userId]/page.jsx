import { redirect } from "next/navigation";
import { canAccessPath, getDefaultRouteForRole } from "@/lib/auth/rbac";
import { getServerSession } from "@/lib/auth/session";
import { ProtectedShell } from "@/components/auth/ProtectedShell";
import { AdminOwnerPortfolioClient } from "@/components/admin/AdminOwnerPortfolioClient";

export default async function AdminOwnerPortfolioPage({ params }) {
  const session = await getServerSession();
  if (!session.authenticated) {
    const { userId } = await params;
    redirect(`/login?reason=unauthenticated&next=/admin/users/${userId}`);
  }
  if (!canAccessPath("/admin", session.user.role, session.user.permissions)) {
    redirect(`${getDefaultRouteForRole(session.user.role)}?denied=1`);
  }

  const { userId } = await params;

  return (
    <ProtectedShell
      session={session}
      pageTitle="Owner Business Portfolio"
      pageSubtitle="View all businesses owned by this account, including branches, subscriptions, GST status, and governance history."
    >
      <AdminOwnerPortfolioClient userId={userId} />
    </ProtectedShell>
  );
}
