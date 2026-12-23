"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { signOut } from "firebase/auth";
import { getCustomerFirebaseAuth } from "@/lib/firebase/auth";
import { LogoutConfirmationDialog } from "@/components/ui/LogoutConfirmationDialog";
import { HeaderPreferences } from "@/components/ui/HeaderPreferences";
import { useTheme } from "@/components/providers/ThemeProvider";
import { useTranslation } from "@/components/providers/LanguageProvider";
import { BrandWordmark } from "@/components/ui/BrandLogo";
import StorefrontFooter from "./discovery/StorefrontFooter";
import {
  clearBranchPreference,
  isValidCoordinates,
  readBranchPreference,
  readCachedLocation,
  resolveAutoBranchSelection,
  writeBranchPreference,
  writeCachedLocation,
} from "@/lib/shop/location";
import { StorefrontLocationSelector } from "./StorefrontLocationSelector";
import { BranchSelectionDrawer } from "./BranchSelectionDrawer";
import { resolveCanonicalThemeId } from "@/lib/business-theme/config";
import { resolveStorefrontCssVars } from "@/lib/business-theme/resolve";
import { ProductComparisonBar } from "./ProductComparisonDrawer";
import {
  MAX_COMPARE_ITEMS,
  getCompareStorageKey,
  sanitizeCompareIds,
  toggleCompareProductId,
} from "@/lib/shop/compare";
import { usePublicCart } from "./PublicCartContext";
import {
  StoreContext,
  useStore,
  useStoreCart,
  Icon,
  Photo,
  Drawer,
  contains,
} from "./RetailContext";

