"use client";

import { useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion } from "framer-motion";
import { useTranslation } from "@/components/providers/LanguageProvider";
import { ArrowLeft, ArrowRight, CheckCircle2, Store } from "lucide-react";
import { DURATION, EASE } from "@/lib/motion/tokens";
import electronics from "./electronics.jpg";
import pharmacy from "./pharmacy.jpg";
import fashion from "./fashion.jpg";
import grocery from "./grocery.jpg";
import furniture from "./furniture.jpg";
import retail from "./retail.jpg";

const examples = [
  {
    key: "Electronics",
    photo: electronics,
    alt: "Smartphone beside a laptop on a white desk",
    category: "Mobile & Electronics",
    metric: "Serial & HSN Ready",
    headline: "Check which branch holds the exact model in stock before starting the bill.",
    bullets: ["Cross-branch stock lookup", "GST serial & HSN mapping", "Return & warranty tracking"],
  },
  {
    key: "Pharmacy",
    photo: pharmacy,
    alt: "Pharmacy aisles lined with boxes of medicine",
    category: "Pharmacy & Healthcare",
    metric: "Reorder Thresholds",
    headline: "Compare live shelf stock against reorder levels when raising supplier POs.",
    bullets: ["Low-stock & reorder alerts", "Supplier PO workflows", "Fast counter dispensing"],
  },
  {
    key: "Fashion",
    photo: fashion,
    alt: "Folded jeans and shirts arranged on store displays",
    category: "Fashion & Apparel",
    metric: "Size & Variant Matrix",
    headline: "Locate any garment by SKU, check branch availability, and sync with your online shop.",
    bullets: ["Variant & color tracking", "Loyalty & festive coupons", "Omnichannel catalog sync"],
  },
  {
    key: "Grocery",
    photo: grocery,
    alt: "Fresh vegetables sorted into supermarket produce bins",
    category: "Grocery & Supermarkets",
    metric: "High-Speed POS",
    headline: "Scan items rapidly at the counter and split Cash, UPI, or Card on a single bill.",
    bullets: ["Keyboard-first barcode flow", "Instant GST split invoices", "Daily branch summaries"],
  },
  {
    key: "Furniture",
    photo: furniture,
    alt: "Grey sofa with cushions and a wooden coffee table",
    category: "Furniture & Home",
    metric: "CRM Customer 360",
    headline: "Pull up a customer’s full purchase timeline when they return for matching pieces.",
    bullets: ["Customer profiles & notes", "Delivery & invoice tracking", "Inter-branch transfers"],
  },
  {
    key: "Retail",
    photo: retail,
    alt: "Clothing racks and wall displays in a boutique",
    category: "Multi-Branch Retail",
    metric: "Unified HQ Control",
    headline: "Compare branch sales, expenses, and inventory valuation from one executive console.",
    bullets: ["Role-based staff isolation", "Real-time P&L dashboards", "Automated audit logs"],
  },
];

export function RetailCarousel() {
  const { t: ui } = useTranslation();
  const [index, setIndex] = useState(0);
  const current = examples[index];
  const move = (delta) => setIndex((i) => (i + delta + examples.length) % examples.length);

  return (
    <section
      id="business-solutions"
      aria-label="Retail industry solutions"
      className="py-24 lg:py-32"
    >
      <div className="mx-auto w-(--content-width)">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-200/80 bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700">
              <Store className="size-3.5" aria-hidden="true" />
              {ui("landing.public.types", "Industry Use Cases")}
            </span>
            <h2 className="font-display mt-3 text-3xl font-bold tracking-[-0.03em] text-ink sm:text-5xl">
              Crafted for real retail verticals
            </h2>
          </div>

          <div className="flex flex-wrap gap-2">
            {examples.map((item, idx) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setIndex(idx)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  idx === index
                    ? "bg-[#0C2922] text-[#CBE88B] shadow-card"
                    : "border border-border bg-surface text-ink-muted hover:border-border-strong hover:text-ink"
                }`}
              >
                {item.key}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-10 grid items-center gap-8 rounded-[24px] border border-border bg-surface p-5 shadow-elevated sm:p-8 lg:grid-cols-12 lg:gap-10">
          <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-surface-muted lg:col-span-6">
            <AnimatePresence mode="wait">
              <motion.div
                key={current.key}
                initial={{ opacity: 0.4, scale: 1.02 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0.4 }}
                transition={{ duration: DURATION.gallery, ease: EASE.entrance }}
                className="relative h-full w-full"
              >
                <Image
                  src={current.photo}
                  alt={current.alt}
                  fill
                  placeholder="blur"
                  className="object-cover"
                  sizes="(max-width: 1024px) 92vw, 580px"
                />
              </motion.div>
            </AnimatePresence>
            <div className="absolute inset-0 bg-gradient-to-t from-[#0C2922]/85 via-[#0C2922]/20 to-transparent" />
            <div className="vv-glass-forest absolute inset-x-4 bottom-4 flex items-center justify-between gap-3 rounded-xl px-4 py-3">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#CBE88B]">
                  {current.category}
                </div>
                <div className="font-display text-sm font-bold text-[#FAF9F6]">{current.metric}</div>
              </div>
              <span className="rounded-full bg-white/15 px-2.5 py-1 font-mono text-xs text-[#FAF9F6]">
                0{index + 1} / 0{examples.length}
              </span>
            </div>
          </div>

          <div className="space-y-6 lg:col-span-6" aria-live="polite" aria-atomic="true">
            <span className="inline-block rounded-lg bg-porcelain border border-border px-3 py-1 text-xs font-semibold text-ink-muted">
              {current.category}
            </span>
            <h3 className="font-display text-2xl font-bold leading-snug tracking-tight text-ink sm:text-3xl">
              {current.headline}
            </h3>
            <ul className="space-y-2.5">
              {current.bullets.map((bullet) => (
                <li key={bullet} className="flex items-center gap-2.5 text-sm text-ink-muted">
                  <CheckCircle2 className="size-4 shrink-0 text-primary" aria-hidden="true" />
                  <span>{bullet}</span>
                </li>
              ))}
            </ul>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => move(-1)}
                aria-label="Previous example"
                className="grid size-11 place-items-center rounded-full border border-border-strong bg-surface text-ink transition hover:border-primary hover:text-primary active:scale-95"
              >
                <ArrowLeft className="size-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => move(1)}
                aria-label="Next example"
                className="grid size-11 place-items-center rounded-full border border-border-strong bg-surface text-ink transition hover:border-primary hover:text-primary active:scale-95"
              >
                <ArrowRight className="size-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
