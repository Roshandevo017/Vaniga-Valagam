"use client";

import Link from "next/link";

export default function StorefrontError({ reset }) {
  return (
    <div className="mx-auto max-w-xl px-4 py-16 text-center">
      <div className="rounded-[var(--radius-xl)] border border-border bg-surface p-8 shadow-[var(--shadow-card)]">
        <h1 className="text-2xl font-bold text-ink">Unable to Load Storefront</h1>
        <p className="mt-2 text-sm text-ink-muted">
          Something went wrong while loading this store. Please try again.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => reset?.()}
            className="rounded-xl bg-brand-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-brand-700"
          >
            Try Again
          </button>
          <Link
            href="/"
            className="rounded-xl border border-border bg-surface px-5 py-2.5 text-xs font-semibold text-ink hover:bg-surface-muted"
          >
            Back to Home
          </Link>
        </div>
      </div>
    </div>
  );
}
