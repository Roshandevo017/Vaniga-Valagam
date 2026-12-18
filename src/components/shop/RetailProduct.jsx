"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Eye, X } from "lucide-react";
import { ModalDialog } from "@/components/ui/ModalDialog";
import { useStore, Photo, Icon } from "./RetailContext";
import { resolveCanonicalThemeId } from "@/lib/business-theme/config";
import { usePublicCart, getMaxAllowedQuantity } from "./PublicCartContext";
import { extractProductAttributes } from "@/lib/shop/filters";
import { getStoreTypeTemplate } from "@/lib/shop/store-types";

export function isPrescriptionRequiredProduct(product) {
  const raw = product?.attributes?.prescriptionRequired;
  if (typeof raw === "boolean") return raw;
  const s = String(raw || "").trim().toLowerCase();
  return s === "yes" || s === "true" || s === "required" || s === "rx";
}

export const discount = (p) =>
  p.baseSellingPrice > p.sellingPrice
    ? Math.floor(
        (100 * (p.baseSellingPrice - p.sellingPrice)) / p.baseSellingPrice,
      )
    : 0;
export function Price({ p }) {
  const { money } = useStore();
  return (
    <div className="price">
      <strong>{money(p.sellingPrice)}</strong>
      {p.baseSellingPrice > p.sellingPrice && (
        <del>{money(p.baseSellingPrice)}</del>
      )}
    </div>
  );
}
export function Stock({ p }) {
  const { shop } = useStore();
  const back = p.availabilityMode === "ALLOW_BACKORDER" && !p.availableStock;
  const otherCount = Number(p.availableAtOtherBranchesCount || 0);
  const label = !p.inStock
    ? otherCount > 1
      ? "Available at multiple branches"
      : otherCount === 1
        ? "Available at another branch"
        : "Out of Stock"
    : back
      ? "Available on backorder"
      : p.isLowStock && shop.operations.stockVisibility
        ? "Low Stock"
        : otherCount > 0
          ? "In Stock · Available at multiple branches"
          : "In Stock";

  return (
    <span
      className={
        "stock " +
        (!p.inStock
          ? otherCount > 0
            ? "low"
            : "out"
          : back || (p.isLowStock && shop.operations.stockVisibility)
            ? "low"
            : "")
      }
    >
      {label}
    </span>
  );
}
export function Rating({ p }) {
  return (
    p.score?.count > 0 && (
      <span className="rating">
        ★ {(p.score.sum / p.score.count).toFixed(1)} · {p.score.count}
      </span>
    )
  );
}
export function Heart({ p }) {
  const { saved, toggle, busy } = useStore();
  return (
    <button
      type="button"
      className="icon heart"
      aria-label={"Wishlist " + p.name}
      disabled={busy}
      aria-pressed={saved.has(p.id)}
      onClick={() => toggle(p.id)}
    >
      <Icon name="heart" filled={saved.has(p.id)} size={18} />
    </button>
  );
}
export function WhatsApp({ p, enquire = false, label }) {
  const { shop, url } = useStore();
  const number = String(shop.contact.phone || "").replace(/\D/g, "");
  const to =
    number.length === 10 && shop.currency === "INR" ? "91" + number : number;
  if (enquire && !to)
    return shop.contact.email ? (
      <a
        className="action"
        href={
          "mailto:" +
          shop.contact.email +
          "?subject=" +
          encodeURIComponent(p.name)
        }
      >
        Enquire by email
      </a>
    ) : (
      <button disabled className="action">
        Ordering paused
      </button>
    );
  const path = url("/product/" + p.id);
  return (
    <a
      className={enquire ? "action" : label ? "inlineShare" : "icon"}
      aria-label={enquire ? "Enquire on WhatsApp" : "Share on WhatsApp"}
      href={
        "https://wa.me/" +
        (enquire ? to : "") +
        "?text=" +
        encodeURIComponent(p.name + " " + path)
      }
      target="_blank"
      rel="noopener noreferrer"
      onClick={(e) => {
        e.currentTarget.href =
          "https://wa.me/" +
          (enquire ? to : "") +
          "?text=" +
          encodeURIComponent(
            (enquire ? "I'm interested in " : "") +
              p.name +
              " " +
              location.origin +
              path,
          );
      }}
    >
      <Icon name="chat" size={17} />
      {enquire ? "Enquire on WhatsApp" : label}
    </a>
  );
}

function Stepper({ value, min, max, change }) {
  return (
    <div className="stepper">
      <button
        aria-label="Decrease quantity"
        disabled={value <= min}
        onClick={() => change(value - 1)}
      >
        <Icon name="minus" size={16} />
      </button>
      <output>{value}</output>
      <button
        aria-label="Increase quantity"
        disabled={value >= max}
        onClick={() => change(value + 1)}
      >
        <Icon name="plus" size={16} />
      </button>
    </div>
  );
}

