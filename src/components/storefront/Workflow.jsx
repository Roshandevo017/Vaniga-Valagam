"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion } from "framer-motion";
import checkout from "./checkout.jpg";
import { DURATION, EASE } from "@/lib/motion/tokens";
import {
  CheckCircle2,
  PackageCheck,
  ReceiptText,
  ShoppingBag,
  Sparkles,
  UserCheck,
} from "lucide-react";

const stages = [
  {
    id: "stock",
    step: "01",
    label: "Check branch stock",
    title: "Real-time inventory lookup",
    description:
      "Verify live stock quantities across branches, SKU pricing, and HSN GST slabs before building the bill.",
    icon: PackageCheck,
    badges: ["Main Branch: 14 in stock", "SKU: BP-204", "GST 18%"],
  },
  {
    id: "crm",
    step: "02",
    label: "Match customer & offers",
    title: "CRM profile & loyalty rewards",
    description:
      "Pull up repeat shoppers, apply eligible festive discounts or loyalty points, and capture GSTIN for B2B bills.",
    icon: UserCheck,
    badges: ["VIP Customer", "420 Loyalty Pts", "10% Offer Applied"],
  },
  {
    id: "pos",
    step: "03",
    label: "Bill & collect payment",
    title: "Instant split payment & GST invoice",
    description:
      "Accept Cash, UPI, Card, or Bank transfers with automatic CGST/SGST/IGST calculation and A4 print-ready receipts.",
    icon: ReceiptText,
    badges: ["UPI Verified", "CGST + SGST Split", "1:1 Invoice Issued"],
  },
  {
    id: "sync",
    step: "04",
    label: "Auto-sync & reorder",
    title: "Ledger, analytics & online shop sync",
    description:
      "Stock deducts atomically across POS and online storefront while low-stock thresholds trigger supplier POs.",
    icon: ShoppingBag,
    badges: ["Stock Deducted", "Dashboard Updated", "PO Alert Ready"],
  },
];

export function Workflow() {
  const [active, setActive] = useState(0);
  const [autoPlay, setAutoPlay] = useState(true);

  useEffect(() => {
    if (!autoPlay) return;
    const timer = setInterval(() => {
      setActive((prev) => (prev + 1) % stages.length);
    }, 3800);
    return () => clearInterval(timer);
  }, [autoPlay]);

  const current = stages[active];
  const Icon = current.icon;

  return (
    <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
      {/* Left: Progressive Workflow Explanations */}
      <div className="space-y-3 lg:col-span-6">
        <div className="mb-4 flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-primary">
            <Sparkles className="size-3.5" aria-hidden="true" />
            Scroll & Interactive Story
          </span>
          <button
            type="button"
            onClick={() => setAutoPlay((v) => !v)}
            className="rounded-full border border-border bg-surface px-3 py-1 text-[11px] font-semibold text-ink-muted hover:text-ink"
          >
            {autoPlay ? "Pause tour" : "Auto-play"}
          </button>
        </div>

        {stages.map((item, idx) => {
          const StepIcon = item.icon;
          const isSelected = idx === active;
          return (
            <motion.button
              key={item.id}
              type="button"
              onViewportEnter={() => {
                if (autoPlay) setActive(idx);
              }}
              viewport={{ amount: 0.6 }}
              onClick={() => {
                setAutoPlay(false);
                setActive(idx);
              }}
              aria-pressed={isSelected}
              className={`flex w-full items-start gap-4 rounded-2xl border p-5 text-left transition-all ${
                isSelected
                  ? "border-primary bg-surface shadow-card"
                  : "border-border bg-porcelain/70 hover:border-border-strong hover:bg-surface"
              }`}
            >
              <span
                className={`grid size-10 shrink-0 place-items-center rounded-xl font-mono text-xs font-bold transition-colors ${
                  isSelected
                    ? "bg-[#0C2922] text-[#CBE88B]"
                    : "bg-surface-muted text-ink-muted"
                }`}
              >
                <StepIcon className="size-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[11px] font-semibold text-ink-subtle">
                    STEP {item.step}
                  </span>
                  <span className="font-display text-sm font-bold text-ink">{item.label}</span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-ink-muted sm:text-sm">
                  {item.description}
                </p>
              </div>
            </motion.button>
          );
        })}
      </div>

      {/* Right: Sticky Product Showcase on Desktop (disabled on mobile for natural scroll) */}
      <div className="lg:sticky lg:top-28 lg:col-span-6">
        <div className="overflow-hidden rounded-[24px] border border-[#124C3C] bg-[#0C2922] text-[#FAF9F6] shadow-prompt">
          <div className="relative h-56 w-full sm:h-64">
            <Image
              src={checkout}
              alt="Retail checkout counter powered by Vaniga Valagam"
              fill
              placeholder="blur"
              className="object-cover opacity-50"
              sizes="(max-width: 1024px) 92vw, 560px"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0C2922] via-[#0C2922]/65 to-transparent" />
            <div className="vv-glass-forest absolute top-4 left-4 inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold">
              <Icon className="size-3.5 text-[#CBE88B]" aria-hidden="true" />
              Step {current.step} · {current.label}
            </div>
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={current.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: DURATION.tabs, ease: EASE.entrance }}
              className="space-y-4 p-6 sm:p-7"
            >
              <h3 className="font-display text-xl font-bold tracking-tight text-[#FAF9F6] sm:text-2xl">
                {current.title}
              </h3>
              <p className="text-sm leading-relaxed text-[#A7BDAA]">
                {current.description}
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                {current.badges.map((badge) => (
                  <span
                    key={badge}
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-medium text-[#E4EDE3]"
                  >
                    <CheckCircle2 className="size-3.5 text-[#CBE88B]" aria-hidden="true" />
                    {badge}
                  </span>
                ))}
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
