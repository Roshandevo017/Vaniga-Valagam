import { redirect } from "next/navigation";
import { canAccessPath, getDefaultRouteForRole } from "@/lib/auth/rbac";
import { getServerSession } from "@/lib/auth/session";
import { ProtectedShell } from "@/components/auth/ProtectedShell";
import { MainDashboardClient } from "@/components/dashboard/MainDashboardClient";

export default async function BusinessDashboardPage() {
  const session = await getServerSession();
  if (!session.authenticated) {
    redirect("/login?reason=unauthenticated&next=/dashboard");
  }
  if (!canAccessPath("/dashboard", session.user.role, session.user.permissions)) {
    redirect(`${getDefaultRouteForRole(session.user.role)}?denied=1`);
  }

  return (
    <ProtectedShell
      session={session}
      pageTitle="Business Dashboard"
      pageSubtitle="Live multi-branch sales, inventory, purchases, expenses, and customer overview."
    >
      <MainDashboardClient />
    </ProtectedShell>
  );
}
