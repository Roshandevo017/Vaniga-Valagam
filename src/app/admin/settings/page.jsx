import { redirect } from "next/navigation";
import { canAccessPath, getDefaultRouteForRole } from "@/lib/auth/rbac";
import { getServerSession } from "@/lib/auth/session";
import { ProtectedShell } from "@/components/auth/ProtectedShell";
import { AccountPhoneVerificationCard } from "@/components/auth/AccountPhoneVerificationCard";
import { AdminSettingsClient } from "@/components/admin/config/SaasConfigClients";

export default async function Page() {
  const session = await getServerSession();
  if (!session.authenticated) redirect("/login?reason=unauthenticated&next=/admin/settings");
  if (!canAccessPath("/admin", session.user.role, session.user.permissions)) redirect(`${getDefaultRouteForRole(session.user.role)}?denied=1`);
  return (
    <ProtectedShell session={session} pageTitle="Global Platform Settings" pageSubtitle="Manage branding, registration defaults, and platform-wide governance toggles.">
      <AdminSettingsClient />
      <div className="mt-6">
        <AccountPhoneVerificationCard
          accountType="internal"
          initialPhone={session.user.phone || ""}
          title="Super Admin Phone Verification"
          subtitle="Verify your own Super Admin mobile number via Firebase Phone Authentication."
        />
      </div>
    </ProtectedShell>
  );
}
