"use client";

import Link from "next/link";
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
  { label: "Testimonials", href: "#testimonials" },
  { label: "Contact Us", href: "#cta" },
];

const SUPPORT_LINKS = [
  { label: "FAQ", href: "#faq" },
  { label: "Onboarding Guide", href: "#how-it-works" },
  { label: "Privacy Policy", href: "#legal" },
  { label: "Terms of Service", href: "#legal" },
];

const SOCIAL_PLACEHOLDERS = [
  {
    name: "LinkedIn (Placeholder)",
    href: "#footer",
    icon: "M16 8a6 6 0 016 6v7h-4v-7a2 2 0 00-2-2 2 2 0 00-2 2v7h-4v-7a6 6 0 016-6zM2 9h4v12H2z M4 6a2 2 0 100-4 2 2 0 000 4z",
  },
  {
    name: "X / Twitter (Placeholder)",
    href: "#footer",
    icon: "M4 4l11.733 16h4.267l-11.733-16zM4 20l6.768-6.768m2.46-2.46L20 4",
  },
  {
    name: "YouTube (Placeholder)",
    href: "#footer",
    icon: "M22.54 6.42a2.78 2.78 0 00-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 00-1.94 2A29 29 0 001 11.75a29 29 0 00.46 5.33A2.78 2.78 0 003.4 19c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 001.94-2 29 29 0 00.46-5.25 29 29 0 00-.46-5.33z M9.75 15.02V8.48l5.75 3.27-5.75 3.27z",
  },
];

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
              className="inline-flex items-center gap-2.5 rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
            >
              <span className="bg-canva-gradient flex h-9 w-9 items-center justify-center rounded-xl text-white">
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
              <span className="text-base font-extrabold tracking-tight text-ink">
                {t("common.appName", "Vaniga Valagam")}
              </span>
            </Link>

            <p className="mt-3.5 max-w-sm text-sm leading-relaxed text-ink-muted">
              {t(
                "landing.footer.description",
                "Multi-tenant SaaS CRM and Retail Management System helping businesses unify sales, branch inventory, customers, suppliers, and reporting."
              )}
            </p>

            <div className="mt-5 space-y-1.5 text-xs text-ink-subtle">
              <p className="font-semibold tracking-wider text-ink-muted uppercase">
                Contact (Placeholders)
              </p>
              <p>Email: contact@vanigavalagam.example</p>
              <p>Phone: +91 00000 00000 (Placeholder)</p>
              <p>Address: Business Address Placeholder, City</p>
            </div>

            <div className="mt-5 flex items-center gap-2.5">
              {SOCIAL_PLACEHOLDERS.map((social) => (
                <Link
                  key={social.name}
                  href={social.href}
                  aria-label={social.name}
                  title={social.name}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-surface text-ink-muted transition-colors duration-150 hover:border-brand-200 hover:bg-brand-50 hover:text-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
                >
                  <svg
                    className="h-4 w-4"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={1.8}
                    aria-hidden="true"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" d={social.icon} />
                  </svg>
                </Link>
              ))}
            </div>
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
          <p>&copy; {new Date().getFullYear()} Vaniga Valagam. All rights reserved.</p>
          <div className="flex flex-wrap items-center gap-5">
            <Link
              href="#legal"
              className="transition-colors hover:text-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
            >
              Privacy Policy
            </Link>
            <Link
              href="#legal"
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
