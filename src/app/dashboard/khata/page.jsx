import { redirect } from "next/navigation";
import { canAccessPath, getDefaultRouteForRole } from "@/lib/auth/rbac";
import { getServerSession } from "@/lib/auth/session";
import { ProtectedShell } from "@/components/auth/ProtectedShell";
import { KhataDashboardClient } from "@/components/khata/KhataDashboardClient";

export default async function KhataPage() {
  const session = await getServerSession();
  if (!session.authenticated) {
    redirect("/login?reason=unauthenticated&next=/dashboard/khata");
  }
  if (!canAccessPath("/dashboard/khata", session.user.role, session.user.permissions)) {
    redirect(`${getDefaultRouteForRole(session.user.role)}?denied=1`);
  }

  return (
    <ProtectedShell
      session={session}
      pageTitle="Digital Khata & Credit Ledger"
      pageSubtitle="Manage customer credit accounts, limits, aging reports, immutable debit/credit ledgers, repayments, and payment reminders."
    >
      <KhataDashboardClient />
    </ProtectedShell>
  );
}
