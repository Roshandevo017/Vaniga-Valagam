"use client";

import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ROLE_LABELS, USER_ROLES, getNavigationForUser } from "@/lib/auth/rbac";
import { getFirebaseAuth } from "@/lib/firebase/auth";
import { signOut } from "firebase/auth";
import styles from "./ProtectedShell.module.css";
import { Button } from "@/components/ui/Button";
import { BusinessInspectionBanner } from "@/components/workspace/BusinessInspectionBanner";
import { WorkspaceSwitcher } from "@/components/workspace/WorkspaceSwitcher";
import { DashboardAnnouncementBanners } from "@/components/dashboard/DashboardAnnouncementBanners";
import { HeaderPreferences } from "@/components/ui/HeaderPreferences";
import { ErrorIndicatorLine } from "@/components/ui/ErrorIndicatorLine";
import { Skeleton } from "@/components/ui/LoadingState";
import { ModalDialog } from "@/components/ui/ModalDialog";
import { useTranslation } from "@/components/providers/LanguageProvider";
import { useAuth } from "@/components/providers/AuthProvider";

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
  "Retail & Operations": "navigation.groups.retailOperations",
  "Catalog & Inventory": "navigation.groups.catalogInventory",
  "Finance & Analytics": "navigation.groups.financeAnalytics",
  Administration: "navigation.groups.administration",
  Workspace: "navigation.items.workspace",
};

