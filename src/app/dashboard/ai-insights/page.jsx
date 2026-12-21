import { redirect } from "next/navigation";
import { canAccessPath, getDefaultRouteForRole } from "@/lib/auth/rbac";
import { getServerSession } from "@/lib/auth/session";
import { ProtectedShell } from "@/components/auth/ProtectedShell";
import { AiInsightsClient } from "@/components/ai/AiInsightsClient";

export default async function AiInsightsPage() {
  const session = await getServerSession();
  if (!session.authenticated) redirect("/login?reason=unauthenticated&next=/dashboard/ai-insights");
  if (!canAccessPath("/dashboard/ai-insights", session.user.role, session.user.permissions)) {
    redirect(`${getDefaultRouteForRole(session.user.role)}?denied=1`);
  }
  return (
    <ProtectedShell
      session={session}
      pageTitle="AI Inventory & Sales Intelligence"
      pageSubtitle="Real-data demand forecasting, stock-out risk predictions, smart reorder suggestions, and natural language Q&A."
    >
      <AiInsightsClient />
    </ProtectedShell>
  );
}
