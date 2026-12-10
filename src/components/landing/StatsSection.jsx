"use client";

import { useEffect, useRef, useState } from "react";
import { motion, useInView } from "framer-motion";
import { Badge } from "@/components/ui/Badge";
import { Container } from "@/components/ui/Container";

const STATS_ITEMS = [
  {
    id: "modules",
    target: 10,
    suffix: "",
    label: "Integrated Modules",
    tag: "Verified Architecture",
    tagTone: "brand",
    accent: "border-brand-200 bg-surface",
    numColor: "text-brand-600",
    description:
      "CRM, catalog, branch inventory, suppliers, POS billing, invoicing, expenses, and reporting.",
  },
  {
    id: "roles",
    target: 6,
    suffix: "",
    label: "Role-Based Access Scopes",
    tag: "Verified RBAC",
    tagTone: "aqua",
    accent: "border-aqua-100 bg-surface",
    numColor: "text-aqua-600",
    description:
      "Dedicated permissions for Platform Admin, Owner, Store Manager, Sales, Inventory, and Accountant.",
  },
  {
    id: "tiers",
    target: 3,
    suffix: "",
    label: "SaaS Subscription Tiers",
    tag: "Verified Plans",
    tagTone: "coral",
    accent: "border-coral-100 bg-surface",
    numColor: "text-coral-600",
    description:
      "Free, Basic, and Premium plans with monthly or annual billing aligned to branch quotas.",
  },
  {
    id: "sample-skus",
    target: 1250,
    suffix: "+",
    label: "Sample Branch SKUs",
    tag: "Placeholder Value",
    tagTone: "warning",
    accent: "border-amber-200 bg-surface",
    numColor: "text-warning-600",
    description:
      "Illustrative placeholder metric for preview only. Live metrics populate from your store data.",
  },
];

function AnimatedNumber({ target, suffix, isVisible }) {
  const [displayValue, setDisplayValue] = useState(0);

  useEffect(() => {
    if (!isVisible) return;

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReducedMotion) {
      setDisplayValue(target);
      return;
    }

    let frameId;
    const duration = 700;
    const startTime = performance.now();

    const step = (now) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayValue(Math.round(eased * target));
      if (progress < 1) frameId = window.requestAnimationFrame(step);
    };

    frameId = window.requestAnimationFrame(step);
    return () => {
      if (frameId) window.cancelAnimationFrame(frameId);
    };
  }, [isVisible, target]);

  return (
    <span>
      {displayValue.toLocaleString("en-IN")}
      {suffix}
    </span>
  );
}

export function StatsSection() {
  const sectionRef = useRef(null);
  const isInView = useInView(sectionRef, { once: true, amount: 0.2 });

  return (
    <section
      ref={sectionRef}
      aria-labelledby="stats-heading"
      className="border-y border-border bg-gradient-to-r from-brand-50/70 via-aqua-50/50 to-coral-50/60 py-14 sm:py-16 lg:py-20"
    >
      <Container>
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="max-w-2xl">
            <Badge tone="brand">Platform Scope &amp; Metrics</Badge>
            <h2
              id="stats-heading"
              className="mt-3 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl"
            >
              Structured for multi-branch retail from day one
            </h2>
          </div>
          <p className="max-w-md text-xs leading-relaxed text-ink-muted">
            Architectural counts reflect the Vaniga Valagam system specification.
            Placeholder values are explicitly labeled for preview purposes.
          </p>
        </div>

        <dl className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {STATS_ITEMS.map((item, idx) => (
            <motion.div
              key={item.id}
              initial={{ opacity: 0, y: 16 }}
              animate={isInView ? { opacity: 1, y: 0 } : {}}
              transition={{ duration: 0.4, delay: idx * 0.06, ease: [0.16, 1, 0.3, 1] }}
              whileHover={{ y: -3 }}
              className={`flex flex-col justify-between rounded-[var(--radius-lg)] border p-6 shadow-[var(--shadow-card)] ${item.accent}`}
            >
              <div>
                <Badge tone={item.tagTone}>{item.tag}</Badge>
                <dd
                  className={`mt-5 font-mono text-3xl font-extrabold tracking-tight sm:text-4xl ${item.numColor}`}
                >
                  <AnimatedNumber
                    target={item.target}
                    suffix={item.suffix}
                    isVisible={isInView}
                  />
                </dd>
                <dt className="mt-2 text-sm font-bold text-ink">{item.label}</dt>
              </div>

              <p className="mt-3 border-t border-border pt-3 text-xs leading-relaxed text-ink-muted">
                {item.description}
              </p>
            </motion.div>
          ))}
        </dl>
      </Container>
    </section>
  );
}
