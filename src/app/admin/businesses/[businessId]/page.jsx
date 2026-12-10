import { redirect } from "next/navigation";
import { canAccessPath, getDefaultRouteForRole } from "@/lib/auth/rbac";
import { getServerSession } from "@/lib/auth/session";
import { ProtectedShell } from "@/components/auth/ProtectedShell";
import { AdminBusinessDetailClient } from "@/components/admin/AdminBusinessDetailClient";

export default async function AdminBusinessDetailPage({ params }) {
  const resolvedParams = await params;
  const businessId = resolvedParams?.businessId;
  const session = await getServerSession();
  if (!session.authenticated) {
    redirect(`/login?reason=unauthenticated&next=/admin/businesses/${businessId}`);
  }
  if (!canAccessPath("/admin", session.user.role, session.user.permissions)) {
    redirect(`${getDefaultRouteForRole(session.user.role)}?denied=1`);
  }

  return (
    <ProtectedShell
      session={session}
      pageTitle="Business Details"
      pageSubtitle="Inspect tenant branches, subscriptions, and user memberships."
    >
      <AdminBusinessDetailClient businessId={businessId} />
    </ProtectedShell>
  );
}
