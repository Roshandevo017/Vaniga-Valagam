"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useTranslation } from "@/components/providers/LanguageProvider";
import { BrandLogo, BrandWordmark } from "@/components/ui/BrandLogo";
import { Button } from "@/components/ui/Button";
import { HeaderPreferences } from "@/components/ui/HeaderPreferences";
import { TextMaskReveal } from "@/components/ui/MotionPrimitives";
import { DURATION, EASE } from "@/lib/motion/tokens";
import { Demo } from "./Demo";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  Menu,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";

const NAV_ITEMS = [
  { href: "#modules", labelKey: "landing.nav.features", fallback: "Modules" },
  { href: "#bento", labelKey: null, fallback: "Platform" },
  { href: "#how-it-works", labelKey: "landing.nav.howItWorks", fallback: "Workflow" },
  { href: "#business-solutions", labelKey: "landing.nav.solutions", fallback: "Verticals" },
  { href: "#pricing", labelKey: "landing.nav.pricing", fallback: "Pricing" },
  { href: "#faq", labelKey: "landing.nav.faq", fallback: "FAQ" },
];

export function Navigation() {
  const [announcement, showAnnouncement] = useState(true);
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [hoveredNav, setHoveredNav] = useState(null);
  const { t } = useTranslation();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 28);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header className="sticky top-0 z-40">
      {announcement ? (
        <div className="relative bg-[#0C2922] px-10 py-2 text-center text-xs font-medium text-[#FAF9F6]">
          <a
            href="#bento"
            className="inline-flex items-center gap-2 transition hover:text-[#CBE88B]"
          >
            <span className="inline-block size-1.5 rounded-full bg-[#CBE88B]" aria-hidden="true" />
            <span>{t("landing.public.shop", "POS, Multi-Branch Inventory, GST & Storefront — Unified")}</span>
            <ArrowRight className="size-3.5 text-[#CBE88B]" aria-hidden="true" />
          </a>
          <button
            type="button"
            aria-label={t("common.dismiss")}
            onClick={() => showAnnouncement(false)}
            className="absolute top-1/2 right-3 -translate-y-1/2 rounded-md p-1 text-[#A7BDAA] transition hover:bg-white/10 hover:text-white"
          >
            <X className="size-3.5" aria-hidden="true" />
          </button>
        </div>
      ) : null}

      <div className="px-3 pt-3 sm:px-6 lg:px-10">
        <nav
          aria-label={t("navigation.workspace.menu")}
          className={`mx-auto flex max-w-[1320px] items-center justify-between gap-4 rounded-[18px] px-4 transition-all duration-300 ease-[cubic-bezier(0.2,0,0,1)] sm:px-6 ${
            scrolled
              ? "vv-glass-porcelain h-16"
              : "vv-glass-light h-[72px]"
          }`}
        >
          <a href="#home" className="shrink-0 rounded-lg focus-visible:outline-2 focus-visible:outline-primary">
            <BrandLogo size="md" subtitle={t("common.tagline", "Spatial Commerce OS")} />
          </a>

          <div
            className="hidden items-center gap-1 lg:flex"
            onMouseLeave={() => setHoveredNav(null)}
          >
            {NAV_ITEMS.map((item) => {
              const label = item.labelKey ? t(item.labelKey, item.fallback) : item.fallback;
              const isHovered = hoveredNav === item.href;
              return (
                <a
                  key={item.href}
                  href={item.href}
                  onMouseEnter={() => setHoveredNav(item.href)}
                  className="relative rounded-lg px-3.5 py-2 text-[13.5px] font-semibold text-ink-muted transition-colors hover:text-ink"
                >
                  {isHovered ? (
                    <motion.span
                      layoutId="vv-public-nav-pill"
                      transition={{ duration: DURATION.tabs, ease: EASE.standard }}
                      className="absolute inset-0 rounded-lg bg-brand-50/90"
                    />
                  ) : null}
                  <span className="relative z-10">{label}</span>
                </a>
              );
            })}
          </div>

          <div className="flex items-center gap-2.5">
            <div className="hidden sm:block">
              <HeaderPreferences compact />
            </div>
            <Link
              href="/login"
              className="hidden rounded-control px-3.5 py-2 text-sm font-semibold text-ink transition hover:bg-surface-muted sm:inline-flex"
            >
              {t("landing.nav.login", "Login")}
            </Link>
            <Button href="/register" variant="primary" size="sm" className="hidden sm:inline-flex">
              {t("landing.nav.getStarted", "Get Started")}
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </Button>

            <button
              type="button"
              aria-expanded={open}
              aria-controls="mobile-landing-nav"
              aria-label={open ? t("common.closeMenu") : t("common.openMenu")}
              onClick={() => setOpen((v) => !v)}
              className="grid size-10 place-items-center rounded-control border border-border bg-surface text-ink transition hover:bg-surface-muted lg:hidden"
            >
              {open ? <X className="size-5" /> : <Menu className="size-5" />}
            </button>
          </div>
        </nav>

        <AnimatePresence>
          {open ? (
            <motion.div
              id="mobile-landing-nav"
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: DURATION.dropdown, ease: EASE.entrance }}
              className="vv-glass-porcelain mx-auto mt-2 max-w-[1320px] rounded-[18px] p-4 lg:hidden"
            >
              <div className="flex flex-col gap-1.5">
                {[
                  ["#modules", t("landing.nav.features", "Modules")],
                  ["#bento", "Platform"],
                  ["#how-it-works", t("landing.nav.howItWorks", "Workflow")],
                  ["#business-solutions", t("landing.nav.solutions", "Verticals")],
                  ["#pricing", t("landing.nav.pricing", "Pricing")],
                  ["#faq", t("landing.nav.faq", "FAQ")],
                  ["/contact", t("landing.public.contact", "Contact")],
                ].map(([href, label]) => (
                  <Link
                    key={href}
                    href={href}
                    onClick={() => setOpen(false)}
                    className="rounded-control px-3.5 py-2.5 text-sm font-semibold text-ink transition hover:bg-brand-50/70"
                  >
                    {label}
                  </Link>
                ))}
                <div className="flex items-center justify-between border-t border-border pt-3 mt-1">
                  <HeaderPreferences />
                </div>
                <div className="grid grid-cols-2 gap-2.5 pt-2">
                  <Button href="/login" variant="outline" size="md">
                    {t("landing.nav.login", "Login")}
                  </Button>
                  <Button href="/register" variant="primary" size="md">
                    {t("landing.nav.getStarted", "Get Started")}
                  </Button>
                </div>
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
    </header>
  );
}

