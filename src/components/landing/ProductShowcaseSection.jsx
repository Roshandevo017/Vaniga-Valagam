"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Badge } from "@/components/ui/Badge";
import { Container } from "@/components/ui/Container";
import { ScrollReveal } from "@/components/ui/ScrollReveal";
import { SectionHeading } from "@/components/ui/SectionHeading";

const SHOWCASE_SCREENS = [
  {
    id: "dashboard",
    label: "Business Dashboard",
    urlPath: "/dashboard",
    badge: "Executive Overview",
    badgeTone: "brand",
    headline: "Monitor every branch from one unified command center",
    value:
      "Track daily POS activity, stock alerts, open purchase orders, and CRM pipeline health across branches without switching spreadsheets.",
  },
  {
    id: "pos",
    label: "POS Checkout",
    urlPath: "/pos",
    badge: "Retail Billing",
    badgeTone: "aqua",
    headline: "Fast, error-free counter billing with automatic stock sync",
    value:
      "Add items by SKU or barcode, apply line discounts and taxes, generate 1:1 tax invoices, and record Cash, Card, UPI, or split payments.",
  },
  {
    id: "inventory",
    label: "Inventory Control",
    urlPath: "/inventory",
    badge: "Branch Stock",
    badgeTone: "warning",
    headline: "Prevent stockouts and overselling with real-time branch ledgers",
    value:
      "View stock on hand per branch, receive low-stock alerts at reorder thresholds, and execute atomic inter-branch stock transfers.",
  },
  {
    id: "customers",
    label: "Customer CRM",
    urlPath: "/customers",
    badge: "CRM & Loyalty",
    badgeTone: "coral",
    headline: "Turn walk-in buyers into repeat, segmented customers",
    value:
      "Maintain unified customer profiles, VIP and wholesale segments, loyalty point balances, and follow-up interaction histories.",
  },
  {
    id: "reports",
    label: "Reports & Analytics",
    urlPath: "/reports",
    badge: "Financial Clarity",
    badgeTone: "success",
    headline: "Make confident decisions with branch and margin reporting",
    value:
      "Compare branch sales summaries, audit inventory valuation, and review CRM deal conversion rates filtered by date range.",
  },
];

function DashboardMockup() {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-brand-200 bg-brand-50/60 p-4">
          <p className="text-[11px] font-semibold text-brand-700 uppercase">
            Sample Branch Revenue
          </p>
          <p className="mt-1.5 font-mono text-xl font-extrabold text-ink">₹XX,XXX</p>
          <p className="mt-1 text-xs text-ink-muted">POS &amp; Online Channels</p>
        </div>
        <div className="rounded-2xl border border-amber-200 bg-warning-50/70 p-4">
          <p className="text-[11px] font-semibold text-warning-600 uppercase">
            Low-Stock Alerts
          </p>
          <p className="mt-1.5 font-mono text-xl font-extrabold text-ink">Reorder Queue</p>
          <p className="mt-1 text-xs text-ink-muted">Threshold Monitored</p>
        </div>
        <div className="rounded-2xl border border-aqua-100 bg-aqua-50/70 p-4">
          <p className="text-[11px] font-semibold text-aqua-600 uppercase">
            Active Branches
          </p>
          <p className="mt-1.5 font-mono text-xl font-extrabold text-ink">Branch 01 / 02</p>
          <p className="mt-1 text-xs text-ink-muted">Isolated Ledgers</p>
        </div>
      </div>

      <div className="rounded-2xl border border-border bg-surface p-4">
        <div className="flex items-center justify-between border-b border-border pb-2.5 text-xs font-semibold text-ink-subtle uppercase">
          <span>Operational Feed (Sample Preview)</span>
          <span>Module</span>
        </div>
        <ul className="mt-3 space-y-2.5 text-sm">
          <li className="flex items-center justify-between gap-2">
            <span className="text-ink">Order &amp; 1:1 Tax Invoice Generated</span>
            <Badge tone="success">POS</Badge>
          </li>
          <li className="flex items-center justify-between gap-2">
            <span className="text-ink">Purchase Order Goods Receipt Verified</span>
            <Badge tone="aqua">Inventory</Badge>
          </li>
          <li className="flex items-center justify-between gap-2">
            <span className="text-ink">Lead Qualified &amp; Assigned to Associate</span>
            <Badge tone="coral">CRM</Badge>
          </li>
        </ul>
      </div>
    </div>
  );
}

