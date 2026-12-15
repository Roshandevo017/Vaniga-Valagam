"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { useTranslation } from "@/components/providers/LanguageProvider";

const PREVIEW_TABS = [
  {
    id: "pos",
    label: "POS and sales",
    title: "Create and manage sales",
    description:
      "Build POS orders from the product catalog, calculate applicable taxes, record payments, and prepare invoices.",
    capabilities: ["Product search", "Payment recording", "Tax invoices"],
    tone: "brand",
  },
  {
    id: "inventory",
    label: "Inventory",
    title: "Manage stock by branch",
    description:
      "Review stock on hand, set reorder thresholds, record adjustments, and manage inter-branch transfers.",
    capabilities: ["Stock overview", "Movement history", "Transfers"],
    tone: "aqua",
  },
  {
    id: "operations",
    label: "CRM and suppliers",
    title: "Keep customer and supplier work connected",
    description:
      "Maintain customer profiles and interactions alongside supplier records and purchase orders.",
    capabilities: ["Customer records", "Supplier directory", "Purchase orders"],
    tone: "coral",
  },
];

const CORE_PILLARS = [
  "Sales and POS",
  "Inventory",
  "Customer CRM",
  "Purchases",
  "Employees",
  "Branches",
];

export function HeroSection() {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState("pos");
  const activePreview = PREVIEW_TABS.find((tab) => tab.id === activeTab) || PREVIEW_TABS[0];

  return (
    <section
      id="home"
      aria-labelledby="hero-heading"
      className="relative scroll-mt-16 overflow-hidden bg-surface pt-12 pb-16 sm:pt-16 sm:pb-20 lg:pt-20 lg:pb-24"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-36 left-1/3 h-96 w-96 rounded-full bg-brand-50 blur-3xl"
      />

      <Container className="relative z-10">
        <div className="mx-auto flex max-w-4xl flex-col items-center text-center">
          <Badge tone="brand">
            {t("landing.hero.badge", "Retail management workspace")}
          </Badge>

          <h1
            id="hero-heading"
            className="mt-6 text-[2.6rem] font-semibold leading-[1.08] tracking-[-0.04em] text-ink sm:text-5xl lg:text-[3.75rem]"
          >
            {t("landing.hero.title", "Run your retail business in one workspace")}
          </h1>

          <p className="mt-5 max-w-2xl text-base leading-relaxed text-ink-muted sm:text-lg">
            {t(
              "landing.hero.subtitle",
              "Manage POS billing, branch inventory, customer records, suppliers, employees, expenses, and reports with Vaniga Valagam."
            )}
          </p>

          <div className="mt-8 flex w-full flex-col justify-center gap-3 sm:w-auto sm:flex-row">
            <Button href="/register" variant="primary" size="lg">
              {t("landing.hero.primaryCta", "Get Started")}
            </Button>
            <Button href="#features" variant="outline" size="lg">
              {t("landing.hero.secondaryCta", "Explore Features")}
            </Button>
          </div>

          <ul className="mt-8 flex flex-wrap justify-center gap-2">
            {CORE_PILLARS.map((pillar) => (
              <li
                key={pillar}
                className="rounded-full border border-border bg-surface-muted px-3.5 py-1.5 text-xs font-medium text-ink-muted"
              >
                {pillar}
              </li>
            ))}
          </ul>
        </div>

        <div className="mx-auto mt-12 max-w-5xl overflow-hidden rounded-2xl border border-border bg-surface shadow-[var(--shadow-elevated)]">
          <div className="flex items-center gap-3 border-b border-border bg-surface-muted px-4 py-3.5 sm:px-5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-xs font-bold text-white">
              VV
            </span>
            <div>
              <p className="text-sm font-semibold text-ink">Vaniga Valagam</p>
              <p className="text-xs text-ink-subtle">Business workspace</p>
            </div>
            <span className="ml-auto hidden rounded-lg border border-border bg-surface px-3 py-1.5 text-xs text-ink-subtle sm:inline-flex">
              Product overview
            </span>
          </div>

          <div className="flex gap-1 overflow-x-auto border-b border-border px-3 py-2 sm:px-5">
            {PREVIEW_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                aria-pressed={activeTab === tab.id}
                className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 sm:text-sm ${
                  activeTab === tab.id
                    ? "bg-brand-50 text-brand-700"
                    : "text-ink-muted hover:bg-surface-muted hover:text-ink"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="bg-surface p-5 sm:p-8">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={activePreview.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              >
                <Badge tone={activePreview.tone}>{activePreview.label}</Badge>
                <h2 className="mt-4 text-xl font-semibold tracking-tight text-ink sm:text-2xl">
                  {activePreview.title}
                </h2>
                <p className="mt-2 max-w-3xl text-sm leading-relaxed text-ink-muted sm:text-base">
                  {activePreview.description}
                </p>
                <ul className="mt-6 grid gap-2 sm:grid-cols-3">
                  {activePreview.capabilities.map((capability) => (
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
      </Container>
    </section>
  );
}