export default function RetailShell({
  shop,
  style,
  home,
  products,
  account,
  initial,
  children,
}) {
  const router = useRouter();
  const { isDark, mounted: themeMounted } = useTheme();
  const { t, currentLanguage } = useTranslation();
  const canonicalThemeId = resolveCanonicalThemeId(shop.design?.themeId, "nexora");
  const activeColorMode = themeMounted && isDark ? "dark" : "light";
  const dynamicStoreStyle = useMemo(() => {
    const resolved = resolveStorefrontCssVars(shop.design, activeColorMode);
    return { ...style, ...resolved };
  }, [shop.design, activeColorMode, style]);
  const [query, setQuery] = useState(initial.q);
  const [view, setView] = useState(
    initial.saved
      ? "saved"
      : initial.category
        ? "category"
        : initial.q || initial.catalog
          ? "all"
          : "",
  );
  const [category, setCategory] = useState(initial.category);
  const [drawer, show] = useState("");
  const [branchDrawerOpen, setBranchDrawerOpen] = useState(false);
  const [profile, setProfile] = useState(null);
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileMsg, setProfileMsg] = useState("");

  async function openProfile() {
    show("My Profile");
    setProfileMsg("");
    if (profile) return;
    setProfileBusy(true);
    try {
      const res = await fetch(`/api/v1/public/shop/${shop.slug}/account`);
      if (res.ok) {
        const data = await res.json();
        setProfile(data.customer);
      }
    } finally {
      setProfileBusy(false);
    }
  }

  async function saveProfile(e) {
    e.preventDefault();
    setProfileBusy(true);
    setProfileMsg("");
    try {
      const res = await fetch(`/api/v1/public/shop/${shop.slug}/account`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(profile),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setProfile(data.customer);
        setProfileMsg("Profile & address saved.");
      } else {
        setProfileMsg(data.error || "Could not save profile.");
      }
    } finally {
      setProfileBusy(false);
    }
  }

  const [logoutOpen, setLogoutOpen] = useState(false);

  async function handleLogout() {
    try {
      await signOut(getCustomerFirebaseAuth()).catch(() => null);
      const res = await fetch("/api/v1/customer-auth/logout", { method: "POST" });
      if (!res.ok) {
        return { ok: false, error: "Unable to sign out right now. Please try again." };
      }
      setProfile(null);
      setSaved(new Set());
      setLogoutOpen(false);
      window.location.replace(url());
      return { ok: true };
    } catch {
      return { ok: false, error: "Network error while signing out. Please try again." };
    }
  }
  const [notice, notify] = useState("");
  const [saved, setSaved] = useState(
    () =>
      new Set(account.saved?.filter((id) => products.some((p) => p.id === id))),
  );
  const [busy, setBusy] = useState(false);
  const currency = new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: shop.currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
  const money = (value) => currency.format(value);
  const categories = shop.categories.map((c) =>
    shop.categories.some((parent) => parent.id === c.parentCategoryId)
      ? c
      : { ...c, parentName: null, parentCategoryId: null },
  );
  const canOrder =
    shop.operations.acceptingOrders &&
    (shop.payment.cod.isEnabled || shop.mock);
  const activeBranches = useMemo(
    () => (Array.isArray(shop.branches) ? shop.branches.filter((b) => b && b.isActive !== false) : []),
    [shop.branches]
  );
  const currentBranch = activeBranches.length
    ? activeBranches.find((b) => b.id === shop.activeBranch?.id) ||
      activeBranches.find((b) => b.isMainBranch) ||
      activeBranches[0]
    : null;

  const autoGeoAttemptedRef = useRef(false);
  const [autoLocating, setAutoLocating] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || !activeBranches.length) return;
    if (shop.branch) return; // Explicit URL branch takes precedence

    const { branchId: rememberedId, isManual } = readBranchPreference(shop.slug);
    if (rememberedId && !activeBranches.some((b) => b.id === rememberedId)) {
      clearBranchPreference(shop.slug);
    }

    const applyBranchIfDifferent = (targetId, manualFlag) => {
      if (!targetId) return;
      const matched = activeBranches.find((b) => b.id === targetId);
      if (!matched) return;
      writeBranchPreference(shop.slug, matched.id, { manual: manualFlag });
      if (matched.id === currentBranch?.id) return;
      const nextUrl = new URL(window.location.href);
      nextUrl.searchParams.set("branch", matched.code || matched.id);
      router.replace(nextUrl.pathname + nextUrl.search);
    };

    // Never overwrite a manually selected branch with automatic geolocation
    if (isManual && rememberedId && activeBranches.some((b) => b.id === rememberedId)) {
      applyBranchIfDifferent(rememberedId, true);
      return;
    }

    const autoEnabled = shop.specs?.location?.autoDetectNearest !== false;
    if (!autoEnabled) {
      if (rememberedId) applyBranchIfDifferent(rememberedId, false);
      return;
    }

    const cached = readCachedLocation();
    if (cached && !cached.stale) {
      const resolved = resolveAutoBranchSelection({
        activeBranches,
        rememberedBranchId: rememberedId,
        isManualSelection: false,
        userCoords: { lat: cached.lat, lng: cached.lng },
        mainBranchId: shop.mainBranchId || shop.fulfillmentBranchId || null,
      });
      if (resolved.branchId) {
        applyBranchIfDifferent(resolved.branchId, false);
      }
      return;
    }

    const geoAttemptKey = `vv-geo-attempted:${shop.slug}`;
    let sessionAttempted = false;
    try {
      sessionAttempted = window.sessionStorage.getItem(geoAttemptKey) === "1";
    } catch {
      sessionAttempted = false;
    }

    if (autoGeoAttemptedRef.current || sessionAttempted || !("geolocation" in navigator)) return;
    autoGeoAttemptedRef.current = true;
    try {
      window.sessionStorage.setItem(geoAttemptKey, "1");
    } catch {
      // ignore storage errors
    }

    const triggerAutoLocation = () => {
      setAutoLocating(true);
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setAutoLocating(false);
          const lat = pos.coords?.latitude;
          const lng = pos.coords?.longitude;
          if (!isValidCoordinates(lat, lng)) return;
          writeCachedLocation({
            lat,
            lng,
            accuracy: pos.coords?.accuracy ?? null,
            timestamp: pos.timestamp || Date.now(),
          });
          const resolved = resolveAutoBranchSelection({
            activeBranches,
            rememberedBranchId: rememberedId,
            isManualSelection: false,
            userCoords: { lat, lng },
            mainBranchId: shop.mainBranchId || shop.fulfillmentBranchId || null,
          });
          if (resolved.branchId) {
            applyBranchIfDifferent(resolved.branchId, false);
          }
        },
        () => {
          setAutoLocating(false);
          // Graceful fallback to default/main branch on GPS failure or denial
        },
        { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 }
      );
    };

    if (navigator.permissions?.query) {
      navigator.permissions
        .query({ name: "geolocation" })
        .then((perm) => {
          if (perm.state !== "denied") {
            triggerAutoLocation();
          }
        })
        .catch(() => {
          triggerAutoLocation();
        });
    } else {
      triggerAutoLocation();
    }
  }, [
    shop.slug,
    shop.branch,
    shop.mainBranchId,
    shop.fulfillmentBranchId,
    shop.specs?.location?.autoDetectNearest,
    activeBranches,
    currentBranch?.id,
    router,
  ]);

  const { items: publicCartItems } = usePublicCart();

  useEffect(() => {
    if (typeof window === "undefined" || !currentBranch?.id) return;
    const prevKey = `vv-last-branch:${shop.slug}`;
    let prevId = null;
    try {
      prevId = window.sessionStorage.getItem(prevKey);
      window.sessionStorage.setItem(prevKey, currentBranch.id);
    } catch {
      // ignore storage errors
    }
    if (!prevId || prevId === currentBranch.id || !publicCartItems?.length) return;
    const productMap = new Map(products.map((p) => [p.id, p]));
    const unavailableCount = publicCartItems.filter((item) => {
      const p = productMap.get(item.productId);
      return !p || !p.inStock || (p.availabilityMode !== "ALLOW_BACKORDER" && item.quantity > (p.availableStock ?? 0));
    }).length;
    if (unavailableCount > 0) {
      notify(
        `${unavailableCount} cart ${unavailableCount === 1 ? "item needs" : "items need"} review for ${currentBranch.name} stock.`
      );
    }
  }, [shop.slug, currentBranch?.id, currentBranch?.name, products, publicCartItems]);

  function handleConfirmBranch(branch, { isManual = true } = {}) {
    if (!branch?.id) return;
    const ownedBranch = activeBranches.find((b) => b.id === branch.id);
    if (!ownedBranch) return;
    writeBranchPreference(shop.slug, ownedBranch.id, { manual: isManual });
    if (ownedBranch.id === currentBranch?.id) {
      notify(
        isManual
          ? `Shopping from ${ownedBranch.name}`
          : `Using nearest branch: ${ownedBranch.name}`
      );
      return;
    }
    const nextUrl = new URL(window.location.href);
    nextUrl.searchParams.set("branch", ownedBranch.code || ownedBranch.id);
    notify(
      isManual
        ? `Shopping from ${ownedBranch.name}`
        : `Switched to nearest branch: ${ownedBranch.name}`
    );
    router.push(nextUrl.pathname + nextUrl.search);
    router.refresh();
  }
  function url(path = "", params = {}) {
    const args = new URLSearchParams(params);
    if (shop.branch) args.set("branch", shop.branch);
    return "/shop/" + shop.slug + path + (args.size ? "?" + args : "");
  }
  function browse(next = "", id = "", q = "") {
    show("");
    if (!home)
      return router.push(
        url(
          "",
          id
            ? { category: id }
            : next === "saved"
              ? { saved: 1 }
              : q
                ? { q }
                : next === "all" ? {catalog:1} : {},
        ),
      );
    setView(next);
    setCategory(id);
    setQuery(q);
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => notify(""), 3000);
    return () => clearTimeout(timer);
  }, [notice]);
  useEffect(() => {
    const key = "vv-wishlist-" + shop.slug;
    if (!account.signedIn) {
      try {
        const guest = JSON.parse(localStorage.getItem(key) || "[]");
        if (Array.isArray(guest) && guest.length) {
          setSaved(new Set(guest.filter((id) => products.some((p) => p.id === id))));
        }
      } catch {}
      return;
    }
    try {
      const guest = JSON.parse(localStorage.getItem(key) || "[]");
      if (Array.isArray(guest) && guest.length) {
        localStorage.removeItem(key);
        const toSync = guest.filter((id) => products.some((p) => p.id === id) && !saved.has(id));
        if (toSync.length) {
          Promise.all(
            toSync.map((productId) =>
              fetch("/api/v1/public/shop/" + shop.slug + "/engagement", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ action: "wishlist", productId, active: true }),
              }).catch(() => null),
            ),
          ).then(() => {
            setSaved((prev) => new Set([...prev, ...toSync]));
          });
        }
      }
    } catch {}
  }, [account.signedIn, shop.slug]);

  async function toggle(id) {
    if (busy) return;
    const active = !saved.has(id);
    if (!account.signedIn) {
      const next = new Set(saved);
      if (active) next.add(id);
      else next.delete(id);
      setSaved(next);
      try {
        localStorage.setItem("vv-wishlist-" + shop.slug, JSON.stringify([...next]));
      } catch {}
      notify(active ? "Saved to wishlist" : "Removed from wishlist");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch(
        "/api/v1/public/shop/" + shop.slug + "/engagement",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "wishlist", productId: id, active }),
        },
      );
      const json = await res.json();
      if (!res.ok || !json.success)
        throw Error(json.error?.message || "Unable to save item");
      const next = new Set(saved);
      if (active) next.add(id);
      else next.delete(id);
      setSaved(next);
      notify(active ? "Saved to wishlist" : "Removed from wishlist");
    } catch (err) {
      notify(err.message);
    } finally {
      setBusy(false);
    }
  }
  const [compareIds, setCompareIds] = useState([]);
  const [recentIds, setRecentIds] = useState([]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const validIds = new Set(products.map((p) => p.id));
      const rawCompare = JSON.parse(localStorage.getItem(getCompareStorageKey(shop.slug)) || "[]");
      setCompareIds(sanitizeCompareIds(rawCompare, validIds, MAX_COMPARE_ITEMS));
    } catch {
      setCompareIds([]);
    }
  }, [shop.slug, products]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const raw = JSON.parse(localStorage.getItem("vv-recent-" + shop.slug) || "[]");
      if (Array.isArray(raw)) {
        setRecentIds(raw.filter((id) => products.some((p) => p.id === id)).slice(0, 12));
      }
    } catch {}
  }, [shop.slug, products]);

  function recordRecentView(productId) {
    if (!productId) return;
    setRecentIds((prev) => {
      const next = [productId, ...prev.filter((id) => id !== productId)].slice(0, 12);
      try {
        localStorage.setItem("vv-recent-" + shop.slug, JSON.stringify(next));
      } catch {}
      return next;
    });
  }

  function toggleCompare(productId) {
    if (shop.specs?.shopping?.allowComparison === false) return;
    setCompareIds((prev) => {
      const res = toggleCompareProductId(prev, productId, MAX_COMPARE_ITEMS);
      if (res.action === "limit_reached") {
        notify(`You can compare up to ${MAX_COMPARE_ITEMS} products at a time.`);
        return prev;
      }
      try {
        localStorage.setItem(getCompareStorageKey(shop.slug), JSON.stringify(res.ids));
      } catch {}
      return res.ids;
    });
  }

  function clearCompare() {
    setCompareIds([]);
    try {
      localStorage.removeItem(getCompareStorageKey(shop.slug));
    } catch {}
  }

  const compareItems = useMemo(
    () => compareIds.map((id) => products.find((p) => p.id === id)).filter(Boolean),
    [compareIds, products]
  );

  const value = {
    shop,
    products,
    account,
    money,
    url,
    home,
    query,
    setQuery,
    view,
    category,
    browse,
    show,
    saved,
    toggle,
    busy,
    notify,
    categories,
    canOrder,
    activeBranches,
    autoLocating,
    currentBranch,
    switchBranch: handleConfirmBranch,
    branchDrawerOpen,
    setBranchDrawerOpen,
    compareIds,
    toggleCompare,
    clearCompare,
    recentIds,
    recordRecentView,
  };
  return (
    <StoreContext.Provider value={value}>
      <div
        id="store-top"
        tabIndex={-1}
        className="retail"
        dir={currentLanguage?.dir || "ltr"}
        data-theme={canonicalThemeId}
        data-color-mode={activeColorMode}
        data-header={shop.design.header.style || "standard"}
        data-sticky={shop.design.header.stickyHeader ? "true" : "false"}
        data-buttons={shop.design.components.buttonStyle}
        data-card={shop.design.productCard.cardStyle}
        style={dynamicStoreStyle}
      >
        <Header onOpenLogout={() => setLogoutOpen(true)} />
        <main>{children}</main>
        <StorefrontFooter
          shop={shop}
          base={url()}
          home={home}
          hasProducts={products.length > 0}
          hasFeatured={products.some((p) => p.isFeatured)}
          hasNewArrivals={products.some((p) => p.createdAt)}
          onSelectCategory={(catNameOrId) => {
            const matched = categories.find(
              (c) => c.id === catNameOrId || c.name === catNameOrId
            );
            browse("category", matched?.id || "");
          }}
          onFilterCollection={(col) => browse(col)}
          onBrowseAll={() => browse("all")}
        />
        {notice && (
          <div className="toast" role="status">
            {notice}
          </div>
        )}
        {drawer && (
          <Drawer title={drawer} right={drawer === "Shopping Bag"} close={() => show("")}>
            {drawer === "Shopping Bag" ? (
              <CartDrawerBody close={() => show("")} />
            ) : drawer === "My Profile" && account.signedIn ? (
              <form className="filters" onSubmit={saveProfile}>
                {profileBusy && !profile ? (
                  <p>Loading profile...</p>
                ) : (
                  <>
                    <label>
                      Full Name
                      <input
                        required
                        value={profile?.fullName || ""}
                        onChange={(e) =>
                          setProfile({ ...profile, fullName: e.target.value })
                        }
                      />
                    </label>
                    <label>
                      Email
                      <input disabled value={profile?.email || ""} />
                    </label>
                    <label>
                      Phone
                      <input
                        value={profile?.phone || ""}
                        onChange={(e) =>
                          setProfile({ ...profile, phone: e.target.value })
                        }
                      />
                    </label>
                    <label>
                      Address Line 1
                      <input
                        value={profile?.addressLine1 || ""}
                        onChange={(e) =>
                          setProfile({ ...profile, addressLine1: e.target.value })
                        }
                      />
                    </label>
                    <label>
                      Address Line 2
                      <input
                        value={profile?.addressLine2 || ""}
                        onChange={(e) =>
                          setProfile({ ...profile, addressLine2: e.target.value })
                        }
                      />
                    </label>
                    <label>
                      City
                      <input
                        value={profile?.city || ""}
                        onChange={(e) =>
                          setProfile({ ...profile, city: e.target.value })
                        }
                      />
                    </label>
                    <label>
                      State
                      <input
                        value={profile?.state || ""}
                        onChange={(e) =>
                          setProfile({ ...profile, state: e.target.value })
                        }
                      />
                    </label>
                    <label>
                      Postal Code
                      <input
                        value={profile?.postalCode || ""}
                        onChange={(e) =>
                          setProfile({ ...profile, postalCode: e.target.value })
                        }
                      />
                    </label>
                    <label>
                      Country
                      <input
                        value={profile?.country || "India"}
                        onChange={(e) =>
                          setProfile({ ...profile, country: e.target.value })
                        }
                      />
                    </label>
                    {profileMsg && <p>{profileMsg}</p>}
                    <button className="action" disabled={profileBusy}>
                      {profileBusy ? "Saving..." : "Save Profile & Address"}
                    </button>
                  </>
                )}
              </form>
            ) : drawer === "My Orders" ? (
              <>
                {!account.orders.length && <p>No online orders yet.</p>}
                {account.orders.map((o) => (
                  <article key={o.invoiceNumber} className="line">
                    <b>{o.invoiceNumber}</b>
                    <p>
                      {o.status === "CANCELLED"
                        ? "Cancelled"
                        : o.fulfillmentStatus}{" "}
                      · {money(o.totalAmount)}
                    </p>
                  </article>
                ))}
              </>
            ) : (
              <div className="drawerLinks">
                {!account.signedIn ? (
                  <>
                    <Link
                      className="action"
                      href={`/customer/login?shop=${encodeURIComponent(shop.slug)}&next=${encodeURIComponent(url())}`}
                    >
                      Login
                    </Link>
                    <Link
                      href={`/customer/register?shop=${encodeURIComponent(shop.slug)}&next=${encodeURIComponent(url())}`}
                    >
                      Sign Up
                    </Link>
                    <Link href="/customer/forgot-password">
                      Forgot password?
                    </Link>
                  </>
                ) : (
                  <>
                    <strong>{account.customerName || "Signed in"}</strong>
                    <Link href={url("/account")}>My Account Dashboard</Link>
                    <button onClick={openProfile}>My Profile &amp; Address Book</button>
                    <Link href={url("/account/orders")}>My Orders</Link>
                    <Link href="/customer/forgot-password">
                      Account Security (Reset Password)
                    </Link>
                    <button type="button" onClick={() => setLogoutOpen(true)}>Logout</button>
                  </>
                )}
                {account.unavailable && (
                  <p>Account details are temporarily unavailable.</p>
                )}
                {account.orders && (
                  <button onClick={() => show("My Orders")}>My Orders</button>
                )}
                <button onClick={() => browse("saved")}>
                  Wishlist ({saved.size})
                </button>
                <button onClick={() => browse("all")}>All products</button>
                {categories.map((c) => (
                  <button key={c.id} onClick={() => browse("category", c.id)}>
                    {c.parentName ? c.parentName + " / " : ""}
                    {c.name}
                  </button>
                ))}
                {shop.navPages.map((p) => (
                  <Link
                    key={p.id}
                    onClick={() => show("")}
                    href={url("/pages/" + p.slug)}
                  >
                    {p.title}
                  </Link>
                ))}
                <a href="#store-info" onClick={() => show("")}>
                  Store information
                </a>
                <HeaderPreferences compact />
              </div>
            )}
          </Drawer>
        )}
        <LogoutConfirmationDialog
          open={logoutOpen}
          confirmLabel="Yes, Logout"
          onCancel={() => setLogoutOpen(false)}
          onConfirm={handleLogout}
        />
        <BranchSelectionDrawer
          open={branchDrawerOpen}
          onClose={() => setBranchDrawerOpen(false)}
          branches={activeBranches}
          activeBranchId={currentBranch?.id || null}
          mainBranchId={shop.mainBranchId || shop.fulfillmentBranchId || null}
          cartItemCount={publicCartItems?.length || 0}
          onConfirmBranch={handleConfirmBranch}
        />
        {shop.specs?.shopping?.allowComparison !== false ? (
          <ProductComparisonBar
            items={compareItems}
            compareHref={url("/compare")}
            onRemove={toggleCompare}
            onClear={clearCompare}
          />
        ) : null}
      </div>
    </StoreContext.Provider>
  );
}

