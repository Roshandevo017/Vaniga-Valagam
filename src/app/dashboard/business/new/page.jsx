import { redirect } from "next/navigation";
import { USER_ROLES } from "@/lib/auth/rbac";
import { ALLOWED_BUSINESS_TYPES, PLAN_QUOTAS } from "@/lib/auth/register";
import { getServerSession } from "@/lib/auth/session";
import { AddNewBusinessClient } from "@/components/business/AddNewBusinessClient";

export const metadata = {
  title: "Add New Business | Vaniga Valagam",
};

const PLAN_OPTIONS = [
  {
    code: "FREE",
    label: "Free",
    badge: "Free Forever",
    summary: `Up to ${PLAN_QUOTAS.FREE.maxBranches} branch · ${PLAN_QUOTAS.FREE.maxUsers} users`,
  },
  {
    code: "BASIC",
    label: `Basic (${PLAN_QUOTAS.BASIC.trialDays}-day Trial)`,
    badge: `${PLAN_QUOTAS.BASIC.trialDays}-day Trial`,
    summary: `Up to ${PLAN_QUOTAS.BASIC.maxBranches} branches · ${PLAN_QUOTAS.BASIC.maxUsers} users`,
  },
  {
    code: "PREMIUM",
    label: `Premium (${PLAN_QUOTAS.PREMIUM.trialDays}-day Trial)`,
    badge: `${PLAN_QUOTAS.PREMIUM.trialDays}-day Trial`,
    summary: `Up to ${PLAN_QUOTAS.PREMIUM.maxBranches} branches · ${PLAN_QUOTAS.PREMIUM.maxUsers} users`,
  },
];

export default async function AddNewBusinessPage() {
  const session = await getServerSession();
  if (!session.authenticated) {
    redirect("/login?reason=unauthenticated&next=/dashboard/business/new");
  }
  if (
    session.impersonation?.active ||
    session.user?.role !== USER_ROLES.BUSINESS_OWNER
  ) {
    redirect("/dashboard?denied=1");
  }

  return (
    <AddNewBusinessClient
      ownerEmail={session.user.email || ""}
      ownerPhone={session.user.phone || ""}
      businessTypes={ALLOWED_BUSINESS_TYPES}
      planOptions={PLAN_OPTIONS}
    />
  );
}