export function Purchase({
  p,
  detail = false,
  list = false,
  variant = "",
  qty = 1,
  setQty,
  rxVerified = false,
}) {
  const { shop, url, canOrder, notify } = useStore();
  const { items, addItem, updateQuantity, changeVariant, hydrated } = usePublicCart();
  const router = useRouter();
  const item = items.find((i) => i.productId === p.id);
  const count = item?.quantity || 0;
  const max = getMaxAllowedQuantity(p);
  const remaining = Math.max(0, max - count);
  const requiresRx = shop.storeType === "pharmacy_medical" && isPrescriptionRequiredProduct(p);
  if (requiresRx && !detail) {
    return (
      <Link className="action" href={url("/product/" + p.id)}>
        Rx Required · View Details
      </Link>
    );
  }
  if (requiresRx && detail && !rxVerified) {
    return (
      <button disabled className="action" title="Prescription verification required">
        Prescription Verification Required
      </button>
    );
  }
  if (!p.inStock)
    return p.availableAtOtherBranchesCount > 0 && !detail ? (
      <Link className="action alt" href={url("/product/" + p.id)}>
        Check {p.availableAtOtherBranchesCount} other{" "}
        {p.availableAtOtherBranchesCount === 1 ? "branch" : "branches"}
      </Link>
    ) : (
      <button disabled className="action">
        {p.availableAtOtherBranchesCount > 0 ? "Unavailable at Selected Branch" : "Out of Stock"}
      </button>
    );
  if (!canOrder) return <WhatsApp p={p} enquire />;
  if (!detail && p.variants.length)
    return (
      <Link className="action" href={url("/product/" + p.id)}>
        Choose options
      </Link>
    );
  if (count && variant && variant !== item.variant)
    return (
      <button className="action" onClick={() => {
        changeVariant(p.id, variant);
        notify("Cart updated");
      }}>
        Update option for {count} in cart
      </button>
    );
  if (list && count)
    return (
      <Stepper
        min={0}
        max={max}
        value={count}
        change={(n) => (n > count ? addItem(p) : updateQuantity(p.id, n))}
      />
    );
  if (count >= max)
    return (
      <Link className="action" href={url("/cart")}>
        View cart ({count})
      </Link>
    );
  function add(buy) {
    addItem({ ...p, variant }, Math.min(qty, remaining));
    if (buy) router.push(url("/checkout"));
    else notify(p.name + " added to cart");
    setQty?.(1);
  }
  return (
    <div className={detail ? "purchase" : "buy"}>
      {detail && (
        <Stepper
          min={1}
          max={remaining}
          value={Math.min(qty, remaining)}
          change={setQty}
        />
      )}
      <button
        className="action"
        disabled={!hydrated}
        onClick={() => add(false)}
      >
        <Icon name="bag" size={17} />
        Add to Cart
      </button>
      {detail && (
        <button
          className="action alt"
          disabled={!hydrated}
          onClick={() => add(true)}
        >
          Buy Now
        </button>
      )}
    </div>
  );
}

const COLOR_MAP = {
  black: "#18181b",
  white: "#fafaf9",
  silver: "#cbd5e1",
  grey: "#71717a",
  gray: "#71717a",
  gold: "#d4af37",
  champagne: "#b79b69",
  blue: "#2563eb",
  navy: "#1e3a8a",
  green: "#166534",
  emerald: "#124c3c",
  red: "#dc2626",
  burgundy: "#56343d",
  maroon: "#7f1d1d",
  pink: "#ec4899",
  blush: "#e8d8d2",
  beige: "#d6c7b2",
  brown: "#78350f",
  terracotta: "#b95e40",
  olive: "#657451",
  yellow: "#eab308",
  amber: "#e5a64b",
  purple: "#7c3aed",
};

