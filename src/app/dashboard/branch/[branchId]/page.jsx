import { redirect } from "next/navigation";
import { canAccessPath, getDefaultRouteForRole } from "@/lib/auth/rbac";
import { getServerSession } from "@/lib/auth/session";
import { ProtectedShell } from "@/components/auth/ProtectedShell";
import { BranchDetailClient } from "@/components/branch/BranchDetailClient";

export default async function BranchDetailPage({ params }) {
  const { branchId } = await params;
  const session = await getServerSession();
  if (!session.authenticated) {
    redirect(`/login?reason=unauthenticated&next=/dashboard/branch/${branchId}`);
  }
  if (!canAccessPath("/dashboard/branch", session.user.role, session.user.permissions)) {
    redirect(`${getDefaultRouteForRole(session.user.role)}?denied=1`);
  }

  return (
    <ProtectedShell
      session={session}
      pageTitle="Branch Details"
      pageSubtitle="View and update branch-specific profile, address, and operating settings."
    >
      <BranchDetailClient branchId={branchId} />
    </ProtectedShell>
  );
}
