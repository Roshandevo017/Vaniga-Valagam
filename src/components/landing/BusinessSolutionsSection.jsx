"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Badge } from "@/components/ui/Badge";
import { Container } from "@/components/ui/Container";
import { ScrollReveal } from "@/components/ui/ScrollReveal";
import { SectionHeading } from "@/components/ui/SectionHeading";

const BUSINESS_TYPES = [
  {
    id: "grocery",
    name: "Grocery Stores",
    tag: "Daily Essentials",
    tone: "success",
    iconBg: "bg-success-600",
    summary:
      "Keep fast-moving staples stocked and checkout lines moving with unit-aware inventory and rapid supplier restocking.",
    benefits: [
      "Track products across PCS, KG, LTR, and BOX units with barcode and SKU lookup.",
      "Receive automated low-stock alerts at reorder thresholds before essentials run out.",
      "Record Cash, UPI, and Card payments quickly with instant 1:1 tax invoices.",
    ],
    modules: ["POS & Sales", "Inventory", "Purchase Orders", "Notifications"],
    icon: "M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z",
  },
  {
    id: "supermarkets",
    name: "Supermarkets",
    tag: "High-Volume Retail",
    tone: "brand",
    iconBg: "bg-brand-600",
    summary:
      "Coordinate multi-aisle categories, multiple cashiers, supplier deliveries, and daily branch expenses in one structured system.",
    benefits: [
      "Organize large product catalogs into hierarchical categories with snapshot tax rates.",
      "Enforce least-privilege RBAC for Store Managers, Cashiers, Inventory, and Accountants.",
      "Reconcile daily POS settlements, split payments, and branch expenses accurately.",
    ],
    modules: ["Catalog", "RBAC Roles", "POS & Invoices", "Expenses"],
    icon: "M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4",
  },
  {
    id: "clothing",
    name: "Clothing & Fashion",
    tag: "Apparel & Lifestyle",
    tone: "coral",
    iconBg: "bg-coral-600",
    summary:
      "Deliver personalized shopping experiences with customer segmentation, loyalty rewards, and clean return handling.",
    benefits: [
      "Segment shoppers into Retail, Wholesale, and VIP tiers with tracked loyalty points.",
      "Apply line-item promotional discounts cleanly during POS checkout.",
      "Process customer returns and refunds with audited inventory ledger adjustments.",
    ],
    modules: ["Customer CRM", "Offers & Loyalty", "POS Discounts", "Refunds"],
    icon: "M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z",
  },
  {
    id: "electronics",
    name: "Electronics Shops",
    tag: "High-Value Retail",
    tone: "aqua",
    iconBg: "bg-aqua-600",
    summary:
      "Manage higher-ticket sales, customer follow-ups, split payments, and supplier procurement with full auditability.",
    benefits: [
      "Track leads, qualified deals, and customer interaction logs before and after purchase.",
      "Support partial and split payments across Card, UPI, Cash, and Bank Transfer.",
      "Generate sequential 1:1 tax invoices with locked snapshot pricing per sale.",
    ],
    modules: ["CRM Pipeline", "Split Payments", "1:1 Invoices", "Suppliers"],
    icon: "M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z",
  },
  {
    id: "mobile",
    name: "Mobile Shops",
    tag: "Devices & Accessories",
    tone: "brand",
    iconBg: "bg-brand-600",
    summary:
      "Keep fast-moving accessories stocked, manage repeat customers, and speed up counter billing across one or more stores.",
    benefits: [
      "Maintain unified SKUs and pricing across devices, chargers, and accessories.",
      "Track supplier purchase orders and increment branch stock atomically on receipt.",
      "Log customer inquiries and follow-ups in CRM to drive repeat accessory sales.",
    ],
    modules: ["Product Catalog", "Purchase Orders", "POS Billing", "CRM"],
    icon: "M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z",
  },
  {
    id: "pharmacies",
    name: "Pharmacies",
    tag: "Health & Wellness Retail",
    tone: "coral",
    iconBg: "bg-coral-600",
    summary:
      "Maintain strict stock visibility, audited inventory adjustments, and reliable supplier replenishment for everyday retail needs.",
    benefits: [
      "Organize products by category with clear reorder thresholds and low-stock alerts.",
      "Record reason-coded stock adjustments for damage, returns, and physical audits.",
      "Issue and receive supplier purchase orders with an immutable stock movement ledger.",
    ],
    modules: ["Inventory Ledger", "Stock Audits", "Suppliers & POs", "POS"],
    icon: "M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z",
  },
  {
    id: "general",
    name: "General Retail Stores",
    tag: "Neighborhood & Specialty",
    tone: "warning",
    iconBg: "bg-warning-600",
    summary:
      "Replace disconnected notebooks and spreadsheets with one approachable workspace for sales, stock, customers, and expenses.",
    benefits: [
      "Start on the Free plan for a single store and upgrade only as your team grows.",
      "Record daily store expenses alongside POS sales for clearer operational visibility.",
      "Manage staff access safely with dedicated roles for cashiers and managers.",
    ],
    modules: ["POS & Billing", "Expenses", "Customers", "Reports"],
    icon: "M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z",
  },
  {
    id: "multibranch",
    name: "Multi-Branch Businesses",
    tag: "Regional & Chain Retail",
    tone: "aqua",
    iconBg: "bg-aqua-600",
    summary:
      "Scale across locations with a shared catalog and CRM while isolating stock, POS orders, staff access, and expenses per branch.",
    benefits: [
      "Balance inventory across locations with atomic inter-branch stock transfers.",
      "Restrict Store Managers and Sales Staff strictly to their assigned branches.",
      "Compare branch revenue, inventory valuation, and expenses from one owner view.",
    ],
    modules: ["Branch Isolation", "Stock Transfers", "Staff Scoping", "Analytics"],
    icon: "M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6",
  },
];

