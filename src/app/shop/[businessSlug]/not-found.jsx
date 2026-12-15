import Link from "next/link";

export default function StorefrontNotFound() {
  return (
    <div className="mx-auto max-w-xl px-4 py-16 text-center">
      <div className="rounded-[var(--radius-xl)] border border-border bg-surface p-8 shadow-[var(--shadow-card)]">
        <h1 className="text-2xl font-bold text-ink">Storefront Unavailable</h1>
        <p className="mt-2 text-sm text-ink-muted">
          This online store is not published, is temporarily disabled, or could not be found.
        </p>
        <Link
          href="/"
          className="mt-6 inline-block rounded-xl bg-brand-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-brand-700"
        >
          Back to Vaniga Valagam
        </Link>
      </div>
    </div>
  );
}