function PosMockup() {
  return (
    <div className="grid gap-4 md:grid-cols-12">
      <div className="space-y-3 md:col-span-7">
        <div className="flex items-center justify-between rounded-xl border border-border bg-surface-muted px-3.5 py-2.5 text-xs text-ink-subtle">
          <span>Search SKU, barcode, or product name...</span>
          <span className="rounded bg-surface px-1.5 py-0.5 font-mono font-semibold text-ink border border-border">
            F2
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          {[
            { name: "Sample Product A", sku: "SKU-101", status: "In Stock", tone: "text-success-600" },
            { name: "Sample Product B", sku: "SKU-102", status: "In Stock", tone: "text-success-600" },
            { name: "Sample Product C", sku: "SKU-103", status: "Low Stock", tone: "text-warning-600" },
            { name: "Sample Product D", sku: "SKU-104", status: "In Stock", tone: "text-success-600" },
          ].map((item) => (
            <div
              key={item.sku}
              className="rounded-2xl border border-border bg-surface-muted p-3"
            >
              <p className="font-mono text-[11px] text-ink-subtle">{item.sku}</p>
              <p className="mt-0.5 text-xs font-bold text-ink">{item.name}</p>
              <p className={`mt-1 text-[11px] font-semibold ${item.tone}`}>
                {item.status}
              </p>
            </div>
          ))}
        </div>
      </div>

      <div className="flex flex-col justify-between rounded-2xl border border-brand-200 bg-brand-50/50 p-4 md:col-span-5">
        <div>
          <p className="text-xs font-bold text-brand-700 uppercase">Active Cart</p>
          <div className="mt-3 space-y-2 border-b border-brand-200/70 pb-3 text-xs">
            <div className="flex justify-between text-ink-muted">
              <span>Sample Product A &times; 2</span>
              <span className="font-mono font-semibold text-ink">₹X,XXX</span>
            </div>
            <div className="flex justify-between text-ink-muted">
              <span>Tax (Snapshot Rate)</span>
              <span className="font-mono font-semibold text-ink">₹XXX</span>
            </div>
          </div>
          <div className="mt-3 flex justify-between text-sm font-bold text-ink">
            <span>Grand Total</span>
            <span className="font-mono">₹X,XXX</span>
          </div>
        </div>

        <div className="mt-4 space-y-2">
          <div className="grid grid-cols-3 gap-1.5 text-center text-[11px] font-semibold">
            <span className="rounded-full border border-brand-600 bg-brand-600 py-1.5 text-white">
              UPI
            </span>
            <span className="rounded-full border border-border bg-surface py-1.5 text-ink-muted">
              Cash
            </span>
            <span className="rounded-full border border-border bg-surface py-1.5 text-ink-muted">
              Card
            </span>
          </div>
          <div className="bg-canva-gradient rounded-full py-2 text-center text-xs font-semibold text-white">
            Complete Sale &amp; Issue Invoice
          </div>
        </div>
      </div>
    </div>
  );
}

