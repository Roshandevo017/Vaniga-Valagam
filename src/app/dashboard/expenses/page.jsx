import { redirect } from "next/navigation";
import { canAccessPath, getDefaultRouteForRole } from "@/lib/auth/rbac";
import { getServerSession } from "@/lib/auth/session";
import { ProtectedShell } from "@/components/auth/ProtectedShell";
import { ExpenseManagementClient } from "@/components/expense/ExpenseManagementClient";

export default async function ExpensesDashboardPage() {
  const session = await getServerSession();
  if (!session.authenticated) {
    redirect("/login?reason=unauthenticated&next=/dashboard/expenses");
  }
  if (
    !canAccessPath("/dashboard/expenses", session.user.role, session.user.permissions)
  ) {
    redirect(`${getDefaultRouteForRole(session.user.role)}?denied=1`);
  }

  return (
    <ProtectedShell
      session={session}
      pageTitle="Expense Management"
      pageSubtitle="Track operating expenses, categories, approvals, and branch/category summaries."
    >
      <ExpenseManagementClient />
    </ProtectedShell>
  );
}
