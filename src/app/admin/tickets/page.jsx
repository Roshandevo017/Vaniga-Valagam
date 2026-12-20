import { redirect } from "next/navigation";
import { canAccessPath, getDefaultRouteForRole } from "@/lib/auth/rbac";
import { getServerSession } from "@/lib/auth/session";
import { ProtectedShell } from "@/components/auth/ProtectedShell";
import { AdminSupportClient } from "@/components/admin/AdminSupportClient";

export default async function Page() {
  const session = await getServerSession();
  if (!session.authenticated) redirect("/login?reason=unauthenticated&next=/admin/tickets");
  if (!canAccessPath("/admin", session.user.role, session.user.permissions)) redirect(`${getDefaultRouteForRole(session.user.role)}?denied=1`);
  return <ProtectedShell session={session} pageTitle="Ticket Management" pageSubtitle="Centralized support ticket queue, replies, internal notes, and resolution history."><AdminSupportClient /></ProtectedShell>;
}
