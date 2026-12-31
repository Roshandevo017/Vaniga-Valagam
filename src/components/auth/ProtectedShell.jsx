"use client";

import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { USER_ROLES, getNavigationForUser } from "@/lib/auth/rbac";
import styles from "./ProtectedShell.module.css";
import { Button } from "@/components/ui/Button";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { BusinessInspectionBanner } from "@/components/workspace/BusinessInspectionBanner";
import { WorkspaceSwitcher } from "@/components/workspace/WorkspaceSwitcher";
import { DashboardAnnouncementBanners } from "@/components/dashboard/DashboardAnnouncementBanners";
import { HeaderPreferences } from "@/components/ui/HeaderPreferences";
import { ErrorIndicatorLine } from "@/components/ui/ErrorIndicatorLine";
import { Skeleton, Spinner } from "@/components/ui/LoadingState";
import { ModalDialog } from "@/components/ui/ModalDialog";
import { useTranslation } from "@/components/providers/LanguageProvider";
import { useAuth } from "@/components/providers/AuthProvider";
import { useFlash } from "@/components/providers/FlashNotificationProvider";
import { DURATION, EASE } from "@/lib/motion/tokens";

const CommandPalette = dynamic(
  () => import("@/components/ui/CommandPalette").then((m) => m.CommandPalette),
  { ssr: false }
);
const LogoutConfirmationDialog = dynamic(
  () => import("@/components/ui/LogoutConfirmationDialog").then((m) => m.LogoutConfirmationDialog),
  { ssr: false }
);
import {
  Activity,
  BadgePercent,
  BarChart3,
  Bell,
  Briefcase,
  Building2,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  Command,
  CreditCard,
  FileSpreadsheet,
  AlertTriangle,
  BookOpen,
  CalendarClock,
  DatabaseBackup,
  FileBarChart2,
  Gauge,
  Globe,
  HardDrive,
  KeyRound,
  Layers,
  Lock,
  Mail,
  Map as MapIcon,
  Megaphone,
  Percent,
  RotateCcw,
  ScrollText,
  ServerCrash,
  Sliders,
  Star,
  Ticket,
  TrendingDown,
  TrendingUp,
  GitBranch,
  HeartPulse,
  LayoutDashboard,
  ListChecks,
  LogOut,
  MapPin,
  Menu,
  MessageSquare,
  Package,
  Receipt,
  Search,
  Settings,
  Shield,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Store,
  Tags,
  Truck,
  UserCheck,
  Users,
  Wallet,
  X,
} from "lucide-react";

const sidebarScrollMemory = new Map();
const ProtectedShellContext = createContext(null);

function readSavedSidebarScroll(scopeKey) {
  if (sidebarScrollMemory.has(scopeKey)) {
    return sidebarScrollMemory.get(scopeKey) || 0;
  }
  if (typeof window !== "undefined") {
    try {
      const raw = window.sessionStorage.getItem(`vv_sidebar_scroll:${scopeKey}`);
      const parsed = raw ? Number(raw) : 0;
      if (Number.isFinite(parsed) && parsed > 0) {
        sidebarScrollMemory.set(scopeKey, parsed);
        return parsed;
      }
    } catch {
      // ignore storage errors
    }
  }
  return 0;
}

function writeSavedSidebarScroll(scopeKey, top) {
  const safeTop = Math.max(0, Number(top) || 0);
  sidebarScrollMemory.set(scopeKey, safeTop);
  if (typeof window !== "undefined") {
    try {
      window.sessionStorage.setItem(`vv_sidebar_scroll:${scopeKey}`, String(safeTop));
    } catch {
      // ignore storage errors
    }
  }
}

const GROUP_TITLE_KEYS = {
  "Platform Governance": "navigation.groups.platformGovernance",
  "Platform Management": "navigation.groups.platformManagement",
  "Subscription & Finance": "navigation.groups.subscriptionFinance",
  "Platform Monitoring": "navigation.groups.platformMonitoring",
  "SaaS Configuration": "navigation.groups.saasConfiguration",
  "Support & Communication": "navigation.groups.supportCommunication",
  "Analytics & Intelligence": "navigation.groups.analyticsIntelligence",
  "Retail & Operations": "navigation.groups.retailOperations",
  "Catalog & Inventory": "navigation.groups.catalogInventory",
  "Finance & Analytics": "navigation.groups.financeAnalytics",
  Administration: "navigation.groups.administration",
  Workspace: "navigation.items.workspace",
};

const GROUP_ICON_MAP = {
  "Platform Governance": Shield,
  "Platform Management": Building2,
  "Subscription & Finance": CreditCard,
  "Platform Monitoring": Activity,
  "SaaS Configuration": Settings,
  "Support & Communication": MessageSquare,
  "Analytics & Intelligence": BarChart3,
  "Retail & Operations": ShoppingCart,
  "Online Store": Store,
  "Catalog & Inventory": Package,
  "Finance & Analytics": BarChart3,
  Administration: Building2,
  Workspace: Briefcase,
};

