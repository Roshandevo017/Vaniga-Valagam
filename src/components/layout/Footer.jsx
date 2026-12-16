"use client";

import Link from "next/link";
import { BrandWordmark } from "@/components/ui/BrandLogo";
import { BRAND_NAME } from "@/lib/brand";
import { Container } from "@/components/ui/Container";
import { useTranslation } from "@/components/providers/LanguageProvider";

const PRODUCT_LINKS = [
  { label: "Home", href: "#home" },
  { label: "Features", href: "#features" },
  { label: "Product Showcase", href: "#solutions" },
  { label: "How It Works", href: "#how-it-works" },
  { label: "Pricing", href: "#pricing" },
];

const COMPANY_LINKS = [
  { label: "Business Solutions", href: "#business-solutions" },
  { label: "Benefits", href: "#benefits" },
  { label: "Operations", href: "#testimonials" },
  { label: "Contact Us", href: "#cta" },
];

const SUPPORT_LINKS = [
  { label: "FAQ", href: "#faq" },
  { label: "Onboarding Guide", href: "#how-it-works" },
  { label: "Privacy Policy", href: "#legal" },
  { label: "Terms of Service", href: "#legal" },
];

function handleSectionClick(event, href) {
  if (!href.startsWith("#")) return;
  const targetId = href.slice(1);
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
}

export function Footer() {
  const { t } = useTranslation();
  return (
    <footer
      id="footer"
      aria-label="Site footer"
      className="border-t border-border bg-surface-muted pt-14 pb-10 sm:pt-16"
    >
      <Container>
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-12 lg:gap-8">
          <div className="lg:col-span-4">
            <Link
              href="#home"
              onClick={(e) => handleSectionClick(e, "#home")}
              className="inline-flex items-center gap-2.5 rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white">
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
              <span className="text-base font-semibold tracking-tight text-ink">
                {t("common.appName", BRAND_NAME) === BRAND_NAME ? (
                  <BrandWordmark />
                ) : (
                  t("common.appName", BRAND_NAME)
                )}
              </span>
            </Link>

            <p className="mt-3.5 max-w-sm text-sm leading-relaxed text-ink-muted">
              {t(
                "landing.footer.description",
                "Manage sales, branch inventory, customers, suppliers, and reporting from one retail workspace."
              )}
            </p>

          </div>

          <nav aria-label="Product links" className="lg:col-span-2 lg:col-start-6">
            <h3 className="text-xs font-semibold tracking-wider text-ink uppercase">
              Product
            </h3>
            <ul className="mt-4 space-y-2.5">
              {PRODUCT_LINKS.map((link) => (
                <li key={link.label}>
                  <Link
                    href={link.href}
                    onClick={(e) => handleSectionClick(e, link.href)}
                    className="rounded-sm text-sm text-ink-muted transition-colors duration-150 hover:text-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label="Company links" className="lg:col-span-2">
            <h3 className="text-xs font-semibold tracking-wider text-ink uppercase">
              Company
            </h3>
            <ul className="mt-4 space-y-2.5">
              {COMPANY_LINKS.map((link) => (
                <li key={link.label}>
                  <Link
                    href={link.href}
                    onClick={(e) => handleSectionClick(e, link.href)}
                    className="rounded-sm text-sm text-ink-muted transition-colors duration-150 hover:text-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label="Support and legal links" className="lg:col-span-3">
            <h3 className="text-xs font-semibold tracking-wider text-ink uppercase">
              Support &amp; Legal
            </h3>
            <ul className="mt-4 space-y-2.5">
              {SUPPORT_LINKS.map((link) => (
                <li key={link.label}>
                  <Link
                    href={link.href}
                    onClick={(e) => handleSectionClick(e, link.href)}
                    className="rounded-sm text-sm text-ink-muted transition-colors duration-150 hover:text-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>

        <div
          id="legal"
          className="mt-12 flex flex-col items-start justify-between gap-4 border-t border-border pt-6 text-xs text-ink-subtle sm:flex-row sm:items-center"
        >
          <p>
            &copy; {new Date().getFullYear()} <BrandWordmark className="font-semibold text-ink" />. All rights reserved.
          </p>
          <div className="flex flex-wrap items-center gap-5">
            <Link
              href="#legal"
              onClick={(e) => handleSectionClick(e, "#legal")}
              className="transition-colors hover:text-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
            >
              Privacy Policy
            </Link>
            <Link
              href="#legal"
              onClick={(e) => handleSectionClick(e, "#legal")}
              className="transition-colors hover:text-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
            >
              Terms of Service
            </Link>
          </div>
        </div>
      </Container>
    </footer>
  );
}
