import { redirect } from "next/navigation";
import { getServerSession } from "@/lib/auth/session";
import { ProtectedShell } from "@/components/auth/ProtectedShell";
import { PartnerPortalClient } from "@/components/partner/PartnerPortalClient";

export default async function PartnerPage() {
  const session = await getServerSession();
  if (!session.authenticated) redirect("/login?reason=unauthenticated&next=/partner");
  return (
    <ProtectedShell
      session={session}
      pageTitle="Partner & Reseller Portal"
      pageSubtitle="Manage your referral link, track business conversions, view commissions, and request payouts."
    >
      <PartnerPortalClient />
    </ProtectedShell>
  );
}
