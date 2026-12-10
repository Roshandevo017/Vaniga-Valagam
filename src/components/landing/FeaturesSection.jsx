"use client";

import { motion } from "framer-motion";
import { Badge } from "@/components/ui/Badge";
import { Container } from "@/components/ui/Container";
import { ScrollReveal } from "@/components/ui/ScrollReveal";
import { SectionHeading } from "@/components/ui/SectionHeading";

const FEATURE_ICONS = {
  pos: "M9 14l6-6m-5.5.5h.01m4.99 5h.01M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16l3.5-2 3.5 2 3.5-2 3.5 2z",
  product: "M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z",
  inventory: "M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4",
  purchase: "M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4",
  crm: "M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z",
  loyalty: "M12 8v13m0-13V6a2 2 0 112 2h-2zm0 0V5.5A2.5 2.5 0 109.5 8H12zm-7 4h14M5 12a2 2 0 110-4h14a2 2 0 110 4M5 12v7a2 2 0 002 2h10a2 2 0 002-2v-7",
  notifications: "M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9",
  business: "M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4",
  branch: "M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6",
  employee: "M10 6H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V8a2 2 0 00-2-2h-5m-4 0V5a2 2 0 114 0v1m-4 0a2 2 0 104 0m-5 8a2 2 0 100-4 2 2 0 000 4zm0 0c1.306 0 2.417.835 2.83 2M9 14a3.001 3.001 0 00-2.83 2M15 11h3m-3 4h2",
  supplier: "M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4",
  dashboard: "M4 5a1 1 0 011-1h4a1 1 0 011 1v5a1 1 0 01-1 1H5a1 1 0 01-1-1V5zM14 5a1 1 0 011-1h4a1 1 0 011 1v2a1 1 0 01-1 1h-4a1 1 0 01-1-1V5zM4 15a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1H5a1 1 0 01-1-1v-4zM14 12a1 1 0 011-1h4a1 1 0 011 1v7a1 1 0 01-1 1h-4a1 1 0 01-1-1v-7z",
  reports: "M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z",
  expense: "M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z",
  subscription: "M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z",
};

const ICON_TONES = {
  brand: "bg-brand-50 text-brand-600",
  aqua: "bg-aqua-50 text-aqua-600",
  coral: "bg-coral-50 text-coral-600",
  success: "bg-success-50 text-success-600",
  warning: "bg-warning-50 text-warning-600",
  inverted: "bg-white/15 text-white",
};

