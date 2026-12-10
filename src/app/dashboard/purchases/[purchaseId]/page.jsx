import { redirect } from "next/navigation";
import { canAccessPath, getDefaultRouteForRole } from "@/lib/auth/rbac";
import { getServerSession } from "@/lib/auth/session";
import { ProtectedShell } from "@/components/auth/ProtectedShell";
import { PurchaseDetailClient } from "@/components/purchase/PurchaseDetailClient";

export default async function PurchaseDetailPage({ params }) {
  const { purchaseId } = await params;
  const session = await getServerSession();
  if (!session.authenticated) {
    redirect(`/login?reason=unauthenticated&next=/dashboard/purchases/${purchaseId}`);
  }
  if (
    !canAccessPath("/dashboard/purchases", session.user.role, session.user.permissions)
  ) {
    redirect(`${getDefaultRouteForRole(session.user.role)}?denied=1`);
  }

  return (
    <ProtectedShell
      session={session}
      pageTitle="Purchase Order Details"
      pageSubtitle="Approve orders, receive partial or full stock, and track supplier payments."
    >
      <PurchaseDetailClient purchaseId={purchaseId} />
    </ProtectedShell>
  );
}
