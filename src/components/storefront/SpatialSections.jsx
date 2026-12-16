"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Button } from "@/components/ui/Button";
import { SpatialReveal, SpotlightTile } from "@/components/ui/MotionPrimitives";
import { DURATION, EASE } from "@/lib/motion/tokens";
import {
  ArrowRight,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  CreditCard,
  FileSpreadsheet,
  Globe2,
  Layers,
  Lock,
  ShieldCheck,
  ShoppingBag,
  Truck,
  UserCheck,
  Users,
} from "lucide-react";

const EXPLORER_MODULES = [
  {
    id: "pos",
    label: "Counter POS & Billing",
    icon: CreditCard,
    eyebrow: "Sub-second checkout",
    title: "Built for rapid counter throughput and zero pricing drift.",
    description:
      "Search by barcode, SKU, or product name. Apply customer loyalty points and offers, split payments across Cash, UPI, or Card, and issue GST-compliant A4 or thermal invoices.",
    metrics: [
      { k: "Tax Engine", v: "CGST / SGST / IGST" },
      { k: "Payment Split", v: "Cash · UPI · Card" },
      { k: "Stock Sync", v: "Immediate Atomic" },
    ],
    previewRows: [
      ["Wireless Barcode Scan", "SKU-8041 · 18% GST", "₹2,499.00"],
      ["Loyalty Points Applied", "120 pts redeemed", "- ₹120.00"],
      ["Net Payable (Issued)", "UPI Verified", "₹2,379.00"],
    ],
  },
  {
    id: "inventory",
    label: "Inventory & Transfers",
    icon: Layers,
    eyebrow: "Warehouse precision",
    title: "Every unit accounted for across branches and warehouses.",
    description:
      "Monitor stock-on-hand per branch, set reorder alerts, audit every inward and outward movement, and execute atomic inter-branch stock transfers without negative inventory.",
    metrics: [
      { k: "Ledger Model", v: "Immutable Audit" },
      { k: "Transfers", v: "Branch-to-Branch" },
      { k: "Thresholds", v: "Low-Stock Alerts" },
    ],
    previewRows: [
      ["Main Flagship → Madurai", "Transfer #TR-402", "24 Units"],
      ["Purchase Receipt PO-819", "Supplier Inward", "+160 Units"],
      ["Thermal Receipt Paper", "Reorder Threshold", "6 Remaining"],
    ],
  },
  {
    id: "gst",
    label: "GST & Accounting",
    icon: FileSpreadsheet,
    eyebrow: "Statutory compliance",
    title: "HSN/SAC slabs, ITC matching, and GSTR-1/3B readiness.",
    description:
      "Configure branch GSTINs, track eligible input tax credit from supplier purchases, reconcile GSTR-2B status, and monitor expenses and cash flow in one clean ledger.",
    metrics: [
      { k: "Place of Supply", v: "Sec 10 & 12 IGST" },
      { k: "ITC Ledger", v: "GSTR-2B Match" },
      { k: "Filings", v: "GSTR-1 / 3B Queue" },
    ],
    previewRows: [
      ["Output Tax Liability", "CGST + SGST + IGST", "₹1,42,840"],
      ["Eligible Input Credit", "Matched Purchases", "₹96,210"],
      ["Net GSTR-3B Payable", "Ready for Filing", "₹46,630"],
    ],
  },
  {
    id: "crm",
    label: "CRM & Loyalty",
    icon: Users,
    eyebrow: "Customer intelligence",
    title: "Turn walk-in shoppers into lifelong multi-channel patrons.",
    description:
      "Track customer lifetime value, purchase history across POS and online orders, VIP segments, loyalty point balances, and targeted coupon campaigns.",
    metrics: [
      { k: "Profiles", v: "POS + Storefront" },
      { k: "Rewards", v: "Configurable Points" },
      { k: "Offers", v: "Coupons & Bundles" },
    ],
    previewRows: [
      ["Ananya Krishnan", "VIP · 18 Orders", "₹84,200 LTV"],
      ["Festive 10% Code", "Active Campaign", "218 Redemptions"],
      ["Store Credit Balance", "Loyalty Tier Gold", "1,420 Pts"],
    ],
  },
  {
    id: "storefront",
    label: "Live Online Storefront",
    icon: Globe2,
    eyebrow: "Luxury brand retail",
    title: "Publish a custom-branded online store powered by live ERP stock.",
    description:
      "Customize brand colors, typography, banners, pages, and custom domains. Shoppers browse live branch stock, manage wishlists, check out with GST, and track orders.",
    metrics: [
      { k: "Custom Domain", v: "Verified SSL Host" },
      { k: "Catalog Sync", v: "Real-Time Stock" },
      { k: "Order Flow", v: "Cart → Fulfillment" },
    ],
    previewRows: [
      ["Published Catalog", "Branch-Scoped Stock", "420 Products"],
      ["Order #ON-9042", "Confirmed & Packed", "₹3,450.00"],
      ["Store Theme Engine", "Isolated Brand Tokens", "Published"],
    ],
  },
  {
    id: "hr",
    label: "Staff & RBAC Governance",
    icon: UserCheck,
    eyebrow: "Least-privilege control",
    title: "Role-scoped permissions across every branch and module.",
    description:
      "Invite owners, branch managers, cashiers, and sales staff with granular module visibility and branch-isolated access backed by server-verified session rules.",
    metrics: [
      { k: "Roles", v: "7 Built-in Tiers" },
      { k: "Isolation", v: "Branch-Scoped" },
      { k: "Audit", v: "Full Action Logs" },
    ],
    previewRows: [
      ["Business Owner", "All Branches · Full", "Verified"],
      ["Branch Manager", "Madurai Branch Scope", "Active"],
      ["Counter Cashier", "POS & Customer CRM", "Restricted"],
    ],
  },
];

