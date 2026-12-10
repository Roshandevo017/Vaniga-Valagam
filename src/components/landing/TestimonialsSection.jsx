"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Badge } from "@/components/ui/Badge";
import { Container } from "@/components/ui/Container";
import { SectionHeading } from "@/components/ui/SectionHeading";

const PLACEHOLDER_TESTIMONIALS = [
  {
    id: "placeholder-1",
    quote:
      "Placeholder quote: Having our product catalog, branch stock, and daily POS invoices in one workspace makes it easy to review store operations without chasing spreadsheets.",
    name: "Placeholder Name 1",
    role: "Business Owner (Sample Role)",
    business: "Sample Retail Business A",
    initials: "P1",
    avatarBg: "bg-brand-600",
    cardTint: "from-brand-50/80 via-surface to-aqua-50/60",
  },
  {
    id: "placeholder-2",
    quote:
      "Placeholder quote: Branch-level permissions let our store managers handle daily billing and stock audits independently while keeping multi-branch visibility clear for leadership.",
    name: "Placeholder Name 2",
    role: "Store Manager (Sample Role)",
    business: "Sample Multi-Branch Store B",
    initials: "P2",
    avatarBg: "bg-aqua-600",
    cardTint: "from-aqua-50/80 via-surface to-brand-50/60",
  },
  {
    id: "placeholder-3",
    quote:
      "Placeholder quote: Receiving supplier purchase orders directly into branch inventory and tracking customer follow-ups in the same system keeps our team aligned.",
    name: "Placeholder Name 3",
    role: "Inventory Lead (Sample Role)",
    business: "Sample Specialty Shop C",
    initials: "P3",
    avatarBg: "bg-coral-600",
    cardTint: "from-coral-50/70 via-surface to-warning-50/50",
  },
];

export function TestimonialsSection() {
  const [activeIndex, setActiveIndex] = useState(0);
  const current = PLACEHOLDER_TESTIMONIALS[activeIndex];

  const handlePrev = () => {
    setActiveIndex((prev) =>
      prev === 0 ? PLACEHOLDER_TESTIMONIALS.length - 1 : prev - 1
    );
  };

  const handleNext = () => {
    setActiveIndex((prev) =>
      prev === PLACEHOLDER_TESTIMONIALS.length - 1 ? 0 : prev + 1
    );
  };

  return (
    <section
      id="testimonials"
      aria-labelledby="testimonials-heading"
      className="scroll-mt-16 border-t border-border bg-surface py-16 sm:py-20 lg:py-24"
    >
      <Container>
        <SectionHeading
          headingId="testimonials-heading"
          eyebrow="Sample Testimonials (Placeholder)"
          eyebrowTone="warning"
          title="Built for retail teams across every role"
          description="The entries below are clearly labeled placeholder testimonials for layout preview only and do not represent genuine customer reviews."
        />

        <div className="mx-auto mt-10 max-w-4xl">
          <div
            role="region"
            aria-roledescription="carousel"
            aria-label="Placeholder testimonials"
            className={`rounded-[var(--radius-xl)] border border-border bg-gradient-to-br ${current.cardTint} p-6 shadow-[var(--shadow-card)] sm:p-10`}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Badge tone="warning">Placeholder Testimonial Preview</Badge>
              <span className="font-mono text-xs font-semibold text-ink-subtle">
                {activeIndex + 1} / {PLACEHOLDER_TESTIMONIALS.length}
              </span>
            </div>

            <AnimatePresence mode="wait">
              <motion.div
                key={current.id}
                aria-live="polite"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                className="mt-6"
              >
                <blockquote className="text-lg leading-relaxed font-semibold text-ink sm:text-xl">
                  &ldquo;{current.quote}&rdquo;
                </blockquote>

                <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-border pt-6">
                  <div className="flex items-center gap-3.5">
                    <span
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl font-mono text-xs font-bold text-white ${current.avatarBg}`}
                    >
                      {current.initials}
                    </span>
                    <div>
                      <p className="text-sm font-bold text-ink">{current.name}</p>
                      <p className="text-xs text-ink-muted">
                        {current.role} &middot; {current.business}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handlePrev}
                      aria-label="Previous placeholder testimonial"
                      className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-border bg-surface text-ink-muted transition-colors hover:border-brand-200 hover:bg-brand-50 hover:text-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
                    >
                      <svg
                        className="h-4 w-4"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={2}
                        aria-hidden="true"
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
                      </svg>
                    </button>
                    <button
                      type="button"
                      onClick={handleNext}
                      aria-label="Next placeholder testimonial"
                      className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-border bg-surface text-ink-muted transition-colors hover:border-brand-200 hover:bg-brand-50 hover:text-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
                    >
                      <svg
                        className="h-4 w-4"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={2}
                        aria-hidden="true"
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                      </svg>
                    </button>
                  </div>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {PLACEHOLDER_TESTIMONIALS.map((item, idx) => {
              const isSelected = idx === activeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  aria-pressed={isSelected}
                  className={`flex cursor-pointer items-center gap-3 rounded-2xl border p-3.5 text-left transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 ${
                    isSelected
                      ? "border-brand-600 bg-brand-50/70 shadow-xs"
                      : "border-border bg-surface hover:border-brand-200 hover:bg-surface-muted"
                  }`}
                >
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl font-mono text-[11px] font-bold ${
                      isSelected
                        ? `${item.avatarBg} text-white`
                        : "bg-surface-subtle text-ink-muted"
                    }`}
                  >
                    {item.initials}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-ink">{item.name}</p>
                    <p className="truncate text-[11px] text-ink-subtle">
                      {item.business}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </Container>
    </section>
  );
}
