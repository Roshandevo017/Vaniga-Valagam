import { redirect } from "next/navigation";
import { canAccessPath, getDefaultRouteForRole } from "@/lib/auth/rbac";
import { getServerSession } from "@/lib/auth/session";
import { ProtectedShell } from "@/components/auth/ProtectedShell";
import { PosTerminalClient } from "@/components/pos/PosTerminalClient";

export default async function PosDashboardPage() {
  const session = await getServerSession();
  if (!session.authenticated) {
    redirect("/login?reason=unauthenticated&next=/dashboard/pos");
  }
  if (!canAccessPath("/dashboard/pos", session.user.role, session.user.permissions)) {
    redirect(`${getDefaultRouteForRole(session.user.role)}?denied=1`);
  }

  return (
    <ProtectedShell
      session={session}
      pageTitle="POS & Sales"
      pageSubtitle="Retail checkout counter, invoice generation, stock deduction, and returns."
    >
      <PosTerminalClient />
    </ProtectedShell>
  );
}
