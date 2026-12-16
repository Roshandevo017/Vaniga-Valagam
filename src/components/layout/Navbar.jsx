"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { NAV_LINKS } from "@/data/landing";
import { BrandWordmark } from "@/components/ui/BrandLogo";
import { BRAND_NAME } from "@/lib/brand";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { HeaderPreferences } from "@/components/ui/HeaderPreferences";
import { ErrorIndicatorLine } from "@/components/ui/ErrorIndicatorLine";
import { useTranslation } from "@/components/providers/LanguageProvider";

const NAV_HREF_KEYS = {
  "#home": "landing.nav.home",
  "#features": "landing.nav.features",
  "#solutions": "landing.nav.solutions",
  "#how-it-works": "landing.nav.howItWorks",
  "#pricing": "landing.nav.pricing",
  "#faq": "landing.nav.faq",
};

export function Navbar() {
  const { t } = useTranslation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 12);
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [mobileOpen]);

  const handleSectionClick = (event, href) => {
    if (!href.startsWith("#")) return;
    const targetId = href.slice(1);
    setMobileOpen(false);

    if (targetId === "home") {
      event.preventDefault();
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    const targetEl = document.getElementById(targetId);
    if (targetEl) {
      event.preventDefault();
      targetEl.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  return (
    <header
      className={`sticky top-0 z-40 transition-all duration-200 ${
        isScrolled
          ? "border-b border-border bg-surface/95 shadow-[var(--shadow-card)] backdrop-blur-md"
          : "border-b border-transparent bg-surface/85 backdrop-blur-sm"
      }`}
    >
      <Container>
        <div className="flex h-16 items-center justify-between gap-4">
          {/* Brand Logo */}
          <Link
            href="#home"
            onClick={(e) => handleSectionClick(e, "#home")}
            className="group flex shrink-0 items-center gap-2.5 rounded-full py-1 pr-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white transition-colors duration-150 group-hover:bg-brand-700">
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
            <span className="flex flex-col">
              <span className="text-base font-semibold tracking-tight text-ink">
                {t("common.appName", BRAND_NAME) === BRAND_NAME ? (
                  <BrandWordmark />
                ) : (
                  t("common.appName", BRAND_NAME)
                )}
              </span>
              <span className="hidden text-[11px] font-semibold text-brand-600 sm:block">
                {t("common.tagline", "CRM & Retail Studio")}
              </span>
            </span>
          </Link>

          {/* Desktop / Laptop Links */}
          <nav aria-label="Primary" className="hidden min-w-0 flex-wrap items-center justify-center gap-0.5 lg:flex xl:gap-1">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={(e) => handleSectionClick(e, link.href)}
                className="rounded-lg px-2.5 py-2 text-xs font-medium whitespace-nowrap text-ink-muted transition-colors duration-150 hover:bg-surface-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 xl:px-3 xl:text-sm"
              >
                {NAV_HREF_KEYS[link.href] ? t(NAV_HREF_KEYS[link.href], link.label) : link.label}
              </Link>
            ))}
          </nav>

          {/* Desktop Actions */}
          <div className="hidden shrink-0 items-center gap-2.5 lg:flex">
            <HeaderPreferences compact />
            <Button href="/login" variant="ghost" size="sm">
              {t("landing.nav.login", "Login")}
            </Button>
            <Button href="/register" variant="primary" size="sm">
              {t("landing.nav.getStarted", "Get Started")}
            </Button>
          </div>

          {/* Mobile Actions + Menu Toggle */}
          <div className="flex items-center gap-2 lg:hidden">
            <HeaderPreferences compact />
            <button
            type="button"
            aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={mobileOpen}
            aria-controls="mobile-navigation"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-border bg-surface-muted text-ink-muted transition-colors duration-150 hover:border-brand-200 hover:bg-brand-50 hover:text-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 lg:hidden"
          >
            <svg
              className="h-5 w-5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              aria-hidden="true"
            >
              {mobileOpen ? (
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              ) : (
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
              )}
            </svg>
          </button>
          </div>
        </div>

        {/* Framer Motion Mobile Drawer */}
        <AnimatePresence initial={false}>
          {mobileOpen ? (
            <motion.div
              id="mobile-navigation"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="overflow-hidden border-t border-border lg:hidden"
            >
              <nav aria-label="Mobile" className="flex flex-col gap-1 py-4">
                {NAV_LINKS.map((link) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    onClick={(e) => handleSectionClick(e, link.href)}
                    className="rounded-xl px-3.5 py-2.5 text-sm font-semibold text-ink-muted transition-colors hover:bg-brand-50 hover:text-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
                  >
                    {NAV_HREF_KEYS[link.href] ? t(NAV_HREF_KEYS[link.href], link.label) : link.label}
                  </Link>
                ))}
                <div className="mt-3 flex flex-col gap-2 border-t border-border pt-4 sm:flex-row">
                  <Button href="/login" variant="outline" size="md" className="w-full sm:flex-1">
                    {t("landing.nav.login", "Login")}
                  </Button>
                  <Button href="/register" variant="primary" size="md" className="w-full sm:flex-1">
                    {t("landing.nav.getStarted", "Get Started")}
                  </Button>
                </div>
              </nav>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </Container>
      <ErrorIndicatorLine />
    </header>
  );
}