function FeatureIcon({ name, tone = "brand" }) {
  return (
    <span
      className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${ICON_TONES[tone]}`}
    >
      <svg
        className="h-5 w-5"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.9}
        aria-hidden="true"
      >
        <path strokeLinecap="round" strokeLinejoin="round" d={FEATURE_ICONS[name]} />
      </svg>
    </span>
  );
}

const RETAIL_CORE_SECONDARY = [
  {
    icon: "product",
    tone: "aqua",
    title: "Product Management",
    description:
      "Organize categories, tenant-unique SKUs, barcodes, unit and cost pricing, tax rates, and low-stock reorder thresholds.",
  },
  {
    icon: "inventory",
    tone: "brand",
    title: "Inventory Management",
    description:
      "Monitor branch-level stock on hand, record audited adjustments, and execute atomic inter-branch transfers with an immutable ledger.",
  },
  {
    icon: "purchase",
    tone: "success",
    title: "Purchase Management",
    description:
      "Create and track supplier purchase orders from draft to receipt, incrementing branch stock atomically on delivery.",
  },
];

const CUSTOMER_GROWTH_FEATURES = [
  {
    icon: "crm",
    tone: "aqua",
    cardBg: "bg-aqua-50/70 border-aqua-100",
    title: "Customer CRM",
    description:
      "Unify customer profiles, lead pipelines, sales deals, and call or store-visit interaction logs across your team.",
  },
  {
    icon: "loyalty",
    tone: "coral",
    cardBg: "bg-coral-50/70 border-coral-100",
    title: "Offers and Loyalty",
    description:
      "Reward repeat buyers with tracked loyalty points, VIP and wholesale customer segments, and line-item retail discounts.",
  },
  {
    icon: "notifications",
    tone: "brand",
    cardBg: "bg-brand-50/70 border-brand-200",
    title: "Notifications",
    description:
      "Keep managers and staff informed with targeted in-app alerts for low stock, purchase order receipts, and order activity.",
  },
];

const ORG_OPERATIONS_FEATURES = [
  {
    icon: "business",
    tone: "brand",
    title: "Business Management",
    description:
      "Configure company profile, base currency, tax registration, and tenant-wide governance from one authoritative control center.",
  },
  {
    icon: "branch",
    tone: "aqua",
    title: "Branch Management",
    description:
      "Operate multiple physical or online storefronts with unique branch codes, addresses, timezones, and isolated store operations.",
  },
  {
    icon: "employee",
    tone: "coral",
    title: "Employee Management",
    description:
      "Maintain staff profiles linked to user accounts with least-privilege RBAC roles and explicit branch access assignments.",
  },
  {
    icon: "supplier",
    tone: "success",
    title: "Supplier Management",
    description:
      "Centralize approved vendor contacts, tax identifiers, and procurement histories to streamline replenishment across branches.",
  },
];

const INTELLIGENCE_FINANCE_SECONDARY = [
  {
    icon: "reports",
    tone: "aqua",
    title: "Reports and Analytics",
    description:
      "Review branch sales summaries, inventory valuations, and CRM pipeline conversion metrics with date-range filtering.",
  },
  {
    icon: "expense",
    tone: "warning",
    title: "Expense Management",
    description:
      "Record and categorize branch operational expenses—rent, utilities, maintenance, and local supplies—with full accountability.",
  },
  {
    icon: "subscription",
    tone: "brand",
    title: "Subscription Management",
    description:
      "Manage Free, Basic, and Premium SaaS plans, monthly or annual billing cycles, branch quotas, and upgrades seamlessly.",
  },
];

export function FeaturesSection() {
  return (
    <section
      id="features"
      aria-labelledby="features-heading"
      className="scroll-mt-16 bg-surface py-16 sm:py-20 lg:py-24"
    >
      <Container>
        <SectionHeading
          headingId="features-heading"
          eyebrow="Complete Platform Capabilities"
          title="Fifteen creative modules built for modern retail"
          description="Every workflow—from point-of-sale billing and supplier procurement to multi-branch governance and customer loyalty—works together in one colorful, cohesive studio."
        />

        <div className="mt-14 space-y-16 lg:space-y-20">
          {/* Category 1: Vibrant Gradient POS Spotlight + 3 Pastel-Accented Cards */}
          <ScrollReveal>
            <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-lg font-extrabold text-ink">
                1. Retail, Catalog &amp; Supply Chain Core
              </h3>
              <Badge tone="aqua">POS &amp; Stock Engine</Badge>
            </div>

            <div className="grid gap-6 lg:grid-cols-12">
              <div className="bg-canva-gradient flex flex-col justify-between rounded-[var(--radius-xl)] p-7 text-white shadow-[var(--shadow-elevated)] lg:col-span-6 lg:p-8">
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <FeatureIcon name="pos" tone="inverted" />
                    <span className="rounded-full bg-white/20 px-3 py-1 text-xs font-semibold text-white">
                      Atomic Checkout
                    </span>
                  </div>
                  <h4 className="mt-6 text-2xl font-extrabold text-white">
                    POS and Sales
                  </h4>
                  <p className="mt-2.5 text-sm leading-relaxed text-white/90 sm:text-base">
                    Process counter, phone, and online retail orders with snapshot
                    pricing, automatic tax calculation, 1:1 invoice generation, and
                    split or partial payments across Cash, Card, UPI, and Bank Transfer.
                  </p>
                </div>

                <div className="mt-7 rounded-2xl bg-white/15 p-4 backdrop-blur-xs">
                  <div className="flex items-center justify-between text-[11px] font-semibold tracking-wider text-white/80 uppercase">
                    <span>Order &amp; Invoice Flow</span>
                    <span>Branch Scoped</span>
                  </div>
                  <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs font-bold text-ink">
                    <div className="rounded-xl bg-white px-2 py-2.5">1. Cart &amp; Tax</div>
                    <div className="rounded-xl bg-white/95 px-2 py-2.5">2. Stock Deduct</div>
                    <div className="rounded-xl bg-white px-2 py-2.5">3. 1:1 Invoice</div>
                  </div>
                </div>
              </div>

              <div className="flex flex-col justify-between gap-4 lg:col-span-6">
                {RETAIL_CORE_SECONDARY.map((item) => (
                  <motion.div
                    key={item.title}
                    whileHover={{ y: -2 }}
                    transition={{ duration: 0.18 }}
                    className="flex items-start gap-4 rounded-[var(--radius-lg)] border border-border bg-surface p-5 shadow-[var(--shadow-card)] hover:border-brand-200 hover:shadow-[var(--shadow-elevated)]"
                  >
                    <FeatureIcon name={item.icon} tone={item.tone} />
                    <div>
                      <h4 className="text-base font-bold text-ink">{item.title}</h4>
                      <p className="mt-1 text-sm leading-relaxed text-ink-muted">
                        {item.description}
                      </p>
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>
          </ScrollReveal>

          {/* Category 2: Pastel Trio */}
          <ScrollReveal>
            <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-lg font-extrabold text-ink">
                2. Customer Growth, Loyalty &amp; Alerts
              </h3>
              <Badge tone="coral">Retention &amp; Engagement</Badge>
            </div>

            <div className="grid gap-6 md:grid-cols-3">
              {CUSTOMER_GROWTH_FEATURES.map((item) => (
                <motion.div
                  key={item.title}
                  whileHover={{ y: -4 }}
                  transition={{ duration: 0.2 }}
                  className={`rounded-[var(--radius-xl)] border p-6 shadow-[var(--shadow-card)] ${item.cardBg}`}
                >
                  <FeatureIcon name={item.icon} tone={item.tone} />
                  <h4 className="mt-5 text-lg font-bold text-ink">{item.title}</h4>
                  <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                    {item.description}
                  </p>
                </motion.div>
              ))}
            </div>
          </ScrollReveal>

          {/* Category 3: Organization & Team Mosaic */}
          <ScrollReveal>
            <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-lg font-extrabold text-ink">
                3. Organization, Branches &amp; Team Governance
              </h3>
              <Badge tone="neutral">Multi-Tenant &amp; Branch Isolation</Badge>
            </div>

            <div className="grid gap-5 md:grid-cols-2">
              {ORG_OPERATIONS_FEATURES.map((item) => (
                <motion.div
                  key={item.title}
                  whileHover={{ y: -2 }}
                  transition={{ duration: 0.18 }}
                  className="flex items-start gap-4 rounded-[var(--radius-xl)] border border-border bg-surface-muted p-6 transition-colors hover:bg-surface hover:shadow-[var(--shadow-card)]"
                >
                  <FeatureIcon name={item.icon} tone={item.tone} />
                  <div>
                    <h4 className="text-base font-bold text-ink">{item.title}</h4>
                    <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
                      {item.description}
                    </p>
                  </div>
                </motion.div>
              ))}
            </div>
          </ScrollReveal>

          {/* Category 4: Deep Studio Dashboard + 3 Contrasting Cards */}
          <ScrollReveal>
            <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-lg font-extrabold text-ink">
                4. Intelligence, Finance &amp; Subscription Control
              </h3>
              <Badge tone="warning">Executive Visibility</Badge>
            </div>

            <div className="grid gap-6 lg:grid-cols-12">
              <div className="flex flex-col justify-between rounded-[var(--radius-xl)] bg-ink p-7 text-white shadow-[var(--shadow-elevated)] lg:col-span-5 lg:p-8">
                <div>
                  <FeatureIcon name="dashboard" tone="inverted" />
                  <h4 className="mt-5 text-2xl font-extrabold text-white">Dashboard</h4>
                  <p className="mt-2.5 text-sm leading-relaxed text-slate-300">
                    Give owners and branch managers an immediate operational pulse
                    across daily POS revenue, stock alerts, active deals, and pending
                    purchase orders—filtered cleanly by branch.
                  </p>
                </div>

                <div className="mt-7 rounded-2xl border border-slate-700 bg-slate-800/80 p-4">
                  <p className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                    Role-Aware Workspace
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold text-white">
                    <span className="rounded-full bg-brand-600 px-3 py-1">Owner View</span>
                    <span className="rounded-full bg-aqua-600 px-3 py-1">Branch View</span>
                    <span className="rounded-full bg-slate-700 px-3 py-1">Finance View</span>
                  </div>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3 lg:col-span-7 lg:grid-cols-1">
                {INTELLIGENCE_FINANCE_SECONDARY.map((item) => (
                  <motion.div
                    key={item.title}
                    whileHover={{ y: -2 }}
                    transition={{ duration: 0.18 }}
                    className="flex items-start gap-4 rounded-[var(--radius-lg)] border border-border bg-surface p-5 shadow-[var(--shadow-card)] hover:border-brand-200 hover:shadow-[var(--shadow-elevated)]"
                  >
                    <FeatureIcon name={item.icon} tone={item.tone} />
                    <div>
                      <h4 className="text-base font-bold text-ink">{item.title}</h4>
                      <p className="mt-1 text-sm leading-relaxed text-ink-muted">
                        {item.description}
                      </p>
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>
          </ScrollReveal>
        </div>
      </Container>
    </section>
  );
}