function resolveSwatchHex(label) {
  const lower = String(label || "").trim().toLowerCase();
  if (/^#[0-9a-f]{3,6}$/i.test(lower)) return lower;
  for (const [key, hex] of Object.entries(COLOR_MAP)) {
    if (lower.includes(key)) return hex;
  }
  return null;
}

function QuickViewModal({ p, href, onClose }) {
  const variants = Array.isArray(p.variants) ? p.variants : [];
  const [selectedVariant, setSelectedVariant] = useState(
    variants[0]?.name || variants[0] || ""
  );
  const [qty, setQty] = useState(1);
  const imgs = [p.imageUrl, ...(p.galleryImages || [])].filter(Boolean);
  const [activeImg, setActiveImg] = useState(imgs[0] || "");
  const off = discount(p);

  return (
    <ModalDialog
      labelledBy={`quickview-title-${p.id}`}
      onDismiss={onClose}
      className="m-auto w-[min(780px,calc(100vw-1.5rem))] overflow-hidden rounded-[24px] border border-[var(--line)] bg-[var(--surface)] p-0 text-[var(--ink)] shadow-elevated backdrop:bg-[#0C2922]/55 backdrop:backdrop-blur-[4px]"
    >
      <div className="relative grid gap-5 p-5 sm:grid-cols-2 sm:p-6">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close quick view"
          className="absolute right-4 top-4 z-10 grid size-9 place-items-center rounded-full border border-[var(--line)] bg-[var(--surface)] text-[var(--ink-muted)] transition hover:bg-[var(--tint)] hover:text-[var(--ink)]"
        >
          <X size={17} aria-hidden="true" />
        </button>

        <div className="space-y-2.5">
          <div className="relative aspect-square overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--wash)] p-4">
            <Photo src={activeImg || p.imageUrl || p.galleryImages?.[0]} alt={p.name} eager />
            {off > 0 ? <span className="deal">{off}% OFF</span> : null}
          </div>
          {imgs.length > 1 ? (
            <div className="flex gap-2 overflow-x-auto pb-1">
              {imgs.slice(0, 4).map((src, idx) => (
                <button
                  key={`${src}-${idx}`}
                  type="button"
                  onClick={() => setActiveImg(src)}
                  className={`size-14 shrink-0 overflow-hidden rounded-xl border p-1 ${
                    activeImg === src ? "border-[var(--brand)]" : "border-[var(--line)]"
                  }`}
                >
                  <Photo src={src} alt="" />
                </button>
              ))}
            </div>
          ) : null}
        </div>

        <div className="flex flex-col gap-3 pr-2">
          <div className="flex items-center justify-between gap-2 pr-8">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--brand)]">
              {[p.brand, p.category].filter(Boolean).join(" · ")}
            </span>
            <Heart p={p} />
          </div>
          <h2 id={`quickview-title-${p.id}`} className="font-display text-xl font-bold leading-snug text-[var(--ink)]">
            {p.name}
          </h2>
          <div className="flex flex-wrap items-center gap-2.5">
            <Price p={p} />
            {off > 0 ? <span className="saving">Save {off}%</span> : null}
          </div>
          <div className="availability">
            <Stock p={p} />
            <Rating p={p} />
          </div>
          {p.description ? (
            <p className="line-clamp-3 text-xs leading-relaxed text-[var(--body)]">
              {p.description}
            </p>
          ) : null}

          {variants.length > 0 ? (
            <div className="space-y-1.5">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-[var(--body)]">
                Select Option
              </span>
              <div className="flex flex-wrap gap-1.5">
                {variants.map((v, idx) => {
                  const vName = typeof v === "string" ? v : v.name || v.label || `Option ${idx + 1}`;
                  return (
                    <button
                      key={`${vName}-${idx}`}
                      type="button"
                      onClick={() => setSelectedVariant(vName)}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                        selectedVariant === vName
                          ? "border-[var(--brand)] bg-[var(--tint)] text-[var(--brand)]"
                          : "border-[var(--line)] bg-[var(--surface)] text-[var(--ink)]"
                      }`}
                    >
                      {vName}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          <div className="mt-auto space-y-2.5 pt-2">
            <Purchase p={p} detail variant={selectedVariant} qty={qty} setQty={setQty} />
            <Link
              href={href}
              onClick={onClose}
              className="inline-flex w-full items-center justify-center rounded-xl border border-[var(--line-strong)] py-2.5 text-xs font-semibold text-[var(--ink)] transition hover:bg-[var(--tint)]"
            >
              View Full Details →
            </Link>
          </div>
        </div>
      </div>
    </ModalDialog>
  );
}

export function ProductCard({ p, list = false }) {
  const { url, shop, compareIds, toggleCompare } = useStore();
  const [quickOpen, setQuickOpen] = useState(false);
  const href = url("/product/" + p.id);
  const config = shop.design.productCard;
  const storeTypeTpl = getStoreTypeTemplate(shop.storeType);
  const isCompared = Array.isArray(compareIds) && compareIds.includes(p.id);
  const { productAttrs, variantAttrSets } = extractProductAttributes(p);
  const requiresRx = shop.storeType === "pharmacy_medical" && isPrescriptionRequiredProduct(p);
  const variantsList = Array.isArray(p.variants) ? p.variants : [];
  const firstVariantName =
    typeof variantsList[0] === "string"
      ? variantsList[0]
      : variantsList[0]?.name || variantsList[0]?.label || "";

  const specPills = [];
  const cardSpecKeys = storeTypeTpl.cardConfig?.specKeys || ["color", "size", "material"];
  for (const key of cardSpecKeys) {
    const val = productAttrs[key] || (variantAttrSets[key] && [...variantAttrSets[key]][0]);
    if (val && specPills.length < 3) specPills.push(val);
  }

  const showSwatches = storeTypeTpl.cardConfig?.showColorSwatches !== false;
  const colorOptions = showSwatches
    ? variantAttrSets.color
      ? [...variantAttrSets.color]
      : productAttrs.color
        ? [productAttrs.color]
        : []
    : [];
  const swatchColors = colorOptions
    .map((c) => ({ label: c, hex: resolveSwatchHex(c) }))
    .filter((c) => c.hex)
    .slice(0, 5);

  return (
    <article className="product">
      <div className="productMedia">
        <Link href={href} aria-label={p.name}>
          <Photo src={p.imageUrl || p.galleryImages?.[0]} alt={p.name} />
        </Link>
        {discount(p) > 0 && <span className="deal">{discount(p)}% OFF</span>}
        {requiresRx && (
          <span className="absolute left-2.5 top-2.5 rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-rose-700">
            Rx Required
          </span>
        )}
        <button
          type="button"
          className="quickViewBtn"
          aria-label={`Quick view ${p.name}`}
          onClick={() => setQuickOpen(true)}
        >
          <Eye size={14} aria-hidden="true" />
          <span>Quick View</span>
        </button>
        <Heart p={p} />
      </div>
      <div className="productBody">
        <div className="micro">
          <span>{p.brand || (config.showCategory ? p.category : "")}</span>
          <div className="flex items-center gap-2">
            {toggleCompare && storeTypeTpl.cardConfig?.showCompare !== false ? (
              <button
                type="button"
                aria-pressed={isCompared}
                onClick={() => toggleCompare(p.id)}
                className={`rounded px-1.5 py-0.5 text-[10px] font-semibold transition ${
                  isCompared
                    ? "bg-primary text-on-primary"
                    : "border border-border bg-surface-muted text-ink-muted hover:text-ink"
                }`}
              >
                {isCompared ? "Comparing" : "+ Compare"}
              </button>
            ) : null}
            <WhatsApp p={p} />
          </div>
        </div>
        <h3>
          <Link href={href}>{p.name}</Link>
        </h3>
        {firstVariantName ? (
          <p className="text-[11px] font-medium text-ink-muted">
            {firstVariantName}
            {variantsList.length > 1 ? ` +${variantsList.length - 1} more` : ""}
          </p>
        ) : null}
        {config.showDescription && p.description && (
          <p className="mt-1 line-clamp-2 text-xs text-ink-muted">{p.description}</p>
        )}
        {specPills.length > 0 && (
          <div className="productSpecRow" aria-label="Key specifications">
            {specPills.map((spec) => (
              <span key={spec} className="productSpecPill">
                {spec}
              </span>
            ))}
          </div>
        )}
        {swatchColors.length > 0 && (
          <div className="productSwatches" aria-label="Available colors">
            {swatchColors.map((sw) => (
              <span
                key={sw.label}
                title={sw.label}
                className="productSwatch"
                style={{ backgroundColor: sw.hex }}
              />
            ))}
          </div>
        )}
        <Price p={p} />
        <div className="availability">
          {config.showStockBadge && <Stock p={p} />}
          <Rating p={p} />
        </div>
      </div>
      <div className="purchaseSlot">
        <Purchase p={p} list={list} />
        <div className="cardSecondaryActions">
          <Link href={href} className="viewDetailsLink">
            View Details
          </Link>
          <button
            type="button"
            className="quickViewTextBtn"
            onClick={() => setQuickOpen(true)}
          >
            Quick View
          </button>
        </div>
      </div>
      {quickOpen ? (
        <QuickViewModal p={p} href={href} onClose={() => setQuickOpen(false)} />
      ) : null}
    </article>
  );
}

export function ProductGrid({ items, list = false, rail = false }) {
  const { shop } = useStore();
  return (
    <div
      data-ratio={shop.design.productCard.imageRatio}
      data-columns={
        shop.hasPublishedDesign ? shop.design.productCard.columnsDesktop : 4
      }
      className={list ? "quick" : rail ? "products rail" : "products"}
    >
      {items.map((p) => (
        <ProductCard key={p.id} p={p} list={list} />
      ))}
    </div>
  );
}
