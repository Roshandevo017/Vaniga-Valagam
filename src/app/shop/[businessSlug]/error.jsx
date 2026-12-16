"use client";

import Link from "next/link";
import { AlertTriangle, RefreshCw, Home } from "lucide-react";

export default function StorefrontError({ reset }) {
  return (
    <div className="mx-auto max-w-xl px-4 py-20 text-center">
      <div className="rounded-2xl border border-border bg-surface p-8 shadow-elevated sm:p-10">
        <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-danger-50 text-danger">
          <AlertTriangle className="size-7" aria-hidden="true" />
        </div>
        <h1 className="mt-5 text-2xl font-bold tracking-tight text-ink">
          Unable to Load Storefront
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-ink-muted">
          Something went wrong while loading this online store. Please try again.
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => reset?.()}
            className="inline-flex items-center gap-2 rounded-control bg-primary px-5 py-2.5 text-sm font-semibold text-on-primary shadow-card transition hover:bg-primary-hover"
          >
            <RefreshCw className="size-4" aria-hidden="true" />
            Try Again
          </button>
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-control border border-border-strong bg-surface px-5 py-2.5 text-sm font-semibold text-ink transition hover:bg-surface-muted"
          >
            <Home className="size-4" aria-hidden="true" />
            Back to Home
          </Link>
        </div>
      </div>
    </div>
  );
}
