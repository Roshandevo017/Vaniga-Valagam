"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Icon, Photo, useStore } from "./RetailContext";
import {
  Price,
  Rating,
  Stock,
  WhatsApp,
  ProductGrid,
  Purchase,
  Heart,
  discount,
} from "./RetailProduct";
import { Trust } from "./RetailShell";
import ProductEngagement from "./ProductEngagement";
import { ATTRIBUTE_LABELS, extractProductAttributes } from "@/lib/shop/filters";

function Delivery({ subtotal }) {
  const { shop, money } = useStore();
  const [response, set] = useState("");
  const [busy, pending] = useState(false);
  async function check(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    pending(true);
    set("");
    try {
      const res = await fetch(
        "/api/v1/public/shop/" + shop.slug + "/shipping-quote",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            branch: shop.branch,
            pincode: form.get("pin"),
            state: form.get("state"),
            orderSubtotal: subtotal,
            fulfillmentType: "DELIVERY",
          }),
        },
      );
      const data = await res.json();
      const q = data.data?.quote;
      set(
        q
          ? [q.methodName, money(q.shippingFee), q.estimatedDeliveryText]
              .filter(Boolean)
              .join(" · ")
          : data.error?.message || "Delivery unavailable for this location.",
      );
    } catch {
      set("Unable to check delivery. Please try again.");
    } finally {
      pending(false);
    }
  }
  return (
    <form onSubmit={check} className="delivery" onChange={() => set("")}>
      <strong>Check delivery</strong>
      <div className="flex gap-2">
        <input
          name="pin"
          autoComplete="postal-code"
          aria-label="Pincode"
          placeholder="Pincode"
          inputMode="numeric"
          required
          pattern="[0-9]{6}"
          disabled={busy}
        />
        <input
          name="state"
          autoComplete="address-level1"
          aria-label="State"
          placeholder="State"
          disabled={busy}
        />
        <button disabled={busy} className="textLink">
          {busy ? "Checking…" : "Check"}
        </button>
      </div>
      <p role="status">{response}</p>
    </form>
  );
}