export function Introduction() {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col items-start text-left">
      <motion.span
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: EASE.entrance }}
        className="vv-glass-light inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold text-forest-800 dark:text-[#CBE88B]"
      >
        <span className="size-2 rounded-full bg-primary" aria-hidden="true" />
        {t("landing.hero.badge", "Emerald Spatial Commerce · Retail OS")}
      </motion.span>

      <h1 className="font-display mt-6 text-[clamp(2.75rem,5.4vw,4.75rem)] leading-[1.03] font-extrabold tracking-[-0.035em] text-ink text-balance">
        <TextMaskReveal text={t("landing.intro.first", "Precision commerce for")} delay={0.08} />{" "}
        <span className="vv-editorial-accent">
          <TextMaskReveal text={t("landing.intro.second", "modern retail chains.")} delay={0.26} />
        </span>
      </h1>

      <motion.p
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.35, ease: EASE.entrance }}
        className="mt-6 max-w-xl text-base leading-relaxed text-ink-muted sm:text-lg"
      >
        {t(
          "landing.intro.body",
          "Run counter POS, multi-branch inventory, GST compliance, procurement, CRM loyalty, and your branded online storefront from one coherent operating system."
        )}
      </motion.p>

      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.46, ease: EASE.entrance }}
        className="mt-8 flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:items-center"
      >
        <Button href="/register" variant="primary" size="lg">
          {t("landing.nav.getStarted", "Start Your Workspace")}
          <ArrowRight className="size-4" aria-hidden="true" />
        </Button>
        <Demo variant="outline" size="lg" />
      </motion.div>

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.6, delay: 0.6 }}
        className="mt-10 grid w-full max-w-xl grid-cols-1 gap-3 border-t border-border/80 pt-6 sm:grid-cols-3"
      >
        {[
          { label: "Multi-Tenant", detail: "Strict business & branch isolation" },
          { label: "1:1 GST Engine", detail: "CGST, SGST, IGST & HSN ready" },
          { label: "Omnichannel", detail: "Counter POS synced with live store" },
        ].map((item) => (
          <div key={item.label} className="space-y-0.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-ink">
              <ShieldCheck className="size-3.5 text-primary" aria-hidden="true" />
              {item.label}
            </div>
            <p className="text-xs text-ink-muted">{item.detail}</p>
          </div>
        ))}
      </motion.div>
    </div>
  );
}

