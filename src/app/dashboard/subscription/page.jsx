import { redirect } from "next/navigation";
import { canAccessPath, getDefaultRouteForRole } from "@/lib/auth/rbac";
import { getServerSession } from "@/lib/auth/session";
import { ProtectedShell } from "@/components/auth/ProtectedShell";
import { SubscriptionClient } from "@/components/subscription/SubscriptionClient";

export default async function SubscriptionPage() {
  const session = await getServerSession();
  if (!session.authenticated) {
    redirect("/login?reason=unauthenticated&next=/dashboard/subscription");
  }
  if (
    !canAccessPath(
      "/dashboard/subscription",
      session.user.role,
      session.user.permissions
    )
  ) {
    redirect(`${getDefaultRouteForRole(session.user.role)}?denied=1`);
  }

  return (
    <ProtectedShell
      session={session}
      pageTitle="Subscription & Billing"
      pageSubtitle="Manage your business subscription plan, branch/user quotas, and billing history."
    >
      <SubscriptionClient />
    </ProtectedShell>
  );
}