const HREF_LABEL_KEYS = {
  "/admin": "navigation.items.platformOverview",
  "/admin/businesses": "navigation.items.businesses",
  "/admin/verifications": "navigation.items.verifications",
  "/admin/categories": "navigation.items.businessCategories",
  "/admin/branches": "navigation.items.adminBranches",
  "/admin/tenants": "navigation.items.tenantManagement",
  "/admin/onboarding": "navigation.items.businessOnboarding",
  "/admin/health": "navigation.items.businessHealth",
  "/admin/revenue": "navigation.items.revenueAnalytics",
  "/admin/transactions": "navigation.items.paymentTransactions",
  "/admin/gateways": "navigation.items.paymentGateways",
  "/admin/refunds": "navigation.items.refundManagement",
  "/admin/taxes": "navigation.items.taxManagement",
  "/admin/financial-reports": "navigation.items.financialReports",
  "/admin/system-health": "navigation.items.systemHealth",
  "/admin/error-logs": "navigation.items.errorLogs",
  "/admin/security": "navigation.items.securityMonitoring",
  "/admin/sessions": "navigation.items.loginSessions",
  "/admin/audit-logs": "navigation.items.auditLogs",
  "/admin/backups": "navigation.items.backupRecovery",
  "/admin/api-monitoring": "navigation.items.apiMonitoring",
  "/admin/plans": "navigation.items.planBuilder",
  "/admin/features": "navigation.items.featureManagement",
  "/admin/usage-limits": "navigation.items.usageLimits",
  "/admin/settings": "navigation.items.globalSettings",
  "/admin/notification-templates": "navigation.items.notificationTemplates",
  "/admin/localization": "navigation.items.localizationManagement",
  "/admin/customers": "navigation.items.adminCustomers",
  "/admin/reviews": "navigation.items.feedbackReviews",
  "/admin/tickets": "navigation.items.ticketManagement",
  "/admin/knowledge-base": "navigation.items.knowledgeBase",
  "/admin/promotions": "navigation.items.marketingPromotions",
  "/admin/business-analytics": "navigation.items.businessAnalytics",
  "/admin/usage-analytics": "navigation.items.usageAnalytics",
  "/admin/churn-analytics": "navigation.items.churnAnalytics",
  "/admin/renewal-forecast": "navigation.items.renewalForecast",
  "/admin/geographic-analytics": "navigation.items.geographicAnalytics",
  "/admin/activity-insights": "navigation.items.activityInsights",
  "/admin/subscriptions": "navigation.items.subscriptions",
  "/admin/billing": "navigation.items.billingInvoices",
  "/admin/support": "navigation.items.supportAnnouncements",
  "/admin/users": "navigation.items.users",
  "/admin/activity": "navigation.items.systemActivity",
  "/admin/roles": "navigation.items.rolesPermissions",
  "/dashboard": "navigation.items.businessDashboard",
  "/dashboard/pos": "navigation.items.posBilling",
  "/dashboard/customers": "navigation.items.customers",
  "/dashboard/offers": "navigation.items.offersLoyalty",
  "/dashboard/products": "navigation.items.products",
  "/dashboard/inventory": "navigation.items.inventory",
  "/dashboard/suppliers": "navigation.items.suppliers",
  "/dashboard/purchases": "navigation.items.purchases",
  "/dashboard/expenses": "navigation.items.expenses",
  "/dashboard/reports": "navigation.items.reports",
  "/dashboard/business": "navigation.items.businessManagement",
  "/dashboard/branch": "navigation.items.branchManagement",
  "/dashboard/employees": "navigation.items.employees",
  "/dashboard/subscription": "navigation.items.subscription",
  "/dashboard/support": "businessSupport.title",
  "/dashboard/shop": "navigation.items.shop",
  "/dashboard/gst": "navigation.items.gst",
  "/dashboard/notifications": "navigation.items.notifications",
  "/dashboard/workspace": "navigation.items.workspace",
};

const ROUTE_HEADER_KEYS = {
  "/admin": { title: "superAdmin.overviewTitle", subtitle: "superAdmin.overviewSubtitle" },
  "/admin/businesses": { title: "superAdmin.registeredBusinessesTitle", subtitle: "superAdmin.registeredBusinessesSubtitle" },
  "/admin/verifications": { title: "superAdmin.verificationsTitle", subtitle: "superAdmin.verificationsSubtitle" },
  "/admin/categories": { title: "superAdmin.categoriesTitle", subtitle: "superAdmin.categoriesSubtitle" },
  "/admin/branches": { title: "superAdmin.branchesTitle", subtitle: "superAdmin.branchesSubtitle" },
  "/admin/tenants": { title: "superAdmin.tenantsTitle", subtitle: "superAdmin.tenantsSubtitle" },
  "/admin/onboarding": { title: "superAdmin.onboardingTitle", subtitle: "superAdmin.onboardingSubtitle" },
  "/admin/health": { title: "superAdmin.healthTitle", subtitle: "superAdmin.healthSubtitle" },
  "/admin/subscriptions": { title: "subscriptions.title", subtitle: "subscriptions.subtitle" },
  "/admin/billing": { title: "billing.title", subtitle: "billing.subtitle" },
  "/admin/support": { title: "support.title", subtitle: "support.subtitle" },
  "/dashboard": { title: "dashboard.title", subtitle: "dashboard.subtitle" },
  "/dashboard/pos": { title: "sales.title", subtitle: "sales.subtitle" },
  "/dashboard/customers": { title: "customers.title", subtitle: "customers.subtitle" },
  "/dashboard/offers": { title: "offers.title", subtitle: "offers.subtitle" },
  "/dashboard/products": { title: "products.title", subtitle: "products.subtitle" },
  "/dashboard/inventory": { title: "inventory.title", subtitle: "inventory.subtitle" },
  "/dashboard/purchases": { title: "purchases.title", subtitle: "purchases.subtitle" },
  "/dashboard/expenses": { title: "expenses.title", subtitle: "expenses.subtitle" },
  "/dashboard/reports": { title: "reports.title", subtitle: "reports.subtitle" },
  "/dashboard/business": { title: "business.title", subtitle: "business.subtitle" },
  "/dashboard/branch": { title: "branches.title", subtitle: "branches.subtitle" },
  "/dashboard/employees": { title: "employees.title", subtitle: "employees.subtitle" },
  "/dashboard/support": { title: "businessSupport.title", subtitle: "businessSupport.subtitle" },
  "/dashboard/notifications": { title: "notifications.title", subtitle: "notifications.subtitle" },
};

