import Link from "next/link";
import { redirect } from "next/navigation";
import { getCustomerServerSession } from "@/lib/auth/session";
import { PublicFrame } from "@/components/storefront/PublicFrame";
import { AccountPhoneVerificationCard } from "@/components/auth/AccountPhoneVerificationCard";
import { ShoppingBag, KeyRound, UserCheck } from "lucide-react";

export const metadata = {
  title: "My Account | Vaniga Valagam",
};

export default async function StandaloneCustomerAccountPage() {
  const session = await getCustomerServerSession();
  if (!session?.authenticated) {
    redirect("/customer/login?next=/customer/account");
  }

  return (
    <PublicFrame>
      <div className="mx-auto w-full max-w-2xl rounded-[24px] border border-border bg-surface p-6 shadow-elevated sm:p-10">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-6">
          <div className="flex items-center gap-4">
            <span className="grid size-14 place-items-center rounded-2xl bg-[#0C2922] text-[#CBE88B] shadow-card">
              <UserCheck className="size-6" aria-hidden="true" />
            </span>
            <div>
              <span className="inline-block rounded-full border border-brand-200/80 bg-brand-50 px-2.5 py-0.5 text-[11px] font-semibold text-brand-700">
                Customer Account
              </span>
              <h1 className="font-display mt-1 text-2xl font-bold tracking-tight text-ink">
                Welcome, {session.user.fullName || session.user.email}
              </h1>
              <p className="text-sm text-ink-muted">{session.user.email}</p>
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            href="/shop/mobiles"
            className="inline-flex min-h-[42px] items-center gap-2 rounded-control bg-primary px-5 py-2.5 text-sm font-semibold text-on-primary shadow-card transition hover:bg-primary-hover"
          >
            <ShoppingBag className="size-4" aria-hidden="true" />
            Browse Stores
          </Link>
          <Link
            href="/customer/forgot-password"
            className="inline-flex min-h-[42px] items-center gap-2 rounded-control border border-border-strong bg-surface px-5 py-2.5 text-sm font-semibold text-ink transition hover:bg-surface-muted"
          >
            <KeyRound className="size-4" aria-hidden="true" />
            Reset Password
          </Link>
        </div>

        <div className="mt-6">
          <AccountPhoneVerificationCard
            accountType="customer"
            initialPhone={session.user.phone || ""}
            title="Link & Verify Mobile Number"
            subtitle="Link a verified phone number to your existing customer account without creating a duplicate profile."
          />
        </div>
      </div>
    </PublicFrame>
  );
}
