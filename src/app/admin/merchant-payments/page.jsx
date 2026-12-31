import { redirect } from "next/navigation";
import { canAccessPath, getDefaultRouteForRole } from "@/lib/auth/rbac";
import { getServerSession } from "@/lib/auth/session";
import { ProtectedShell } from "@/components/auth/ProtectedShell";
import { AdminMerchantPaymentsClient } from "@/components/admin/finance/AdminMerchantPaymentsClient";

export default async function AdminMerchantPaymentsPage() {
  const session = await getServerSession();
  if (!session.authenticated) {
    redirect("/login?reason=unauthenticated&next=/admin/merchant-payments");
  }
  if (!canAccessPath("/admin", session.user.role, session.user.permissions)) {
    redirect(`${getDefaultRouteForRole(session.user.role)}?denied=1`);
  }
  return (
    <ProtectedShell
      session={session}
      pageTitle="Merchant Payments"
      pageSubtitle="Monitor and govern business-owned retail payment integrations, providers, webhooks, and security policies without accessing merchant funds or credentials."
    >
      <AdminMerchantPaymentsClient />
    </ProtectedShell>
  );
}