const GST_SUBROUTE_HEADERS = {
  "/dashboard/gst/einvoice": {
    title: "E-Invoice (IRP) Preparation",
    subtitle: "Prepare IRN/QR payloads and track authorized GSP submission status.",
  },
  "/dashboard/gst/eway-bill": {
    title: "E-Way Bill Preparation",
    subtitle: "Prepare E-Way Bill payloads for inter-state and movement-of-goods dispatches.",
  },
  "/dashboard/gst/hsn-sac": {
    title: "HSN / SAC Master",
    subtitle: "Manage HSN/SAC codes, goods/services item types, and default GST classifications.",
  },
  "/dashboard/gst/itc": {
    title: "Input Tax Credit (ITC) Ledger",
    subtitle: "Track eligible, ineligible, blocked (Sec 17(5)), and reversed purchase ITC.",
  },
  "/dashboard/gst/place-of-supply": {
    title: "Place of Supply Rules",
    subtitle: "Statutory CGST/IGST Section 10, 12, 16, and 25(4) determination rules.",
  },
  "/dashboard/gst/purchase-register": {
    title: "Purchase GST & ITC Register",
    subtitle: "Inward supply invoices and supplier GSTIN verification.",
  },
  "/dashboard/gst/reconciliation": {
    title: "GSTR-2B Reconciliation",
    subtitle: "Match purchase ITC entries against GSTR-2B supplier filings.",
  },
  "/dashboard/gst/registrations": {
    title: "GST Registrations & Branch Mapping",
    subtitle: "Review multi-state GSTINs and branch tax registration assignments.",
  },
  "/dashboard/gst/reports": {
    title: "GST Reports & CSV Exports",
    subtitle: "HSN/rate-wise, state-wise, and register reports filtered by branch, GSTIN, and period.",
  },
  "/dashboard/gst/returns": {
    title: "GSTR-1 & GSTR-3B Preparation",
    subtitle: "Prepare and validate outward and net-payable GST returns for authorized GSP filing.",
  },
  "/dashboard/gst/sales-register": {
    title: "Sales GST Register",
    subtitle: "Outward supply invoices with CGST, SGST, IGST, and Place of Supply snapshots.",
  },
  "/dashboard/gst/tax-rates": {
    title: "Effective-Dated GST Tax Rates",
    subtitle: "Configure CGST, SGST, IGST, Cess, and Reverse Charge slabs by effective dates.",
  },
};

const NAV_GROUPS = [
  {
    title: "Platform Governance",
    hrefs: [
      "/admin",
      "/admin/businesses",
      "/admin/subscriptions",
      "/admin/billing",
      "/admin/support",
      "/admin/users",
      "/admin/roles",
      "/admin/activity",
    ],
  },
  {
    title: "Platform Management",
    hrefs: [
      "/admin/verifications",
      "/admin/categories",
      "/admin/branches",
      "/admin/tenants",
      "/admin/onboarding",
      "/admin/health",
    ],
  },
  {
    title: "Subscription & Finance",
    hrefs: [
      "/admin/revenue",
      "/admin/transactions",
      "/admin/gateways",
      "/admin/merchant-payments",
      "/admin/refunds",
      "/admin/taxes",
      "/admin/financial-reports",
      "/admin/accounting",
    ],
  },
  {
    title: "Platform Monitoring",
    hrefs: [
      "/admin/system-health",
      "/admin/error-logs",
      "/admin/security",
      "/admin/sessions",
      "/admin/audit-logs",
      "/admin/backups",
      "/admin/api-monitoring",
    ],
  },
  {
    title: "SaaS Configuration",
    hrefs: [
      "/admin/plans",
      "/admin/features",
      "/admin/usage-limits",
      "/admin/settings",
      "/admin/notification-templates",
      "/admin/messaging",
      "/admin/khata",
      "/admin/pickup",
      "/admin/loyalty",
      "/admin/ai-intelligence",
      "/admin/hr",
      "/admin/b2b",
      "/admin/partners",
      "/admin/localization",
    ],
  },
  {
    title: "Support & Communication",
    hrefs: [
      "/admin/customers",
      "/admin/reviews",
      "/admin/tickets",
      "/admin/knowledge-base",
      "/admin/promotions",
    ],
  },
  {
    title: "Analytics & Intelligence",
    hrefs: [
      "/admin/business-analytics",
      "/admin/usage-analytics",
      "/admin/churn-analytics",
      "/admin/renewal-forecast",
      "/admin/geographic-analytics",
      "/admin/activity-insights",
    ],
  },
  {
    title: "Retail & Operations",
    hrefs: [
      "/dashboard",
      "/dashboard/pos",
      "/dashboard/customers",
      "/dashboard/offers",
    ],
  },
  {
    title: "Online Store",
    hrefs: ["/dashboard/shop"],
  },
  {
    title: "Catalog & Inventory",
    hrefs: [
      "/dashboard/products",
      "/dashboard/inventory",
      "/dashboard/suppliers",
      "/dashboard/purchases",
    ],
  },
  {
    title: "Finance & Analytics",
    hrefs: ["/dashboard/expenses", "/dashboard/gst", "/dashboard/reports"],
  },
  {
    title: "Administration",
    hrefs: [
      "/dashboard/business",
      "/dashboard/branch",
      "/dashboard/employees",
      "/dashboard/subscription",
      "/dashboard/support",
      "/dashboard/notifications",
      "/dashboard/workspace",
    ],
  },
];