function InventoryMockup() {
  return (
    <div className="overflow-x-auto rounded-2xl border border-border">
      <table className="w-full text-left text-xs">
        <thead className="border-b border-border bg-surface-muted text-ink-subtle uppercase">
          <tr>
            <th className="px-4 py-3 font-semibold">SKU</th>
            <th className="px-4 py-3 font-semibold">Product</th>
            <th className="px-4 py-3 font-semibold">Branch</th>
            <th className="px-4 py-3 font-semibold">Status</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border bg-surface">
          {[
            { sku: "SKU-101", name: "Sample Apparel Item", branch: "Branch 01", status: "In Stock", tone: "success" },
            { sku: "SKU-102", name: "Sample Electronics Item", branch: "Branch 01", status: "Low Stock", tone: "warning" },
            { sku: "SKU-103", name: "Sample Grocery Item", branch: "Branch 02", status: "Transfer Synced", tone: "aqua" },
            { sku: "SKU-104", name: "Sample Accessory Item", branch: "Branch 02", status: "In Stock", tone: "success" },
          ].map((row) => (
            <tr key={row.sku}>
              <td className="px-4 py-3 font-mono font-semibold text-ink">{row.sku}</td>
              <td className="px-4 py-3 text-ink-muted">{row.name}</td>
              <td className="px-4 py-3 text-ink-muted">{row.branch}</td>
              <td className="px-4 py-3">
                <Badge tone={row.tone}>{row.status}</Badge>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function CustomersMockup() {
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-surface-muted px-4 py-2.5 text-xs">
        <span className="font-bold text-ink">CRM Directory &amp; Pipeline</span>
        <div className="flex gap-1.5">
          <Badge tone="coral">VIP</Badge>
          <Badge tone="brand">Wholesale</Badge>
          <Badge tone="neutral">Retail</Badge>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {[
          { name: "Sample Customer A", segment: "VIP Segment", tone: "coral", stage: "Repeat Buyer", note: "Loyalty points tracked" },
          { name: "Sample Customer B", segment: "Wholesale Segment", tone: "brand", stage: "Qualified Deal", note: "Follow-up logged" },
        ].map((cust) => (
          <div
            key={cust.name}
            className="rounded-2xl border border-border bg-surface-muted p-4"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-bold text-ink">{cust.name}</p>
              <Badge tone={cust.tone}>{cust.segment}</Badge>
            </div>
            <p className="mt-2 text-xs text-ink-muted">Pipeline Stage: {cust.stage}</p>
            <p className="mt-1 text-xs text-ink-subtle">{cust.note}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function ReportsMockup() {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="rounded-2xl border border-border bg-surface-muted p-4">
        <p className="text-xs font-semibold text-ink-subtle uppercase">
          Branch Sales Comparison (Sample)
        </p>
        <div className="mt-3 space-y-3">
          <div>
            <div className="flex justify-between text-xs font-semibold text-ink">
              <span>Branch 01</span>
              <span>Primary Share</span>
            </div>
            <div className="mt-1.5 h-2.5 w-full rounded-full bg-border">
              <div className="bg-canva-gradient h-2.5 w-3/4 rounded-full" />
            </div>
          </div>
          <div>
            <div className="flex justify-between text-xs font-semibold text-ink">
              <span>Branch 02</span>
              <span>Growing Share</span>
            </div>
            <div className="mt-1.5 h-2.5 w-full rounded-full bg-border">
              <div className="h-2.5 w-1/2 rounded-full bg-aqua-500" />
            </div>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-border bg-surface-muted p-4">
        <p className="text-xs font-semibold text-ink-subtle uppercase">
          Available Report Views
        </p>
        <ul className="mt-3 space-y-2 text-xs text-ink-muted">
          <li className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-brand-600" />
            Sales Summary by Date Range &amp; Branch
          </li>
          <li className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-aqua-500" />
            Inventory Valuation &amp; Low-Stock Report
          </li>
          <li className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-coral-500" />
            CRM Lead Conversion &amp; Deal Pipeline
          </li>
        </ul>
      </div>
    </div>
  );
}

export function ProductShowcaseSection() {
  const [activeId, setActiveId] = useState("dashboard");
  const activeScreen =
    SHOWCASE_SCREENS.find((s) => s.id === activeId) ?? SHOWCASE_SCREENS[0];

  return (
    <section
      id="solutions"
      aria-labelledby="showcase-heading"
      className="scroll-mt-16 border-t border-border bg-gradient-to-b from-brand-50/40 via-surface-muted to-surface-muted py-16 sm:py-20 lg:py-24"
    >
      <Container>
        <SectionHeading
          headingId="showcase-heading"
          eyebrow="Product Showcase"
          eyebrowTone="aqua"
          title="Designed for clarity across every retail screen"
          description="Explore how Vaniga Valagam brings together executive dashboards, fast POS checkout, branch inventory, customer CRM, and reporting."
        />

        {/* Animated Pill Tabs */}
        <div
          role="tablist"
          aria-label="Product interface screens"
          className="mt-10 flex flex-wrap justify-center gap-2"
        >
          {SHOWCASE_SCREENS.map((screen) => {
            const isSelected = screen.id === activeId;
            return (
              <button
                key={screen.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                aria-controls={`panel-${screen.id}`}
                onClick={() => setActiveId(screen.id)}
                className={`relative cursor-pointer rounded-full px-4 py-2 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 sm:text-sm ${
                  isSelected
                    ? "text-white"
                    : "border border-border bg-surface text-ink-muted hover:border-brand-200 hover:text-ink"
                }`}
              >
                {isSelected ? (
                  <motion.span
                    layoutId="showcase-pill"
                    transition={{ type: "spring", stiffness: 380, damping: 32 }}
                    className="bg-canva-gradient absolute inset-0 rounded-full shadow-sm"
                  />
                ) : null}
                <span className="relative z-10">{screen.label}</span>
              </button>
            );
          })}
        </div>

        <ScrollReveal>
          <div className="mt-8 grid items-start gap-8 lg:grid-cols-12">
            {/* Browser Mockup */}
            <div
              id={`panel-${activeScreen.id}`}
              role="tabpanel"
              className="overflow-hidden rounded-[var(--radius-xl)] border border-border bg-surface shadow-[var(--shadow-elevated)] lg:col-span-8"
            >
              <div className="flex items-center justify-between gap-3 border-b border-border bg-surface-subtle px-4 py-3">
                <div className="flex items-center gap-1.5" aria-hidden="true">
                  <span className="h-2.5 w-2.5 rounded-full bg-coral-500/70" />
                  <span className="h-2.5 w-2.5 rounded-full bg-warning-600/70" />
                  <span className="h-2.5 w-2.5 rounded-full bg-success-600/70" />
                </div>

                <div className="flex-1 truncate rounded-full border border-border bg-surface px-3.5 py-1 text-center font-mono text-[11px] text-ink-subtle">
                  app.vanigavalagam.example{activeScreen.urlPath}
                </div>

                <span className="hidden text-[11px] font-semibold text-ink-subtle sm:block">
                  Sample UI Mockup
                </span>
              </div>

              <div className="p-5 sm:p-6">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeId}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                  >
                    {activeId === "dashboard" ? <DashboardMockup /> : null}
                    {activeId === "pos" ? <PosMockup /> : null}
                    {activeId === "inventory" ? <InventoryMockup /> : null}
                    {activeId === "customers" ? <CustomersMockup /> : null}
                    {activeId === "reports" ? <ReportsMockup /> : null}
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>

            {/* Screen Value Card */}
            <AnimatePresence mode="wait">
              <motion.div
                key={`desc-${activeScreen.id}`}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                className="rounded-[var(--radius-xl)] border border-border bg-surface p-6 shadow-[var(--shadow-card)] lg:col-span-4 lg:p-7"
              >
                <Badge tone={activeScreen.badgeTone}>{activeScreen.badge}</Badge>
                <h3 className="mt-4 text-xl font-extrabold tracking-tight text-ink">
                  {activeScreen.headline}
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-ink-muted sm:text-base">
                  {activeScreen.value}
                </p>

                <div className="mt-6 rounded-2xl bg-surface-muted p-3.5 text-xs text-ink-subtle">
                  Note: Interface previews display illustrative frontend mockup
                  data only. Live metrics appear once your business workspace is
                  connected.
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </ScrollReveal>
      </Container>
    </section>
  );
}
