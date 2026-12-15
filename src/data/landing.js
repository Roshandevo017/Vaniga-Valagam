export const NAV_LINKS = [
  { label: "Home", href: "#home" },
  { label: "Features", href: "#features" },
  { label: "Solutions", href: "#solutions" },
  { label: "How It Works", href: "#how-it-works" },
  { label: "Pricing", href: "#pricing" },
  { label: "FAQ", href: "#faq" },
];

export const HERO_METRICS = [
  { label: "Tenant Isolation", value: "100%", detail: "Business & branch scoped" },
  { label: "POS Stock Sync", value: "ACID", detail: "Zero negative inventory" },
  { label: "Multi-Branch", value: "Unified", detail: "Catalog, CRM & transfers" },
];

export const CORE_MODULES = [
  {
    id: "crm",
    title: "CRM & Sales Pipeline",
    category: "Customer Growth",
    description:
      "Manage customer profiles, VIP segmentation, loyalty points, lead stages, deals, and follow-up interactions in one unified view.",
    highlights: ["Lead-to-customer conversion", "VIP & wholesale segments", "Interaction history"],
    icon: "crm",
  },
  {
    id: "inventory",
    title: "Multi-Branch Inventory",
    category: "Stock Control",
    description:
      "Track real-time stock on hand per branch with immutable ledger entries, low-stock alerts, and atomic inter-branch transfers.",
    highlights: ["Branch-level stock ledger", "Reorder threshold alerts", "Inter-branch transfers"],
    icon: "inventory",
  },
  {
    id: "pos",
    title: "POS & 1:1 Tax Invoicing",
    category: "Retail Checkout",
    description:
      "Process fast counter, phone, or online orders with snapshot pricing, automatic tax calculation, and split/partial payment tracking.",
    highlights: ["Cash, Card, UPI & Bank", "Idempotent payments", "Instant 1:1 tax invoices"],
    icon: "pos",
  },
  {
    id: "procurement",
    title: "Suppliers & Purchase Orders",
    category: "Procurement",
    description:
      "Maintain approved vendor directories, issue purchase orders, and increment branch stock atomically upon goods receipt.",
    highlights: ["Vendor cost tracking", "PO lifecycle management", "Atomic goods receipt"],
    icon: "procurement",
  },
  {
    id: "roles",
    title: "Role & Branch Governance",
    category: "Access Control",
    description:
      "Assign granular roles across Business Owners, Store Managers, Sales Staff, Inventory Managers, and Accountants per branch.",
    highlights: ["Least-privilege RBAC", "Branch-scoped staff access", "Full action audit trail"],
    icon: "roles",
  },
  {
    id: "analytics",
    title: "Expenses & Analytics",
    category: "Financial Clarity",
    description:
      "Monitor branch revenue, inventory valuation, operational expenses, and CRM conversion metrics from a consolidated workspace.",
    highlights: ["Branch revenue comparison", "Inventory valuation", "Expense categorization"],
    icon: "analytics",
  },
];

export const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Configure Business & Branches",
    description:
      "Set up your organization, add retail branches with unique codes and timezones, and invite staff with branch-specific roles.",
  },
  {
    step: "02",
    title: "Unify Catalog, Suppliers & CRM",
    description:
      "Publish a shared product catalog across branches, replenish stock via purchase orders, and capture customer leads and deals.",
  },
  {
    step: "03",
    title: "Bill Faster & Track Every Rupee",
    description:
      "Run POS checkout with automatic stock deduction, 1:1 tax invoice generation, split payments, and real-time branch reporting.",
  },
];

export const PRICING_TIERS = [
  {
    id: "free",
    name: "Free",
    tagline: "For single-store retailers getting started.",
    monthlyPrice: 0,
    annualPrice: 0,
    ctaLabel: "Start Free",
    limits: "1 Branch · Up to 2 Users",
    features: [
      "Core Product Catalog & POS Billing",
      "Basic Customer Directory",
      "1:1 Tax Invoice Generation",
      "Daily Sales Summary",
    ],
  },
  {
    id: "basic",
    name: "Basic",
    tagline: "For growing retail businesses expanding across locations.",
    monthlyPrice: 1499,
    annualPrice: 1199,
    featured: true,
    ctaLabel: "Choose Basic",
    limits: "Up to 3 Branches · Up to 10 Users",
    features: [
      "Full CRM (Leads, Deals & Interactions)",
      "Multi-Branch Inventory & Ledger",
      "Suppliers & Purchase Orders",
      "Branch Sales & Inventory Reports",
      "Online Shop Storefront",
    ],
  },
  {
    id: "premium",
    name: "Premium",
    tagline: "For multi-branch retail & CRM enterprises at scale.",
    monthlyPrice: 3999,
    annualPrice: 3199,
    ctaLabel: "Choose Premium",
    limits: "Custom / Unlimited Branches & Users",
    features: [
      "Everything in Basic, plus:",
      "Atomic Inter-Branch Stock Transfers",
      "Low-Stock Alerts & Custom Segmentation",
      "Consolidated Multi-Branch Analytics",
      "Online Shop Storefront",
    ],
  },
  {
    id: "gold",
    name: "Gold",
    tagline: "For high-volume retail chains needing advanced controls.",
    monthlyPrice: 7499,
    annualPrice: 5999,
    ctaLabel: "Choose Gold",
    limits: "Unlimited Branches · Unlimited Users · Priority Support",
    features: [
      "Everything in Premium, plus:",
      "Dedicated Account Manager",
      "Advanced Role-Based Access Control",
      "Priority Support SLA",
      "Custom Reports & Exports",
      "Multi-Region Inventory",
    ],
  },
];

export const FOOTER_COLUMNS = [
  {
    heading: "Platform",
    links: [
      { label: "CRM & Pipeline", href: "#modules" },
      { label: "Multi-Branch Inventory", href: "#modules" },
      { label: "POS & Invoicing", href: "#modules" },
      { label: "Pricing Plans", href: "#pricing" },
    ],
  },
  {
    heading: "Architecture",
    links: [
      { label: "Multi-Tenant Isolation", href: "#workflow" },
      { label: "Branch Governance", href: "#workflow" },
      { label: "Role-Based Access", href: "#modules" },
      { label: "Audit & Integrity", href: "#workflow" },
    ],
  },
];
