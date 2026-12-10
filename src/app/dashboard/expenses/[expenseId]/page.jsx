import { redirect } from "next/navigation";
import { canAccessPath, getDefaultRouteForRole } from "@/lib/auth/rbac";
import { getServerSession } from "@/lib/auth/session";
import { ProtectedShell } from "@/components/auth/ProtectedShell";
import { ExpenseDetailClient } from "@/components/expense/ExpenseDetailClient";

export default async function ExpenseDetailPage({ params }) {
  const { expenseId } = await params;
  const session = await getServerSession();
  if (!session.authenticated) {
    redirect(`/login?reason=unauthenticated&next=/dashboard/expenses/${expenseId}`);
  }
  if (
    !canAccessPath("/dashboard/expenses", session.user.role, session.user.permissions)
  ) {
    redirect(`${getDefaultRouteForRole(session.user.role)}?denied=1`);
  }

  return (
    <ProtectedShell
      session={session}
      pageTitle="Expense Details"
      pageSubtitle="Inspect expense details, approval status, and audit history."
    >
      <ExpenseDetailClient expenseId={expenseId} />
    </ProtectedShell>
  );
}
