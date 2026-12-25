"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import {
  ChevronDown,
  Heart,
  LocateFixed,
  LogIn,
  LogOut,
  MapPin,
  Menu,
  Package,
  Scale,
  Search,
  SlidersHorizontal,
  UserPlus,
  UserRound,
  X,
} from "lucide-react";
import { StoreContext } from "../RetailContext";
import { resolveStorefrontCssVars } from "@/lib/business-theme/resolve";
import { isValidCoordinates, sortBranchesWithDistance } from "@/lib/shop/location";
import {
  getStoreTypeTemplate,
  STORE_TYPE_ATTRIBUTE_DEFINITIONS as fields,
} from "@/lib/shop/store-types";
import BannerCarousel from "./BannerCarousel";
import FilterSidebar, {
  INDUSTRY_FILTER_PRIORITY,
  countActiveFilters,
  getFilterLabel,
  normalizeFilterArray,
} from "./FilterSidebar";
import { designs, Header, Spotlight } from "./Industries";
import StorefrontFooter from "./StorefrontFooter";
import "./discovery.css";

const LogoutConfirmationDialog = dynamic(
  () => import("@/components/ui/LogoutConfirmationDialog").then((m) => m.LogoutConfirmationDialog),
  { ssr: false }
);
const Nearby = dynamic(() => import("./Nearby"), { ssr: false });
const ReserveAtStorePanel = dynamic(
  () => import("../ReserveAtStorePanel").then((m) => m.ReserveAtStorePanel),
  { ssr: false }
);

const unique = (arr) => [...new Set(arr.filter(Boolean))];
const label = (k) =>
  fields[k]?.label ||
  { brand: "Brand", category: "Category", quantity: "Quantity", weight: "Weight" }[k] ||
  k;
const clean = (v) =>
  typeof v === "string" || typeof v === "number" ? String(v).trim() : "";
const values = (p, k) =>
  unique([
    clean(k === "brand" || k === "category" ? p[k] : p.attributes?.[k]),
    ...p.variants.map((v) => clean(v[k])),
  ]);
const isOptimizableImageSrc = (src) =>
  typeof src === "string" && (src.startsWith("https://") || src.startsWith("/"));

const photo = (p, eager = false) => (
  <figure>
    <Package aria-hidden="true" size={42} strokeWidth={1} />
    {p.imageUrl &&
      (isOptimizableImageSrc(p.imageUrl) ? (
        <Image
          alt=""
          src={p.imageUrl}
          fill
          sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
          priority={eager}
        />
      ) : (
        <img
          alt=""
          src={p.imageUrl}
          loading={eager ? "eager" : "lazy"}
          decoding="async"
          onError={(e) => {
            e.currentTarget.hidden = true;
          }}
        />
      ))}
  </figure>
);
const linkFor = (slug, p) => "/shop/" + slug + "/product/" + p.id;

const IMAGE_RATIO_VALUES = {
  square: "1",
  portrait: "0.78",
  landscape: "1.33",
};

function Price({ p, money }) {
  const selling = Number(p.sellingPrice || 0);
  const mrp = Number(p.baseSellingPrice || 0);
  const pct = mrp > selling && mrp > 0 ? Math.floor((100 * (mrp - selling)) / mrp) : 0;
  return (
    <div className="price">
      <b>{money(selling)}</b>
      {mrp > selling && <del>{money(mrp)}</del>}
      {pct > 0 && <span className="vv-discount-badge">{pct}% OFF</span>}
    </div>
  );
}

function Specs({ p, keys }) {
  return (
    <dl>
      {keys
        .filter((k) => values(p, k).length)
        .map((k) => (
          <div key={k}>
            <dt>{label(k)}</dt>
            <dd>{values(p, k).join(", ")}</dd>
          </div>
        ))}
    </dl>
  );
}

