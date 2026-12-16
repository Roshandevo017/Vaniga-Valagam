"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useStore, Photo, Icon } from "./RetailContext";
import { usePublicCart, getMaxAllowedQuantity } from "./PublicCartContext";
import { extractProductAttributes } from "@/lib/shop/filters";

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
  return (
    <span
      className={
        "stock " + (!p.inStock ? "out" : back || p.isLowStock ? "low" : "")
      }
    >
      {!p.inStock
        ? "Out of Stock"
        : back
          ? "Available on backorder"
          : p.isLowStock && shop.operations.stockVisibility
            ? "Low Stock"
            : "In Stock"}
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
}) {
  const { url, canOrder, notify } = useStore();
  const { items, addItem, updateQuantity, changeVariant, hydrated } = usePublicCart();
  const router = useRouter();
  const item = items.find((i) => i.productId === p.id);
  const count = item?.quantity || 0;
  const max = getMaxAllowedQuantity(p);
  const remaining = Math.max(0, max - count);
  if (!p.inStock)
    return (
      <button disabled className="action">
        Out of Stock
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

export function ProductCard({ p, list = false }) {
  const { url, shop, compareIds, toggleCompare } = useStore();
  const href = url("/product/" + p.id);
  const config = shop.design.productCard;
  const themeId = shop.design.themeId || "classic";
  const isCompared = Array.isArray(compareIds) && compareIds.includes(p.id);
  const { productAttrs, variantAttrSets } = extractProductAttributes(p);

  const specPills = [];
  if (themeId === "modern" || themeId === "classic") {
    for (const key of ["ram", "storage", "processor", "processorModel", "displaySize", "connectivity"]) {
      const val = productAttrs[key] || (variantAttrSets[key] && [...variantAttrSets[key]][0]);
      if (val && specPills.length < 3) specPills.push(val);
    }
  }

  const colorOptions = variantAttrSets.color
    ? [...variantAttrSets.color]
    : productAttrs.color
      ? [productAttrs.color]
      : [];
  const swatchColors = colorOptions
    .map((c) => ({ label: c, hex: resolveSwatchHex(c) }))
    .filter((c) => c.hex)
    .slice(0, 5);

  return (
    <article className="product">
      <div className="productMedia">
        <Link href={href} aria-label={p.name}>
          <Photo src={p.imageUrl || p.galleryImages[0]} alt={p.name} />
        </Link>
        {discount(p) > 0 && <span className="deal">{discount(p)}% OFF</span>}
        <Heart p={p} />
      </div>
      <div className="productBody">
        <div className="micro">
          <span>{p.brand || (config.showCategory ? p.category : "")}</span>
          <div className="flex items-center gap-2">
            {toggleCompare ? (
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
      </div>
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
