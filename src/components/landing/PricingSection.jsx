"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { ScrollReveal } from "@/components/ui/ScrollReveal";
import { SectionHeading } from "@/components/ui/SectionHeading";

const SAMPLE_PLANS = [
  {
    id: "free",
    name: "Free",
    badge: "Sample Starter",
    badgeTone: "neutral",
    tagline: "Illustrative entry tier for single-store onboarding previews.",
    monthlyPlaceholder: "₹0",
    annualPlaceholder: "₹0",
    limits: "Example Quota: 1 Branch · Up to 2 Users",
    ctaLabel: "Get Started",
    ctaVariant: "outline",
    ctaHref: "/register?plan=free",
    features: [
      "Core Product Catalog & POS Billing",
      "Basic Customer Directory",
      "1:1 Tax Invoice Generation",
      "Daily Branch Sales Summary",
    ],
  },
  {
    id: "basic",
    name: "Basic",
    badge: "Sample Recommended",
    badgeTone: "brand",
    highlighted: true,
    tagline: "Illustrative growth tier for expanding multi-branch retailers.",
    monthlyPlaceholder: "₹X,XXX",
    annualPlaceholder: "₹XX,XXX",
    limits: "Example Quota: Multiple Branches · Team Seats",
    ctaLabel: "Get Started",
    ctaVariant: "primary",
    ctaHref: "/register?plan=basic",
    features: [
      "Full CRM (Leads, Deals & Interactions)",
      "Multi-Branch Inventory & Stock Ledger",
      "Suppliers & Purchase Order Receiving",
      "Branch Sales & Inventory Valuation Reports",
    ],
  },
  {
    id: "premium",
    name: "Premium",
    badge: "Sample Scale",
    badgeTone: "aqua",
    tagline: "Illustrative enterprise tier for multi-location retail operations.",
    monthlyPlaceholder: "Custom / ₹X,XXX",
    annualPlaceholder: "Custom / ₹XX,XXX",
    limits: "Example Quota: Custom Branches & Staff Seats",
    ctaLabel: "Contact Sales",
    ctaVariant: "secondary",
    ctaHref: "#cta",
    features: [
      "All Example Basic Capabilities Included",
      "Atomic Inter-Branch Stock Transfers",
      "Low-Stock Alerts & Customer Loyalty Tiers",
      "Consolidated Multi-Branch Analytics",
    ],
  },
];

const COMPARISON_ROWS = [
  { capability: "Branch Scope (Example)", free: "Single Branch", basic: "Multi-Branch", premium: "Custom / Expanded" },
  { capability: "POS & 1:1 Tax Invoicing", free: "Included", basic: "Included", premium: "Included" },
  { capability: "CRM Leads, Deals & Loyalty", free: "Basic Directory", basic: "Full CRM", premium: "Full CRM + Segments" },
  { capability: "Suppliers & Purchase Orders", free: "—", basic: "Included", premium: "Included" },
  { capability: "Inter-Branch Stock Transfers", free: "—", basic: "—", premium: "Included" },
  { capability: "Reports & Analytics", free: "Daily Summary", basic: "Branch Reports", premium: "Consolidated Multi-Branch" },
];

