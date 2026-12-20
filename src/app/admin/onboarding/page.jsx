import { redirect } from "next/navigation";
import { canAccessPath, getDefaultRouteForRole } from "@/lib/auth/rbac";
import { getServerSession } from "@/lib/auth/session";
import { ProtectedShell } from "@/components/auth/ProtectedShell";
import { AdminOnboardingClient } from "@/components/admin/AdminOnboardingClient";

export default async function AdminOnboardingPage() {
  const session = await getServerSession();
  if (!session.authenticated) {
    redirect("/login?reason=unauthenticated&next=/admin/onboarding");
  }
  if (!canAccessPath("/admin", session.user.role, session.user.permissions)) {
    redirect(`${getDefaultRouteForRole(session.user.role)}?denied=1`);
  }

  return (
    <ProtectedShell
      session={session}
      pageTitle="Business Onboarding"
      pageSubtitle="Track registration setup completion, missing steps, and onboarding reports."
    >
      <AdminOnboardingClient />
    </ProtectedShell>
  );
}
