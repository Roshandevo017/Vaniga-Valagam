import { redirect } from "next/navigation";
import { canAccessPath, getDefaultRouteForRole } from "@/lib/auth/rbac";
import { getServerSession } from "@/lib/auth/session";
import { canAccessBusinessSupport } from "@/lib/admin/support";
import { ProtectedShell } from "@/components/auth/ProtectedShell";
import { BusinessSupportClient } from "@/components/support/BusinessSupportClient";

export default async function BusinessSupportPage() {
  const session = await getServerSession();
  if (!session.authenticated) {
    redirect("/login?reason=unauthenticated&next=/dashboard/support");
  }
  if (
    !canAccessPath(
      "/dashboard/support",
      session.user.role,
      session.user.permissions
    ) ||
    !canAccessBusinessSupport(session)
  ) {
    redirect(`${getDefaultRouteForRole(session.user.role)}?denied=1`);
  }

  return (
    <ProtectedShell
      session={session}
      pageTitle="Support & Help Center"
      pageSubtitle="Create support tickets, track resolutions, and browse guides for Vaniga Valagam."
    >
      <BusinessSupportClient />
    </ProtectedShell>
  );
}
