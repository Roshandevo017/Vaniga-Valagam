"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { BrandLogo, BrandWordmark } from "@/components/ui/BrandLogo";
import { HeaderPreferences } from "@/components/ui/HeaderPreferences";
import { ErrorIndicatorLine } from "@/components/ui/ErrorIndicatorLine";
import { useTranslation } from "@/components/providers/LanguageProvider";
import { ChristmasSnowfall } from "@/components/auth/ChristmasSnowfall";
import { EASE } from "@/lib/motion/tokens";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Layers,
  ReceiptText,
  ShieldCheck,
} from "lucide-react";

const HIGHLIGHTS = [
  {
    icon: ReceiptText,
    title: "POS & 1:1 GST Invoicing",
    desc: "Instant counter billing, split payments, and automated tax breakdowns.",
  },
  {
    icon: Layers,
    title: "Multi-Branch Stock Sync",
    desc: "Real-time inventory ledgers with atomic inter-branch transfers.",
  },
  {
    icon: ShieldCheck,
    title: "Enterprise Governance",
    desc: "Strict tenant isolation, role permissions, and full audit trails.",
  },
];

export function AuthShell({ title, subtitle, children, wide = false, error, badge, footer, snowfall = false }) {
  const { t } = useTranslation();

  return (
    <div className="relative flex min-h-dvh flex-col bg-porcelain text-ink">
      {snowfall ? <ChristmasSnowfall /> : null}
      <ErrorIndicatorLine className="fixed top-0 bottom-auto z-50" />

      {/* Mobile / Compact Header */}
      <header className="sticky top-0 z-30 border-b border-border/80 bg-porcelain/90 backdrop-blur-md lg:hidden">
        <div className="mx-auto flex h-16 w-(--content-width) items-center justify-between gap-4">
          <Link
            href="/"
            aria-label={t("common.appName")}
            className="rounded-lg py-1 focus-visible:outline-2 focus-visible:outline-primary"
          >
            <BrandLogo size="sm" subtitle={t("common.tagline", "Spatial Commerce OS")} />
          </Link>
          <div className="flex items-center gap-2">
            <HeaderPreferences compact />
          </div>
        </div>
      </header>

      {/* 46:54 Split Screen Composition */}
      <main className="grid flex-1 lg:grid-cols-[46fr_54fr]">
        {/* Left: Deep Forest Branded Showcase */}
        <aside className="vv-grain relative hidden flex-col justify-between overflow-hidden bg-[#0C2922] p-10 text-[#FAF9F6] lg:flex xl:p-14">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-28 -right-24 h-80 w-80 rounded-full bg-[#236B50]/35 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 -left-16 h-72 w-72 rounded-full bg-[#CBE88B]/10 blur-3xl"
          />

          <div className="relative flex items-center justify-between gap-4">
            <Link
              href="/"
              aria-label={t("common.appName")}
              className="rounded-lg py-1 focus-visible:outline-2 focus-visible:outline-[#CBE88B]"
            >
              <BrandLogo size="md" dark subtitle={t("common.tagline", "Spatial Commerce OS")} />
            </Link>
            <Link
              href="/contact"
              className="text-xs font-semibold text-[#A7BDAA] transition hover:text-[#CBE88B]"
            >
              {t("landing.public.contact", "Contact")}
            </Link>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: EASE.entrance }}
            className="relative my-auto space-y-6 py-10"
          >
            <span className="vv-glass-forest inline-flex items-center gap-2 rounded-full px-3.5 py-1 text-xs font-semibold text-[#CBE88B]">
              <span className="size-1.5 rounded-full bg-[#CBE88B]" aria-hidden="true" />
              {badge || (
                <>
                  <BrandWordmark /> · 2027
                </>
              )}
            </span>

            <h1 className="font-display text-3xl font-bold tracking-[-0.03em] text-[#FAF9F6] xl:text-[2.65rem] xl:leading-[1.08]">
              {title}
            </h1>

            {subtitle ? (
              <p className="max-w-md text-sm leading-relaxed text-[#A7BDAA] xl:text-base">
                {subtitle}
              </p>
            ) : null}

            {/* Layered Glass Highlight Card */}
            <div className="vv-glass-forest max-w-md space-y-3.5 rounded-2xl p-5">
              {HIGHLIGHTS.map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.title} className="flex items-start gap-3">
                    <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-[#236B50] text-[#CBE88B]">
                      <Icon className="size-4" aria-hidden="true" />
                    </span>
                    <div>
                      <div className="text-xs font-bold text-[#FAF9F6]">{item.title}</div>
                      <div className="text-xs text-[#A7BDAA]">{item.desc}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </motion.div>

          <div className="relative flex items-center justify-between gap-4 border-t border-white/10 pt-5 text-xs text-[#A7BDAA]">
            <span className="inline-flex items-center gap-2">
              <CheckCircle2 className="size-3.5 text-[#CBE88B]" aria-hidden="true" />
              Protected by Firebase Auth &amp; Tenant Isolation
            </span>
            <span>© {new Date().getFullYear()}</span>
          </div>
        </aside>

        {/* Right: Warm Porcelain Centered Form Workspace */}
        <section className="vv-mesh-sage relative flex flex-col justify-between overflow-hidden px-5 py-8 sm:px-10 sm:py-10">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -right-20 h-72 w-72 rounded-full bg-[#236B50]/12 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 -left-16 h-64 w-64 rounded-full bg-[#CBE88B]/20 blur-3xl"
          />
          <div className="relative z-10 hidden items-center justify-end gap-3 lg:flex">
            <HeaderPreferences compact />
          </div>

          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: EASE.entrance }}
            className={`relative z-10 mx-auto my-auto w-full py-4 ${
              wide ? "max-w-[540px]" : "max-w-[420px]"
            }`}
          >
            {/* Mobile Title Banner */}
            <div className="mb-6 lg:hidden">
              <span className="inline-block rounded-full bg-brand-50 px-2.5 py-0.5 text-[11px] font-semibold text-brand-700">
                {badge || "Vaniga Valagam"}
              </span>
              <h1 className="font-display mt-2 text-2xl font-bold tracking-tight text-ink">
                {title}
              </h1>
              {subtitle ? (
                <p className="mt-1 text-sm text-ink-muted">{subtitle}</p>
              ) : null}
            </div>

            {error ? (
              <div
                role="alert"
                className="mb-5 flex items-start gap-2.5 rounded-xl border border-danger-200 bg-danger-50 px-4 py-3 text-sm font-medium text-danger"
              >
                <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </div>
            ) : null}

            <div className="vv-glass-light overflow-hidden rounded-[24px] border border-white/75 bg-white/72 p-6 shadow-[0_24px_56px_-18px_rgba(12,41,34,0.18),inset_0_1px_0_rgba(255,255,255,0.8)] backdrop-blur-xl sm:p-8">
              {children}
            </div>

            {footer ? (
              <div className="mt-5 text-center text-sm text-ink-muted">{footer}</div>
            ) : null}
          </motion.div>

          <footer className="relative z-10 mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border/80 pt-4 text-xs text-ink-muted">
            <div className="flex flex-wrap items-center gap-4">
              <Link href="/" className="hover:text-primary">{t("landing.nav.home")}</Link>
              <Link href="/privacy-policy" className="hover:text-primary">{t("landing.public.privacy")}</Link>
              <Link href="/terms" className="hover:text-primary">{t("landing.public.terms")}</Link>
              <Link href="/contact" className="hover:text-primary">{t("landing.public.contact")}</Link>
            </div>
            <BrandWordmark />
          </footer>
        </section>
      </main>
    </div>
  );
}

export function PasswordToggle({ visible, onToggle }) {
  const { t } = useTranslation();
  const label = t(visible ? "landing.access.hide" : "landing.access.show");
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={label}
      title={label}
      className="absolute top-1/2 right-1.5 grid size-9 -translate-y-1/2 cursor-pointer place-items-center rounded-lg text-ink-muted transition hover:bg-surface-muted hover:text-primary"
    >
      {visible ? (
        <EyeOff className="size-4" aria-hidden="true" />
      ) : (
        <Eye className="size-4" aria-hidden="true" />
      )}
    </button>
  );
}