const HREF_LABEL_KEYS = {
  "/admin": "navigation.items.platformOverview",
  "/admin/businesses": "navigation.items.businesses",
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

function NavIcon({ href, active }) {
  const cls = active ? "size-4 shrink-0 text-on-primary" : "size-4 shrink-0 text-ink-muted";

  switch (href) {
    case "/admin":
    case "/dashboard":
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M3 13h8V3H3v10zm0 8h8v-6H3v6zm10 0h8V11h-8v10zm0-18v6h8V3h-8z" />
        </svg>
      );
    case "/dashboard/pos":
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-1.5 6h13M10 21a1 1 0 100-2 1 1 0 000 2zm8 0a1 1 0 100-2 1 1 0 000 2z" />
        </svg>
      );
    case "/dashboard/shop":
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M3 9l1.5-5h15L21 9M3 9v10a2 2 0 002 2h14a2 2 0 002-2V9M3 9h18M9 21v-6h6v6" />
        </svg>
      );
    case "/dashboard/customers":
    case "/admin/users":
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2m8-10a4 4 0 100-8 4 4 0 000 8zm13 10v-2a4 4 0 00-3-3.87m-4-12a4 4 0 010 7.75" />
        </svg>
      );
    case "/dashboard/offers":
    case "/admin/subscriptions":
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 2l2.4 7.4H22l-6.2 4.5 2.4 7.4L12 16.8l-6.2 4.5 2.4-7.4L2 9.4h7.6L12 2z" />
        </svg>
      );
    case "/dashboard/products":
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M21 16V8a2 2 0 00-1-1.73l-7-4a2 2 0 00-2 0l-7 4A2 2 0 003 8v8a2 2 0 001 1.73l7 4a2 2 0 002 0l7-4A2 2 0 0021 16z" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M3.27 6.96L12 12.01l8.73-5.05M12 22.08V12" />
        </svg>
      );
    case "/dashboard/inventory":
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
        </svg>
      );
    case "/dashboard/suppliers":
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M1 3h15v13H1zM16 8h4l3 3v5h-7V8zm-10.5 13a2.5 2.5 0 100-5 2.5 2.5 0 000 5zm13 0a2.5 2.5 0 100-5 2.5 2.5 0 000 5z" />
        </svg>
      );
    case "/dashboard/purchases":
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
        </svg>
      );
    case "/dashboard/expenses":
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M21 12V7H5a2 2 0 010-4h14v4M3 5v14a2 2 0 002 2h16v-5M18 12a2 2 0 100 4 2 2 0 000-4z" />
        </svg>
      );
    case "/dashboard/reports":
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M18 20V10M12 20V4M6 20v-6" />
        </svg>
      );
    case "/dashboard/business":
    case "/admin/businesses":
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M3 21h18M5 21V7l8-4v18M19 21V11l-6-4M9 9v.01M9 12v.01M9 15v.01M9 18v.01" />
        </svg>
      );
    case "/dashboard/branch":
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 21s-6-5.33-6-10a6 6 0 1112 0c0 4.67-6 10-6 10z" />
          <circle cx="12" cy="11" r="2" />
        </svg>
      );
    case "/dashboard/employees":
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M16 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2m7.5-10a4 4 0 100-8 4 4 0 000 8zm6.5 3l2 2 4-4" />
        </svg>
      );
    case "/admin/activity":
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M22 12h-4l-3 9L9 3l-3 9H2" />
        </svg>
      );
    case "/admin/roles":
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
        </svg>
      );
    case "/dashboard/notifications":
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M18 8A6 6 0 006 8c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 01-3.46 0" />
        </svg>
      );
    case "/dashboard/subscription":
    case "/dashboard/gst":
    case "/admin/billing":
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9}>
          <rect x="2" y="5" width="20" height="14" rx="2" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M2 10h20" />
        </svg>
      );
    case "/admin/support":
    case "/dashboard/support":
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z" />
        </svg>
      );
    default:
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h10" />
        </svg>
      );
  }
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

  // An in-flight bell request belongs only to the scope that opened it.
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

  // Close mobile drawer on route change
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

  // Fetch notifications only when the user explicitly clicks the bell icon, and cache in state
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

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await signOut(getFirebaseAuth()).catch(() => null);
      await fetch("/api/v1/auth/logout", { method: "POST" });
      clearSession();
      router.push("/login");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  };

  const handleBranchSwitch = async (branchId) => {
    const currentSelection =
      session.branchScope === "ALL" ? "ALL" : session.activeBranch?.id || "";
    if (!branchId || branchId === currentSelection) return;
    setSwitchingBranch(true);
    try {
      const res = await fetch("/api/v1/auth/switch-branch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ branchId }),
      });
      if (res.ok) {
        await refreshSession();
        router.refresh();
      }
    } finally {
      setSwitchingBranch(false);
    }
  };

  const routeHeader = ROUTE_HEADER_KEYS[pathname] || null;
  const currentPageHeader =
    registeredPageHeader?.route === pathname ? registeredPageHeader : null;
  const navLabel = HREF_LABEL_KEYS[pathname];
  const isPos = pathname === "/dashboard/pos";
  const hasOwnHeading = pathname === "/dashboard/shop";
  const resolvedPageTitle = routeHeader
    ? t(routeHeader.title, pageTitle)
    : currentPageHeader?.title || (navLabel ? t(navLabel, pageTitle) : pageTitle);
  const resolvedPageSubtitle = routeHeader
    ? t(routeHeader.subtitle, pageSubtitle)
    : currentPageHeader?.subtitle || (navLabel ? "" : pageSubtitle);

  const businessTitle = session.business ? session.business.name : t("navigation.workspace.superAdminConsole", "Platform Admin");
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

  const renderSidebar = (navRef) => (
    <div className={styles.sidebar}>
      <div className={styles.identity}>
        <div className="flex items-center justify-between gap-2">
          <div className={styles.brand}>{t("common.appName")}</div>
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            aria-label={t("common.closeMenu")}
            className="grid size-11 shrink-0 place-items-center rounded-control text-ink-muted hover:bg-surface-subtle lg:hidden"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="flex items-center gap-3">
          <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-control bg-ink font-mono text-sm text-surface">
            {businessInitials}
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold" title={businessTitle}>{businessTitle}</p>
            <p className="mt-0.5 text-xs text-ink-muted">{translateRole(session.user.role)}</p>
          </div>
        </div>
        {session.authorizedBranches?.length > 1 ? (
          <div className="relative mt-3">
            <select
              aria-label={t("dashboard.branchFilter")}
              disabled={switchingBranch}
              value={session.branchScope === "ALL" ? "ALL" : session.activeBranch?.id || ""}
              onChange={(e) => handleBranchSwitch(e.target.value)}
              className="min-h-11 w-full cursor-pointer appearance-none rounded-control border border-control-border bg-surface py-2 pr-8 pl-3 text-sm text-ink hover:border-accent"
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
            <svg
              className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-ink-subtle"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 9l6 6 6-6" />
            </svg>
          </div>
        ) : session.activeBranch ? (
          <div className="mt-3 flex items-center gap-2 rounded-control bg-surface-muted px-3 py-2 text-sm text-ink">
            <span className="h-2 w-2 shrink-0 rounded-full bg-accent" />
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
        className="sidebar-scroll min-h-32 flex-1 space-y-5 overflow-y-auto overscroll-contain px-3 py-5"
      >
        {groupedNav.map((group, idx) => (
          <div
            key={group.title}
            className={idx > 0 ? "border-t border-border/60 pt-4" : ""}
          >
            <p className={styles.group}>
              {GROUP_TITLE_KEYS[group.title] ? t(GROUP_TITLE_KEYS[group.title], group.title) : group.title}
            </p>
            <div className="space-y-1">
              {group.items.map((item) => {
                const active = isRouteActive(item.href);
                const label = HREF_LABEL_KEYS[item.href] ? t(HREF_LABEL_KEYS[item.href], item.label) : item.label;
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
          </div>
        ))}
      </nav>

      {/* Unified Workspace Switcher */}
      <WorkspaceSwitcher session={session} onSwitched={() => setMobileNavOpen(false)} />

      {/* Bottom Business Profile & Settings Section */}
      <div className="shrink-0 border-t border-border bg-surface p-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface-subtle text-xs font-bold text-ink">
              {getInitials(session.user.fullName)}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-ink">
                {session.user.fullName}
              </p>
              <p className="truncate text-xs text-ink-muted" title={session.user.email}>
                {session.user.email}
              </p>
            </div>
          </div>

          <Link
            href={settingsHref}
            title={t("settings.title")}
            aria-label={t("settings.title")}
            className={styles.icon} onNavigate={() => setMobileNavOpen(false)}
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9}>
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"
              />
              <circle cx="12" cy="12" r="3" />
            </svg>
          </Link>
        </div>
      </div>
    </div>
  );

  return (
    <ProtectedShellContext.Provider value={shellContext}>
      <div className={isPos ? styles.shell + " " + styles.billing : styles.shell}>
        <a href="#workspace-main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-control focus:bg-elevated focus:p-3">
          {t("navigation.workspace.skip")}
        </a>
        <aside className={styles.rail}>
          {renderSidebar(desktopNavRef)}
        </aside>
        {mobileNavOpen && (
          <ModalDialog label={t("navigation.workspace.menu")} className={styles.drawer} onDismiss={() => setMobileNavOpen(false)}>
            {renderSidebar(mobileNavRef)}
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
                  className="grid size-11 shrink-0 place-items-center rounded-control border border-border-strong bg-surface hover:bg-surface-subtle lg:hidden"
                >
                  <svg aria-hidden="true" className="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" d="M4 6h16M4 12h16M4 18h16" />
                  </svg>
                </button>
                <div className="hidden min-w-0 sm:block">
                  <p className="truncate text-sm font-medium" title={businessTitle}>{businessTitle}</p>
                  <p className="truncate text-xs text-ink-muted">
                    {session.branchScope === "ALL" && session.business
                      ? t("navigation.workspace.allBranches")
                      : session.activeBranch?.name || translateRole(session.user.role)}
                  </p>
                </div>
              </div>

              <div className={styles.controls}>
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
                      <svg
                        className="h-4.5 w-4.5"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={1.9}
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M18 8A6 6 0 006 8c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 01-3.46 0"
                        />
                      </svg>
                      {unreadCount > 0 ? (
                        <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-on-primary">
                          {unreadCount > 99 ? "99+" : unreadCount}
                        </span>
                      ) : null}
                    </button>

                    {notifOpen ? (
                      <div className={styles.bell}>
                        <div className="flex items-center justify-between border-b border-border pb-2">
                          <span className="text-xs font-bold text-ink">
                            {t("notifications.title", "Notifications")} ({t("notifications.unreadCount", { count: unreadCount })})
                          </span>
                          {session.business?.id ? (
                            <Link
                              href="/dashboard/notifications" onNavigate={() => setNotifOpen(false)}
                              className="shrink-0 p-2 text-sm text-accent hover:underline"
                            >
                              {t("notifications.viewAll", "View all")}
                            </Link>
                          ) : null}
                        </div>
                        <div className="mt-2 max-h-64 space-y-1.5 overflow-y-auto overscroll-contain">
                          {notifLoading ? (
                            <div className="space-y-2 py-2">
                              <Skeleton className="h-10 w-full rounded-xl" />
                              <Skeleton className="h-10 w-full rounded-xl" />
                            </div>
                          ) : recentNotifs.length === 0 ? (
                            <p className="py-4 text-center text-xs text-ink-subtle">
                              {notifLoaded ? t("notifications.empty") : t("navigation.workspace.notificationError")}
                            </p>
                          ) : (
                            recentNotifs.map((n) => (
                              <button
                                key={n.id}
                                type="button"
                                onClick={() => handleNotificationClick(n)}
                                className={`block min-h-11 w-full rounded-control p-3 text-left text-sm transition-colors hover:bg-surface-subtle ${
                                  n.isRead ? "bg-elevated" : "bg-brand-50"
                                }`}
                              >
                                <div className="font-semibold text-ink">{n.title}</div>
                                <div className="mt-0.5 line-clamp-2 text-xs text-ink-muted">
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
                  <Button href="/dashboard/pos" variant="primary" size="sm" aria-label={t("common.posTerminal")} title={t("common.posTerminal")}>
                    <NavIcon href="/dashboard/pos" active />
                    <span className="hidden xl:inline">{t("common.posTerminal")}</span>
                  </Button>
                ) : null}
                <HeaderPreferences compact />
                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={loggingOut}
                  aria-busy={loggingOut}
                  aria-label={loggingOut ? t("common.signingOut") : t("common.logout")}
                  title={t("common.logout")}
                  className={styles.icon}
                >
                  <svg className="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M10 4H5v16h5m4-13 5 5-5 5m-5-5h10" />
                  </svg>
                </button>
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
              <div className={isPos ? "mb-4" : hasOwnHeading ? "sm:hidden" : "mb-6 sm:mb-8"}>
                <p className="mb-2 truncate text-sm text-ink-muted sm:hidden">
                  {businessTitle}
                  {session.business && session.branchScope === "ALL"
                    ? " / " + t("navigation.workspace.allBranches")
                    : session.activeBranch ? " / " + session.activeBranch.name : ""}
                </p>
                {!hasOwnHeading && <h1 className={styles.heading}>{resolvedPageTitle}</h1>}
                {!hasOwnHeading && resolvedPageSubtitle && (
                  <p className={isPos ? "sr-only" : "mt-2 max-w-3xl text-sm leading-relaxed text-ink-muted sm:text-base"}>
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
