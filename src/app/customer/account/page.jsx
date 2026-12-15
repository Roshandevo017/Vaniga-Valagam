import Link from "next/link";
import { redirect } from "next/navigation";
import { getServerSession } from "@/lib/auth/session";

export const metadata = {
  title: "My Account | Vaniga Valagam",
};

export default async function StandaloneCustomerAccountPage() {
  const session = await getServerSession();
  if (!session?.authenticated) {
    redirect("/customer/login?next=/customer/account");
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-12">
      <div className="rounded-2xl border border-border bg-surface p-6 shadow-sm">
        <span className="inline-block rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700">
          Customer Account
        </span>
        <h1 className="mt-3 text-2xl font-bold text-ink">
          Welcome, {session.user.fullName || session.user.email}
        </h1>
        <p className="mt-1 text-sm text-ink-muted">{session.user.email}</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            href="/shop/mobiles"
            className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
          >
            Browse Stores
          </Link>
          <Link
            href="/customer/forgot-password"
            className="rounded-lg border border-border px-4 py-2 text-sm font-semibold text-ink hover:bg-wash"
          >
            Reset Password
          </Link>
        </div>
      </div>
    </div>
  );
}