function Gallery({ p }) {
  const images = [...new Set([p.imageUrl, ...p.galleryImages].filter(Boolean))];
  const [current, pick] = useState(images[0]);
  const [zoom, set] = useState(false);
  const currentIdx = Math.max(0, images.indexOf(current));
  return (
    <div className="gallery">
      <button
        className={"largeImage " + (zoom ? "zoom" : "")}
        disabled={!current}
        aria-label="Zoom image"
        aria-pressed={zoom}
        onClick={() => set(!zoom)}
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          e.currentTarget.style.setProperty(
            "--point",
            ((e.clientX - r.left) / r.width) * 100 +
              "% " +
              ((e.clientY - r.top) / r.height) * 100 +
              "%",
          );
        }}
      >
        <Photo src={current} alt={p.name} eager />
        {images.length > 1 && (
          <span className="absolute bottom-3 left-3 rounded-full border border-border bg-surface/90 px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-ink backdrop-blur-sm">
            {currentIdx + 1} / {images.length}
          </span>
        )}
        {current && <Icon name="zoom" />}
      </button>
      {images.length > 1 && (
        <div className="thumbs">
          {images.map((src, i) => (
            <button
              key={src}
              aria-label={"Image " + (i + 1)}
              aria-pressed={current === src}
              onClick={() => {
                pick(src);
                set(false);
              }}
            >
              <Photo src={src} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function PublicProductDetailClient({ productId }) {
  const { shop, products, url, categories, recordRecentView } = useStore();
  const p = products.find((item) => item.id === productId);
  const [qty, setQty] = useState(1);
  const [index, choose] = useState(0);

  useEffect(() => {
    if (p?.id) {
      recordRecentView?.(p.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p?.id]);
  if (!p)
    return (
      <div className="blank">
        This product is unavailable. <Link href={url()}>Back to shop</Link>
      </div>
    );
  const related = products
    .filter(
      (item) =>
        item.id !== p.id && p.categoryId && p.categoryId === item.categoryId,
    )
    .slice(0, 8);
  const group = categories.find((c) => c.id === p.categoryId);
  const variants = p.variants.filter(Boolean);
  const label = (v) =>
    typeof v === "string"
      ? v
      : [
          v.name ||
            v.label ||
            [v.color, v.storage, v.size].filter(Boolean).join(" / "),
          v.sku,
        ]
          .filter(Boolean)
          .join(" · ");
  const selected = variants[index];
  const policy = shop.pages.find((page) => /return|refund/i.test(page.slug));
  const { productAttrs } = extractProductAttributes(p);
  const specRows = [
    ["Brand", p.brand],
    ["Category", group?.name],
    ["Unit", p.unit],
    ["HSN", p.hsnCode],
    ["GST", p.gstRate ? `${p.gstRate}% (${p.taxInclusive ? "Inclusive" : "Exclusive"})` : null],
    ...Object.entries(productAttrs).map(([k, v]) => [ATTRIBUTE_LABELS[k] || k, v]),
  ].filter(([, v]) => Boolean(v));
  return (
    <div className="wrap storefront">
      <nav className="crumb">
        <Link href={url()}>Home</Link> /{" "}
        {group && (
          <>
            <Link href={url("", { category: group.id })}>{group.name}</Link>{" "}
            /{" "}
          </>
        )}
        {p.name}
      </nav>
      <article className="detail">
        <Gallery p={p} />
        <div className="info">
          <div className="bar">
            <span className="eyebrow">{p.brand || group?.name}</span>
            <Heart p={p} />
          </div>
          <h1>{p.name}</h1>
          <div className="availability">
            {(selected?.sku || p.sku) && (
              <span>SKU {selected?.sku || p.sku}</span>
            )}
            <Rating p={p} />
          </div>
          <div className="flex items-center gap-3 flex-wrap">
            <Price p={p} />
            {discount(p) > 0 && <b className="saving">Save {discount(p)}%</b>}
            {p.gstRate > 0 && (
              <span className="text-xs font-medium text-ink-muted">
                {p.taxInclusive ? "Incl. of all taxes" : `+ ${p.gstRate}% GST`}
              </span>
            )}
          </div>
          <div className="availability">
            <Stock p={p} />
            {shop.activeBranch?.name}
            {p.maxOrderQuantity && (
              <span>Max {p.maxOrderQuantity} per order</span>
            )}
          </div>
          {!!variants.length && (
            <div className="chips">
              {variants.map((v, i) => (
                <button
                  key={i}
                  aria-pressed={i === index}
                  onClick={() => choose(i)}
                >
                  {label(v) || "Option " + (i + 1)}
                </button>
              ))}
            </div>
          )}
          <Purchase
            p={p}
            detail
            qty={qty}
            setQty={setQty}
            variant={selected ? label(selected) || "Option " + (index + 1) : ""}
          />
          <WhatsApp p={p} label="Share on WhatsApp" />
          {shop.shipping.isShippingEnabled && (
            <Delivery
              key={qty}
              subtotal={
                Math.round(
                  p.sellingPrice *
                    qty *
                    (p.taxInclusive ? 100 : 100 + p.gstRate),
                ) / 100
              }
            />
          )}
          {p.description && (
            <details open>
              <summary>Product description</summary>
              <p className="whitespace-pre-line">{p.description}</p>
            </details>
          )}
          <details open={specRows.length > 0}>
            <summary>Specifications</summary>
            <dl className="specTable">
              {specRows.map(([k, v]) => (
                <div key={k} className="contents">
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          </details>
          {!!p.branchAvailability.length && (
            <details>
              <summary>Branch availability</summary>
              {p.branchAvailability.map((b) => (
                <p key={b.branchId}>
                  {b.branchName} ·{" "}
                  {b.inStock
                    ? shop.operations.stockVisibility
                      ? b.availableStock + " available"
                      : "In Stock"
                    : "Out of Stock"}
                </p>
              ))}
            </details>
          )}
          <details>
            <summary>Return policy</summary>
            <p>
              Return request window: {shop.operations.returnWindowDays} days
              from purchase. {shop.payment.refundPolicyNote}
            </p>
            {policy && (
              <Link className="textLink" href={url("/pages/" + policy.slug)}>
                {policy.title}
              </Link>
            )}
          </details>
        </div>
      </article>
      <Trust />
      {related.length > 0 && (
        <section>
          <div className="bar">
            <h2>Related products</h2>
            {group && (
              <Link href={url("", { category: group.id })}>View All →</Link>
            )}
          </div>
          <ProductGrid items={related} rail />
        </section>
      )}
      <ProductEngagement
        reviews={p.reviews}
        slug={shop.slug}
        productId={p.id}
      />
    </div>
  );
}