const NAV_ICON_MAP = {
  "/admin": LayoutDashboard,
  "/dashboard": LayoutDashboard,
  "/dashboard/pos": ShoppingCart,
  "/dashboard/shop": Store,
  "/dashboard/customers": Users,
  "/admin/users": Users,
  "/dashboard/offers": BadgePercent,
  "/admin/subscriptions": CreditCard,
  "/dashboard/products": Package,
  "/dashboard/inventory": ClipboardCheck,
  "/dashboard/suppliers": Truck,
  "/dashboard/purchases": ShoppingBag,
  "/dashboard/expenses": Wallet,
  "/dashboard/gst": FileSpreadsheet,
  "/dashboard/reports": BarChart3,
  "/dashboard/business": Building2,
  "/admin/businesses": Building2,
  "/admin/verifications": ShieldCheck,
  "/admin/categories": Tags,
  "/admin/branches": GitBranch,
  "/admin/tenants": Building2,
  "/admin/onboarding": ListChecks,
  "/admin/health": HeartPulse,
  "/admin/revenue": TrendingUp,
  "/admin/transactions": Receipt,
  "/admin/gateways": CreditCard,
  "/admin/merchant-payments": Wallet,
  "/admin/accounting": FileBarChart2,
  "/admin/messaging": MessageSquare,
  "/admin/khata": BookOpen,
  "/admin/pickup": Store,
  "/admin/loyalty": Star,
  "/admin/ai-intelligence": Gauge,
  "/admin/hr": Users,
  "/admin/b2b": Truck,
  "/admin/partners": Tags,
  "/admin/refunds": RotateCcw,
  "/admin/taxes": Percent,
  "/admin/financial-reports": FileBarChart2,
  "/admin/system-health": Activity,
  "/admin/error-logs": ServerCrash,
  "/admin/security": Lock,
  "/admin/sessions": KeyRound,
  "/admin/audit-logs": ScrollText,
  "/admin/backups": DatabaseBackup,
  "/admin/api-monitoring": Gauge,
  "/admin/plans": Layers,
  "/admin/features": Sliders,
  "/admin/usage-limits": HardDrive,
  "/admin/settings": Settings,
  "/admin/notification-templates": Mail,
  "/admin/localization": Globe,
  "/admin/customers": Users,
  "/admin/reviews": Star,
  "/admin/tickets": Ticket,
  "/admin/knowledge-base": BookOpen,
  "/admin/promotions": Megaphone,
  "/admin/business-analytics": BarChart3,
  "/admin/usage-analytics": Gauge,
  "/admin/churn-analytics": TrendingDown,
  "/admin/renewal-forecast": CalendarClock,
  "/admin/geographic-analytics": MapIcon,
  "/admin/activity-insights": AlertTriangle,
  "/dashboard/branch": MapPin,
  "/dashboard/employees": UserCheck,
  "/admin/activity": Activity,
  "/admin/roles": Shield,
  "/dashboard/notifications": Bell,
  "/dashboard/subscription": Receipt,
  "/admin/billing": Receipt,
  "/admin/support": MessageSquare,
  "/dashboard/support": MessageSquare,
  "/dashboard/workspace": Briefcase,
};

function NavIcon({ href, active }) {
  const Icon = NAV_ICON_MAP[href] || LayoutDashboard;
  return (
    <Icon
      className={`size-4 shrink-0 ${active ? "text-[#CBE88B]" : "text-ink-muted"}`}
      aria-hidden="true"
    />
  );
}

