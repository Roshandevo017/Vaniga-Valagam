import { redirect } from "next/navigation";
import { canAccessPath, getDefaultRouteForRole } from "@/lib/auth/rbac";
import { getServerSession } from "@/lib/auth/session";
import { ProtectedShell } from "@/components/auth/ProtectedShell";
import { OfferDetailClient } from "@/components/offers/OfferDetailClient";

export default async function OfferDetailPage({ params }) {
  const resolvedParams = await params;
  const offerId = resolvedParams?.offerId;
  const session = await getServerSession();
  if (!session.authenticated) {
    redirect(`/login?reason=unauthenticated&next=/dashboard/offers/${offerId}`);
  }
  if (
    !canAccessPath("/dashboard/offers", session.user.role, session.user.permissions)
  ) {
    redirect(`${getDefaultRouteForRole(session.user.role)}?denied=1`);
  }

  return (
    <ProtectedShell
      session={session}
      pageTitle="Promotional Offer Details"
      pageSubtitle="Review discount rules, eligibility scope, and validity dates."
    >
      <OfferDetailClient offerId={offerId} />
    </ProtectedShell>
  );
}
