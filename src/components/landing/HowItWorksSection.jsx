"use client";

import { motion } from "framer-motion";
import { Badge } from "@/components/ui/Badge";
import { Container } from "@/components/ui/Container";

const ONBOARDING_STEPS = [
  {
    step: "01",
    title: "Create your business account",
    description:
      "Register your organization in minutes, choose the Free, Basic, or Premium tier that fits your store count, and initialize your Business Owner workspace.",
    outcome: "Tenant Workspace Ready",
    badgeTone: "brand",
    nodeBg: "bg-brand-600 text-white",
    icon: "M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z",
  },
  {
    step: "02",
    title: "Set up your business and branches",
    description:
      "Configure your business currency and tax identifier, add one or more retail branches with unique codes, and assign staff roles with branch-level permissions.",
    outcome: "Branches & RBAC Configured",
    badgeTone: "aqua",
    nodeBg: "bg-aqua-600 text-white",
    icon: "M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6",
  },
  {
    step: "03",
    title: "Add products, inventory, and suppliers",
    description:
      "Organize categories and SKUs, set low-stock reorder thresholds, register approved suppliers, and record opening stock or purchase orders per branch.",
    outcome: "Catalog & Stock Synced",
    badgeTone: "coral",
    nodeBg: "bg-coral-600 text-white",
    icon: "M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4",
  },
  {
    step: "04",
    title: "Start managing sales and daily operations",
    description:
      "Bill customers at POS with 1:1 tax invoices, record Cash, Card, UPI, or split payments, manage CRM leads, and log daily branch expenses.",
    outcome: "POS & CRM Live",
    badgeTone: "warning",
    nodeBg: "bg-warning-600 text-white",
    icon: "M9 14l6-6m-5.5.5h.01m4.99 5h.01M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16l3.5-2 3.5 2 3.5-2 3.5 2z",
  },
  {
    step: "05",
    title: "Monitor performance through reports and dashboards",
    description:
      "Track branch sales summaries, inventory valuation, low-stock alerts, and CRM conversion metrics from one consolidated executive view.",
    outcome: "Real-Time Insights",
    badgeTone: "success",
    nodeBg: "bg-success-600 text-white",
    icon: "M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z",
  },
];

export function HowItWorksSection() {
  return (
    <section
      id="how-it-works"
      aria-labelledby="how-it-works-heading"
      className="scroll-mt-16 border-t border-border bg-gradient-to-b from-surface-muted to-brand-50/30 py-16 sm:py-20 lg:py-24"
    >
      <Container>
        <div className="grid items-start gap-12 lg:grid-cols-12">
          <div className="lg:sticky lg:top-24 lg:col-span-5">
            <Badge tone="brand">How It Works</Badge>
            <h2
              id="how-it-works-heading"
              className="mt-4 text-3xl font-extrabold tracking-tight text-ink sm:text-4xl"
            >
              From setup to daily retail operations in five clear steps
            </h2>
            <p className="mt-4 text-base leading-relaxed text-ink-muted">
              Vaniga Valagam guides retailers through a structured onboarding
              sequence—establishing clean branch isolation, accurate stock, and
              connected CRM before your first sale.
            </p>

            <div className="mt-8 rounded-[var(--radius-xl)] border border-border bg-surface p-5 shadow-[var(--shadow-card)]">
              <p className="text-xs font-semibold tracking-wider text-ink-subtle uppercase">
                Guided Onboarding Path
              </p>
              <div className="mt-4 space-y-2.5">
                {ONBOARDING_STEPS.map((s) => (
                  <div
                    key={s.step}
                    className="flex items-center justify-between gap-3 rounded-xl bg-surface-muted px-3.5 py-2.5 text-xs"
                  >
                    <span className="font-semibold text-ink">
                      <span className="mr-2 font-mono font-bold text-brand-600">
                        {s.step}
                      </span>
                      {s.title}
                    </span>
                    <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${s.nodeBg.split(" ")[0]}`} />
                  </div>
                ))}
              </div>
            </div>
          </div>

          <ol className="lg:col-span-7">
            {ONBOARDING_STEPS.map((item, idx) => {
              const isLast = idx === ONBOARDING_STEPS.length - 1;
              return (
                <motion.li
                  key={item.step}
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{
                    duration: 0.4,
                    delay: idx * 0.05,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  className={`relative flex gap-4 sm:gap-6 ${isLast ? "" : "pb-8"}`}
                >
                  {!isLast ? (
                    <span
                      aria-hidden="true"
                      className="absolute top-12 bottom-0 left-5 w-0.5 bg-border sm:left-6"
                    />
                  ) : null}

                  <div
                    className={`relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl shadow-sm sm:h-12 sm:w-12 ${item.nodeBg}`}
                  >
                    <svg
                      className="h-5 w-5"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth={1.9}
                      aria-hidden="true"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" d={item.icon} />
                    </svg>
                  </div>

                  <div className="flex-1 rounded-[var(--radius-xl)] border border-border bg-surface p-5 shadow-[var(--shadow-card)] transition-shadow duration-200 hover:shadow-[var(--shadow-elevated)] sm:p-6">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold tracking-wider text-ink-subtle uppercase">
                        Step {item.step}
                      </span>
                      <Badge tone={item.badgeTone}>{item.outcome}</Badge>
                    </div>

                    <h3 className="mt-2.5 text-lg font-bold text-ink">{item.title}</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
                      {item.description}
                    </p>
                  </div>
                </motion.li>
              );
            })}
          </ol>
        </div>
      </Container>
    </section>
  );
}
