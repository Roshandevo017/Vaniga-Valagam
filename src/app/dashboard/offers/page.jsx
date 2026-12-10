import { redirect } from "next/navigation";
import { canAccessPath, getDefaultRouteForRole } from "@/lib/auth/rbac";
import { getServerSession } from "@/lib/auth/session";
import { ProtectedShell } from "@/components/auth/ProtectedShell";
import { OffersLoyaltyClient } from "@/components/offers/OffersLoyaltyClient";

export default async function OffersDashboardPage() {
  const session = await getServerSession();
  if (!session.authenticated) {
    redirect("/login?reason=unauthenticated&next=/dashboard/offers");
  }
  if (
    !canAccessPath("/dashboard/offers", session.user.role, session.user.permissions)
  ) {
    redirect(`${getDefaultRouteForRole(session.user.role)}?denied=1`);
  }

  return (
    <ProtectedShell
      session={session}
      pageTitle="Offers & Loyalty"
      pageSubtitle="Create promotional offers, configure loyalty rules, and track customer point transactions."
    >
      <OffersLoyaltyClient />
    </ProtectedShell>
  );
}
