import { redirect } from "next/navigation";
import { canAccessPath, getDefaultRouteForRole } from "@/lib/auth/rbac";
import { getServerSession } from "@/lib/auth/session";
import { ProtectedShell } from "@/components/auth/ProtectedShell";
import { GstHubClient } from "@/components/gst/GstHubClient";

export async function renderGstDashboardPage(section, pageTitle, pageSubtitle, path) {
  const session = await getServerSession();
  if (!session.authenticated) {
    redirect(`/login?reason=unauthenticated&next=${encodeURIComponent(path)}`);
  }
  if (!canAccessPath(path, session.user.role, session.user.permissions)) {
    redirect(`${getDefaultRouteForRole(session.user.role)}?denied=1`);
  }

  return (
    <ProtectedShell session={session} pageTitle={pageTitle} pageSubtitle={pageSubtitle}>
      <GstHubClient initialSection={section} />
    </ProtectedShell>
  );
}