function getInitials(label) {
  const words = String(label || "VV")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!words.length) return "VV";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0] || ""}${words[1][0] || ""}`.toUpperCase();
}

export function ProtectedShell(props) {
  const shellContext = useContext(ProtectedShellContext);

  if (shellContext) {
    return <NestedProtectedShell {...props} shellContext={shellContext} />;
  }

  return <ProtectedShellLayout {...props} />;
}

function NestedProtectedShell({ pageTitle, pageSubtitle, children, shellContext }) {
  const pathname = usePathname();

  useLayoutEffect(() => {
    shellContext.registerPageHeader(pathname, pageTitle, pageSubtitle);
  }, [shellContext, pathname, pageTitle, pageSubtitle]);

  return children;
}

function ProtectedShellLayout({ session: serverSession, pageTitle, pageSubtitle, children }) {
  const router = useRouter();
  const pathname = usePathname();
  const { t, translateRole } = useTranslation();
  const flash = useFlash();
  const { session: authSession, syncSession, refreshSession, clearSession } = useAuth();
  const [registeredPageHeader, setRegisteredPageHeader] = useState(null);
  const shellContext = useMemo(
    () => ({
      registerPageHeader: (route, title, subtitle) => {
        setRegisteredPageHeader({ route, title, subtitle });
      },
    }),
    []
  );
  const session = authSession || serverSession;
  const [loggingOut, setLoggingOut] = useState(false);
  const [switchingBranch, setSwitchingBranch] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [isMac, setIsMac] = useState(false);
  const [collapsedGroups, setCollapsedGroups] = useState({});
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifLoaded, setNotifLoaded] = useState(false);
  const [notifLoading, setNotifLoading] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [recentNotifs, setRecentNotifs] = useState([]);

  useEffect(() => {
    if (serverSession) {
      syncSession(serverSession);
    }
  }, [serverSession, syncSession]);

  useEffect(() => {
    setIsMac(/mac|iphone|ipad|ipod/i.test(navigator.platform || navigator.userAgent || ""));
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const notificationRequest = useRef(null);
  useLayoutEffect(() => {
    setNotifOpen(false);
    setNotifLoading(false);
    setNotifLoaded(false);
    setUnreadCount(0);
    setRecentNotifs([]);
    return () => notificationRequest.current?.abort();
  }, [session.user.id, session.business?.id, session.branchScope, session.activeBranch?.id]);

  const navItems = getNavigationForUser(
    session.user.role,
    session.user.permissions,
    session.user.modulePermissions || null
  );

  const groupedNav = useMemo(() => {
    const byHref = new Map(navItems.map((item) => [item.href, item]));
    const used = new Set();
    const groups = [];

    for (const group of NAV_GROUPS) {
      const items = group.hrefs
        .map((href) => {
          const found = byHref.get(href);
          if (found) used.add(href);
          return found;
        })
        .filter(Boolean);
      if (items.length > 0) {
        groups.push({ title: group.title, items });
      }
    }

    const remaining = navItems.filter((item) => !used.has(item.href));
    if (remaining.length > 0) {
      groups.push({ title: "Workspace", items: remaining });
    }
    return groups;
  }, [navItems]);

  const localizedPaletteGroups = useMemo(
    () =>
      groupedNav.map((group) => ({
        title: GROUP_TITLE_KEYS[group.title]
          ? t(GROUP_TITLE_KEYS[group.title], group.title)
          : group.title,
        items: group.items.map((item) => ({
          ...item,
          label: HREF_LABEL_KEYS[item.href]
            ? t(HREF_LABEL_KEYS[item.href], item.label)
            : item.label,
        })),
      })),
    [groupedNav, t]
  );

  useEffect(() => {
    setMobileNavOpen(false);
    setNotifOpen(false);
  }, [pathname]);

  const desktopNavRef = useRef(null);
  const mobileNavRef = useRef(null);
  const sidebarScopeKey =
    session.user?.role === USER_ROLES.SUPER_ADMIN && !session.business
      ? "admin"
      : "business";

  const bellRef = useRef(null);
  const bellButtonRef = useRef(null);

  useEffect(() => {
    if (!mobileNavOpen) return;
    const desktop = window.matchMedia("(min-width: 64rem)");
    const closeOnDesktop = () => {
      if (desktop.matches) setMobileNavOpen(false);
    };
    closeOnDesktop();
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, [mobileNavOpen]);

  useEffect(() => {
    if (!notifOpen) return;
    const dismissOutside = (event) => {
      if (!bellRef.current?.contains(event.target)) setNotifOpen(false);
    };
    const onKey = (event) => {
      if (event.key === "Escape") {
        setNotifOpen(false);
        bellButtonRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", dismissOutside);
    document.addEventListener("focusin", dismissOutside);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", dismissOutside);
      document.removeEventListener("focusin", dismissOutside);
      document.removeEventListener("keydown", onKey);
    };
  }, [notifOpen]);

  useLayoutEffect(() => {
    const el = desktopNavRef.current;
    if (!el) return;
    const saved = readSavedSidebarScroll(sidebarScopeKey);
    if (saved > 0) {
      el.scrollTop = saved;
      return;
    }
    const activeEl = el.querySelector('[data-nav-active="true"]');
    if (activeEl && typeof activeEl.scrollIntoView === "function") {
      activeEl.scrollIntoView({ block: "nearest" });
    }
  }, [sidebarScopeKey, pathname, groupedNav.length]);

  useLayoutEffect(() => {
    if (!mobileNavOpen) return;
    const el = mobileNavRef.current;
    if (!el) return;
    const saved = readSavedSidebarScroll(sidebarScopeKey);
    if (saved > 0) {
      el.scrollTop = saved;
    } else {
      const activeEl = el.querySelector('[data-nav-active="true"]');
      if (activeEl && typeof activeEl.scrollIntoView === "function") {
        activeEl.scrollIntoView({ block: "nearest" });
      }
    }
  }, [mobileNavOpen, sidebarScopeKey]);

  const canUseNotifications = Boolean(
    session.business?.id || session.user?.role === USER_ROLES.SUPER_ADMIN
  );

  const handleToggleNotifications = async () => {
    const nextOpen = !notifOpen;
    setNotifOpen(nextOpen);
    if (!nextOpen || notifLoaded || notifLoading || !canUseNotifications) {
      return;
    }
    const request = new AbortController();
    notificationRequest.current = request;
    setNotifLoading(true);
    try {
      const res = await fetch("/api/v1/notifications?limit=5", {
        cache: "no-store",
        signal: request.signal,
      });
      if (!res.ok) return;
      const json = await res.json();
      if (!request.signal.aborted && json?.success) {
        setUnreadCount(json.data.unreadCount ?? 0);
        setRecentNotifs(json.data.notifications || []);
        setNotifLoaded(true);
      }
    } catch {
      // Ignore transient offline errors
    } finally {
      if (!request.signal.aborted) setNotifLoading(false);
    }
  };

  const handleNotificationClick = async (n) => {
    setNotifOpen(false);
    if (!n.isRead) {
      setRecentNotifs((prev) =>
        prev.map((item) => (item.id === n.id ? { ...item, isRead: true } : item))
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
      fetch(`/api/v1/notifications/${n.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isRead: true }),
      }).catch(() => null);
    }

    const isSuperAdminInbox =
      session.user?.role === USER_ROLES.SUPER_ADMIN && !session.business?.id;
    const rawUrl = typeof n.actionUrl === "string" ? n.actionUrl : "";
    const safeTarget = isSuperAdminInbox
      ? rawUrl.startsWith("/admin/")
        ? rawUrl
        : "/admin/support"
      : rawUrl.startsWith("/dashboard/")
      ? rawUrl
      : `/dashboard/notifications/${n.id}`;

    router.push(safeTarget);
  };

  const [logoutOpen, setLogoutOpen] = useState(false);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      const [{ signOut }, { getFirebaseAuth }] = await Promise.all([
        import("firebase/auth"),
        import("@/lib/firebase/auth"),
      ]);
      await signOut(getFirebaseAuth()).catch(() => null);
      const res = await fetch("/api/v1/auth/logout", { method: "POST" });
      if (!res.ok) {
        return { ok: false, error: "Unable to sign out right now. Please try again." };
      }
      clearSession();
      setLogoutOpen(false);
      router.push("/login");
      router.refresh();
      return { ok: true };
    } catch {
      return { ok: false, error: "Network error while signing out. Please try again." };
    } finally {
      setLoggingOut(false);
    }
  };

  const handleBranchSwitch = async (branchId) => {
    const currentSelection =
      session.branchScope === "ALL" ? "ALL" : session.activeBranch?.id || "";
    if (!branchId || branchId === currentSelection || switchingBranch) return;
    setSwitchingBranch(true);
    try {
      const res = await fetch("/api/v1/auth/switch-branch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ branchId }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        flash.error(json?.error?.message || "Unable to switch branch.");
        return;
      }
      await refreshSession();
      router.refresh();
    } catch {
      flash.error("Network error while switching branch.");
    } finally {
      setSwitchingBranch(false);
    }
  };

  const routeHeader = ROUTE_HEADER_KEYS[pathname] || null;
  const gstSubHeader = GST_SUBROUTE_HEADERS[pathname] || null;
  const currentPageHeader =
    registeredPageHeader?.route === pathname ? registeredPageHeader : null;
  const navLabel = HREF_LABEL_KEYS[pathname];
  const isPos = pathname === "/dashboard/pos";
  const hasOwnHeading = pathname === "/dashboard/shop";
  const resolvedPageTitle = routeHeader
    ? t(routeHeader.title, pageTitle)
    : gstSubHeader?.title || currentPageHeader?.title || (navLabel ? t(navLabel, pageTitle) : pageTitle);
  const resolvedPageSubtitle = routeHeader
    ? t(routeHeader.subtitle, pageSubtitle)
    : gstSubHeader?.subtitle || currentPageHeader?.subtitle || (navLabel ? "" : pageSubtitle);

  const businessTitle = session.business
    ? session.business.name
    : t("navigation.workspace.superAdminConsole", "Platform Admin");
  const businessInitials = getInitials(businessTitle);
  const settingsHref =
    session.user.role === USER_ROLES.SUPER_ADMIN
      ? "/admin"
      : session.user.role === USER_ROLES.BUSINESS_OWNER ||
        session.user.role === USER_ROLES.BUSINESS_ADMIN
      ? "/dashboard/business"
      : "/dashboard/workspace";

  const isRouteActive = (href) => {
    if (pathname === href) return true;
    if (href === "/dashboard" || href === "/admin") return false;
    return pathname.startsWith(`${href}/`);
  };

  const activeGroupTitle = useMemo(() => {
    const found = groupedNav.find((g) => g.items.some((item) => isRouteActive(item.href)));
    return found?.title || groupedNav[0]?.title || "";
  }, [groupedNav, pathname]);

  const activeGroupLabel = GROUP_TITLE_KEYS[activeGroupTitle]
    ? t(GROUP_TITLE_KEYS[activeGroupTitle], activeGroupTitle)
    : activeGroupTitle;

  const homeHref =
    groupedNav[0]?.items?.[0]?.href ||
    (pathname?.startsWith("/admin") ? "/admin" : "/dashboard");

  const renderContextualSidebar = (navRef, isMobile = false) => (
    <div className={styles.sidebar}>
      <div className={styles.identity}>
        {isMobile ? (
          <div className={styles.brandRow}>
            <Link href={homeHref} className="shrink-0">
              <BrandLogo size="sm" />
            </Link>
            <button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              aria-label={t("common.closeMenu")}
              className="grid size-9 shrink-0 place-items-center rounded-lg text-ink-muted hover:bg-surface-muted lg:hidden"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>
        ) : null}

        <div className="flex items-center gap-2.5 rounded-xl border border-border bg-surface p-2.5 shadow-xs">
          {session.business?.logoUrl ? (
            <img
              src={session.business.logoUrl}
              alt=""
              width={32}
              height={32}
              decoding="async"
              className="size-8 shrink-0 rounded-lg border border-border object-cover"
            />
          ) : (
            <span
              aria-hidden="true"
              className="grid size-8 shrink-0 place-items-center rounded-lg bg-[#0C2922] font-mono text-[11px] font-bold text-[#CBE88B]"
            >
              {businessInitials}
            </span>
          )}
          <div className="min-w-0">
            <p className="font-display truncate text-xs font-bold text-ink" title={businessTitle}>
              {businessTitle}
            </p>
            <p className="mt-0.5 truncate text-[11px] font-medium text-ink-muted">
              {session.business?.businessType
                ? `${session.business.businessType} · ${translateRole(session.user.role)}`
                : translateRole(session.user.role)}
            </p>
          </div>
        </div>

        {session.authorizedBranches?.length > 1 ? (
          <div className="relative mt-2.5">
            <select
              aria-label={t("dashboard.branchFilter")}
              disabled={switchingBranch}
              value={session.branchScope === "ALL" ? "ALL" : session.activeBranch?.id || ""}
              onChange={(e) => handleBranchSwitch(e.target.value)}
              className="min-h-9 w-full cursor-pointer appearance-none rounded-control border border-border bg-surface py-1.5 pr-8 pl-2.5 text-xs font-semibold text-ink hover:border-primary disabled:opacity-60"
            >
              {session.user.role === USER_ROLES.BUSINESS_OWNER ||
              session.user.role === USER_ROLES.BUSINESS_ADMIN ? (
                <option value="ALL">{t("navigation.workspace.allBranches")}</option>
              ) : null}
              {session.authorizedBranches.map((branch) => (
                <option key={branch.id} value={branch.id}>
                  {branch.name} ({branch.code})
                </option>
              ))}
            </select>
            {switchingBranch ? (
              <Spinner size="xs" className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-primary" />
            ) : (
              <ChevronDown
                className="pointer-events-none absolute top-1/2 right-2.5 size-3.5 -translate-y-1/2 text-ink-muted"
                aria-hidden="true"
              />
            )}
          </div>
        ) : session.activeBranch ? (
          <div className="mt-2.5 flex items-center gap-2 rounded-control border border-border bg-surface px-2.5 py-1.5 text-xs font-medium text-ink">
            <span className="size-2 shrink-0 rounded-full bg-success" />
            <span className="truncate">
              {session.activeBranch.name} ({session.activeBranch.code})
            </span>
          </div>
        ) : null}
      </div>

      {/* Scrollable Grouped Navigation */}
      <nav
        ref={navRef}
        onScroll={(e) => writeSavedSidebarScroll(sidebarScopeKey, e.currentTarget.scrollTop)}
        onClickCapture={() => {
          if (navRef?.current) {
            writeSavedSidebarScroll(sidebarScopeKey, navRef.current.scrollTop);
          }
        }}
        aria-label={t("navigation.workspace.menu")}
        className="sidebar-scroll min-h-32 flex-1 space-y-4 overflow-y-auto overscroll-contain px-2.5 py-3.5"
      >
        {groupedNav.map((group, idx) => {
          const isCollapsed = Boolean(collapsedGroups[group.title]);
          const groupTitle = GROUP_TITLE_KEYS[group.title]
            ? t(GROUP_TITLE_KEYS[group.title], group.title)
            : group.title;

          return (
            <div
              key={group.title}
              className={idx > 0 ? "border-t border-border/70 pt-3" : ""}
            >
              <button
                type="button"
                aria-expanded={!isCollapsed}
                onClick={() =>
                  setCollapsedGroups((prev) => ({
                    ...prev,
                    [group.title]: !prev[group.title],
                  }))
                }
                className={styles.groupBtn}
              >
                <span className="truncate">{groupTitle}</span>
                <ChevronDown
                  className={`size-3 shrink-0 transition-transform duration-200 ${
                    isCollapsed ? "-rotate-90" : ""
                  }`}
                  aria-hidden="true"
                />
              </button>
              {!isCollapsed ? (
                <div className="space-y-0.5">
                  {group.items.map((item) => {
                    const active = isRouteActive(item.href);
                    const label = HREF_LABEL_KEYS[item.href]
                      ? t(HREF_LABEL_KEYS[item.href], item.label)
                      : item.label;
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        data-nav-active={active ? "true" : undefined}
                        aria-current={active ? "page" : undefined}
                        className={styles.item}
                        onNavigate={() => setMobileNavOpen(false)}
                      >
                        <NavIcon href={item.href} active={active} />
                        <span className="min-w-0 leading-snug break-words">{label}</span>
                      </Link>
                    );
                  })}
                </div>
              ) : null}
            </div>
          );
        })}
      </nav>

      {/* Unified Workspace Switcher */}
      <WorkspaceSwitcher session={session} onSwitched={() => setMobileNavOpen(false)} />

      {/* Bottom User Profile & Settings */}
      <div className="shrink-0 border-t border-border bg-surface p-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-50 text-xs font-bold text-primary">
              {getInitials(session.user.fullName)}
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs font-bold text-ink">
                {session.user.fullName}
              </p>
              <p className="truncate text-[11px] text-ink-muted" title={session.user.email}>
                {session.user.email}
              </p>
            </div>
          </div>

          <Link
            href={settingsHref}
            title={t("settings.title")}
            aria-label={t("settings.title")}
            className={styles.icon}
            onNavigate={() => setMobileNavOpen(false)}
          >
            <Settings className="size-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </div>
  );

  return (
    <ProtectedShellContext.Provider value={shellContext}>
      {paletteOpen ? (
        <CommandPalette
          open={paletteOpen}
          onClose={() => setPaletteOpen(false)}
          groups={localizedPaletteGroups}
        />
      ) : null}

      <div className={isPos ? styles.shell + " " + styles.billing : styles.shell}>
        <a
          href="#workspace-main"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-control focus:bg-elevated focus:p-3"
        >
          {t("navigation.workspace.skip")}
        </a>

        {/* Desktop 64px Deep Forest Rail + 224px Warm Porcelain Sidebar */}
        <aside className={styles.desktopAside}>
          <div className={styles.iconRail} aria-label="Workspace groups">
            <div className="flex flex-col items-center gap-4">
              <Link
                href={homeHref}
                title="Vaniga Valagam"
                aria-label="Vaniga Valagam Home"
                className="rounded-xl focus-visible:outline-2 focus-visible:outline-[#CBE88B]"
              >
                <BrandLogo size="sm" showText={false} />
              </Link>

              <div className="h-px w-7 bg-white/15" />

              <div className="flex flex-col items-center gap-2">
                {groupedNav.map((group) => {
                  const Icon = GROUP_ICON_MAP[group.title] || LayoutDashboard;
                  const active = group.title === activeGroupTitle;
                  const groupLabel = GROUP_TITLE_KEYS[group.title]
                    ? t(GROUP_TITLE_KEYS[group.title], group.title)
                    : group.title;
                  const firstHref = group.items[0]?.href || "/dashboard";
                  return (
                    <Link
                      key={group.title}
                      href={firstHref}
                      title={groupLabel}
                      aria-label={groupLabel}
                      className={`relative grid size-10 place-items-center rounded-xl transition-colors ${
                        active
                          ? "text-[#0C2922]"
                          : "text-[#A7BDAA] hover:bg-white/10 hover:text-[#FAF9F6]"
                      }`}
                    >
                      {active ? (
                        <motion.span
                          layoutId="vv-rail-active"
                          transition={{ duration: DURATION.sidebar, ease: EASE.standard }}
                          className="absolute inset-0 rounded-xl bg-[#CBE88B]"
                        />
                      ) : null}
                      <Icon className="relative z-10 size-4" aria-hidden="true" />
                    </Link>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col items-center gap-2">
              <button
                type="button"
                onClick={() => setPaletteOpen(true)}
                title="Quick Command (Ctrl+K)"
                aria-label="Open command palette"
                className="grid size-10 place-items-center rounded-xl text-[#A7BDAA] transition hover:bg-white/10 hover:text-[#CBE88B]"
              >
                <Search className="size-4" aria-hidden="true" />
              </button>
              <Link
                href={settingsHref}
                title={t("settings.title")}
                aria-label={t("settings.title")}
                className="grid size-10 place-items-center rounded-xl text-[#A7BDAA] transition hover:bg-white/10 hover:text-[#FAF9F6]"
              >
                <Settings className="size-4" aria-hidden="true" />
              </Link>
            </div>
          </div>

          <div className={styles.contextSidebar}>
            {renderContextualSidebar(desktopNavRef, false)}
          </div>
        </aside>

        {mobileNavOpen && (
          <ModalDialog
            label={t("navigation.workspace.menu")}
            className={styles.drawer}
            onDismiss={() => setMobileNavOpen(false)}
          >
            {renderContextualSidebar(mobileNavRef, true)}
          </ModalDialog>
        )}

        <div className={styles.body}>
          <BusinessInspectionBanner impersonation={session.impersonation} />

          <header className={styles.header}>
            <div className={styles.bar}>
              <div className="flex min-w-0 items-center gap-3">
                <button
                  type="button"
                  onClick={() => setMobileNavOpen(true)}
                  aria-label={t("common.openMenu")}
                  aria-haspopup="dialog"
                  aria-expanded={mobileNavOpen}
                  className="grid size-10 shrink-0 place-items-center rounded-control border border-border bg-surface hover:bg-surface-muted lg:hidden"
                >
                  <Menu className="size-5" aria-hidden="true" />
                </button>

                {/* Breadcrumbs & Branch Context */}
                <div className="hidden min-w-0 items-center gap-2 sm:flex">
                  <span className="truncate text-xs font-semibold text-ink-muted">
                    {activeGroupLabel || businessTitle}
                  </span>
                  <ChevronRight className="size-3.5 shrink-0 text-ink-subtle" aria-hidden="true" />
                  <span className="font-display truncate text-sm font-bold text-ink">
                    {resolvedPageTitle}
                  </span>
                  <span className="hidden rounded-full border border-border bg-surface px-2.5 py-0.5 text-[11px] font-semibold text-ink-muted md:inline-flex">
                    {switchingBranch
                      ? "Switching branch..."
                      : session.branchScope === "ALL" && session.business
                      ? t("navigation.workspace.allBranches")
                      : session.activeBranch?.name || translateRole(session.user.role)}
                  </span>
                </div>
              </div>

              <div className={styles.controls}>
                {/* Command Palette Trigger */}
                <button
                  type="button"
                  onClick={() => setPaletteOpen(true)}
                  aria-label="Search workspace"
                  className="hidden h-10 items-center gap-2.5 rounded-control border border-border bg-surface px-3 text-xs font-medium text-ink-muted transition hover:border-border-strong hover:text-ink md:inline-flex"
                >
                  <Search className="size-3.5 text-primary" aria-hidden="true" />
                  <span>Quick Jump</span>
                  <kbd className="inline-flex items-center gap-1 rounded border border-border bg-porcelain px-1.5 py-0.5 font-mono text-[10px] font-semibold leading-none text-ink-subtle">
                    {isMac ? (
                      <>
                        <Command className="size-2.5" aria-hidden="true" />
                        <span>K</span>
                      </>
                    ) : (
                      <span>Ctrl K</span>
                    )}
                  </kbd>
                </button>

                {canUseNotifications ? (
                  <div ref={bellRef}>
                    <button
                      type="button"
                      ref={bellButtonRef}
                      aria-expanded={notifOpen}
                      aria-label={t("notifications.title")}
                      title={t("notifications.title")}
                      onClick={handleToggleNotifications}
                      className={styles.icon + " relative"}
                    >
                      <Bell className="size-4" aria-hidden="true" />
                      {unreadCount > 0 ? (
                        <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-on-primary">
                          {unreadCount > 99 ? "99+" : unreadCount}
                        </span>
                      ) : null}
                    </button>

                    {notifOpen ? (
                      <div className={`${styles.bell} vv-glass-porcelain`}>
                        <div className="flex items-center justify-between border-b border-border pb-2.5">
                          <span className="font-display text-xs font-bold text-ink">
                            {t("notifications.title", "Notifications")} (
                            {t("notifications.unreadCount", { count: unreadCount })})
                          </span>
                          {session.business?.id ? (
                            <Link
                              href="/dashboard/notifications"
                              onNavigate={() => setNotifOpen(false)}
                              className="shrink-0 text-xs font-semibold text-primary hover:underline"
                            >
                              {t("notifications.viewAll", "View all")}
                            </Link>
                          ) : null}
                        </div>
                        <div className="mt-2.5 max-h-64 space-y-1.5 overflow-y-auto overscroll-contain">
                          {notifLoading ? (
                            <div className="space-y-2 py-2">
                              <Skeleton className="h-10 w-full rounded-xl" />
                              <Skeleton className="h-10 w-full rounded-xl" />
                            </div>
                          ) : recentNotifs.length === 0 ? (
                            <p className="py-5 text-center text-xs text-ink-muted">
                              {notifLoaded
                                ? t("notifications.empty")
                                : t("navigation.workspace.notificationError")}
                            </p>
                          ) : (
                            recentNotifs.map((n) => (
                              <button
                                key={n.id}
                                type="button"
                                onClick={() => handleNotificationClick(n)}
                                className={`block w-full rounded-xl p-3 text-left text-xs transition-colors hover:bg-surface-muted ${
                                  n.isRead ? "bg-surface" : "bg-brand-50/75"
                                }`}
                              >
                                <div className="font-bold text-ink">{n.title}</div>
                                <div className="mt-0.5 line-clamp-2 text-ink-muted">
                                  {n.message}
                                </div>
                              </button>
                            ))
                          )}
                        </div>
                      </div>
                    ) : null}
                  </div>
                ) : null}

                {session.user.role !== USER_ROLES.SUPER_ADMIN &&
                session.user.permissions?.includes("pos:write") ? (
                  <Button
                    href="/dashboard/pos"
                    variant="primary"
                    size="sm"
                    aria-label={t("common.posTerminal")}
                    title={t("common.posTerminal")}
                  >
                    <ShoppingCart className="size-4" aria-hidden="true" />
                    <span className="hidden xl:inline">{t("common.posTerminal")}</span>
                  </Button>
                ) : null}

                <HeaderPreferences compact />

                <button
                  type="button"
                  onClick={() => setLogoutOpen(true)}
                  disabled={loggingOut}
                  aria-busy={loggingOut}
                  aria-label={loggingOut ? t("common.signingOut") : t("common.logout")}
                  title={t("common.logout")}
                  className={styles.icon}
                >
                  <LogOut className="size-4" aria-hidden="true" />
                </button>
                {logoutOpen ? (
                  <LogoutConfirmationDialog
                    open={logoutOpen}
                    onCancel={() => setLogoutOpen(false)}
                    onConfirm={handleLogout}
                  />
                ) : null}
              </div>
            </div>
            <ErrorIndicatorLine />
          </header>

          <main id="workspace-main" tabIndex={-1} className={styles.main}>
            <div
              key={
                session.business?.id
                  ? `${session.business.id}:${session.branchScope === "ALL" ? "ALL" : session.activeBranch?.id || "NONE"}`
                  : "admin"
              }
              className={`${styles.content} vv-workspace`}
            >
              <div className={isPos ? "mb-4" : hasOwnHeading ? "sm:hidden" : "mb-6 sm:mb-7"}>
                <p className="mb-1.5 truncate text-xs font-medium text-ink-muted sm:hidden">
                  {businessTitle}
                  {session.business && session.branchScope === "ALL"
                    ? " · " + t("navigation.workspace.allBranches")
                    : session.activeBranch
                    ? " · " + session.activeBranch.name
                    : ""}
                </p>
                {!hasOwnHeading && <h1 className={styles.heading}>{resolvedPageTitle}</h1>}
                {!hasOwnHeading && resolvedPageSubtitle && (
                  <p className={isPos ? "sr-only" : "mt-1.5 max-w-3xl text-sm leading-relaxed text-ink-muted"}>
                    {resolvedPageSubtitle}
                  </p>
                )}
              </div>

              {pathname?.startsWith("/dashboard") && session?.business?.id ? (
                <DashboardAnnouncementBanners businessId={session.business.id} />
              ) : null}

              {children}
            </div>
          </main>
        </div>
      </div>
    </ProtectedShellContext.Provider>
  );
}