export function PricingAndFaq({
  publicPlans = [],
  trialPlans = [],
  paidMonthlyPlans = [],
  paidYearlyPlans = [],
  gstInfo = {},
}) {
  const { t, formatNumber } = useTranslation();
  const [billing, setBilling] = useState("MONTHLY");
  const [openTopic, setOpenTopic] = useState("branch");

  // Select strictly 3 curated plans for the landing page (never overwhelm with QA/extra rows)
  const isQaTestPlan = (p) =>
    /^(QA_|NEG_|FREE_\d+|UPG_\d+|UNLIM_\d+|TR12|CST70|TRAIL$)/i.test(String(p?.code || p?.id || "")) ||
    /\b(qa|neg|test)\b/i.test(String(p?.name || ""));

  const pickThreePlans = (candidates, fallbackPool) => {
    const clean = candidates.filter((p) => !isQaTestPlan(p));
    const pool = clean.length > 0 ? clean : candidates;
    const merged = [...pool];
    if (merged.length < 3) {
      const seen = new Set(merged.map((p) => String(p.code || p.id).toUpperCase()));
      for (const item of fallbackPool) {
        if (merged.length >= 3) break;
        const key = String(item.code || item.id).toUpperCase();
        if (!seen.has(key) && !isQaTestPlan(item)) {
          seen.add(key);
          merged.push(item);
        }
      }
      if (merged.length < 3) {
        for (const item of fallbackPool) {
          if (merged.length >= 3) break;
          const key = String(item.code || item.id).toUpperCase();
          if (!seen.has(key)) {
            seen.add(key);
            merged.push(item);
          }
        }
      }
    }
    // Sort so featured plan lands in the middle when there are 3 plans
    const top3 = merged.slice(0, 3);
    const featuredIdx = top3.findIndex((p) => Boolean(p.isFeatured || p.featured));
    if (top3.length === 3 && featuredIdx === 0) {
      return [top3[1], top3[0], top3[2]];
    }
    if (top3.length === 3 && featuredIdx === 2) {
      return [top3[0], top3[2], top3[1]];
    }
    return top3;
  };

  const monthlySource =
    paidMonthlyPlans.length > 0
      ? paidMonthlyPlans
      : publicPlans.filter((p) => p.category !== "TRIAL" && !p.isTrial && p.billingCycle !== "YEARLY");
  const yearlySource =
    paidYearlyPlans.length > 0
      ? paidYearlyPlans
      : publicPlans.filter((p) => p.category !== "TRIAL" && !p.isTrial && p.billingCycle === "YEARLY");

  const visiblePlans =
    billing === "YEARLY"
      ? pickThreePlans(yearlySource, [...monthlySource, ...trialPlans, ...publicPlans])
      : pickThreePlans(monthlySource, [...yearlySource, ...trialPlans, ...publicPlans]);

  const hasFeatured = visiblePlans.some((p) => Boolean(p.isFeatured || p.featured));

  const renderPlanPriceInfo = (plan) => {
    const isTrial = plan.category === "TRIAL" || plan.isTrial;
    if (isTrial) {
      const days = plan.trialConfig?.durationDays ?? plan.validityDays ?? 7;
      return { isTrial: true, days, rawPrice: 0, suffix: "", gstLabel: `${days}-day free trial · No card needed` };
    }
    const cycleIsYearly = billing === "YEARLY" || plan.billingCycle === "YEARLY";
    const annualAmt = Number(plan.annualPrice || 0);
    const monthlyAmt = Number(plan.monthlyPrice ?? plan.price ?? 0);
    const rawPrice =
      cycleIsYearly && annualAmt > 0
        ? annualAmt
        : cycleIsYearly && monthlyAmt > 0
        ? monthlyAmt * 12
        : monthlyAmt;
    const gstRate = Number(plan.gstRate ?? gstInfo?.gstRate ?? 0);
    const isInclusive = Boolean(plan.gstInclusive);
    const suffix = cycleIsYearly ? t("operations.year", "year") : t("operations.month", "month");
    const gstLabel =
      rawPrice <= 0
        ? "Free forever"
        : gstRate > 0
        ? isInclusive
          ? `Incl. ${gstRate}% GST`
          : `+ ${gstRate}% GST applicable`
        : "GST applicable as configured";
    return { isTrial: false, rawPrice, suffix, gstLabel };
  };

  return (
    <>
      <section
        className="relative overflow-hidden py-24 lg:py-32"
        id="pricing"
        aria-labelledby="pricing-heading"
      >
        {/* Subtle ambient emerald glow behind shining glass cards */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-12 mx-auto h-[520px] max-w-6xl rounded-full bg-[radial-gradient(ellipse_at_center,rgba(35,107,80,0.12)_0%,rgba(203,232,139,0.16)_38%,transparent_72%)] blur-3xl"
        />

        <div className="relative mx-auto w-(--content-width)">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div className="max-w-2xl">
              <span className="vv-glass-light inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-semibold text-brand-700">
                Transparent Plans
              </span>
              <h2
                id="pricing-heading"
                className="font-display mt-3 text-3xl font-bold tracking-[-0.03em] text-ink sm:text-5xl"
              >
                {t("operations.pricingPlans", "Predictable plans built to scale")}
              </h2>
              <p className="mt-3 text-base text-ink-muted sm:text-lg">
                Start simple with one counter and expand seamlessly to multiple branches and your branded online storefront.
              </p>
            </div>

            <div className="vv-glass-light inline-flex shrink-0 items-center self-start rounded-xl p-1">
              {[
                { id: "MONTHLY", label: t("landing.feedback.monthly", "Monthly") },
                { id: "YEARLY", label: `${t("landing.feedback.yearly", "Yearly")} · Save` },
              ].map((cycle) => {
                const active = billing === cycle.id;
                return (
                  <button
                    key={cycle.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setBilling(cycle.id)}
                    className={`relative rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
                      active ? "text-on-primary" : "text-ink-muted hover:text-ink"
                    }`}
                  >
                    {active ? (
                      <motion.span
                        layoutId="vv-billing-cycle"
                        transition={{ duration: DURATION.tabs, ease: EASE.standard }}
                        className="absolute inset-0 rounded-lg bg-primary shadow-xs"
                      />
                    ) : null}
                    <span className="relative z-10">{cycle.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {visiblePlans.length > 0 ? (
            <div className="mt-14 grid items-stretch gap-7 lg:grid-cols-3">
              {visiblePlans.map((plan, idx) => {
                const { isTrial, days, rawPrice, suffix, gstLabel } = renderPlanPriceInfo(plan);
                const isFeatured =
                  Boolean(plan.isFeatured || plan.featured) ||
                  (!hasFeatured && visiblePlans.length === 3 && idx === 1);
                const code = String(plan.code || plan.id).toUpperCase();
                const features = plan.featureLabels?.length ? plan.featureLabels : (plan.features || []);

                return (
                  <article
                    key={`${billing}-${plan.id || code}`}
                    data-featured={isFeatured}
                    className={`flex flex-col rounded-[28px] p-7 sm:p-8 ${
                      isFeatured
                        ? "vv-pricing-glass-featured lg:-my-3 lg:py-10"
                        : "vv-pricing-glass text-ink"
                    }`}
                  >
                    {isFeatured ? (
                      <span className="absolute right-6 top-5 rounded-full bg-[#CBE88B] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#0C2922] shadow-sm">
                        Most Popular
                      </span>
                    ) : null}

                    <div className="relative z-10">
                      <h3
                        className={`font-display text-2xl font-bold tracking-tight ${
                          isFeatured ? "pr-24 text-[#FAF9F6]" : "text-ink"
                        }`}
                      >
                        {plan.name}
                      </h3>
                      {plan.headline && plan.headline !== plan.name ? (
                        <p className={`mt-1 text-xs font-semibold ${isFeatured ? "text-[#CBE88B]" : "text-primary"}`}>
                          {plan.headline}
                        </p>
                      ) : null}
                      <p
                        className={`mt-2 min-h-10 text-sm leading-relaxed ${
                          isFeatured ? "text-[#BBD0BE]" : "text-ink-muted"
                        }`}
                      >
                        {plan.tagline || plan.shortDescription || "Complete retail workspace for your business."}
                      </p>
                    </div>

                    <div className="relative z-10 mt-6">
                      {isTrial ? (
                        <div className="flex items-baseline gap-2">
                          <span
                            className={`font-display text-4xl font-extrabold tracking-tight ${
                              isFeatured ? "text-[#FAF9F6]" : "text-ink"
                            }`}
                          >
                            {days} Days
                          </span>
                          <span className={`text-sm font-semibold ${isFeatured ? "text-[#CBE88B]" : "text-primary"}`}>
                            Free Trial
                          </span>
                        </div>
                      ) : (
                        <div className="flex items-baseline gap-1.5">
                          <span
                            className={`font-display text-4xl font-extrabold tracking-tight tabular-nums ${
                              isFeatured ? "text-[#FAF9F6]" : "text-ink"
                            }`}
                          >
                            ₹{formatNumber(rawPrice)}
                          </span>
                          <span
                            className={`text-sm font-medium ${
                              isFeatured ? "text-[#A7BDAA]" : "text-ink-muted"
                            }`}
                          >
                            / {suffix}
                          </span>
                        </div>
                      )}
                      <p className={`mt-1.5 text-[11px] font-medium ${isFeatured ? "text-[#CBE88B]/90" : "text-ink-subtle"}`}>
                        {gstLabel}
                      </p>
                    </div>

                    <div
                      className={`relative z-10 mt-4 inline-flex w-fit items-center rounded-full border px-3 py-1 text-xs font-semibold ${
                        isFeatured
                          ? "border-white/15 bg-white/10 text-[#CBE88B]"
                          : "border-brand-200/80 bg-white/70 text-primary"
                      }`}
                    >
                      {plan.limits}
                    </div>

                    <ul
                      className={`relative z-10 mt-6 flex-1 space-y-3 border-t pt-6 text-sm ${
                        isFeatured
                          ? "border-white/15 text-[#E4EDE3]"
                          : "border-border/70 text-ink-muted"
                      }`}
                    >
                      {features.slice(0, 6).map((feature) => (
                        <li key={feature} className="flex items-start gap-2.5">
                          <Check
                            className={`mt-0.5 size-4 shrink-0 ${
                              isFeatured ? "text-[#CBE88B]" : "text-success"
                            }`}
                            aria-hidden="true"
                          />
                          <span>{feature}</span>
                        </li>
                      ))}
                    </ul>

                    <div className="relative z-10 mt-8">
                      <Button
                        href={`/register?plan=${encodeURIComponent(code)}&cycle=${isTrial ? "TRIAL" : billing}`}
                        variant={isFeatured ? "lime" : "outline"}
                        size="lg"
                        className="w-full"
                      >
                        {isTrial ? `Start ${days}-Day Trial` : `Choose ${plan.name}`}
                      </Button>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="vv-pricing-glass mt-10 rounded-3xl p-10 text-center text-sm text-ink-muted">
              No active plans are published yet. Please check back soon.
            </div>
          )}
        </div>
      </section>

      <section className="border-t border-border bg-porcelain py-24 lg:py-28" id="faq">
        <div className="mx-auto grid w-(--content-width) gap-10 lg:grid-cols-12">
          <div className="lg:col-span-5 space-y-3">
            <span className="inline-flex items-center rounded-full border border-border bg-surface px-3 py-1 text-xs font-semibold text-ink-muted">
              Answers & Guidance
            </span>
            <h2 className="font-display text-3xl font-bold tracking-[-0.03em] text-ink sm:text-4xl">
              {t("operations.commonQuestions", "Frequently asked questions")}
            </h2>
            <p className="text-sm leading-relaxed text-ink-muted sm:text-base">
              Everything you need to know about onboarding branches, GST billing, inventory sync, and storefront setup.
            </p>
          </div>

          <div className="space-y-3 lg:col-span-7">
            {["branch", "purchase", "payment", "start"].map((topic) => {
              const isOpen = openTopic === topic;
              return (
                <div
                  key={topic}
                  className={`rounded-2xl border bg-surface transition-all ${
                    isOpen ? "border-primary/40 shadow-card" : "border-border"
                  }`}
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenTopic(isOpen ? "" : topic)}
                    className="flex w-full items-center justify-between gap-4 p-5 text-left text-base font-semibold text-ink"
                  >
                    <span>{t("landing.planGuide." + topic + "Question")}</span>
                    <ChevronDown
                      className={`size-4 shrink-0 text-ink-muted transition-transform duration-200 ${
                        isOpen ? "rotate-180 text-primary" : ""
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                  <AnimatePresence initial={false}>
                    {isOpen ? (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: DURATION.tabs, ease: EASE.entrance }}
                        className="overflow-hidden"
                      >
                        <p className="border-t border-border/70 px-5 pt-3 pb-5 text-sm leading-relaxed text-ink-muted">
                          {t("landing.planGuide." + topic + "Answer")}
                        </p>
                      </motion.div>
                    ) : null}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </>
  );
}

export function LandingFooter({ year }) {
  const { t } = useTranslation();
  return (
    <footer
      className="vv-grain relative overflow-hidden bg-[#0C2922] pt-20 pb-10 text-[#FAF9F6]"
      id="legal"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 right-0 h-80 w-80 rounded-full bg-[#236B50]/25 blur-3xl"
      />
      <div className="relative mx-auto w-(--content-width)">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            <a href="#home" className="inline-block">
              <BrandLogo size="lg" dark subtitle="Emerald Spatial Commerce OS" />
            </a>
            <p className="max-w-sm text-sm leading-relaxed text-[#A7BDAA]">
              {t(
                "landing.footer.description",
                "Enterprise multi-branch POS, inventory, GST compliance, CRM, and live e-commerce built for high-precision commerce."
              )}
            </p>
          </div>

          <div className="space-y-3 lg:col-span-2 lg:col-start-6">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#CBE88B]">
              {t("landing.footer.product", "Platform")}
            </h3>
            <ul className="space-y-2.5 text-sm text-[#E4EDE3]/85">
              <li><a href="#modules" className="transition hover:text-[#CBE88B]">{t("landing.nav.features", "Modules")}</a></li>
              <li><a href="#bento" className="transition hover:text-[#CBE88B]">Architecture</a></li>
              <li><a href="#how-it-works" className="transition hover:text-[#CBE88B]">{t("landing.nav.howItWorks", "Workflow")}</a></li>
              <li><a href="#pricing" className="transition hover:text-[#CBE88B]">{t("landing.nav.pricing", "Pricing")}</a></li>
            </ul>
          </div>

          <div className="space-y-3 lg:col-span-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#CBE88B]">
              {t("landing.footer.company", "Workspace")}
            </h3>
            <ul className="space-y-2.5 text-sm text-[#E4EDE3]/85">
              <li><a href="#business-solutions" className="transition hover:text-[#CBE88B]">{t("landing.public.types", "Industry Verticals")}</a></li>
              <li><Link href="/login" className="inline-flex items-center gap-1 transition hover:text-[#CBE88B]">{t("landing.nav.login", "Sign In")} <ArrowUpRight className="size-3.5" /></Link></li>
              <li><Link href="/register" className="inline-flex items-center gap-1 transition hover:text-[#CBE88B]">{t("landing.nav.getStarted", "Register Business")} <ArrowUpRight className="size-3.5" /></Link></li>
              <li><Link href="/customer/login" className="transition hover:text-[#CBE88B]">Customer Portal</Link></li>
            </ul>
          </div>

          <div className="space-y-3 lg:col-span-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#CBE88B]">
              {t("landing.footer.support", "Resources")}
            </h3>
            <ul className="space-y-2.5 text-sm text-[#E4EDE3]/85">
              <li><a href="#faq" className="transition hover:text-[#CBE88B]">{t("landing.nav.faq", "FAQ")}</a></li>
              <li><Link href="/contact" className="transition hover:text-[#CBE88B]">{t("landing.public.contact", "Contact")}</Link></li>
              <li><Link href="/privacy-policy" className="transition hover:text-[#CBE88B]">{t("landing.public.privacy", "Privacy Policy")}</Link></li>
              <li><Link href="/terms" className="transition hover:text-[#CBE88B]">{t("landing.public.terms", "Terms")}</Link></li>
            </ul>
          </div>
        </div>

        {/* Oversized Editorial Brand Typography */}
        <div className="mt-16 border-t border-white/10 pt-10">
          <div
            aria-hidden="true"
            className="font-display select-none text-[clamp(2.5rem,9vw,7.5rem)] leading-[0.92] font-extrabold tracking-[-0.04em] text-[#E4EDE3]/10"
          >
            <BrandWordmark uppercase className="flex-wrap gap-y-1" />
          </div>
          <div className="mt-8 flex flex-wrap items-center justify-between gap-4 text-xs text-[#A7BDAA]">
            <span>
              © {year} <BrandWordmark className="font-semibold text-[#FAF9F6]" />. {t("landing.footer.rights")}
            </span>
            <a href="#home" className="font-semibold text-[#CBE88B] hover:underline">
              {t("landing.public.top", "Back to top")} ↑
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
