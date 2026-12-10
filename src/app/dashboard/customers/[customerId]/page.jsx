import { redirect } from "next/navigation";
import { canAccessPath, getDefaultRouteForRole } from "@/lib/auth/rbac";
import { getServerSession } from "@/lib/auth/session";
import { ProtectedShell } from "@/components/auth/ProtectedShell";
import { CustomerDetailClient } from "@/components/crm/CustomerDetailClient";

export default async function CustomerDetailPage({ params }) {
  const { customerId } = await params;
  const session = await getServerSession();
  if (!session.authenticated) {
    redirect(`/login?reason=unauthenticated&next=/dashboard/customers/${customerId}`);
  }
  if (
    !canAccessPath("/dashboard/customers", session.user.role, session.user.permissions)
  ) {
    redirect(`${getDefaultRouteForRole(session.user.role)}?denied=1`);
  }

  return (
    <ProtectedShell
      session={session}
      pageTitle="Customer Profile"
      pageSubtitle="View customer details, loyalty tier, notes, and purchase activity."
    >
      <CustomerDetailClient customerId={customerId} />
    </ProtectedShell>
  );
}