export function ConnectedWorkspaceSection() {
  return (
    <section className="border-y border-border bg-porcelain py-24 lg:py-32">
      <div className="mx-auto grid w-(--content-width) items-center gap-12 lg:grid-cols-12">
        <SpatialReveal className="space-y-6 lg:col-span-5">
          <span className="inline-flex items-center rounded-full border border-brand-200/80 bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700">
            Connected Architecture
          </span>
          <h2 className="font-display text-3xl font-bold tracking-[-0.03em] text-ink sm:text-5xl sm:leading-[1.06]">
            Replace fragmented retail spreadsheets with one live core.
          </h2>
          <p className="text-base leading-relaxed text-ink-muted">
            When your billing terminal, warehouse stock, supplier purchase orders, GST registers, and online shop share one source of truth, every sale updates the entire business immediately.
          </p>
          <div className="grid grid-cols-2 gap-4 pt-2">
            <div className="rounded-2xl border border-border bg-surface p-4">
              <div className="text-xs font-bold uppercase tracking-wider text-ink-subtle">Before</div>
              <p className="mt-1.5 text-sm font-medium text-ink-muted">
                Disconnected POS apps, manual GST sheets, and oversold online stock.
              </p>
            </div>
            <div className="rounded-2xl border border-primary/30 bg-brand-50/70 p-4">
              <div className="text-xs font-bold uppercase tracking-wider text-primary">With Vaniga Valagam</div>
              <p className="mt-1.5 text-sm font-semibold text-ink">
                Single atomic ledger connecting counter, warehouse, finance & web.
              </p>
            </div>
          </div>
        </SpatialReveal>

        <SpatialReveal delay={0.12} className="lg:col-span-7">
          <div className="relative rounded-[24px] border border-border bg-surface p-6 shadow-elevated sm:p-8">
            <div className="mb-6 flex items-center justify-between">
              <span className="font-mono text-xs font-semibold uppercase tracking-wider text-ink-muted">
                Unified Data Graph
              </span>
              <span className="rounded-full bg-[#0C2922] px-3 py-1 text-[11px] font-semibold text-[#CBE88B]">
                Real-Time Synchronization
              </span>
            </div>

            {/* Architectural Node Connections */}
            <div className="relative grid gap-4 sm:grid-cols-3">
              <div className="space-y-4">
                {[
                  { icon: CreditCard, label: "Counter POS", sub: "Barcode & Split Pay" },
                  { icon: Globe2, label: "Online Storefront", sub: "Cart & Web Orders" },
                ].map((node) => {
                  const Icon = node.icon;
                  return (
                    <div key={node.label} className="rounded-2xl border border-border bg-porcelain p-4">
                      <Icon className="size-4 text-primary" aria-hidden="true" />
                      <div className="mt-2.5 text-sm font-bold text-ink">{node.label}</div>
                      <div className="text-xs text-ink-muted">{node.sub}</div>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-col items-center justify-center rounded-2xl border border-[#124C3C] bg-[#0C2922] p-5 text-center text-[#FAF9F6] shadow-card">
                <span className="grid size-11 place-items-center rounded-xl bg-[#236B50] text-[#CBE88B]">
                  <Layers className="size-5" aria-hidden="true" />
                </span>
                <div className="font-display mt-3 text-base font-bold">Atomic Core</div>
                <p className="mt-1 text-xs text-[#A7BDAA]">
                  Branch-scoped stock, pricing & GST rules
                </p>
                <svg className="mt-4 h-6 w-full text-[#CBE88B]" viewBox="0 0 180 24" fill="none" aria-hidden="true">
                  <motion.path
                    d="M8 12 H172"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeDasharray="4 4"
                    initial={{ pathLength: 0 }}
                    whileInView={{ pathLength: 1 }}
                    viewport={{ once: true }}
                    transition={{ duration: 1, ease: EASE.entrance }}
                  />
                  <circle cx="8" cy="12" r="3" fill="currentColor" />
                  <circle cx="90" cy="12" r="3.5" fill="currentColor" />
                  <circle cx="172" cy="12" r="3" fill="currentColor" />
                </svg>
              </div>

              <div className="space-y-4">
                {[
                  { icon: FileSpreadsheet, label: "GST & Ledger", sub: "CGST / SGST / ITC" },
                  { icon: Truck, label: "Procurement", sub: "Suppliers & POs" },
                ].map((node) => {
                  const Icon = node.icon;
                  return (
                    <div key={node.label} className="rounded-2xl border border-border bg-porcelain p-4">
                      <Icon className="size-4 text-primary" aria-hidden="true" />
                      <div className="mt-2.5 text-sm font-bold text-ink">{node.label}</div>
                      <div className="text-xs text-ink-muted">{node.sub}</div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </SpatialReveal>
      </div>
    </section>
  );
}

export function InteractiveModuleExplorer() {
  const [activeId, setActiveId] = useState(EXPLORER_MODULES[0].id);
  const current = EXPLORER_MODULES.find((m) => m.id === activeId) || EXPLORER_MODULES[0];

  return (
    <section id="modules" className="py-24 lg:py-32">
      <div className="mx-auto w-(--content-width)">
        <div className="max-w-2xl">
          <span className="inline-flex items-center rounded-full border border-brand-200/80 bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700">
            Interactive Module Explorer
          </span>
          <h2 className="font-display mt-3 text-3xl font-bold tracking-[-0.03em] text-ink sm:text-5xl">
            Every business discipline, engineered together.
          </h2>
        </div>

        <div className="mt-12 grid gap-8 lg:grid-cols-12 lg:items-start">
          {/* Left Navigation */}
          <div className="space-y-2 lg:col-span-5" role="tablist" aria-label="Platform modules">
            {EXPLORER_MODULES.map((mod) => {
              const Icon = mod.icon;
              const active = mod.id === activeId;
              return (
                <button
                  key={mod.id}
                  role="tab"
                  type="button"
                  aria-selected={active}
                  onClick={() => setActiveId(mod.id)}
                  className={`relative flex w-full items-start gap-3.5 rounded-2xl border p-4 text-left transition-all ${
                    active
                      ? "border-primary/40 bg-surface shadow-card"
                      : "border-transparent bg-transparent hover:border-border hover:bg-surface/60"
                  }`}
                >
                  <span
                    className={`grid size-10 shrink-0 place-items-center rounded-xl transition-colors ${
                      active
                        ? "bg-[#0C2922] text-[#CBE88B]"
                        : "bg-surface-muted text-ink-muted"
                    }`}
                  >
                    <Icon className="size-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="font-display text-sm font-bold text-ink">{mod.label}</div>
                    <div className="mt-0.5 text-xs text-ink-muted">{mod.eyebrow}</div>
                  </div>
                  <ArrowRight
                    className={`mt-1 size-4 shrink-0 transition-transform ${
                      active ? "translate-x-0 text-primary" : "-translate-x-1 opacity-0"
                    }`}
                    aria-hidden="true"
                  />
                </button>
              );
            })}
          </div>

          {/* Right Animated Interface Preview */}
          <div className="lg:col-span-7">
            <AnimatePresence mode="wait">
              <motion.div
                key={current.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: DURATION.tabs, ease: EASE.entrance }}
                className="rounded-[24px] border border-border bg-surface p-6 shadow-elevated sm:p-8"
              >
                <span className="inline-block rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700">
                  {current.eyebrow}
                </span>
                <h3 className="font-display mt-3 text-2xl font-bold tracking-tight text-ink sm:text-3xl">
                  {current.title}
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-ink-muted sm:text-base">
                  {current.description}
                </p>

                <div className="mt-6 grid gap-3 sm:grid-cols-3">
                  {current.metrics.map((m) => (
                    <div key={m.k} className="rounded-xl border border-border bg-porcelain p-3.5">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">
                        {m.k}
                      </div>
                      <div className="mt-1 text-xs font-bold text-ink">{m.v}</div>
                    </div>
                  ))}
                </div>

                <div className="mt-6 overflow-hidden rounded-2xl border border-border bg-porcelain">
                  <div className="border-b border-border px-4 py-2.5 text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                    Live Module Snapshot
                  </div>
                  <div className="divide-y divide-border bg-surface">
                    {current.previewRows.map(([col1, col2, col3]) => (
                      <div key={col1} className="flex items-center justify-between gap-3 px-4 py-3 text-xs">
                        <div className="min-w-0">
                          <div className="truncate font-semibold text-ink">{col1}</div>
                          <div className="truncate text-[11px] text-ink-muted">{col2}</div>
                        </div>
                        <span className="shrink-0 font-mono font-bold text-primary tabular-nums">
                          {col3}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  );
}

export function BentoShowcaseSection() {
  return (
    <section id="bento" className="border-t border-border bg-porcelain py-24 lg:py-32">
      <div className="mx-auto w-(--content-width)">
        <div className="max-w-2xl">
          <span className="inline-flex items-center rounded-full border border-brand-200/80 bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700">
            Signature Capabilities
          </span>
          <h2 className="font-display mt-3 text-3xl font-bold tracking-[-0.03em] text-ink sm:text-5xl">
            Designed like a studio. Built like a vault.
          </h2>
        </div>

        {/* 12-Column Asymmetric Bento Grid */}
        <div className="mt-12 grid gap-6 lg:grid-cols-12">
          {/* Tile 1: 7 Columns — POS & Split Payment */}
          <SpotlightTile className="rounded-[24px] border border-border bg-surface p-6 shadow-card lg:col-span-7 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-primary">
                01 · Billing Terminal
              </span>
              <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-[11px] font-semibold text-brand-700">
                Keyboard & Touch Ready
              </span>
            </div>
            <h3 className="font-display mt-3 text-2xl font-bold tracking-tight text-ink">
              Zero-latency POS built for peak checkout queues.
            </h3>
            <p className="mt-2 max-w-xl text-sm text-ink-muted">
              Instant barcode lookups, hold-free quantity adjustments, GST slab calculation, and print-ready A4 or thermal invoices.
            </p>
            <div className="mt-6 grid gap-3 rounded-2xl border border-border bg-porcelain p-4 sm:grid-cols-3">
              {[
                { mode: "UPI QR", amt: "₹1,840", pct: "54%" },
                { mode: "Card Terminal", amt: "₹1,050", pct: "31%" },
                { mode: "Cash Drawer", amt: "₹510", pct: "15%" },
              ].map((m) => (
                <div key={m.mode} className="rounded-xl border border-border bg-surface p-3">
                  <div className="text-[11px] font-semibold text-ink-muted">{m.mode}</div>
                  <div className="mt-1 font-mono text-base font-bold text-ink tabular-nums">{m.amt}</div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-muted">
                    <div className="h-full rounded-full bg-primary" style={{ width: m.pct }} />
                  </div>
                </div>
              ))}
            </div>
          </SpotlightTile>

          {/* Tile 2: 5 Columns — Deep Forest GST Intelligence */}
          <SpotlightTile
            dark
            className="rounded-[24px] border border-[#124C3C] bg-[#0C2922] p-6 text-[#FAF9F6] shadow-elevated lg:col-span-5 sm:p-8"
          >
            <span className="text-xs font-bold uppercase tracking-wider text-[#CBE88B]">
              02 · Statutory GST Engine
            </span>
            <h3 className="font-display mt-3 text-2xl font-bold tracking-tight text-[#FAF9F6]">
              1:1 GST snapshots on every invoice.
            </h3>
            <p className="mt-2 text-sm text-[#A7BDAA]">
              Automatic intra-state CGST/SGST vs. inter-state IGST determination, HSN/SAC rate history, and ITC tracking.
            </p>
            <div className="mt-6 space-y-2.5 rounded-2xl border border-white/12 bg-white/5 p-4 text-xs">
              <div className="flex justify-between">
                <span className="text-[#A7BDAA]">Taxable Value</span>
                <span className="font-mono font-bold tabular-nums">₹10,000.00</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#A7BDAA]">CGST (9%) + SGST (9%)</span>
                <span className="font-mono font-bold text-[#CBE88B] tabular-nums">₹1,800.00</span>
              </div>
              <div className="flex justify-between border-t border-white/10 pt-2">
                <span className="font-semibold">Total Tax Invoice</span>
                <span className="font-mono font-bold tabular-nums">₹11,800.00</span>
              </div>
            </div>
          </SpotlightTile>

          {/* Tile 3: 4 Columns — Inter-Branch Transfers */}
          <SpotlightTile className="rounded-[24px] border border-border bg-surface p-6 shadow-card lg:col-span-4">
            <span className="text-xs font-bold uppercase tracking-wider text-primary">
              03 · Multi-Branch Sync
            </span>
            <h3 className="font-display mt-3 text-xl font-bold text-ink">
              Atomic Stock Transfers
            </h3>
            <p className="mt-2 text-sm text-ink-muted">
              Move inventory from central hub to retail branches with source/destination verification and ledger trails.
            </p>
            <div className="mt-5 flex items-center justify-between rounded-xl border border-border bg-porcelain px-3.5 py-3 text-xs font-semibold">
              <span className="text-ink">Main Hub</span>
              <ArrowRight className="size-4 text-primary" aria-hidden="true" />
              <span className="rounded-md bg-brand-50 px-2 py-0.5 text-brand-700">Madurai</span>
            </div>
          </SpotlightTile>

          {/* Tile 4: 4 Columns — Customer 360 */}
          <SpotlightTile className="rounded-[24px] border border-border bg-surface p-6 shadow-card lg:col-span-4">
            <span className="text-xs font-bold uppercase tracking-wider text-[#94600B]">
              04 · CRM & Retention
            </span>
            <h3 className="font-display mt-3 text-xl font-bold text-ink">
              Unified Customer 360
            </h3>
            <p className="mt-2 text-sm text-ink-muted">
              Combine counter bills and online orders into one loyalty ledger with automated points and coupon eligibility.
            </p>
            <div className="mt-5 flex items-center gap-2">
              <span className="rounded-full bg-warning-50 px-3 py-1 text-xs font-semibold text-warning-700">
                Loyalty Active
              </span>
              <span className="rounded-full bg-surface-muted px-3 py-1 text-xs font-semibold text-ink-muted">
                VIP Tiers
              </span>
            </div>
          </SpotlightTile>

          {/* Tile 5: 4 Columns — Live Luxury Storefront */}
          <SpotlightTile className="rounded-[24px] border border-border bg-surface p-6 shadow-card lg:col-span-4">
            <span className="text-xs font-bold uppercase tracking-wider text-primary">
              05 · Live Storefront
            </span>
            <h3 className="font-display mt-3 text-xl font-bold text-ink">
              Brand-First Ecommerce
            </h3>
            <p className="mt-2 text-sm text-ink-muted">
              Each business storefront uses its own colors, typography, banners, custom domain, and live branch stock.
            </p>
            <div className="mt-5 flex items-center justify-between rounded-xl border border-border bg-porcelain px-3.5 py-2.5 text-xs">
              <span className="font-mono text-ink-muted">/shop/[slug]</span>
              <span className="inline-flex items-center gap-1 font-semibold text-primary">
                Published <ArrowUpRight className="size-3.5" aria-hidden="true" />
              </span>
            </div>
          </SpotlightTile>
        </div>
      </div>
    </section>
  );
}

export function TrustSecuritySection() {
  const pillars = [
    {
      icon: Lock,
      title: "Firebase Auth & Session Verification",
      desc: "Server-verified authentication cookies, password reset flows, and edge route protection across admin, business, and customer sessions.",
    },
    {
      icon: Building2,
      title: "Strict Multi-Tenant & Branch Isolation",
      desc: "Every API query and Data Connect operation scopes records to the authenticated business and authorized branch boundaries.",
    },
    {
      icon: ShieldCheck,
      title: "Role-Based Module Permissions",
      desc: "Granular permission matrices govern POS billing, refunds, inventory adjustments, expenses, and storefront publishing.",
    },
    {
      icon: CheckCircle2,
      title: "Immutable Audit & Stock Ledgers",
      desc: "Every stock movement, inter-branch transfer, purchase receipt, and administrative action writes an auditable ledger record.",
    },
  ];

  return (
    <section className="border-t border-border bg-surface py-24 lg:py-28">
      <div className="mx-auto w-(--content-width)">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
          <div className="space-y-4 lg:col-span-5">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-200/80 bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700">
              <ShieldCheck className="size-3.5" aria-hidden="true" />
              Security & Governance
            </span>
            <h2 className="font-display text-3xl font-bold tracking-[-0.03em] text-ink sm:text-4xl">
              Engineered for multi-tenant accountability.
            </h2>
            <p className="text-sm leading-relaxed text-ink-muted sm:text-base">
              Built on Next.js, Firebase Authentication, Firebase Data Connect, and PostgreSQL with strict tenant isolation at every layer.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:col-span-7">
            {pillars.map((p) => {
              const Icon = p.icon;
              return (
                <div key={p.title} className="rounded-2xl border border-border bg-porcelain p-5">
                  <span className="grid size-9 place-items-center rounded-xl bg-brand-50 text-primary">
                    <Icon className="size-4" aria-hidden="true" />
                  </span>
                  <h3 className="font-display mt-3.5 text-base font-bold text-ink">{p.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">{p.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

export function ForestCtaSection() {
  return (
    <section id="cta" className="py-20 lg:py-28">
      <div className="mx-auto w-(--content-width)">
        <div className="vv-grain relative overflow-hidden rounded-[28px] bg-[#0C2922] px-6 py-16 text-[#FAF9F6] shadow-prompt sm:px-14 sm:py-24">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 right-0 h-80 w-80 rounded-full bg-[#236B50]/35 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 left-10 h-72 w-72 rounded-full bg-[#CBE88B]/10 blur-3xl"
          />

          <div className="relative grid gap-8 lg:grid-cols-12 lg:items-center">
            <div className="space-y-4 lg:col-span-8">
              <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-1 text-xs font-semibold text-[#CBE88B]">
                Launch in minutes
              </span>
              <h2 className="font-display text-3xl font-bold tracking-[-0.03em] text-[#FAF9F6] sm:text-5xl sm:leading-[1.06]">
                Bring spatial clarity to every branch, bill, and shelf.
              </h2>
              <p className="max-w-xl text-base leading-relaxed text-[#A7BDAA]">
                Create your business workspace, configure your branches, and start billing with live GST and inventory synchronization.
              </p>
            </div>

            <div className="flex flex-wrap gap-3 lg:col-span-4 lg:justify-end">
              <Button href="/register" variant="lime" size="lg">
                Get Started Free
                <ArrowRight className="size-4" aria-hidden="true" />
              </Button>
              <Button
                href="/contact"
                variant="outline"
                size="lg"
                className="border-white/25 bg-white/10 text-[#FAF9F6] hover:bg-white/15 hover:text-white"
              >
                Contact Sales
              </Button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
