"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Badge } from "@/components/ui/Badge";
import { Container } from "@/components/ui/Container";

const FAQ_ITEMS = [
  {
    id: "what-is-vaniga-valagam",
    question: "What is Vaniga Valagam?",
    answer:
      "Vaniga Valagam is a multi-tenant SaaS CRM and Retail Management System that brings together sales, POS billing, branch inventory, customer relationships, suppliers, employees, and reporting in one unified platform.",
  },
  {
    id: "which-businesses",
    question: "Which businesses can use the platform?",
    answer:
      "Both single-store and multi-branch retailers can use Vaniga Valagam, including grocery stores, supermarkets, clothing and fashion stores, electronics shops, mobile shops, pharmacies, and general retail stores.",
  },
  {
    id: "multiple-branches",
    question: "Can I manage multiple branches?",
    answer:
      "Yes. You can manage multiple branches under one business account. Your product catalog and customer directory can be shared across the business while stock levels, POS orders, expenses, and staff access remain scoped by branch.",
  },
  {
    id: "products-and-inventory",
    question: "Can I manage products and inventory?",
    answer:
      "Yes. You can organize product categories, SKUs, barcodes, pricing, and tax rates, monitor stock on hand per branch, set low-stock reorder thresholds, record stock adjustments, and transfer stock between branches.",
  },
  {
    id: "pos-and-billing",
    question: "Does it support POS and billing?",
    answer:
      "Yes. Vaniga Valagam supports retail and POS order creation with snapshot pricing, automatic tax calculation, 1:1 tax invoice generation, and payment recording across Cash, Card, UPI, and Bank Transfer.",
  },
  {
    id: "customers-and-suppliers",
    question: "Can I manage customers and suppliers?",
    answer:
      "Yes. You can manage customer profiles, segments, loyalty points, leads, and follow-up interactions in CRM, alongside supplier records and purchase orders that update branch stock when received.",
  },
  {
    id: "business-reports",
    question: "Can I view business reports?",
    answer:
      "Yes. Business owners, managers, and authorized roles can view dashboards, branch sales summaries, inventory valuation, expense records, and CRM pipeline insights.",
  },
  {
    id: "subscription-plans",
    question: "Are subscription plans available?",
    answer:
      "Sample Free, Basic, and Premium subscription tiers are planned with monthly and annual billing options. The pricing figures and plan details currently shown on this page are placeholders pending final approval.",
  },
  {
    id: "get-started",
    question: "How can I get started?",
    answer:
      "Review the modules and sample plans on this page, then use the Get Started or Contact Sales options once workspace registration is enabled for your business.",
  },
];

export function FaqSection() {
  const [openId, setOpenId] = useState(FAQ_ITEMS[0].id);

  const toggleItem = (id) => {
    setOpenId((prev) => (prev === id ? null : id));
  };

  return (
    <section
      id="faq"
      aria-labelledby="faq-heading"
      className="scroll-mt-16 border-t border-border bg-surface-muted py-16 sm:py-20 lg:py-24"
    >
      <Container>
        <div className="grid items-start gap-10 lg:grid-cols-12 lg:gap-12">
          <div className="lg:sticky lg:top-24 lg:col-span-4">
            <Badge tone="aqua">FAQ</Badge>
            <h2
              id="faq-heading"
              className="mt-4 text-3xl font-extrabold tracking-tight text-ink sm:text-4xl"
            >
              Frequently asked questions
            </h2>
            <p className="mt-3 text-base leading-relaxed text-ink-muted">
              Clear answers about how Vaniga Valagam supports retail operations,
              branches, inventory, and billing.
            </p>
          </div>

          <div className="space-y-3 lg:col-span-8">
            {FAQ_ITEMS.map((item) => {
              const isOpen = openId === item.id;
              const buttonId = `faq-btn-${item.id}`;
              const panelId = `faq-panel-${item.id}`;

              return (
                <div
                  key={item.id}
                  className={`overflow-hidden rounded-2xl border transition-colors ${
                    isOpen
                      ? "border-brand-200 bg-surface shadow-[var(--shadow-card)]"
                      : "border-border bg-surface hover:border-border-strong"
                  }`}
                >
                  <h3>
                    <button
                      id={buttonId}
                      type="button"
                      aria-expanded={isOpen}
                      aria-controls={panelId}
                      onClick={() => toggleItem(item.id)}
                      className="flex w-full cursor-pointer items-center justify-between gap-4 px-6 py-4.5 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-600"
                    >
                      <span className="text-sm font-bold text-ink sm:text-base">
                        {item.question}
                      </span>
                      <span
                        aria-hidden="true"
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition-transform duration-200 ${
                          isOpen
                            ? "rotate-180 bg-brand-600 text-white"
                            : "bg-surface-subtle text-ink-muted"
                        }`}
                      >
                        <svg
                          className="h-4 w-4"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth={2}
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M19 9l-7 7-7-7"
                          />
                        </svg>
                      </span>
                    </button>
                  </h3>

                  <AnimatePresence initial={false}>
                    {isOpen ? (
                      <motion.div
                        id={panelId}
                        role="region"
                        aria-labelledby={buttonId}
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                        className="overflow-hidden"
                      >
                        <p className="px-6 pb-5 text-sm leading-relaxed text-ink-muted sm:text-base">
                          {item.answer}
                        </p>
                      </motion.div>
                    ) : null}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </div>
      </Container>
    </section>
  );
}
