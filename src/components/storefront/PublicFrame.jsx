"use client";

import Link from "next/link";
import { HeaderPreferences } from "@/components/ui/HeaderPreferences";
import { BrandLogo, BrandWordmark } from "@/components/ui/BrandLogo";
import { useTranslation } from "@/components/providers/LanguageProvider";
import { ArrowUpRight, FileText, ShieldCheck } from "lucide-react";

const links = [
  ["/privacy-policy", "landing.public.privacy"],
  ["/terms", "landing.public.terms"],
  ["/contact", "landing.public.contact"],
  ["/login", "landing.nav.login"],
  ["/register", "landing.public.register"],
];

export function PublicLinks({ legalOnly = false, className = "" }) {
  const { t } = useTranslation();
  const entries = legalOnly ? links.slice(0, 3) : links;
  return entries.map(([href, key]) => (
    <Link href={href} key={href} className={className}>
      {t(key)}
    </Link>
  ));
}

export function PublicFrame({ children }) {
  const { t } = useTranslation();
  return (
    <div className="vv-mesh-sage relative flex min-h-dvh flex-col text-ink">
      <header className="sticky top-0 z-30 px-3 pt-3 sm:px-6">
        <div className="vv-glass-porcelain mx-auto flex h-16 max-w-[1320px] items-center justify-between gap-4 rounded-[18px] px-4 sm:px-6">
          <Link
            href="/"
            aria-label={t("common.appName")}
            className="rounded-lg py-1 focus-visible:outline-2 focus-visible:outline-primary"
          >
            <BrandLogo size="md" subtitle={t("common.tagline", "Spatial Commerce OS")} />
          </Link>
          <div className="flex items-center gap-3">
            <nav className="hidden items-center gap-5 text-sm font-semibold text-ink-muted md:flex">
              <Link href="/#modules" className="transition hover:text-ink">
                {t("landing.nav.features", "Modules")}
              </Link>
              <Link href="/#pricing" className="transition hover:text-ink">
                {t("landing.nav.pricing", "Pricing")}
              </Link>
              <Link href="/contact" className="transition hover:text-ink">
                {t("landing.public.contact")}
              </Link>
            </nav>
            <HeaderPreferences compact />
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-(--content-width) flex-1 items-center py-10 sm:py-16">
        {children}
      </main>

      <footer className="bg-[#0C2922] py-8 text-[#FAF9F6]">
        <div className="mx-auto flex w-(--content-width) flex-wrap items-center justify-between gap-4 text-sm text-[#A7BDAA]">
          <div className="flex flex-wrap items-center gap-5">
            <Link href="/" className="font-semibold text-[#CBE88B] hover:underline">
              {t("landing.nav.home")}
            </Link>
            <PublicLinks className="transition hover:text-[#FAF9F6]" />
          </div>
          <span className="text-xs">
            © {new Date().getFullYear()} <BrandWordmark className="font-semibold text-[#FAF9F6]" />. {t("landing.footer.rights")}
          </span>
        </div>
      </footer>
    </div>
  );
}

export function LegalPage({ documentKey }) {
  const { t } = useTranslation();
  const isPrivacy = documentKey.includes("privacy");
  return (
    <PublicFrame>
      <article className="mx-auto w-full max-w-3xl space-y-6">
        <div className="space-y-3">
          <span className="inline-flex items-center gap-2 rounded-full border border-brand-200/80 bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700">
            {isPrivacy ? <ShieldCheck className="size-3.5" /> : <FileText className="size-3.5" />}
            Legal Documentation
          </span>
          <h1 className="font-display text-3xl font-bold tracking-[-0.03em] text-ink sm:text-5xl">
            {t(documentKey)}
          </h1>
        </div>
        <section className="space-y-4 rounded-[24px] border border-border bg-surface p-6 shadow-elevated sm:p-8">
          <h2 className="font-display text-xl font-bold text-ink">{t("landing.public.pending")}</h2>
          <p className="text-base leading-relaxed text-ink-muted">
            {t("landing.public.approval")}
          </p>
          <div className="pt-2">
            <Link
              href="/contact"
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-control bg-primary px-5 py-2.5 text-sm font-semibold text-on-primary shadow-card transition hover:bg-primary-hover"
            >
              {t("landing.public.contact")}
              <ArrowUpRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
        </section>
      </article>
    </PublicFrame>
  );
}
