import { redirect } from "next/navigation";
import { canAccessPath, getDefaultRouteForRole } from "@/lib/auth/rbac";
import { getServerSession } from "@/lib/auth/session";
import { ProtectedShell } from "@/components/auth/ProtectedShell";
import { AdminAiClient } from "@/components/admin/ai/AdminAiClient";

export default async function AdminAiPage() {
  const session = await getServerSession();
  if (!session.authenticated) redirect("/login?reason=unauthenticated&next=/admin/ai-intelligence");
  if (!canAccessPath("/admin", session.user.role, session.user.permissions)) {
    redirect(`${getDefaultRouteForRole(session.user.role)}?denied=1`);
  }
  return (
    <ProtectedShell
      session={session}
      pageTitle="AI Intelligence Monitor"
      pageSubtitle="Configure AI providers, monitor token usage, track failures, and manage business-wise AI access."
    >
      <AdminAiClient />
    </ProtectedShell>
  );
}
