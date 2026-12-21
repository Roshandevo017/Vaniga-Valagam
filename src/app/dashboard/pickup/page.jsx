import { redirect } from "next/navigation";
import { canAccessPath, getDefaultRouteForRole } from "@/lib/auth/rbac";
import { getServerSession } from "@/lib/auth/session";
import { ProtectedShell } from "@/components/auth/ProtectedShell";
import { PickupDashboardClient } from "@/components/pickup/PickupDashboardClient";

export default async function PickupPage() {
  const session = await getServerSession();
  if (!session.authenticated) {
    redirect("/login?reason=unauthenticated&next=/dashboard/pickup");
  }
  if (!canAccessPath("/dashboard/pickup", session.user.role, session.user.permissions)) {
    redirect(`${getDefaultRouteForRole(session.user.role)}?denied=1`);
  }

  return (
    <ProtectedShell
      session={session}
      pageTitle="Store Pickup & Reservations"
      pageSubtitle="Manage in-store product reservations, branch stock holds, OTP/QR verification, and POS checkout conversion. (No home delivery.)"
    >
      <PickupDashboardClient />
    </ProtectedShell>
  );
}
