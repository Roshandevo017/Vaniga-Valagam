"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { DURATION, EASE } from "@/lib/motion/tokens";
import {
  Activity,
  BarChart3,
  CheckCircle2,
  CreditCard,
  Layers,
  TrendingUp,
  Users,
} from "lucide-react";

const TABS = [
  {
    id: "overview",
    label: "Workspace",
    icon: BarChart3,
    headline: "Multi-branch operations in real time",
    series: [38, 52, 49, 68, 64, 82, 91],
    days: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
    rows: [
      { title: "Chennai Flagship", meta: "POS + Storefront", metric: "₹6,42,100", badge: "Synced" },
      { title: "Coimbatore Hub", meta: "Counter Terminal", metric: "₹4,18,900", badge: "Active" },
      { title: "Madurai Branch", meta: "POS + B2B", metric: "₹4,21,400", badge: "Active" },
    ],
  },
  {
    id: "pos",
    label: "POS & GST",
    icon: CreditCard,
    headline: "Sub-second checkout & 1:1 CGST/SGST",
    series: [45, 58, 72, 65, 84, 88, 96],
    days: ["09h", "11h", "13h", "15h", "17h", "19h", "21h"],
    rows: [
      { title: "INV-2027-0842 · Walk-in", meta: "UPI Split", metric: "₹4,850.00", badge: "Issued" },
      { title: "INV-2027-0841 · Priya Traders", meta: "B2B GSTIN", metric: "₹28,400.00", badge: "Issued" },
      { title: "INV-2027-0840 · Online", meta: "Storefront", metric: "₹3,190.00", badge: "Packed" },
    ],
  },
  {
    id: "inventory",
    label: "Inventory",
    icon: Layers,
    headline: "Atomic stock ledger & transfers",
    series: [72, 69, 78, 82, 86, 89, 94],
    days: ["W1", "W2", "W3", "W4", "W5", "W6", "W7"],
    rows: [
      { title: "SKU-1042 · Wireless Audio", meta: "Main → Madurai", metric: "25 Units", badge: "Verified" },
      { title: "PO-882 · Apex Distributors", meta: "Goods Received", metric: "₹1,12,000", badge: "Stocked" },
      { title: "SKU-4410 · Thermal Rolls", meta: "Below Reorder", metric: "8 Left", badge: "Alert" },
    ],
  },
  {
    id: "crm",
    label: "CRM & Shop",
    icon: Users,
    headline: "Loyalty profiles & branded storefront",
    series: [32, 41, 48, 56, 67, 74, 85],
    days: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul"],
    rows: [
      { title: "Ananya Krishnan · VIP", meta: "1,420 Loyalty Pts", metric: "₹84,200 LTV", badge: "VIP" },
      { title: "Festive Bundle Offer", meta: "POS + Storefront", metric: "218 Uses", badge: "Live" },
      { title: "Custom Storefront SSL", meta: "Published Catalog", metric: "420 SKUs", badge: "Online" },
    ],
  },
];

