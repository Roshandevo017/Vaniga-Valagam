"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Badge } from "@/components/ui/Badge";
import { Container } from "@/components/ui/Container";
import { ScrollReveal } from "@/components/ui/ScrollReveal";
import { SectionHeading } from "@/components/ui/SectionHeading";

const WORKSPACE_MODULES = [
  {
    id: "dashboard",
    label: "Business dashboard",
    tone: "brand",
    headline: "A business overview",
    description:
      "Review sales, inventory, purchases, expenses, and customer activity from the dashboard.",
    capabilities: ["Business summaries", "Branch context", "Workspace navigation"],
  },
  {
    id: "pos",
    label: "POS billing",
    tone: "aqua",
    headline: "A focused checkout flow",
    description:
      "Build a sale from the product catalog, record payment, and prepare a tax invoice.",
    capabilities: ["Product search", "Tax calculation", "Payment recording"],
  },
  {
    id: "inventory",
    label: "Inventory",
    tone: "warning",
    headline: "Stock organized by branch",
    description:
      "Review stock on hand, record adjustments, view movement history, and manage transfers.",
    capabilities: ["Stock overview", "Adjustments and history", "Branch transfers"],
  },
  {
    id: "customers",
    label: "Customer CRM",
    tone: "coral",
    headline: "Customer information in one place",
    description:
      "Maintain customer profiles, segments, loyalty points, and interaction records.",
    capabilities: ["Customer profiles", "Segments and loyalty", "Interaction history"],
  },
  {
    id: "reports",
    label: "Reports",
    tone: "success",
    headline: "Reports for business activity",
    description:
      "Review sales, inventory, purchase, expense, and financial reports from recorded business data.",
    capabilities: ["Sales reports", "Inventory reports", "Expense reports"],
  },
];

export function ProductShowcaseSection() {
  const [activeId, setActiveId] = useState(WORKSPACE_MODULES[0].id);
  const activeModule =
    WORKSPACE_MODULES.find((module) => module.id === activeId) || WORKSPACE_MODULES[0];

  return (
    <section
      id="solutions"
      aria-labelledby="showcase-heading"
      className="scroll-mt-16 border-t border-border bg-surface-muted py-16 sm:py-20 lg:py-24"
    >
      <Container>
        <SectionHeading
          headingId="showcase-heading"
          eyebrow="Workspace overview"
          title="The tools your retail workflows use"
          description="Explore the existing Vaniga Valagam modules. This overview describes product capabilities; it does not display business records."
        />

        <ScrollReveal>
          <div className="mx-auto mt-10 max-w-5xl overflow-hidden rounded-2xl border border-border bg-surface shadow-[var(--shadow-elevated)]">
            <div className="flex items-center gap-3 border-b border-border bg-surface px-4 py-3 sm:px-5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-xs font-bold text-white">
                VV
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-ink">Vaniga Valagam</p>
                <p className="text-xs text-ink-subtle">Business workspace</p>
              </div>
              <span className="ml-auto hidden rounded-lg border border-border bg-surface-muted px-3 py-1.5 text-xs text-ink-subtle sm:inline-flex">
                Workspace modules
              </span>
            </div>

            <div className="grid min-h-72 lg:grid-cols-[220px_1fr]">
              <nav
                aria-label="Workspace module overview"
                className="flex gap-1 overflow-x-auto border-b border-border bg-surface-muted p-2 lg:flex-col lg:overflow-visible lg:border-r lg:border-b-0 lg:p-3"
              >
                {WORKSPACE_MODULES.map((module) => {
                  const selected = module.id === activeId;
                  return (
                    <button
                      key={module.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setActiveId(module.id)}
                      className={`shrink-0 rounded-xl px-3 py-2.5 text-left text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 lg:w-full ${
                        selected
                          ? "border border-border bg-surface text-ink shadow-sm"
                          : "border border-transparent text-ink-muted hover:bg-surface hover:text-ink"
                      }`}
                    >
                      {module.label}
                    </button>
                  );
                })}
              </nav>

              <div className="p-5 sm:p-8 lg:p-10">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={activeModule.id}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                  >
                    <Badge tone={activeModule.tone}>{activeModule.label}</Badge>
                    <h3 className="mt-5 max-w-xl text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
                      {activeModule.headline}
                    </h3>
                    <p className="mt-3 max-w-2xl text-sm leading-relaxed text-ink-muted sm:text-base">
                      {activeModule.description}
                    </p>

                    <ul className="mt-7 grid gap-2 sm:grid-cols-3">
                      {activeModule.capabilities.map((capability) => (
                        <li
                          key={capability}
                          className="rounded-xl border border-border bg-surface-muted px-3.5 py-3 text-xs font-medium text-ink-muted"
                        >
                          {capability}
                        </li>
                      ))}
                    </ul>
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>
          </div>
        </ScrollReveal>
      </Container>
    </section>
  );
}
