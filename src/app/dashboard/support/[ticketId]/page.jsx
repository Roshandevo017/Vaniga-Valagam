import { redirect } from "next/navigation";
import { canAccessPath, getDefaultRouteForRole } from "@/lib/auth/rbac";
import { getServerSession } from "@/lib/auth/session";
import { canAccessBusinessSupport } from "@/lib/admin/support";
import { ProtectedShell } from "@/components/auth/ProtectedShell";
import { BusinessSupportTicketDetailClient } from "@/components/support/BusinessSupportTicketDetailClient";

export default async function BusinessSupportTicketDetailPage({ params }) {
  const session = await getServerSession();
  if (!session.authenticated) {
    redirect("/login?reason=unauthenticated&next=/dashboard/support");
  }
  if (
    !canAccessPath(
      "/dashboard/support",
      session.user.role,
      session.user.permissions
    ) ||
    !canAccessBusinessSupport(session)
  ) {
    redirect(`${getDefaultRouteForRole(session.user.role)}?denied=1`);
  }

  const { ticketId } = await params;

  return (
    <ProtectedShell
      session={session}
      pageTitle="Support Ticket Details"
      pageSubtitle="View ticket conversation history, upload attachments, and manage ticket status."
    >
      <BusinessSupportTicketDetailClient ticketId={ticketId} />
    </ProtectedShell>
  );
}
