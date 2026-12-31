import { redirect } from "next/navigation";
import { canAccessPath, getDefaultRouteForRole } from "@/lib/auth/rbac";
import { getServerSession } from "@/lib/auth/session";
import { ProtectedShell } from "@/components/auth/ProtectedShell";
import { AccountPhoneVerificationCard } from "@/components/auth/AccountPhoneVerificationCard";
import { MainDashboardClient } from "@/components/dashboard/MainDashboardClient";

export default async function EmployeeWorkspacePage() {
  const session = await getServerSession();
  if (!session.authenticated) {
    redirect("/login?reason=unauthenticated&next=/dashboard/workspace");
  }
  if (!canAccessPath("/dashboard/workspace", session.user.role, session.user.permissions)) {
    redirect(`${getDefaultRouteForRole(session.user.role)}?denied=1`);
  }

  return (
    <ProtectedShell
      session={session}
      pageTitle="Staff Workspace"
      pageSubtitle="Role-scoped operational overview for your assigned branch."
    >
      <MainDashboardClient />
      <div className="mt-6">
        <AccountPhoneVerificationCard
          accountType="internal"
          initialPhone={session.user.phone || ""}
          title="Staff Phone Verification"
          subtitle="Verify your own mobile number via Firebase Phone Authentication."
        />
      </div>
    </ProtectedShell>
  );
}
