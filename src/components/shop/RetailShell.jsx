"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { signOut } from "firebase/auth";
import { getCustomerFirebaseAuth } from "@/lib/firebase/auth";
import { LogoutConfirmationDialog } from "@/components/ui/LogoutConfirmationDialog";
import { HeaderPreferences } from "@/components/ui/HeaderPreferences";
import { BrandWordmark } from "@/components/ui/BrandLogo";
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
import {
  ProductComparisonBar,
  ProductComparisonDrawer,
} from "./ProductComparisonDrawer";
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
      window.location.assign(url());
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
    () => (Array.isArray(shop.branches) ? shop.branches : []),
    [shop.branches]
  );
  const currentBranch =
    activeBranches.find((b) => b.id === shop.activeBranch?.id) ||
    shop.activeBranch ||
    activeBranches.find((b) => b.isMainBranch) ||
    activeBranches[0] ||
    null;

  const autoGeoAttemptedRef = useRef(false);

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
      if (!matched || matched.id === currentBranch?.id) return;
      writeBranchPreference(shop.slug, matched.id, { manual: manualFlag });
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

    if (autoGeoAttemptedRef.current || !("geolocation" in navigator)) return;
    autoGeoAttemptedRef.current = true;

    const triggerAutoLocation = () => {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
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
  const prevBranchIdRef = useRef(currentBranch?.id || null);

  useEffect(() => {
    if (!currentBranch?.id || prevBranchIdRef.current === currentBranch.id) return;
    prevBranchIdRef.current = currentBranch.id;
    if (!publicCartItems?.length) return;
    const productMap = new Map(products.map((p) => [p.id, p]));
    const unavailableCount = publicCartItems.filter((item) => {
      const p = productMap.get(item.productId);
      return !p || !p.inStock || item.quantity > (p.availableStock ?? item.quantity);
    }).length;
    if (unavailableCount > 0) {
      notify(
        `${unavailableCount} cart ${unavailableCount === 1 ? "item needs" : "items need"} review for ${currentBranch.name} stock.`
      );
    }
  }, [currentBranch?.id, currentBranch?.name, products, publicCartItems]);

  function handleConfirmBranch(branch) {
    if (!branch?.id) return;
    const ownedBranch = activeBranches.find((b) => b.id === branch.id);
    if (!ownedBranch) return;
    writeBranchPreference(shop.slug, ownedBranch.id, { manual: true });
    const nextUrl = new URL(window.location.href);
    nextUrl.searchParams.set("branch", ownedBranch.code || ownedBranch.id);
    notify(`Shopping from ${ownedBranch.name}`);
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
  const [compareOpen, setCompareOpen] = useState(false);
  const [recentIds, setRecentIds] = useState([]);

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
    setCompareIds((prev) => {
      if (prev.includes(productId)) {
        return prev.filter((id) => id !== productId);
      }
      if (prev.length >= 4) {
        notify("You can compare up to 4 products at a time.");
        return prev;
      }
      return [...prev, productId];
    });
  }

  function clearCompare() {
    setCompareIds([]);
    setCompareOpen(false);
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
    currentBranch,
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
        className="retail"
        data-theme={shop.design.themeId || "classic"}
        data-header={shop.design.header.style || "standard"}
        data-sticky={shop.design.header.stickyHeader ? "true" : "false"}
        data-buttons={shop.design.components.buttonStyle}
        data-card={shop.design.productCard.cardStyle}
        style={style}
      >
        <Header />
        <main>{children}</main>
        <Footer />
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
                      href={"/customer/login?next=" + encodeURIComponent(url())}
                    >
                      Sign in
                    </Link>
                    <Link href={"/customer/register?next=" + encodeURIComponent(url())}>
                      Create account
                    </Link>
                    <Link href="/customer/forgot-password">
                      Forgot password?
                    </Link>
                  </>
                ) : (
                  <>
                    <strong>Signed in</strong>
                    <Link href={url("/account")}>My Account Dashboard</Link>
                    <button onClick={openProfile}>My Profile &amp; Address Book</button>
                    <Link href={url("/account/orders")}>My Orders</Link>
                    <Link href="/customer/forgot-password">
                      Account Security (Reset Password)
                    </Link>
                    <button type="button" onClick={() => setLogoutOpen(true)}>Sign out</button>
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
          onCancel={() => setLogoutOpen(false)}
          onConfirm={handleLogout}
        />
        <BranchSelectionDrawer
          open={branchDrawerOpen}
          onClose={() => setBranchDrawerOpen(false)}
          branches={activeBranches}
          activeBranchId={currentBranch?.id || null}
          mainBranchId={shop.mainBranchId || shop.fulfillmentBranchId || null}
          onConfirmBranch={handleConfirmBranch}
        />
        <ProductComparisonBar
          items={compareItems}
          onOpenCompare={() => setCompareOpen(true)}
          onRemove={toggleCompare}
          onClear={clearCompare}
        />
        <ProductComparisonDrawer
          open={compareOpen}
          onClose={() => setCompareOpen(false)}
          items={compareItems}
          money={money}
          url={url}
          onRemove={toggleCompare}
        />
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

function Header() {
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
  const location = shop.activeBranch?.name || shop.contact.city;
  const config = shop.design.header;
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
            branchName={currentBranch?.name || location}
            city={currentBranch?.city || ""}
            open={branchDrawerOpen}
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
                aria-label="Search products"
                placeholder="Search products, brands and categories"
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
                  aria-label="Clear search"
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
                      ? "View all matching results →"
                      : "No matches found. Try another search."}
                  </button>
                </div>
              )}
            </form>
          )}
          <div className="tools">
            <button
              className="icon desktop"
              aria-label="Account"
              onClick={() => {
                setMenu("");
                show("Account");
              }}
            >
              <Icon name="user" />
              {account.signedIn ? "Account" : "Sign in"}
            </button>
            {account.orders && (
              <button
                className="desktop"
                onClick={() => {
                  setMenu("");
                  show("My Orders");
                }}
              >
                My Orders
              </button>
            )}
            <button
              className="icon"
              aria-label={"Wishlist, " + saved.size + " items"}
              onClick={() => go("saved")}
            >
              <Icon name="heart" />
              {saved.size > 0 && <sup>{saved.size}</sup>}
            </button>
            <button
              type="button"
              className="icon"
              aria-label={"Cart, " + itemCount + " items"}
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
          branchName={currentBranch?.name || location}
          city={currentBranch?.city || ""}
          open={branchDrawerOpen}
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
              All Categories
              <Icon name="down" size={14} />
            </button>
            {menu === "categories" && (
              <div className="popover">
                <button onClick={() => go("all")}>All products</button>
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
            {shop.description && shop.design.homepageSections.aboutStore.enabled && <a href="#store-info">About Us</a>}
            {shop.design.footer.showContactInfo &&
              (shop.contact.phone || shop.contact.email) && (
                <a href="#store-info">Contact</a>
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

function Footer() {
  const { shop, url, browse } = useStore();
  const { footer, homepageSections } = shop.design;
  const c = shop.contact;
  return (
    <footer id="store-info">
      <div className="wrap">
        {homepageSections.aboutStore.enabled && shop.description && (
          <div className="about">
            <h2>About {shop.shopName}</h2>
            <p>{shop.description}</p>
          </div>
        )}
        {footer.showFooter && (
          <>
            <div className="footGrid">
              <div>
                <Brand />
                <p>{footer.footerText || shop.tagline}</p>
              </div>
              <div>
                <strong>Shop</strong>
                <button onClick={() => browse("all")}>All products</button>
                <Link href={url("/cart")}>Shopping cart</Link>
                <button onClick={() => browse("saved")}>Wishlist</button>
              </div>
              {!!shop.pages.length && (
                <div>
                  <strong>Customer service</strong>
                  {shop.pages.map((p) => (
                    <Link href={url("/pages/" + p.slug)} key={p.id}>
                      {p.title}
                    </Link>
                  ))}
                </div>
              )}
              {footer.showContactInfo &&
                (c.phone ||
                  c.email ||
                  c.city ||
                  c.state ||
                  c.address ||
                  c.hours) && (
                  <div>
                    <strong>Contact</strong>
                    {c.phone && <a href={"tel:" + c.phone}>{c.phone}</a>}
                    {c.email && <a href={"mailto:" + c.email}>{c.email}</a>}
                    <p>
                      {[c.address, c.city, c.state, c.postalCode]
                        .filter(Boolean)
                        .join(", ")}
                    </p>
                    {footer.showOperatingHours && c.hours && <p>{c.hours}</p>}
                  </div>
                )}
            </div>
            <div className="copyright">
              © {new Date().getFullYear()} {shop.shopName}. Powered by{" "}
              <BrandWordmark className="font-semibold text-ink" />.
            </div>
          </>
        )}
        {footer.showFooter && <HeaderPreferences compact />}
      </div>
    </footer>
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
