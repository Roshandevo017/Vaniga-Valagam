"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { useTranslation } from "@/components/providers/LanguageProvider";

const PREVIEW_TABS = [
  { id: "pos", label: "POS & Sales", color: "bg-brand-600" },
  { id: "inventory", label: "Inventory", color: "bg-aqua-600" },
  { id: "operations", label: "CRM & Suppliers", color: "bg-coral-600" },
];

const CORE_PILLARS = [
  { label: "Sales & POS", dot: "bg-brand-500" },
  { label: "Inventory", dot: "bg-aqua-500" },
  { label: "Customers", dot: "bg-coral-500" },
  { label: "Suppliers", dot: "bg-success-600" },
  { label: "Employees", dot: "bg-warning-600" },
  { label: "Branches", dot: "bg-brand-600" },
];

export function HeroSection() {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState("pos");
  const [activeBranch, setActiveBranch] = useState("Main Branch");

  return (
    <section
      id="home"
      aria-labelledby="hero-heading"
      className="relative scroll-mt-16 overflow-hidden bg-surface pt-10 pb-16 sm:pt-14 sm:pb-20 lg:pt-16 lg:pb-24"
    >
      {/* Soft Pastel Ambient Studio Accents */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 left-1/4 h-80 w-80 rounded-full bg-aqua-100/60 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-12 right-1/5 h-96 w-96 rounded-full bg-brand-100/60 blur-3xl"
      />

      <Container className="relative z-10">
        {/* Centered Editorial Headline + Action */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
          className="mx-auto flex max-w-4xl flex-col items-center text-center"
        >
          <Badge tone="brand">{t("landing.hero.badge", "Multi-Tenant SaaS CRM & Retail Platform")}</Badge>

          <h1
            id="hero-heading"
            className="mt-5 text-4xl font-extrabold tracking-tight text-ink sm:text-5xl lg:text-[3.75rem] lg:leading-[1.08]"
          >
            {t("landing.hero.title", "Run your entire retail business in one unified workspace")}
          </h1>

          <p className="mt-5 max-w-2xl text-base leading-relaxed text-ink-muted sm:text-lg">
            {t(
              "landing.hero.subtitle",
              "Unify POS billing, branch inventory, customer CRM, suppliers, employees, expenses, and real-time analytics across every store."
            )}
          </p>

          <div className="mt-8 flex w-full flex-col justify-center gap-3.5 sm:w-auto sm:flex-row">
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
                key={pillar.label}
                className="inline-flex items-center gap-2 rounded-full border border-border bg-surface/90 px-3.5 py-1.5 text-xs font-semibold text-ink-muted shadow-xs"
              >
                <span className={`h-2 w-2 rounded-full ${pillar.dot}`} />
                {pillar.label}
              </li>
            ))}
          </ul>
        </motion.div>

        {/* Creative Interactive Workspace Canvas */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.12, ease: [0.16, 1, 0.3, 1] }}
          className="mx-auto mt-12 max-w-5xl"
        >
          <div
            role="region"
            aria-label="Vaniga Valagam interactive workspace preview"
            className="overflow-hidden rounded-[var(--radius-xl)] border border-border bg-surface shadow-[var(--shadow-elevated)]"
          >
            {/* Studio Window Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-surface-muted px-5 py-3.5">
              <div className="flex items-center gap-2.5">
                <span className="bg-canva-gradient flex h-7 w-7 items-center justify-center rounded-lg text-[11px] font-bold text-white">
                  VV
                </span>
                <span className="text-xs font-bold tracking-tight text-ink sm:text-sm">
                  Vaniga Valagam Workspace
                </span>
              </div>

              {/* Branch Switcher */}
              <div
                role="group"
                aria-label="Select branch preview"
                className="inline-flex rounded-full border border-border bg-surface p-1"
              >
                {["Main Branch", "Branch 02"].map((branch) => (
                  <button
                    key={branch}
                    type="button"
                    onClick={() => setActiveBranch(branch)}
                    aria-pressed={activeBranch === branch}
                    className={`cursor-pointer rounded-full px-3 py-1 text-xs font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 ${
                      activeBranch === branch
                        ? "bg-ink text-white"
                        : "text-ink-muted hover:text-ink"
                    }`}
                  >
                    {branch}
                  </button>
                ))}
              </div>
            </div>

            {/* Colorful Animated Pill Tabs */}
            <div className="flex flex-wrap items-center gap-2 border-b border-border bg-surface px-5 py-3">
              {PREVIEW_TABS.map((tab) => {
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    aria-pressed={isActive}
                    className={`relative cursor-pointer rounded-full px-4 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 ${
                      isActive ? "text-white" : "text-ink-muted hover:bg-surface-subtle hover:text-ink"
                    }`}
                  >
                    {isActive ? (
                      <motion.span
                        layoutId="hero-tab-pill"
                        transition={{ type: "spring", stiffness: 380, damping: 32 }}
                        className={`absolute inset-0 rounded-full ${tab.color}`}
                      />
                    ) : null}
                    <span className="relative z-10">{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Animated Preview Body */}
            <div className="bg-gradient-to-br from-surface via-surface to-brand-50/30 p-5 sm:p-7">
              <AnimatePresence mode="wait">
                <motion.div
                  key={`${activeTab}-${activeBranch}`}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                >
                  {activeTab === "pos" ? (
                    <div className="grid gap-4 md:grid-cols-3">
                      <div className="rounded-2xl border border-brand-200 bg-brand-50/60 p-4">
                        <Badge tone="brand">1. Order &amp; Tax</Badge>
                        <p className="mt-3 text-sm font-bold text-ink">
                          {activeBranch} Counter Billing
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                          Snapshot catalog pricing, line discounts, and tax calculation.
                        </p>
                      </div>
                      <div className="rounded-2xl border border-aqua-100 bg-aqua-50/70 p-4">
                        <Badge tone="aqua">2. Stock Sync</Badge>
                        <p className="mt-3 text-sm font-bold text-ink">
                          Atomic Inventory Deduction
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                          Prevents negative stock and appends an immutable ledger entry.
                        </p>
                      </div>
                      <div className="rounded-2xl border border-emerald-200 bg-success-50/70 p-4">
                        <Badge tone="success">3. Settlement</Badge>
                        <p className="mt-3 text-sm font-bold text-ink">
                          1:1 Invoice &amp; Payment
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                          Cash, Card, UPI &amp; Bank Transfer with split payment support.
                        </p>
                      </div>
                    </div>
                  ) : null}

                  {activeTab === "inventory" ? (
                    <div className="grid gap-4 md:grid-cols-3">
                      <div className="rounded-2xl border border-aqua-100 bg-aqua-50/70 p-4">
                        <Badge tone="aqua">Catalog</Badge>
                        <p className="mt-3 text-sm font-bold text-ink">
                          SKU &amp; Barcode Control
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                          Shared product definitions with PCS, KG, LTR, and BOX units.
                        </p>
                      </div>
                      <div className="rounded-2xl border border-amber-200 bg-warning-50/70 p-4">
                        <Badge tone="warning">Alerts</Badge>
                        <p className="mt-3 text-sm font-bold text-ink">
                          Reorder Thresholds
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                          In-app notifications when {activeBranch} stock hits reorder level.
                        </p>
                      </div>
                      <div className="rounded-2xl border border-brand-200 bg-brand-50/60 p-4">
                        <Badge tone="brand">Transfers</Badge>
                        <p className="mt-3 text-sm font-bold text-ink">
                          Inter-Branch Balancing
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                          Atomic source-to-destination stock moves with paired ledger rows.
                        </p>
                      </div>
                    </div>
                  ) : null}

                  {activeTab === "operations" ? (
                    <div className="grid gap-4 md:grid-cols-3">
                      <div className="rounded-2xl border border-coral-100 bg-coral-50/70 p-4">
                        <Badge tone="coral">CRM</Badge>
                        <p className="mt-3 text-sm font-bold text-ink">
                          Customers, Leads &amp; Deals
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                          VIP &amp; Wholesale segments, loyalty points, and interaction logs.
                        </p>
                      </div>
                      <div className="rounded-2xl border border-emerald-200 bg-success-50/70 p-4">
                        <Badge tone="success">Procurement</Badge>
                        <p className="mt-3 text-sm font-bold text-ink">
                          Suppliers &amp; Purchase Orders
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                          Issue POs and receive deliveries directly into {activeBranch}.
                        </p>
                      </div>
                      <div className="rounded-2xl border border-brand-200 bg-brand-50/60 p-4">
                        <Badge tone="brand">Governance</Badge>
                        <p className="mt-3 text-sm font-bold text-ink">
                          Role &amp; Branch Scoping
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                          Owner, Manager, Sales, Inventory &amp; Accountant permissions.
                        </p>
                      </div>
                    </div>
                  ) : null}
                </motion.div>
              </AnimatePresence>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3.5 text-xs text-ink-subtle">
                <span>Multi-tenant &amp; branch isolation active</span>
                <span className="font-semibold text-ink">
                  Viewing: {activeBranch}
                </span>
              </div>
            </div>
          </div>
        </motion.div>
      </Container>
    </section>
  );
}
