"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { HeaderPreferences } from "@/components/ui/HeaderPreferences";
import { ErrorIndicatorLine } from "@/components/ui/ErrorIndicatorLine";
import { useTranslation } from "@/components/providers/LanguageProvider";

export function AuthShell({ title, subtitle, children }) {
  const { t } = useTranslation();
  return (
    <div className="relative flex min-h-screen flex-col justify-center overflow-hidden bg-gradient-to-br from-brand-50/70 via-surface to-aqua-50/60 px-4 py-12 sm:px-6">
      <ErrorIndicatorLine className="fixed top-0 bottom-auto z-50" />
      <div className="absolute top-4 right-4 z-20 sm:top-6 sm:right-6">
        <HeaderPreferences compact />
      </div>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 left-1/3 h-72 w-72 rounded-full bg-brand-100/60 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-1/4 -bottom-24 h-72 w-72 rounded-full bg-aqua-100/60 blur-3xl"
      />

      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 mx-auto w-full max-w-md"
      >
        <div className="mb-7 text-center">
          <Link
            href="/"
            className="inline-flex items-center gap-2.5 rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
          >
            <span className="bg-canva-gradient flex h-10 w-10 items-center justify-center rounded-xl text-white shadow-sm">
              <svg
                className="h-5 w-5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={2.2}
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M3 9.5L12 4l9 5.5M5 10.5V19a1 1 0 001 1h12a1 1 0 001-1v-8.5M9.5 20v-5.5a1 1 0 011-1h3a1 1 0 011 1V20"
                />
              </svg>
            </span>
            <span className="text-lg font-extrabold tracking-tight text-ink">
              {t("common.appName", "Vaniga Valagam")}
            </span>
          </Link>

          <h1 className="mt-5 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            {title}
          </h1>
          <p className="mt-2 text-sm text-ink-muted">{subtitle}</p>
        </div>

        <div className="rounded-[var(--radius-xl)] border border-border bg-surface p-6 shadow-[var(--shadow-elevated)] sm:p-8">
          {children}
        </div>

        <p className="mt-6 text-center text-xs text-ink-subtle">
          <Link
            href="/"
            className="font-semibold text-ink-muted transition-colors hover:text-brand-700"
          >
            &larr; {t("common.back", "Back")} ({t("common.appName", "Vaniga Valagam")})
          </Link>
        </p>
      </motion.div>
    </div>
  );
}