export function BusinessSolutionsSection() {
  const [selectedId, setSelectedId] = useState("grocery");
  const activeBusiness =
    BUSINESS_TYPES.find((item) => item.id === selectedId) ?? BUSINESS_TYPES[0];

  return (
    <section
      id="business-solutions"
      aria-labelledby="business-solutions-heading"
      className="scroll-mt-16 border-t border-border bg-surface py-16 sm:py-20 lg:py-24"
    >
      <Container>
        <SectionHeading
          headingId="business-solutions-heading"
          eyebrow="Business Solutions"
          eyebrowTone="coral"
          title="Tailored workflows for every retail format"
          description="Select a retail business type to see how Vaniga Valagam adapts its core CRM, inventory, procurement, and POS capabilities to your daily operations."
        />

        <ScrollReveal>
          <div className="mt-12 grid gap-8 lg:grid-cols-12">
            {/* Industry Selector Pills */}
            <div
              role="tablist"
              aria-label="Retail business types"
              className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:col-span-5 lg:grid-cols-1"
            >
              {BUSINESS_TYPES.map((item) => {
                const isSelected = item.id === selectedId;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    aria-controls={`business-panel-${item.id}`}
                    onClick={() => setSelectedId(item.id)}
                    className={`flex cursor-pointer items-center gap-3.5 rounded-2xl border px-4 py-3 text-left transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 ${
                      isSelected
                        ? "border-brand-600 bg-brand-50/70 shadow-sm"
                        : "border-border bg-surface hover:border-brand-200 hover:bg-surface-muted"
                    }`}
                  >
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors ${
                        isSelected
                          ? `${item.iconBg} text-white`
                          : "bg-surface-muted text-ink-muted"
                      }`}
                    >
                      <svg
                        className="h-4.5 w-4.5"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={1.8}
                        aria-hidden="true"
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" d={item.icon} />
                      </svg>
                    </span>
                    <div className="min-w-0 flex-1">
                      <p
                        className={`truncate text-sm font-bold ${
                          isSelected ? "text-brand-900" : "text-ink"
                        }`}
                      >
                        {item.name}
                      </p>
                      <p className="truncate text-xs text-ink-subtle">{item.tag}</p>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Animated Spotlight Detail */}
            <div className="lg:col-span-7">
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeBusiness.id}
                  id={`business-panel-${activeBusiness.id}`}
                  role="tabpanel"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                  className="flex h-full flex-col justify-between rounded-[var(--radius-xl)] border border-border bg-gradient-to-br from-surface-muted via-surface to-brand-50/40 p-6 shadow-[var(--shadow-card)] sm:p-8"
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <Badge tone={activeBusiness.tone}>{activeBusiness.tag}</Badge>
                      <span className="text-xs font-semibold text-ink-subtle">
                        Supported Core Capabilities
                      </span>
                    </div>

                    <div className="mt-5 flex items-center gap-3.5">
                      <span
                        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-white ${activeBusiness.iconBg}`}
                      >
                        <svg
                          className="h-6 w-6"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth={1.8}
                          aria-hidden="true"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d={activeBusiness.icon}
                          />
                        </svg>
                      </span>
                      <h3 className="text-2xl font-extrabold tracking-tight text-ink">
                        {activeBusiness.name}
                      </h3>
                    </div>

                    <p className="mt-4 text-base leading-relaxed text-ink-muted">
                      {activeBusiness.summary}
                    </p>

                    <div className="mt-6 space-y-3 border-t border-border pt-6">
                      <p className="text-xs font-semibold tracking-wider text-ink-subtle uppercase">
                        Key Operational Benefits
                      </p>
                      <ul className="space-y-3">
                        {activeBusiness.benefits.map((benefit) => (
                          <li key={benefit} className="flex items-start gap-3 text-sm">
                            <svg
                              className="mt-0.5 h-4.5 w-4.5 shrink-0 text-success-600"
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
                            <span className="leading-relaxed text-ink-muted">{benefit}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <div className="mt-8 border-t border-border pt-5">
                    <p className="text-xs font-semibold text-ink-subtle uppercase">
                      Primary Modules Used
                    </p>
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      {activeBusiness.modules.map((mod) => (
                        <span
                          key={mod}
                          className="rounded-full border border-border bg-surface px-3.5 py-1 text-xs font-semibold text-ink"
                        >
                          {mod}
                        </span>
                      ))}
                    </div>
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </ScrollReveal>

        <div className="mt-10 grid gap-6 md:grid-cols-2">
          <div className="rounded-[var(--radius-xl)] border border-brand-200 bg-brand-50/50 p-6">
            <Badge tone="brand">Single-Store Simplicity</Badge>
            <h4 className="mt-3 text-lg font-bold text-ink">
              Start lean without operational clutter
            </h4>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">
              Independent grocery, pharmacy, apparel, mobile, and general retail
              shops can begin on the Free plan with essential POS, catalog, and
              customer tracking in one clean workspace.
            </p>
          </div>

          <div className="rounded-[var(--radius-xl)] border border-aqua-100 bg-aqua-50/60 p-6">
            <Badge tone="aqua">Multi-Branch Governance</Badge>
            <h4 className="mt-3 text-lg font-bold text-ink">
              Expand to new locations with full isolation
            </h4>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">
              Supermarkets and multi-branch chains share a unified catalog and CRM
              while isolating branch inventory, POS revenue, staff access, and
              expenses per store location.
            </p>
          </div>
        </div>
      </Container>
    </section>
  );
}