export function PricingSection() {
  const [billingCycle, setBillingCycle] = useState("monthly");

  return (
    <section
      id="pricing"
      aria-labelledby="pricing-heading"
      className="scroll-mt-16 border-t border-border bg-gradient-to-b from-surface-muted via-brand-50/30 to-surface-muted py-16 sm:py-20 lg:py-24"
    >
      <Container>
        <SectionHeading
          headingId="pricing-heading"
          eyebrow="Sample Pricing Preview"
          eyebrowTone="brand"
          title="Flexible tiers built to grow with your retail branches"
          description="All plan names, example quotas, and pricing figures shown below are placeholders pending final approval."
        />

        <div className="mt-8 flex flex-col items-center gap-4">
          <div
            role="group"
            aria-label="Sample billing cycle preview"
            className="inline-flex rounded-full border border-border bg-surface p-1 shadow-xs"
          >
            {["monthly", "annual"].map((cycle) => {
              const active = billingCycle === cycle;
              return (
                <button
                  key={cycle}
                  type="button"
                  onClick={() => setBillingCycle(cycle)}
                  aria-pressed={active}
                  className={`relative cursor-pointer rounded-full px-5 py-1.5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 ${
                    active ? "text-white" : "text-ink-muted hover:text-ink"
                  }`}
                >
                  {active ? (
                    <motion.span
                      layoutId="pricing-cycle-pill"
                      transition={{ type: "spring", stiffness: 380, damping: 32 }}
                      className="bg-ink absolute inset-0 rounded-full"
                    />
                  ) : null}
                  <span className="relative z-10 capitalize">{cycle} (Sample)</span>
                </button>
              );
            })}
          </div>

          <p className="rounded-full border border-amber-200 bg-warning-50 px-4 py-1 text-xs font-semibold text-warning-600">
            Placeholder Pricing: Final rates and billing terms are subject to approval.
          </p>
        </div>

        <ScrollReveal>
          <div className="mt-10 grid gap-6 lg:grid-cols-3">
            {SAMPLE_PLANS.map((plan) => {
              const displayPrice =
                billingCycle === "monthly"
                  ? plan.monthlyPlaceholder
                  : plan.annualPlaceholder;

              return (
                <motion.div
                  key={plan.id}
                  whileHover={{ y: -4 }}
                  transition={{ duration: 0.2 }}
                  className={`flex flex-col justify-between rounded-[var(--radius-xl)] p-[2px] ${
                    plan.highlighted
                      ? "bg-canva-gradient shadow-[var(--shadow-elevated)]"
                      : "bg-border shadow-[var(--shadow-card)]"
                  }`}
                >
                  <div className="flex h-full flex-col justify-between rounded-[calc(var(--radius-xl)-2px)] bg-surface p-7">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-xl font-extrabold text-ink">{plan.name}</h3>
                        <Badge tone={plan.badgeTone}>{plan.badge}</Badge>
                      </div>

                      <p className="mt-2.5 text-sm leading-relaxed text-ink-muted">
                        {plan.tagline}
                      </p>

                      <div className="mt-6 flex items-baseline gap-2">
                        <span className="font-mono text-3xl font-extrabold text-ink sm:text-4xl">
                          {displayPrice}
                        </span>
                        <span className="text-xs font-medium text-ink-subtle">
                          / {billingCycle === "monthly" ? "month" : "year"} (placeholder)
                        </span>
                      </div>

                      <p className="mt-2 text-xs font-semibold text-brand-700">
                        {plan.limits}
                      </p>

                      <ul className="mt-6 space-y-3 border-t border-border pt-6">
                        {plan.features.map((feature) => (
                          <li
                            key={feature}
                            className="flex items-start gap-2.5 text-sm text-ink-muted"
                          >
                            <svg
                              className="mt-0.5 h-4 w-4 shrink-0 text-success-600"
                              viewBox="0 0 20 20"
                              fill="currentColor"
                              aria-hidden="true"
                            >
                              <path
                                fillRule="evenodd"
                                d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                                clipRule="evenodd"
                              />
                            </svg>
                            <span>{feature}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="mt-8">
                      <Button
                        href={plan.ctaHref}
                        variant={plan.ctaVariant}
                        size="lg"
                        className="w-full"
                      >
                        {plan.ctaLabel}
                      </Button>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </ScrollReveal>

        <div className="mt-14 overflow-hidden rounded-[var(--radius-xl)] border border-border bg-surface shadow-[var(--shadow-card)]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface-muted px-6 py-4">
            <h3 className="text-base font-bold text-ink">
              Example Feature Comparison (Placeholder)
            </h3>
            <span className="text-xs font-medium text-ink-subtle">
              Illustrative comparison pending final plan specification
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-surface-muted/50 text-xs font-semibold text-ink-subtle uppercase">
                <tr>
                  <th className="px-6 py-3.5">Capability</th>
                  <th className="px-6 py-3.5">Free (Sample)</th>
                  <th className="px-6 py-3.5 text-brand-700">Basic (Sample)</th>
                  <th className="px-6 py-3.5">Premium (Sample)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {COMPARISON_ROWS.map((row) => (
                  <tr key={row.capability} className="transition-colors hover:bg-brand-50/30">
                    <td className="px-6 py-3.5 font-medium text-ink">{row.capability}</td>
                    <td className="px-6 py-3.5 text-ink-muted">{row.free}</td>
                    <td className="px-6 py-3.5 font-semibold text-brand-700">{row.basic}</td>
                    <td className="px-6 py-3.5 text-ink-muted">{row.premium}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </Container>
    </section>
  );
}
