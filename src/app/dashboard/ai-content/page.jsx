import { redirect } from "next/navigation";
import { canAccessPath, getDefaultRouteForRole } from "@/lib/auth/rbac";
import { getServerSession } from "@/lib/auth/session";
import { ProtectedShell } from "@/components/auth/ProtectedShell";
import { AiContentClient } from "@/components/ai/AiContentClient";

export default async function AiContentPage() {
  const session = await getServerSession();
  if (!session.authenticated) redirect("/login?reason=unauthenticated&next=/dashboard/ai-content");
  if (!canAccessPath("/dashboard/ai-content", session.user.role, session.user.permissions)) {
    redirect(`${getDefaultRouteForRole(session.user.role)}?denied=1`);
  }
  return (
    <ProtectedShell
      session={session}
      pageTitle="AI Content Studio"
      pageSubtitle="Generate, review, edit, and approve multi-language product and storefront SEO content across English, Tamil, Hindi, Malayalam, Telugu & Kannada."
    >
      <AiContentClient />
    </ProtectedShell>
  );
}
