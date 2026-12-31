import { redirect } from "next/navigation";
import { canAccessPath, getDefaultRouteForRole } from "@/lib/auth/rbac";
import { getServerSession } from "@/lib/auth/session";
import { ProtectedShell } from "@/components/auth/ProtectedShell";
import { AccountPhoneVerificationCard } from "@/components/auth/AccountPhoneVerificationCard";
import { BusinessManagementClient } from "@/components/business/BusinessManagementClient";

export default async function BusinessManagementPage() {
  const session = await getServerSession();
  if (!session.authenticated) {
    redirect("/login?reason=unauthenticated&next=/dashboard/business");
  }
  if (!canAccessPath("/dashboard/business", session.user.role, session.user.permissions)) {
    redirect(`${getDefaultRouteForRole(session.user.role)}?denied=1`);
  }

  return (
    <ProtectedShell
      session={session}
      pageTitle="Business Management"
      pageSubtitle="Manage your business profile, contact details, regional settings, and tax configuration."
    >
      <BusinessManagementClient />
      <div className="mt-6">
        <AccountPhoneVerificationCard
          accountType="internal"
          initialPhone={session.user.phone || ""}
          title="Business Owner Phone Verification"
          subtitle="Verify your own mobile number via Firebase Phone Authentication."
        />
      </div>
    </ProtectedShell>
  );
}