export function LandingPreviewShowcase() {
  const [activeTab, setActiveTab] = useState("overview");
  const current = TABS.find((t) => t.id === activeTab) || TABS[0];

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: DURATION.showcase, delay: 0.2, ease: EASE.entrance }}
      className="relative"
    >
      {/* Main Layered Interface Card */}
      <div className="overflow-hidden rounded-[24px] border border-border-strong/70 bg-surface shadow-prompt">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-porcelain px-4 py-3 sm:px-5">
          <div className="flex items-center gap-2">
            <span className="size-2.5 rounded-full bg-[#0C2922]" />
            <span className="size-2.5 rounded-full bg-[#236B50]" />
            <span className="size-2.5 rounded-full bg-[#A7BDAA]" />
            <span className="ml-1.5 font-mono text-[11px] font-medium text-ink-muted">
              workspace.vanigavalagam
            </span>
          </div>

          <div className="flex flex-wrap gap-1" role="tablist" aria-label="Workspace preview modules">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const selected = tab.id === activeTab;
              return (
                <button
                  key={tab.id}
                  role="tab"
                  type="button"
                  aria-selected={selected}
                  onClick={() => setActiveTab(tab.id)}
                  className={`relative inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                    selected ? "text-on-primary" : "text-ink-muted hover:text-ink"
                  }`}
                >
                  {selected ? (
                    <motion.span
                      layoutId="vv-hero-tab"
                      transition={{ duration: DURATION.tabs, ease: EASE.standard }}
                      className="absolute inset-0 rounded-lg bg-[#0C2922]"
                    />
                  ) : null}
                  <span className="relative z-10 inline-flex items-center gap-1">
                    <Icon className="size-3" aria-hidden="true" />
                    <span>{tab.label}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Body */}
        <AnimatePresence mode="wait">
          <motion.div
            key={current.id}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.22, ease: EASE.standard }}
            className="space-y-4 p-5 sm:p-6"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-primary">
                  {current.label}
                </div>
                <h2 className="font-display mt-0.5 text-lg font-bold tracking-tight text-ink">
                  {current.headline}
                </h2>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2.5 py-1 text-[11px] font-semibold text-brand-700">
                <Activity className="size-3" aria-hidden="true" />
                Live Sync
              </span>
            </div>

            {/* Clean Architectural Bar Visualization */}
            <div className="rounded-2xl border border-border bg-porcelain p-4">
              <div className="mb-3 flex items-center justify-between text-xs">
                <span className="font-semibold text-ink-muted">Operational Velocity</span>
                <span className="inline-flex items-center gap-1 font-mono font-bold text-primary">
                  <TrendingUp className="size-3.5" aria-hidden="true" />
                  +18.4%
                </span>
              </div>
              <div className="grid h-24 grid-cols-7 items-end gap-2">
                {current.series.map((val, idx) => (
                  <div key={current.days[idx]} className="flex h-full flex-col items-center justify-end gap-1.5">
                    <motion.div
                      initial={{ height: 0 }}
                      animate={{ height: `${val}%` }}
                      transition={{ duration: 0.45, delay: idx * 0.04, ease: EASE.entrance }}
                      className={`w-full rounded-t-md ${
                        idx === current.series.length - 1
                          ? "bg-[#236B50]"
                          : idx === current.series.length - 2
                          ? "bg-[#124C3C]"
                          : "bg-[#A7BDAA]/75"
                      }`}
                    />
                    <span className="font-mono text-[10px] text-ink-subtle">
                      {current.days[idx]}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Activity Feed */}
            <div className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface">
              {current.rows.map((r) => (
                <div key={r.title} className="flex items-center justify-between gap-3 px-4 py-3 text-xs">
                  <div className="min-w-0">
                    <div className="truncate font-semibold text-ink">{r.title}</div>
                    <div className="truncate text-[11px] text-ink-muted">{r.meta}</div>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <span className="font-mono font-bold text-ink tabular-nums">{r.metric}</span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2 py-0.5 text-[10px] font-semibold text-brand-700">
                      <CheckCircle2 className="size-3" aria-hidden="true" />
                      {r.badge}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Floating Contextual Glass Overlay Card */}
      <motion.div
        initial={{ opacity: 0, x: 16, y: 12 }}
        animate={{ opacity: 1, x: 0, y: 0 }}
        transition={{ duration: 0.7, delay: 0.55, ease: EASE.entrance }}
        className="vv-glass-forest mt-4 flex items-center justify-between gap-4 rounded-2xl px-4 py-3 sm:absolute sm:-bottom-5 sm:-left-5 sm:mt-0 sm:max-w-[290px]"
      >
        <div>
          <div className="text-[10px] font-bold uppercase tracking-wider text-[#CBE88B]">
            1:1 Tax Snapshot
          </div>
          <div className="font-display text-sm font-bold text-[#FAF9F6]">
            CGST + SGST + Stock Synced
          </div>
        </div>
        <span className="rounded-lg bg-[#CBE88B] px-2.5 py-1 font-mono text-xs font-bold text-[#0C2922]">
          ACID
        </span>
      </motion.div>
    </motion.div>
  );
}
