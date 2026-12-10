"use client";

import { motion } from "framer-motion";
import { Badge } from "@/components/ui/Badge";
import { Container } from "@/components/ui/Container";

const OUTCOME_BENEFITS = [
  {
    num: "01",
    pill: "bg-brand-50 text-brand-700",
    outcome: "Centralized business management",
    summary:
      "Run sales, stock, purchasing, customer follow-ups, and store expenses from one unified workspace instead of juggling disconnected tools.",
  },
  {
    num: "02",
    pill: "bg-aqua-50 text-aqua-600",
    outcome: "Better inventory visibility",
    summary:
      "See real-time stock levels per branch before shelves run empty, reducing lost sales and eliminating surprise stockouts.",
  },
  {
    num: "03",
    pill: "bg-coral-50 text-coral-600",
    outcome: "Simplified billing and sales management",
    summary:
      "Speed up counter checkout with locked catalog pricing, automatic tax calculation, and instant 1:1 invoices on every sale.",
  },
  {
    num: "04",
    pill: "bg-success-50 text-success-600",
    outcome: "Organized customer information",
    summary:
      "Keep buyer profiles, VIP or wholesale segments, loyalty balances, and interaction notes structured for every associate.",
  },
  {
    num: "05",
    pill: "bg-warning-50 text-warning-600",
    outcome: "Multi-branch visibility",
    summary:
      "Monitor activity across every store location from one owner view—without waiting for manual end-of-day spreadsheets or phone updates.",
  },
  {
    num: "06",
    pill: "bg-brand-50 text-brand-700",
    outcome: "Improved operational control",
    summary:
      "Protect revenue and stock accuracy by scoping each employee strictly to their assigned branch and least-privilege role.",
  },
  {
    num: "07",
    pill: "bg-aqua-50 text-aqua-600",
    outcome: "Business performance insights",
    summary:
      "Understand which branches, products, and customer segments drive growth with clear sales, valuation, and expense reporting.",
  },
  {
    num: "08",
    pill: "bg-coral-50 text-coral-600",
    outcome: "Reduced manual administrative work",
    summary:
      "Eliminate repetitive double-entry—every POS sale and purchase receipt updates branch stock and audit ledgers automatically.",
  },
];

export function BenefitsSection() {
  return (
    <section
      id="benefits"
      aria-labelledby="benefits-heading"
      className="scroll-mt-16 border-t border-border bg-surface py-16 sm:py-20 lg:py-24"
    >
      <Container>
        <div className="grid items-start gap-10 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-7">
            <Badge tone="success">Business Outcomes</Badge>
            <h2
              id="benefits-heading"
              className="mt-4 text-3xl font-extrabold tracking-tight text-ink sm:text-4xl"
            >
              Less administrative friction. More control over every branch.
            </h2>
            <p className="mt-4 max-w-2xl text-base leading-relaxed text-ink-muted sm:text-lg">
              Vaniga Valagam is built around measurable operational clarity—helping
              retail owners spend less time reconciling spreadsheets and more time
              growing margins and serving customers.
            </p>
          </div>

          <div className="rounded-[var(--radius-xl)] border border-border bg-surface-muted p-6 shadow-[var(--shadow-card)] lg:col-span-5">
            <p className="text-xs font-semibold tracking-wider text-ink-subtle uppercase">
              Operational Shift
            </p>
            <div className="mt-4 space-y-3 text-sm">
              <div className="rounded-2xl border border-border bg-surface p-4">
                <p className="text-xs font-semibold text-ink-subtle uppercase">
                  Before
                </p>
                <p className="mt-1 text-ink-muted">
                  Manual stock counts, disconnected billing sheets, and delayed
                  visibility across store locations.
                </p>
              </div>
              <div className="bg-canva-gradient rounded-2xl p-4 text-white">
                <p className="text-xs font-semibold text-white/80 uppercase">
                  With Vaniga Valagam
                </p>
                <p className="mt-1 font-semibold">
                  Synchronized branch stock, instant invoicing, role-scoped staff
                  control, and live performance clarity.
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-14 grid gap-x-10 gap-y-2 border-t border-border pt-6 md:grid-cols-2">
          {OUTCOME_BENEFITS.map((item, idx) => (
            <motion.article
              key={item.num}
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{ duration: 0.35, delay: idx * 0.03, ease: [0.16, 1, 0.3, 1] }}
              className="group flex gap-4 border-b border-border py-6"
            >
              <span
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl font-mono text-sm font-bold ${item.pill}`}
              >
                {item.num}
              </span>
              <div>
                <h3 className="text-base font-bold text-ink transition-colors group-hover:text-brand-700 sm:text-lg">
                  {item.outcome}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
                  {item.summary}
                </p>
              </div>
            </motion.article>
          ))}
        </div>
      </Container>
    </section>
  );
}
