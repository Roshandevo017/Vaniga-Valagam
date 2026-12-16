import Link from "next/link";
import { Store, ArrowLeft } from "lucide-react";
import { BrandWordmark } from "@/components/ui/BrandLogo";

export default function StorefrontNotFound() {
  return (
    <div className="mx-auto max-w-xl px-4 py-20 text-center">
      <div className="rounded-2xl border border-border bg-surface p-8 shadow-elevated sm:p-10">
        <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-brand-50 text-primary">
          <Store className="size-7" aria-hidden="true" />
        </div>
        <h1 className="mt-5 text-2xl font-bold tracking-tight text-ink">
          Storefront Unavailable
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-ink-muted">
          This online store is not published, is temporarily disabled, or could not be found.
        </p>
        <Link
          href="/"
          className="mt-7 inline-flex items-center gap-2 rounded-control bg-primary px-5 py-2.5 text-sm font-semibold text-on-primary shadow-card transition hover:bg-primary-hover"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          <span>Back to <BrandWordmark className="font-bold" /></span>
        </Link>
      </div>
    </div>
  );
}