function Detail({ p, keys, design, type, money, coords, locate, save, base, slug, pickup, account }) {
  const images = unique([p.imageUrl, ...(p.galleryImages || [])]);
  const [src, setSrc] = useState(images[0]);
  const [selectedVariantIdx, setSelectedVariantIdx] = useState(0);
  const [backSearch, setBackSearch] = useState("");
  useEffect(() => {
    try {
      const stored = sessionStorage.getItem(`vv-list-query-${slug}`);
      if (stored) setBackSearch(stored);
    } catch {}
  }, [slug]);
  const variants = (p.variants || [])
    .map((v) => ({
      raw: v,
      label: [v.name, v.color, v.ram, v.storage, v.size, v.shoeSize]
        .map(clean)
        .filter(Boolean)
        .join(" / "),
    }))
    .filter((v) => v.label);
  const activeVariant = variants[selectedVariantIdx] || variants[0] || null;
  return (
    <>
      <a className="back" href={base + backSearch + "#list"}>
        ← All products
      </a>
      <div className={`detail vv-detail--${type}`}>
        <div className="gallery">
          <div key={src || p.id} className="transition-opacity duration-200">
            {photo({ ...p, imageUrl: src }, true)}
          </div>
          {images.length > 1 && (
            <div className="strip">
              {images.map((s, i) => (
                <button
                  key={s}
                  aria-pressed={s === src}
                  aria-label={"Image " + (i + 1)}
                  onClick={() => setSrc(s)}
                >
                  <img src={s} alt="" loading="lazy" decoding="async" />
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="information">
          <small>{[p.brand, p.category].filter(Boolean).join(" · ")}</small>
          <h1>{p.name}</h1>
          <Price p={p} money={money} />
          {save(p)}
          {type === "care" && (
            <div className="vv-pdp-callout">
              <strong>
                {p.attributes?.prescriptionRequired
                  ? `Prescription Information: ${p.attributes.prescriptionRequired}`
                  : "Pharmacy Guidance"}
              </strong>
              <span>
                Verify dosage and branch availability below before visiting the pharmacy counter.
              </span>
            </div>
          )}
          {type === "tools" && (
            <div className="vv-pdp-callout">
              <strong>Technical Data Sheet</strong>
              <span>Check rated specifications and active branch stock locations below.</span>
            </div>
          )}
          {p.description && <p className="copy">{p.description}</p>}
          {variants.length > 0 && (
            <>
              <h3>Variants ({variants.length})</h3>
              <div className="vv-variant-pills" role="group" aria-label="Product variants">
                {variants.map((v, idx) => (
                  <button
                    key={`${v.label}-${idx}`}
                    type="button"
                    className="vv-variant-pill"
                    aria-pressed={selectedVariantIdx === idx}
                    onClick={() => setSelectedVariantIdx(idx)}
                  >
                    {v.label}
                  </button>
                ))}
              </div>
              {activeVariant ? (
                <p className="vv-variant-note">
                  Selected option: <strong>{activeVariant.label}</strong>. Stock below covers the product as a whole — confirm exact variant availability with the branch.
                </p>
              ) : null}
            </>
          )}
          {keys.some((k) => values(p, k).length) && (
            <>
              <h3>{design[3]}</h3>
              <Specs p={p} keys={keys} />
            </>
          )}
          <ReserveAtStorePanel
            businessSlug={slug}
            product={{ ...p, branchAvailability: p.locations }}
            branches={p.locations}
            pickup={pickup}
            account={account}
            defaultBranchId={p.first?.id || ""}
          />
          <a className="cta" href="#locations">
            Available near you <MapPin size={16} />
          </a>
        </div>
      </div>
      <div id="locations">
        <Nearby p={p} coords={coords} locate={locate} title={design[4]} />
      </div>
    </>
  );
}

export default function Discovery({
  shop,
  products,
  account,
  initial,
  home,
  detail,
  children,
}) {
  const design = designs[shop.storeType] || designs.general_retail;
  const [type] = design;
  const config = getStoreTypeTemplate(shop.storeType);
  const storeDesign = useMemo(() => shop.design || {}, [shop.design]);
  const isCustomized = Boolean(shop.hasPublishedDesign);

  const themeVars = useMemo(() => {
    const cols = storeDesign.productCard?.columnsDesktop;
    const ratioKey = storeDesign.productCard?.imageRatio;
    return {
      ...(cols ? { "--catalog-columns": String(Number(cols) === 3 ? 3 : 4) } : {}),
      ...(ratioKey && IMAGE_RATIO_VALUES[ratioKey]
        ? { "--ratio": IMAGE_RATIO_VALUES[ratioKey] }
        : {}),
    };
  }, [storeDesign]);

  const keys = useMemo(
    () =>
      unique([
        ...(INDUSTRY_FILTER_PRIORITY[shop.storeType] || []),
        ...config.filterKeys,
        ...(config.pdpConfig?.highlightKeys || []),
        ...(config.cardConfig?.specKeys || []),
        ...(type === "market" ? ["quantity", "weight", "packSize"] : []),
        ...(type === "tech"
          ? [
              "screenSize",
              "model",
              "accessoryType",
              "compatibility",
              "refreshRate",
              "resolution",
              "gpu",
              "connectivity",
            ]
          : []),
      ]),
    [config, type, shop.storeType]
  );

  const base = "/shop/" + shop.slug;
  const url = useCallback(
    (path = "", params = {}) =>
      base + path + (Object.keys(params).length ? "?" + new URLSearchParams(params) : ""),
    [base]
  );
  const link = (p) => linkFor(shop.slug, p);
  const money = new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: shop.currency || "INR",
    minimumFractionDigits: 0,
  }).format;

  const defaultLimit =
    isCustomized && Number(storeDesign.homepageSections?.featuredProducts?.maxItems) >= 4
      ? Number(storeDesign.homepageSections.featuredProducts.maxItems)
      : 24;

  const [coords, setCoords] = useState(null);
  const [status, setStatus] = useState("Use my location");
  const [q, setQ] = useState(initial.q || "");
  const [filters, setFilters] = useState(() => ({
    category:
      (initial.category && products.find((p) => p.categoryId === initial.category)?.category) ||
      initial.category ||
      "",
  }));
  const [sort, setSort] = useState("Nearest stock");
  const [limit, setLimit] = useState(defaultLimit);
  const [onlySaved, setOnlySaved] = useState(Boolean(initial.saved));
  const [saved, setSaved] = useState(account.saved || []);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [compare, setCompare] = useState([]);
  const [open, setOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  useEffect(() => {
    if (!open && !mobileMenuOpen) return;
    const trigger = document.querySelector(open ? ".vv-mobile-filter-trigger" : ".vv-mobile-menu-btn");
    const dialog = document.querySelector(".discover [aria-modal=true]");
    function trap(event) {
      if (event.key !== "Tab" || !dialog) return;
      const controls = [...dialog.querySelectorAll("a[href],button:enabled,input:enabled,select:enabled")].filter(el => el.getClientRects().length);
      const first = controls[0], last = controls.at(-1);
      if (first && document.activeElement === (event.shiftKey ? first : last)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      }
    }
    document.addEventListener("keydown", trap);
    return () => {
      document.removeEventListener("keydown", trap);
      trigger?.focus({ preventScroll: true });
    };
  }, [open, mobileMenuOpen]);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [returnPath, setReturnPath] = useState(base);
  const started = useRef(false);
  const urlReadyRef = useRef(false);
  const accountMenuRef = useRef(null);
  const storage = "vv-wishlist-" + shop.slug;

  useEffect(() => {
    if (typeof window === "undefined") return;
    const current = `${window.location.pathname}${window.location.search}`;
    if (!current.startsWith(base + "/account/") && current.startsWith("/") && !current.startsWith("//")) {
      setReturnPath(current);
    }

    const sp = new URLSearchParams(window.location.search);
    const sortParam = sp.get("sort");
    if (sortParam === "new") setSort("New arrivals");
    else if (sortParam === "price_asc") setSort("Price ↑");
    else if (sortParam === "price_desc") setSort("Price ↓");

    const parsed = {};
    const catParam = sp.get("category");
    if (catParam) {
      const matchedCat =
        products.find((p) => p.categoryId === catParam || p.category === catParam)?.category ||
        catParam;
      parsed.category = [matchedCat];
    }
    const editParam = sp.get("edit");
    if (editParam === "featured" || editParam === "popular" || editParam === "sale") {
      parsed.edit = editParam;
    }
    for (const key of ["min", "max", "stock"]) {
      const v = sp.get(key);
      if (v) parsed[key] = v;
    }
    for (const [paramKey, paramVal] of sp.entries()) {
      if (paramKey.startsWith("f_") && paramVal) {
        const attrKey = paramKey.slice(2);
        const vals = paramVal.split(",").map((s) => s.trim()).filter(Boolean);
        if (vals.length) parsed[attrKey] = vals;
      }
    }
    if (Object.keys(parsed).length > 0) {
      setFilters((old) => ({ ...old, ...parsed }));
    }
    urlReadyRef.current = true;
  }, [products, base]);

  useEffect(() => {
    if (!home || !urlReadyRef.current || typeof window === "undefined") return;
    const sp = new URLSearchParams();
    if (q.trim()) sp.set("q", q.trim());
    if (onlySaved) sp.set("saved", "1");
    if (sort === "New arrivals") sp.set("sort", "new");
    else if (sort === "Price ↑") sp.set("sort", "price_asc");
    else if (sort === "Price ↓") sp.set("sort", "price_desc");

    for (const [key, val] of Object.entries(filters)) {
      if (key === "category") {
        const cats = normalizeFilterArray(val);
        if (cats.length) sp.set("f_category", cats.join(","));
      } else if (key === "min" || key === "max" || key === "stock" || key === "edit") {
        if (val !== undefined && val !== null && String(val).trim() !== "") {
          sp.set(key, String(val).trim());
        }
      } else {
        const arr = normalizeFilterArray(val);
        if (arr.length) sp.set(`f_${key}`, arr.join(","));
      }
    }

    const qs = sp.toString();
    const searchStr = qs ? `?${qs}` : "";
    try {
      sessionStorage.setItem(`vv-list-query-${shop.slug}`, searchStr);
    } catch {}
    const nextRelative = `${window.location.pathname}${searchStr}${window.location.hash || ""}`;
    if (nextRelative !== `${window.location.pathname}${window.location.search}${window.location.hash || ""}`) {
      window.history.replaceState(null, "", nextRelative);
    }
    setReturnPath(`${window.location.pathname}${searchStr}`);
  }, [home, q, onlySaved, sort, filters, shop.slug]);

  useEffect(() => {
    if (!accountMenuOpen) return;
    const onPointer = (e) => {
      if (accountMenuRef.current && !accountMenuRef.current.contains(e.target)) {
        setAccountMenuOpen(false);
      }
    };
    const onKey = (e) => {
      if (e.key === "Escape") setAccountMenuOpen(false);
    };
    document.addEventListener("mousedown", onPointer);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      window.removeEventListener("keydown", onKey);
    };
  }, [accountMenuOpen]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e) => {
      if (e.key === "Escape") setMobileMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [mobileMenuOpen]);

  async function handleLogout() {
    if (loggingOut) return { ok: false, error: "Already signing out." };
    setLoggingOut(true);
    try {
      const [{ signOut }, { getCustomerFirebaseAuth }] = await Promise.all([
        import("firebase/auth"),
        import("@/lib/firebase/auth"),
      ]);
      await signOut(getCustomerFirebaseAuth()).catch(() => null);
      const res = await fetch("/api/v1/customer-auth/logout", { method: "POST" });
      if (!res.ok) {
        return { ok: false, error: "Unable to sign out right now. Please try again." };
      }
      setAccountMenuOpen(false);
      setMobileMenuOpen(false);
      setLogoutOpen(false);
      window.location.replace(base);
      return { ok: true };
    } catch {
      return { ok: false, error: "Network error while signing out. Please try again." };
    } finally {
      setLoggingOut(false);
    }
  }

  function locateMe() {
    if (!navigator.geolocation) {
      setStatus("Location unavailable");
      return;
    }
    setStatus("Locating…");
    navigator.geolocation.getCurrentPosition(
      ({ coords: c }) => {
        if (!isValidCoordinates(c.latitude, c.longitude)) {
          setStatus("Retry location");
          return;
        }
        setCoords({ lat: c.latitude, lng: c.longitude });
        setStatus("Location on");
      },
      () => setStatus("Retry location"),
      { timeout: 9000, maximumAge: 180000, enableHighAccuracy: true }
    );
  }

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    if (!account.signedIn) {
      try {
        const a = JSON.parse(localStorage.getItem(storage));
        if (Array.isArray(a)) setSaved(a);
      } catch {}
    }
    if ((home || detail) && shop.branches.some((b) => b.coordinates)) {
      locateMe();
    }
  }, [home, detail, shop, account, storage]);

  const catalog = useMemo(() => {
    const { branches } = sortBranchesWithDistance(shop.branches, coords);
    return products.map((p) => {
      const stock = new Map(p.stock.map((s) => [s.branchId, s]));
      const locations = branches.map((b) => {
        const s = stock.get(b.id);
        return {
          ...b,
          ...s,
          distanceLabel:
            b.distanceKm == null ? null : "≈ " + b.distanceKm.toFixed(2) + " km straight-line",
          availabilityLabel: s?.inStock
            ? "In stock"
            : s?.status === "OUT_OF_STOCK"
              ? "Out of stock"
              : "Not stocked",
        };
      });
      const first = locations.find((b) => b.inStock);
      return {
        ...p,
        locations,
        first,
        count: locations.filter((b) => b.inStock).length,
      };
    });
  }, [products, shop, coords]);

  async function toggle(p) {
    const active = !saved.includes(p.id);
    const next = active ? [...saved, p.id] : saved.filter((id) => id !== p.id);
    setMessage("");
    setBusy(true);
    try {
      if (account.signedIn) {
        const res = await fetch("/api/v1/public/shop/" + shop.slug + "/engagement", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "wishlist", productId: p.id, active }),
        });
        if (!res.ok) throw Error();
      } else {
        localStorage.setItem(storage, JSON.stringify(next));
      }
      setSaved(next);
    } catch {
      setMessage("Could not update your saved products. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  function save(p) {
    return (
      <button
        className="save"
        disabled={busy}
        aria-label={"Save " + p.name}
        aria-pressed={saved.includes(p.id)}
        onClick={() => toggle(p)}
      >
        <Heart size={19} fill={saved.includes(p.id) ? "currentColor" : "none"} />
      </button>
    );
  }

  const locate = (
    <button type="button" onClick={locateMe} disabled={status === "Locating…"}>
      <LocateFixed size={17} />
      {status}
    </button>
  );

  const brand = (
    <a href={base}>
      {shop.logoUrl ? (
        <img src={shop.logoUrl} alt="" decoding="async" />
      ) : (
        <span className="mark">{shop.shopName?.[0]}</span>
      )}
      {shop.shopName}
    </a>
  );

  const search = (
    <form
      action={base}
      onSubmit={(e) => {
        if (home) {
          e.preventDefault();
          document.getElementById("list")?.scrollIntoView();
        }
      }}
    >
      <Search size={19} />
      <input
        type="search"
        name="q"
        aria-label="Search products"
        placeholder={"Search " + config.shortLabel.toLowerCase() + "…"}
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setLimit(defaultLimit);
        }}
      />
    </form>
  );

  const loginHref = `${base}/account/login?next=${encodeURIComponent(returnPath)}`;
  const registerHref = `${base}/account/register?next=${encodeURIComponent(returnPath)}`;
  const displayCustomerName =
    account?.customerName?.trim() ||
    account?.customerEmail?.split("@")?.[0] ||
    "Account";
  const accountLinks = (
    <div className="vv-customer-links">
      {account?.signedIn ? (
        <a href={base + "/account"}>My Account</a>
      ) : (
        <><a className="vv-auth-login" href={loginHref}>Login</a>
        <a className="vv-auth-signup" href={registerHref}>Sign Up</a></>
      )}
    </div>
  );

  const actions = (
    <div className="vv-header-actions">
      <a
        className="vv-icon-action"
        aria-label="Saved products"
        href={base + "?saved=1#list"}
      >
        <Heart size={20} />
        {saved.length ? <span className="vv-count-pill">{saved.length}</span> : null}
      </a>

      {account?.signedIn ? (
        <div className="vv-account-wrap" ref={accountMenuRef}>
          <button
            type="button"
            className="vv-account-trigger"
            aria-expanded={accountMenuOpen}
            aria-haspopup="menu"
            onClick={() => setAccountMenuOpen((v) => !v)}
          >
            <UserRound size={17} aria-hidden="true" />
            <span className="vv-account-name">{displayCustomerName}</span>
            <ChevronDown
              size={14}
              aria-hidden="true"
              className={accountMenuOpen ? "vv-rotated" : ""}
            />
          </button>
          {accountMenuOpen ? (
            <div className="vv-account-menu" role="menu">
              <div className="vv-account-meta">
                <strong>{account.customerName || "Customer"}</strong>
                {account.customerEmail ? <small>{account.customerEmail}</small> : null}
              </div>
              <a role="menuitem" href={`${base}/account`}>
                My Account
              </a>
              <a role="menuitem" href={`${base}/account/reservations`}>
                My Reservations
              </a>
              <a role="menuitem" href={`${base}?saved=1#list`}>
                Saved Products ({saved.length})
              </a>
              <a role="menuitem" href={`${base}/account/addresses`}>
                Saved Addresses
              </a>
              <button
                type="button"
                role="menuitem"
                className="vv-account-logout"
                disabled={loggingOut}
                onClick={() => {
                  setAccountMenuOpen(false);
                  setLogoutOpen(true);
                }}
              >
                <LogOut size={14} aria-hidden="true" />
                <span>Log Out</span>
              </button>
            </div>
          ) : null}
        </div>
      ) : (
        <div className="vv-auth-desktop">
          <a className="vv-auth-login" href={loginHref}>
            <LogIn size={15} aria-hidden="true" />
            <span>Login</span>
          </a>
          <a className="vv-auth-signup" href={registerHref}>
            <UserPlus size={15} aria-hidden="true" />
            <span>Sign Up</span>
          </a>
        </div>
      )}

      <button
        type="button"
        className="vv-mobile-menu-btn"
        aria-label="Open navigation menu"
        aria-expanded={mobileMenuOpen}
        onClick={() => setMobileMenuOpen(true)}
      >
        <Menu size={20} aria-hidden="true" />
      </button>
    </div>
  );

  const options = useMemo(
    () =>
      Object.fromEntries(
        ["category", "brand", ...keys].map((k) => [
          k,
          unique(products.flatMap((p) => values(p, k))).sort(),
        ])
      ),
    [products, keys]
  );

  function choose(k, v) {
    setFilters((old) => ({
      ...old,
      [k]: k === "min" || k === "max" || k === "stock" || k === "edit" ? v : v ? [v] : [],
    }));
    setLimit(defaultLimit);
  }

  function reset() {
    setFilters({});
    setQ("");
    setOnlySaved(false);
    setLimit(defaultLimit);
    setSort("Nearest stock");
  }

  function removeFilterChip(key, valueToRemove) {
    setFilters((old) => {
      if (key === "min" || key === "max" || key === "stock" || key === "edit") {
        return { ...old, [key]: "" };
      }
      const next = normalizeFilterArray(old[key]).filter((v) => v !== valueToRemove);
      return { ...old, [key]: next };
    });
    setLimit(defaultLimit);
  }

  const results = catalog
    .filter((p) => {
      if (onlySaved && !saved.includes(p.id)) return false;
      if (
        ![p.name, p.brand, p.category, ...keys.flatMap((k) => values(p, k))]
          .join(" ")
          .toLowerCase()
          .includes(q.trim().toLowerCase())
      ) {
        return false;
      }
      return Object.entries(filters).every(([k, v]) => {
        if (k === "min") return !v || p.sellingPrice >= Number(v);
        if (k === "max") return !v || p.sellingPrice <= Number(v);
        if (k === "stock") {
          if (!v) return true;
          return v === "any"
            ? Boolean(p.first)
            : p.first?.distanceKm != null && p.first.distanceKm <= Number(v);
        }
        if (k === "edit") {
          if (!v) return true;
          return v === "featured"
            ? p.isFeatured
            : v === "popular"
              ? p.isBestseller
              : Number(p.baseSellingPrice) > Number(p.sellingPrice);
        }
        const selectedVals = normalizeFilterArray(v);
        if (selectedVals.length === 0) return true;
        const productVals = values(p, k);
        return selectedVals.some((item) => productVals.includes(item));
      });
    })
    .sort((a, b) => {
      if (sort === "Price ↑") return a.sellingPrice - b.sellingPrice;
      if (sort === "Price ↓") return b.sellingPrice - a.sellingPrice;
      if (sort === "New arrivals") return Date.parse(b.createdAt) - Date.parse(a.createdAt);
      return (
        (a.first?.distanceKm ?? Infinity) - (b.first?.distanceKm ?? Infinity) ||
        Number(!!b.first) - Number(!!a.first) ||
        Number(b.isFeatured) - Number(a.isFeatured)
      );
    });

  const active = catalog.find((p) => p.id === detail);
  const selected = catalog.filter((p) => compare.includes(p.id));
  const highlights = [...catalog]
    .sort(
      (a, b) =>
        Number(b.isFeatured) - Number(a.isFeatured) ||
        Number(!!b.imageUrl) - Number(!!a.imageUrl) ||
        Date.parse(b.createdAt) - Date.parse(a.createdAt)
    )
    .slice(0, 4);

  const showCategories = storeDesign.homepageSections?.featuredCategories?.enabled !== false;
  const showHero = storeDesign.homepageSections?.heroBanner?.enabled !== false;
  const showCategoryLabel =
    !isCustomized || storeDesign.productCard?.showCategory !== false;
  const showStockBadge =
    !isCustomized || storeDesign.productCard?.showStockBadge !== false;
  const showDescription =
    isCustomized && Boolean(storeDesign.productCard?.showDescription);

  const customListTitle = storeDesign.homepageSections?.featuredProducts?.title?.trim();
  const listHeading = onlySaved
    ? "Saved products"
    : isCustomized && customListTitle && customListTitle !== "Featured Products"
      ? customListTitle
      : design[2];

  const activeCategories = normalizeFilterArray(filters.category);
  const categories = showCategories ? (
    <nav aria-label={storeDesign.homepageSections?.featuredCategories?.title || "Categories"}>
      {["", ...options.category].map((c) => {
        const isPressed = c === "" ? activeCategories.length === 0 : activeCategories.includes(c);
        return (
          <button
            key={c}
            aria-pressed={isPressed}
            onClick={() => choose("category", c)}
          >
            {c || "All categories"}
          </button>
        );
      })}
    </nav>
  ) : null;

  const activeFilterCount = countActiveFilters(filters);
  const activeFilterChips = [];
  if (onlySaved) {
    activeFilterChips.push({
      key: "__saved",
      label: "Saved items",
      onRemove: () => setOnlySaved(false),
    });
  }
  if (q.trim()) {
    activeFilterChips.push({
      key: "__q",
      label: `Search: “${q.trim()}”`,
      onRemove: () => setQ(""),
    });
  }
  for (const [k, v] of Object.entries(filters)) {
    if (k === "min" && v) {
      activeFilterChips.push({
        key: "min",
        label: `Min ₹${v}`,
        onRemove: () => removeFilterChip("min"),
      });
    } else if (k === "max" && v) {
      activeFilterChips.push({
        key: "max",
        label: `Max ₹${v}`,
        onRemove: () => removeFilterChip("max"),
      });
    } else if (k === "stock" && v) {
      activeFilterChips.push({
        key: "stock",
        label: v === "any" ? "In stock" : `Within ${v} km`,
        onRemove: () => removeFilterChip("stock"),
      });
    } else if (k === "edit" && v) {
      activeFilterChips.push({
        key: "edit",
        label: v === "featured" ? "Featured" : v === "popular" ? "Popular" : "Offers",
        onRemove: () => removeFilterChip("edit"),
      });
    } else {
      for (const item of normalizeFilterArray(v)) {
        activeFilterChips.push({
          key: `${k}:${item}`,
          label: `${getFilterLabel(k)}: ${item}`,
          onRemove: () => removeFilterChip(k, item),
        });
      }
    }
  }

  const allBanners = useMemo(
    () => (Array.isArray(shop.banners) ? shop.banners : []),
    [shop.banners]
  );
  const stripBanners = useMemo(
    () => allBanners.filter((b) => b.placement === "TOP_STRIP"),
    [allBanners]
  );
  const categoryBanners = useMemo(
    () => allBanners.filter((b) => b.placement === "CATEGORY_HEADER"),
    [allBanners]
  );
  const midPageBanners = useMemo(
    () => allBanners.filter((b) => b.placement === "MID_PAGE"),
    [allBanners]
  );
  const heroBanners = useMemo(
    () => allBanners.filter((b) => !b.placement || b.placement === "HERO_CAROUSEL"),
    [allBanners]
  );

  const showHomepageHero = showHero && !q && !onlySaved && activeFilterCount === 0;
  const hasHeroBanner = heroBanners.length > 0 || Boolean(shop.bannerUrl);

  function card(p) {
    const data = (
      <div className="meta">
        {showCategoryLabel && <small>{p.brand || p.category}</small>}
        <h3>{p.name}</h3>
        {showDescription && p.description && (
          <p className="cardDesc">{p.description}</p>
        )}
        {type === "care" && p.attributes?.prescriptionRequired && (
          <b>Prescription required · {p.attributes.prescriptionRequired}</b>
        )}
        {type === "tools" ? (
          <Specs p={p} keys={keys.slice(0, 4)} />
        ) : (
          <p>
            {keys
              .flatMap((k) => values(p, k))
              .slice(0, 3)
              .join(" · ")}
          </p>
        )}
        <Price p={p} money={money} />
        {showStockBadge && (
          <div className={p.first ? "stock yes" : "stock"}>
            <MapPin size={14} />
            {p.first
              ? [
                  p.first.name,
                  p.first.distanceLabel,
                  p.count > 1 ? "+" + (p.count - 1) + " more" : "In stock",
                ]
                  .filter(Boolean)
                  .join(" · ")
              : "No confirmed stock"}
          </div>
        )}
        {shop.pickup?.enabled && p.first && (
          <div className="mt-1.5 inline-flex items-center gap-1 rounded-full border border-emerald-900/15 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
            Reserve at Store
          </div>
        )}
      </div>
    );
    return (
      <article
        key={p.id}
        className="card transition-transform duration-200 hover:-translate-y-0.5"
      >
        <a href={link(p)}>
          {type === "gold" && data}
          {photo(p)}
          {type !== "gold" && data}
        </a>
        {save(p)}
        {type === "tech" && (
          <label>
            <input
              type="checkbox"
              checked={compare.includes(p.id)}
              disabled={compare.length >= 3 && !compare.includes(p.id)}
              onChange={(e) =>
                setCompare(
                  e.target.checked
                    ? [...compare, p.id]
                    : compare.filter((id) => id !== p.id)
                )
              }
            />{" "}
            Compare
          </label>
        )}
      </article>
    );
  }

  const headerCfg = storeDesign.header || {};
  const compCfg = storeDesign.components || {};
  const cardCfg = storeDesign.productCard || {};

  return (
      <StoreContext.Provider value={{ shop, account, url, money, products: catalog }}>
        <div
          id="store-top"
          tabIndex={-1}
          className={"discover " + type}
          data-home={home ? "true" : "false"}
          data-customized="false"
          data-sticky={headerCfg.stickyHeader ? "true" : "false"}
          data-header={headerCfg.style || "standard"}
          data-button-style={compCfg.buttonStyle || "solid"}
          data-card-style={cardCfg.cardStyle || "elevated"}
          data-card-layout="grid"
          style={themeVars}
        >
        {headerCfg.showAnnouncementBar && headerCfg.announcementText ? (
          <div className="vv-announce" role="status">
            {headerCfg.announcementText}
          </div>
        ) : null}

        <div className="wrap">
          <Header
            type={type}
            brand={brand}
            search={search}
            actions={actions}
            locate={locate}
            headerConfig={headerCfg}
          />
          {message && <p role="alert">{message}</p>}
          {status === "Retry location" && (
            <p role="status">Location unavailable. Showing all stores without distances.</p>
          )}
          {home ? (
            <main>
              {stripBanners.length > 0 ? (
                <BannerCarousel
                  banners={stripBanners}
                  carouselSettings={shop.carouselSettings}
                  shopName={shop.shopName}
                  variant="strip"
                />
              ) : null}

              {showHomepageHero && hasHeroBanner ? (
                <BannerCarousel
                  banners={heroBanners}
                  carouselSettings={shop.carouselSettings}
                  fallbackBannerUrl={shop.bannerUrl}
                  fallbackAlt={shop.tagline || shop.shopName}
                  shopName={shop.shopName}
                  variant="primary"
                />
              ) : null}

              {showHomepageHero && !hasHeroBanner && (
                  <Spotlight
                    {...{ type, design, shop, photo, link, money }}
                    items={highlights}
                    brands={options.brand}
                    choose={(k, v) => {
                      choose(k, v);
                      location.hash = "list";
                    }}
                  />
                )}

              {categoryBanners.length > 0 ? (
                <BannerCarousel
                  banners={categoryBanners}
                  carouselSettings={shop.carouselSettings}
                  shopName={shop.shopName}
                  variant="category"
                />
              ) : null}

              {categories}

              <section id="list">
                <div className="toolbar">
                  <h2>
                    {listHeading} <sup>{results.length}</sup>
                  </h2>
                  <button
                    type="button"
                    className="vv-mobile-filter-trigger"
                    disabled={!catalog.length && !activeFilterCount}
                    aria-expanded={open}
                    onClick={() => setOpen(true)}
                  >
                    <SlidersHorizontal size={16} aria-hidden="true" />
                    <span>Filters</span>
                    {activeFilterCount > 0 ? (
                      <span className="vv-filter-total">{activeFilterCount}</span>
                    ) : null}
                  </button>
                  <select
                    aria-label="Sort products"
                    value={sort}
                    onChange={(e) => setSort(e.target.value)}
                  >
                    {["Nearest stock", "New arrivals", "Price ↑", "Price ↓"].map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                  {activeFilterCount > 0 || q || onlySaved ? (
                    <button type="button" onClick={reset}>
                      Clear All
                    </button>
                  ) : null}
                </div>
                <div className="strip">
                  {[
                    ["featured", "Featured", (p) => p.isFeatured],
                    ["popular", "Popular", (p) => p.isBestseller],
                    [
                      "sale",
                      "Offers",
                      (p) => Number(p.baseSellingPrice) > Number(p.sellingPrice),
                    ],
                  ]
                    .filter(([, , fn]) => catalog.some(fn))
                    .map(([k, t]) => (
                      <button
                        key={k}
                        aria-pressed={filters.edit === k}
                        onClick={() => choose("edit", filters.edit === k ? "" : k)}
                      >
                        {t}
                      </button>
                    ))}
                </div>

                {activeFilterChips.length > 0 ? (
                  <div className="vv-active-chips" aria-label="Active filters">
                    {activeFilterChips.map((chip) => (
                      <button
                        key={chip.key}
                        type="button"
                        className="vv-active-chip"
                        onClick={chip.onRemove}
                        aria-label={`Remove ${chip.label}`}
                      >
                        <span>{chip.label}</span>
                        <X size={13} aria-hidden="true" />
                      </button>
                    ))}
                  </div>
                ) : null}

                <div className="listing vv-listing-with-sidebar">
                  {catalog.length > 0 || activeFilterCount > 0 ? (
                    <FilterSidebar
                      storeType={shop.storeType}
                      options={options}
                      filters={filters}
                      onChangeFilters={(updater) => {
                        setFilters(updater);
                        setLimit(defaultLimit);
                      }}
                      onReset={reset}
                      coords={coords}
                      currency={shop.currency || "INR"}
                      mobileOpen={open}
                      onCloseMobile={() => setOpen(false)}
                      accountLinks={accountLinks}
                      resultCount={results.length}
                    />
                  ) : null}
                  <div className="results">
                    {results.length ? (
                      <div className="cards">{results.slice(0, limit).map(card)}</div>
                    ) : (
                      <div className="empty">
                        <Package />
                        <h3>
                          {catalog.length
                            ? "No matching products"
                            : "No products published yet"}
                        </h3>
                        {catalog.length > 0 && (
                          <button type="button" onClick={reset}>
                            Browse all products
                          </button>
                        )}
                      </div>
                    )}
                    {limit < results.length && (
                      <button type="button" className="cta" onClick={() => setLimit(limit + 24)}>
                        Show more
                      </button>
                    )}
                  </div>
                </div>
              </section>
              {midPageBanners.length > 0 ? (
                <BannerCarousel
                  banners={midPageBanners}
                  carouselSettings={shop.carouselSettings}
                  shopName={shop.shopName}
                  variant="mid"
                />
              ) : null}
              {type === "tech" && (
                <section id="compare">
                  <h2>
                    <Scale /> Compare devices
                  </h2>
                  {!selected.length ? (
                    <p>Select up to three products to compare.</p>
                  ) : (
                    <div className="table">
                      <table>
                        <thead>
                          <tr>
                            <th>Specification</th>
                            {selected.map((p) => (
                              <th key={p.id}>{p.name}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {[
                            "Price",
                            ...keys.filter((k) => selected.some((p) => values(p, k).length)),
                          ].map((k) => (
                            <tr key={k}>
                              <th>{label(k)}</th>
                              {selected.map((p) => (
                                <td key={p.id}>
                                  {k === "Price"
                                    ? money(p.sellingPrice)
                                    : values(p, k).join(", ") || "—"}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      <button onClick={() => setCompare([])}>Clear comparison</button>
                    </div>
                  )}
                </section>
              )}
              {!!selected.length && (
                <a className="floating" href="#compare">
                  Compare ({selected.length}) ↓
                </a>
              )}

            </main>
          ) : active ? (
            <Detail {...{ design, type, keys, money, coords, locate, save, base, account }} pickup={shop.pickup} slug={shop.slug} p={active} />
          ) : (
            <main className="aux">{children}</main>
          )}

          {mobileMenuOpen ? (
            <div
              className="vv-mobile-nav-backdrop"
              onClick={(e) => {
                if (e.target === e.currentTarget) setMobileMenuOpen(false);
              }}
            >
              <nav
                className="vv-mobile-nav-drawer"
                role="dialog"
                aria-modal="true"
                aria-label="Store navigation"
              >
                <div className="vv-mobile-nav-head">
                  <strong>{shop.shopName}</strong>
                  <button
                    type="button"
                    className="vv-mobile-nav-close"
                    aria-label="Close navigation menu"
                    autoFocus
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    <X size={19} aria-hidden="true" />
                  </button>
                </div>

                <div className="vv-mobile-nav-auth">
                  {account?.signedIn ? (
                    <>
                      <div className="vv-mobile-nav-user">
                        <strong>{account.customerName || "Customer"}</strong>
                        {account.customerEmail ? <small>{account.customerEmail}</small> : null}
                      </div>
                      <div className="vv-mobile-nav-auth-btns">
                        <a href={`${base}/account`} onClick={() => setMobileMenuOpen(false)}>
                          My Account
                        </a>
                        <button
                          type="button"
                          disabled={loggingOut}
                          onClick={() => {
                            setMobileMenuOpen(false);
                            setLogoutOpen(true);
                          }}
                        >
                          <LogOut size={15} aria-hidden="true" />
                          <span>Log Out</span>
                        </button>
                      </div>
                    </>
                  ) : (
                    <div className="vv-mobile-nav-auth-btns">
                      <a
                        className="vv-auth-login"
                        href={loginHref}
                        onClick={() => setMobileMenuOpen(false)}
                      >
                        <LogIn size={16} aria-hidden="true" />
                        <span>Login</span>
                      </a>
                      <a
                        className="vv-auth-signup"
                        href={registerHref}
                        onClick={() => setMobileMenuOpen(false)}
                      >
                        <UserPlus size={16} aria-hidden="true" />
                        <span>Sign Up</span>
                      </a>
                    </div>
                  )}
                </div>

                <div className="vv-mobile-nav-links">
                  <a
                    href={base}
                    onClick={() => {
                      setMobileMenuOpen(false);
                      if (home) reset();
                    }}
                  >
                    Home
                  </a>
                  <a
                    href={`${base}#list`}
                    onClick={() => {
                      setMobileMenuOpen(false);
                      if (home) reset();
                    }}
                  >
                    Browse Products
                  </a>
                  <a href={`${base}?saved=1#list`} onClick={() => setMobileMenuOpen(false)}>
                    Saved Products ({saved.length})
                  </a>
                  <a href={`${base}/contact`} onClick={() => setMobileMenuOpen(false)}>
                    Contact Us
                  </a>
                  {Array.isArray(shop.navPages) &&
                    shop.navPages.map((pg) => (
                      <a
                        key={pg.slug}
                        href={`${base}/pages/${pg.slug}`}
                        onClick={() => setMobileMenuOpen(false)}
                      >
                        {pg.title}
                      </a>
                    ))}
                </div>

                {options.category?.length > 0 ? (
                  <div className="vv-mobile-nav-cats">
                    <small>Categories</small>
                    <div className="vv-mobile-nav-cat-list">
                      {options.category.slice(0, 12).map((catName) => (
                        <button
                          key={catName}
                          type="button"
                          onClick={() => {
                            choose("category", catName);
                            setMobileMenuOpen(false);
                            if (home) {
                              document.getElementById("list")?.scrollIntoView({ behavior: "smooth" });
                            } else {
                              window.location.assign(`${base}?f_category=${encodeURIComponent(catName)}#list`);
                            }
                          }}
                        >
                          {catName}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}
              </nav>
            </div>
          ) : null}

          <StorefrontFooter
            shop={shop}
            type={type}
            base={base}
            home={home}
            hasProducts={catalog.length > 0}
            hasFeatured={catalog.some((p) => p.isFeatured)}
            hasNewArrivals={catalog.length > 0}
            onSelectCategory={(catName) => choose("category", catName)}
            onFilterCollection={(kind) => {
              if (kind === "new") setSort("New arrivals");
              else if (kind === "featured") choose("edit", "featured");
            }}
            onBrowseAll={reset}
          />
          {logoutOpen ? (
            <LogoutConfirmationDialog
              open={logoutOpen}
              confirmLabel="Yes, Logout"
              onCancel={() => setLogoutOpen(false)}
              onConfirm={handleLogout}
            />
          ) : null}
        </div>
      </div>
    </StoreContext.Provider>
  );
}