function Brand() {
  const { shop, url, home, browse } = useStore();
  return (
    <Link
      href={url()}
      className="identity"
      onClick={(e) => {
        if (home) {
          e.preventDefault();
          browse();
        }
      }}
    >
      {shop.logoUrl ? (
        <Photo src={shop.logoUrl} alt="" eager />
      ) : (
        <span>{shop.shopName.slice(0, 1)}</span>
      )}
      <strong>{shop.shopName}</strong>
    </Link>
  );
}

function Header({ onOpenLogout }) {
  const { t } = useTranslation();
  const {
    shop,
    products,
    query,
    setQuery,
    home,
    browse,
    account,
    show,
    saved,
    url,
    categories,
    money,
    activeBranches = [],
    autoLocating = false,
    currentBranch,
    branchDrawerOpen,
    setBranchDrawerOpen,
  } = useStore();
  const { itemCount } = usePublicCart();
  const [menu, setMenu] = useState("");
  const ref = useRef(null);
  const results = query.trim()
    ? products.filter((p) => contains(p, query)).slice(0, 5)
    : [];
  const location = shop?.activeBranch?.name || shop?.contact?.city || "";
  const branchLabel =
    !Array.isArray(activeBranches) || activeBranches.length === 0
      ? "No branches available"
      : currentBranch?.name || location || "Select branch";
  const config = shop.design.header;
  const loginHref = `/customer/login?shop=${encodeURIComponent(shop.slug)}&next=${encodeURIComponent(url())}`;
  const registerHref = `/customer/register?shop=${encodeURIComponent(shop.slug)}&next=${encodeURIComponent(url())}`;
  useEffect(() => {
    function outside(e) {
      if (!ref.current?.contains(e.target)) setMenu("");
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
    };
  }, []);
  function go(...args) {
    setMenu("");
    browse(...args);
  }
  const links = [...categories]
    .sort(
      (a, b) =>
        Number(b.isFeatured) - Number(a.isFeatured) ||
        b.publishedProductCount - a.publishedProductCount,
    )
    .slice(0, 4);
  return (
    <>
      {config.showAnnouncementBar && config.announcementText && (
        <div className="announce">{config.announcementText}</div>
      )}
      <header
        className="mast"
        ref={ref}
        onKeyDown={(e) => {
          if (e.key === "Escape") setMenu("");
        }}
      >
        <div className="wrap top">
          <button
            className="icon mobile"
            aria-label="Open menu"
            onClick={() => {
              setMenu("");
              show("Menu");
            }}
          >
            <Icon name="menu" />
          </button>
          <Brand />
          <StorefrontLocationSelector
            variant="desktop"
            branchName={branchLabel}
            city={currentBranch?.city || ""}
            open={branchDrawerOpen}
            locating={autoLocating}
            onClick={() => {
              setMenu("");
              setBranchDrawerOpen(true);
            }}
          />
          {config.showSearch && (
            <form
              className="search"
              role="search"
              onSubmit={(e) => {
                e.preventDefault();
                go("all", "", query);
              }}
            >
              <button aria-label="Search">
                <Icon name="search" />
              </button>
              <input
                type="text"
                aria-label={t("storefront.searchProducts", "Search products")}
                placeholder={t("storefront.searchPlaceholder", "Search products, brands and categories")}
                autoComplete="off"
                value={query}
                onFocus={() => setMenu("search")}
                onChange={(e) => {
                  const q = e.target.value;
                  if (home) browse(q ? "all" : "", "", q);
                  else setQuery(q);
                  setMenu("search");
                }}
              />
              {query && (
                <button
                  type="button"
                  aria-label={t("storefront.clearSearch", "Clear search")}
                  onClick={() => {
                    if (home) go();
                    else setQuery("");
                  }}
                >
                  <Icon name="close" size={17} />
                </button>
              )}
              {menu === "search" && query.trim() && (
                <div className="popover">
                  {results.map((p) => (
                    <Link
                      href={url("/product/" + p.id)}
                      key={p.id}
                      onClick={() => setMenu("")}
                    >
                      <Photo src={p.imageUrl} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold text-ink">{p.name}</span>
                        {(p.brand || p.category) ? (
                          <span className="block truncate text-[11px] text-ink-muted">
                            {[p.brand, p.category].filter(Boolean).join(" · ")}
                          </span>
                        ) : null}
                      </span>
                      <b>{money(p.sellingPrice)}</b>
                    </Link>
                  ))}
                  <button className="font-semibold text-primary">
                    {results.length
                      ? t("storefront.viewAllResults", "View all matching results →")
                      : t("storefront.noMatches", "No matches found. Try another search.")}
                  </button>
                </div>
              )}
            </form>
          )}
          <div className="tools">
            <HeaderPreferences compact />
            {!account.signedIn ? (
              <div className="vv-auth-desktop">
                <Link href={loginHref} className="vv-auth-login">
                  {t("storefront.login", "Login")}
                </Link>
                <Link href={registerHref} className="vv-auth-signup">
                  {t("storefront.signUp", "Sign Up")}
                </Link>
              </div>
            ) : (
              <div className="vv-account-wrap">
                <button
                  type="button"
                  className="vv-account-trigger"
                  aria-expanded={menu === "account"}
                  onClick={() => setMenu(menu === "account" ? "" : "account")}
                >
                  <Icon name="user" size={16} />
                  <span className="vv-account-name">
                    {account.customerName || t("storefront.myAccount", "My Account")}
                  </span>
                  <Icon name="down" size={13} />
                </button>
                {menu === "account" && (
                  <div className="vv-account-menu" role="menu">
                    <div className="vv-account-meta">
                      <strong>{account.customerName || "Customer"}</strong>
                      {account.customerEmail ? <small>{account.customerEmail}</small> : null}
                    </div>
                    <Link href={url("/account")} onClick={() => setMenu("")}>
                      {t("storefront.myAccount", "My Account")}
                    </Link>
                    <Link href={url("/account/orders")} onClick={() => setMenu("")}>
                      {t("storefront.myOrders", "My Orders")}
                    </Link>
                    <Link href={url("/account/addresses")} onClick={() => setMenu("")}>
                      {t("storefront.addresses", "Addresses")}
                    </Link>
                    <button
                      type="button"
                      className="vv-account-logout"
                      onClick={() => {
                        setMenu("");
                        onOpenLogout?.();
                      }}
                    >
                      {t("storefront.logout", "Logout")}
                    </button>
                  </div>
                )}
              </div>
            )}
            <button
              className="icon"
              aria-label={t("storefront.wishlist", "Wishlist") + ", " + saved.size}
              onClick={() => go("saved")}
            >
              <Icon name="heart" />
              {saved.size > 0 && <sup>{saved.size}</sup>}
            </button>
            <button
              type="button"
              className="icon"
              aria-label={t("storefront.shoppingBag", "Shopping Bag") + ", " + itemCount}
              onClick={() => {
                setMenu("");
                show("Shopping Bag");
              }}
            >
              <Icon name="bag" />
              <sup>{itemCount}</sup>
            </button>
          </div>
        </div>
        <StorefrontLocationSelector
          variant="mobile"
          branchName={branchLabel}
          city={currentBranch?.city || ""}
          open={branchDrawerOpen}
          locating={autoLocating}
          onClick={() => {
            setMenu("");
            setBranchDrawerOpen(true);
          }}
        />
        <nav className="wrap secondary" aria-label="Shop">
          <div className="categoryMenu">
            <button
              aria-expanded={menu === "categories"}
              onClick={() => setMenu(menu === "categories" ? "" : "categories")}
            >
              <Icon name="grid" size={16} />
              {t("storefront.allCategories", "All Categories")}
              <Icon name="down" size={14} />
            </button>
            {menu === "categories" && (
              <div className="popover">
                <button onClick={() => go("all")}>{t("storefront.allProducts", "All products")}</button>
                {categories.map((c) => (
                  <button key={c.id} onClick={() => go("category", c.id)}>
                    {c.parentName && c.parentName + " / "}
                    {c.name}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="navLinks">
            {links.map((c) => (
              <button key={c.id} onClick={() => go("category", c.id)}>
                {c.name}
              </button>
            ))}
            {shop.navPages.map((p) => (
              <Link key={p.id} href={url("/pages/" + p.slug)}>
                {p.title}
              </Link>
            ))}
            {shop.description && shop.design.homepageSections.aboutStore.enabled && <a href="#store-info">{t("storefront.aboutUs", "About Us")}</a>}
            {shop.design.footer.showContactInfo &&
              (shop.contact.phone || shop.contact.email) && (
                <a href="#store-info">{t("storefront.contact", "Contact")}</a>
              )}
          </div>
        </nav>
      </header>
    </>
  );
}

export function Trust() {
  const { shop, money } = useStore();
  const pickup = shop.shipping.pickup;
  const method = shop.shipping.methods[0];
  const features = [];
  if (shop.shipping.isShippingEnabled && method)
    features.push([
      "truck",
      method.estimatedDeliveryText || shop.deliveryConfig.estimatedDeliveryText,
      method.freeAbove > 0
        ? "Free from " + money(method.freeAbove)
        : method.charge > 0
          ? "Delivery from " +
            money(Math.min(...shop.shipping.methods.map((m) => m.charge)))
          : method.name,
    ]);
  if (pickup.isEnabled && pickup.branches.some(b => !shop.activeBranch || b.id === shop.activeBranch.id))
    features.push([
      "pin",
      "Store pickup",
      pickup.readyInText || pickup.branches[0].name,
    ]);
  if (shop.operations.acceptingOrders && shop.payment.cod.isEnabled)
    features.push([
      "bag",
      shop.payment.cod.label,
      shop.payment.cod.maxOrderAmount
        ? "Up to " + money(shop.payment.cod.maxOrderAmount)
        : "Pay on delivery",
    ]);
  return (
    shop.design.homepageSections.storeHighlights.enabled &&
    features.length > 0 && (
      <div className="trust">
        {features.map(([icon, title, text]) => (
          <div key={icon}>
            <Icon name={icon} size={24} />
            <div>
              <strong>{title}</strong>
              <p>{text}</p>
            </div>
          </div>
        ))}
      </div>
    )
  );
}

function CartDrawerBody({ close }) {
  const { url, money, products } = useStore();
  const { items, subtotal, updateQuantity, removeItem } = useStoreCart();

  if (!items.length) {
    return (
      <div className="space-y-4 py-8 text-center">
        <p className="font-medium text-ink">Your shopping bag is currently empty.</p>
        <p className="text-xs text-ink-muted">Explore curated products and add items to your bag.</p>
        <Link href={url("", { catalog: 1 })} onClick={close} className="action">
          Browse Catalog
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {items.some((i) => i.invalid) ? (
        <div
          role="alert"
          className="rounded-xl border border-warning/30 bg-warning-soft px-3.5 py-2.5 text-xs font-medium text-warning"
        >
          Some items in your bag are unavailable or exceed stock at the selected branch. Please review quantities before checkout.
        </div>
      ) : null}
      <div className="divide-y divide-border">
        {items.map((item) => {
          const product = products.find((p) => p.id === item.productId);
          return (
            <div key={`${item.productId}-${item.variant || ""}`} className="flex items-start gap-3 py-3.5">
              <div className="size-16 shrink-0 overflow-hidden rounded-xl border border-border bg-porcelain p-1">
                <Photo src={product?.imageUrl || item.imageUrl} alt={item.name} />
              </div>
              <div className="min-w-0 flex-1">
                <Link
                  href={url("/product/" + item.productId)}
                  onClick={close}
                  className="line-clamp-2 text-sm font-semibold text-ink hover:underline"
                >
                  {item.name}
                </Link>
                {item.variant ? (
                  <p className="mt-0.5 text-xs text-ink-muted">{item.variant}</p>
                ) : null}
                <div className="mt-2 flex items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-2 rounded-lg border border-border px-2 py-1 text-xs font-bold">
                    <button
                      type="button"
                      aria-label={`Decrease ${item.name}`}
                      onClick={() => updateQuantity(item.productId, item.quantity - 1)}
                      className="px-1"
                    >
                      −
                    </button>
                    <span className="tabular-nums">{item.quantity}</span>
                    <button
                      type="button"
                      aria-label={`Increase ${item.name}`}
                      onClick={() => updateQuantity(item.productId, item.quantity + 1)}
                      className="px-1"
                    >
                      +
                    </button>
                  </div>
                  <strong className="text-sm tabular-nums">
                    {money(Number(item.sellingPrice || 0) * Number(item.quantity || 0))}
                  </strong>
                </div>
                <button
                  type="button"
                  onClick={() => removeItem(item.productId)}
                  className="mt-1.5 text-[11px] font-semibold text-danger hover:underline"
                >
                  Remove
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="space-y-3 border-t border-border pt-4">
        <div className="flex items-center justify-between text-sm">
          <span className="font-medium text-ink-muted">Estimated Subtotal</span>
          <strong className="text-lg tabular-nums">{money(subtotal)}</strong>
        </div>
        <p className="text-xs text-ink-muted">
          Taxes (GST) and shipping fees are calculated accurately at cart &amp; checkout.
        </p>
        <div className="grid gap-2 sm:grid-cols-2">
          <Link href={url("/cart")} onClick={close} className="action alt">
            View Full Cart
          </Link>
          <Link href={url("/checkout")} onClick={close} className="action">
            Checkout →
          </Link>
        </div>
      </div>
    </div>
  );
}
