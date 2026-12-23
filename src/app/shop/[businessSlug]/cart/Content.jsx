"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ShoppingBag, MapPin, ShieldCheck, ArrowRight } from "lucide-react";
import { useStore, useStoreCart } from "@/components/shop/RetailContext";
import { getMaxAllowedQuantity } from "@/components/shop/PublicCartContext";

export default function PublicCartPage() {
  const { shop, url, canOrder, products, money } = useStore();
  const { items, blocked, subtotal, updateQuantity, removeItem, hydrated } =
    useStoreCart();

  const [quote, setQuote] = useState(null);
  const [quoting, setQuoting] = useState(false);
  const [quoteError, setQuoteError] = useState("");
  const [quoteStale, setQuoteStale] = useState(false);
  const [quoteRetryTick, setQuoteRetryTick] = useState(0);

  const itemsKey = useMemo(
    () =>
      JSON.stringify(
        items.map((i) => ({
          productId: i.productId,
          quantity: Number(i.quantity || 0),
        })),
      ),
    [items],
  );

  useEffect(() => {
    if (!hydrated) return;
    if (items.length === 0) {
      setQuote(null);
      setQuoting(false);
      setQuoteError("");
      setQuoteStale(false);
      return;
    }

    let cancelled = false;
    const controller = new AbortController();
    const requestItems = JSON.parse(itemsKey);

    setQuoting(true);
    setQuoteError("");
    setQuoteStale(true);

    fetch(`/api/v1/public/shop/${shop.slug}/cart-quote`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        branch: shop.branch || "",
        items: requestItems,
      }),
    })
      .then(async (r) => {
        const res = await r.json().catch(() => null);
        if (!r.ok || !res?.ok || !res?.data) {
          const message =
            (typeof res?.error === "string" && res.error) ||
            res?.error?.message ||
            res?.message ||
            "Unable to update cart totals.";
          throw new Error(message);
        }
        return res.data;
      })
      .then((data) => {
        if (cancelled) return;
        setQuote({
          subtotal: Number(data.subtotal ?? 0),
          discountTotal: Number(data.discountTotal ?? 0),
          taxTotal: Number(data.taxTotal ?? 0),
          cgstAmount: Number(data.cgstAmount ?? 0),
          sgstAmount: Number(data.sgstAmount ?? 0),
          igstAmount: Number(data.igstAmount ?? 0),
          cessAmount: Number(data.cessAmount ?? 0),
          shippingFee: Number(data.shippingFee ?? 0),
          grandTotal: Number(data.grandTotal ?? 0),
          supplyType: data.supplyType || "INTRA_STATE",
          gstRegistered: Boolean(data.gstRegistered),
        });
        setQuoteStale(false);
        setQuoteError("");
      })
      .catch((err) => {
        if (cancelled || err?.name === "AbortError") return;
        setQuoteError(err?.message || "Unable to update cart totals.");
      })
      .finally(() => {
        if (!cancelled) setQuoting(false);
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [hydrated, itemsKey, items.length, shop.slug, shop.branch, quoteRetryTick]);

  if (!hydrated) {
    return (
      <div className="min-h-[70vh] bg-background px-4 py-8">
        <div className="mx-auto max-w-5xl">
          <div className="vv-skeleton h-40 rounded-2xl border border-border" />
        </div>
      </div>
    );
  }

  const totalCount = items.reduce((sum, i) => sum + Number(i.quantity || 0), 0);
  const displaySubtotal = quote ? quote.subtotal : subtotal;
  const displayTax = quote ? quote.taxTotal : 0;
  const displayDiscount = quote ? quote.discountTotal : 0;
  const displayShipping = quote ? quote.shippingFee : null;
  const displayTotal = quote ? quote.grandTotal : subtotal;

  return (
    <div className="min-h-[75vh] bg-[var(--wash)] px-4 py-8 text-[var(--ink)] sm:px-6">
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--line)] pb-4">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--ink)] sm:text-3xl">
              Shopping Cart{" "}
              <span className="text-sm font-medium text-[var(--body)] tabular-nums">
                ({totalCount} {totalCount === 1 ? "item" : "items"})
              </span>
            </h1>
            {shop.activeBranch?.name ? (
              <p className="mt-1 inline-flex items-center gap-1.5 text-xs font-medium text-[var(--body)]">
                <MapPin className="size-3.5 text-[var(--brand)]" aria-hidden="true" />
                <span>Fulfilling from <strong className="text-[var(--ink)]">{shop.activeBranch.name}</strong></span>
              </p>
            ) : null}
          </div>
          <Link
            href={url()}
            className="text-sm font-semibold text-[var(--brand)] hover:underline"
          >
            ← Continue Shopping
          </Link>
        </div>

        {items.length === 0 ? (
          <div className="mt-8 rounded-[var(--radius-card)] border border-dashed border-[var(--line-strong)] bg-[var(--surface)] px-6 py-14 text-center shadow-card">
            <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-[var(--tint)] text-[var(--brand)]">
              <ShoppingBag className="size-6" aria-hidden="true" />
            </div>
            <p className="font-display mt-4 text-lg font-bold text-[var(--ink)]">
              Your shopping cart is empty
            </p>
            <p className="mt-1 text-sm text-[var(--body)]">
              Explore our catalog and add items to get started.
            </p>
            <Link
              href={url()}
              className="mt-6 inline-flex items-center gap-2 rounded-[var(--radius-control)] bg-[var(--brand)] px-6 py-2.5 text-sm font-semibold text-white shadow-card transition hover:opacity-90"
            >
              Browse Products
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
        ) : (
          <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,65fr)_minmax(0,35fr)] lg:items-start">
            <div className="space-y-3.5">
              {items.map((item) => {
                const product = products.find((p) => p.id === item.productId);
                const maxAllowed = product ? getMaxAllowedQuantity(product) : 0;
                const inStock = Boolean(product?.inStock);
                const lineTotal = Number(item.sellingPrice || 0) * Number(item.quantity || 0);

                return (
                  <article
                    key={`${item.productId}:${item.variantId || ""}`}
                    className="flex flex-col gap-4 rounded-2xl border border-border bg-surface p-4 shadow-card sm:flex-row sm:items-center"
                  >
                    <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-border bg-surface-muted">
                      {item.imageUrl || product?.imageUrl ? (
                        <img
                          src={item.imageUrl || product?.imageUrl}
                          alt={item.name}
                          width={80}
                          height={80}
                          loading="lazy"
                          decoding="async"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-xs text-ink-subtle">
                          No image
                        </div>
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <Link
                        href={url(`/product/${item.productId}`)}
                        className="text-sm font-bold text-ink hover:text-primary hover:underline"
                      >
                        {item.name}
                      </Link>
                      <div className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-ink-muted">
                        {item.variantLabel && <span>Variant: {item.variantLabel}</span>}
                        {(item.sku || product?.sku) && (
                          <span>SKU: {item.sku || product?.sku}</span>
                        )}
                      </div>
                      <p className="mt-1 text-xs font-medium text-ink-muted">
                        Unit price: {money(item.sellingPrice)}
                      </p>
                      <p
                        className={`mt-1 text-xs font-semibold ${
                          inStock ? "text-success" : "text-danger"
                        }`}
                      >
                        {inStock
                          ? `In stock (${product?.availableStock ?? "Available"})`
                          : "Out of stock"}
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-4 sm:flex-col sm:items-end">
                      <p className="text-sm font-bold text-ink tabular-nums">
                        {money(lineTotal)}
                      </p>
                      <div className="flex items-center gap-2">
                        <div className="inline-flex items-center rounded-control border border-border bg-surface">
                          <button
                            type="button"
                            aria-label="Decrease quantity"
                            onClick={() =>
                              updateQuantity(
                                item.productId,
                                item.quantity - 1,
                                item.variantId
                              )
                            }
                            className="px-2.5 py-1 text-sm font-semibold text-ink hover:bg-surface-muted"
                          >
                            −
                          </button>
                          <span className="min-w-[2rem] text-center text-xs font-bold text-ink tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            aria-label="Increase quantity"
                            disabled={!inStock || item.quantity >= maxAllowed}
                            onClick={() =>
                              updateQuantity(
                                item.productId,
                                item.quantity + 1,
                                item.variantId
                              )
                            }
                            className="px-2.5 py-1 text-sm font-semibold text-ink hover:bg-surface-muted disabled:opacity-40"
                          >
                            +
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeItem(item.productId, item.variantId)}
                          className="text-xs font-semibold text-danger hover:underline"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            <aside className="lg:sticky lg:top-24">
              <div className="rounded-[var(--radius-card)] border border-[var(--line)] bg-[var(--surface)] p-5 shadow-card sm:p-6">
                <h2 className="border-b border-[var(--line)] pb-3 font-display text-base font-bold text-[var(--ink)]">
                  Order Summary
                </h2>
                <dl className="mt-4 space-y-2.5 text-sm tabular-nums">
                  <div className="flex justify-between text-ink-muted">
                    <dt>Item Subtotal</dt>
                    <dd className="font-semibold text-ink">
                      {money(displaySubtotal)}
                    </dd>
                  </div>
                  {displayDiscount > 0 && (
                    <div className="flex justify-between text-success">
                      <dt>Discount</dt>
                      <dd>−{money(displayDiscount)}</dd>
                    </div>
                  )}
                  {quote && quote.cgstAmount > 0 && (
                    <div className="flex justify-between text-ink-muted">
                      <dt>CGST</dt>
                      <dd>{money(quote.cgstAmount)}</dd>
                    </div>
                  )}
                  {quote && quote.sgstAmount > 0 && (
                    <div className="flex justify-between text-ink-muted">
                      <dt>SGST</dt>
                      <dd>{money(quote.sgstAmount)}</dd>
                    </div>
                  )}
                  {quote && quote.igstAmount > 0 && (
                    <div className="flex justify-between text-ink-muted">
                      <dt>IGST</dt>
                      <dd>{money(quote.igstAmount)}</dd>
                    </div>
                  )}
                  {quote &&
                    displayTax > 0 &&
                    quote.cgstAmount === 0 &&
                    quote.sgstAmount === 0 &&
                    quote.igstAmount === 0 && (
                      <div className="flex justify-between text-ink-muted">
                        <dt>Tax</dt>
                        <dd>{money(displayTax)}</dd>
                      </div>
                    )}
                  <div className="flex justify-between text-ink-muted">
                    <dt>Shipping</dt>
                    <dd className={displayShipping === null ? "text-xs text-ink-subtle" : "font-semibold text-ink"}>
                      {displayShipping === null ? "Calculated at checkout" : money(displayShipping)}
                    </dd>
                  </div>
                  <div className="flex justify-between border-t border-border pt-3 text-base font-bold text-ink">
                    <dt>Estimated Total</dt>
                    <dd>{quoting ? "Updating..." : money(displayTotal)}</dd>
                  </div>
                </dl>

                {quoteError && (
                  <div className="mt-3 flex items-center justify-between gap-2 rounded-xl bg-warning-50 px-3 py-2 text-xs text-warning-700">
                    <span>{quoteError}</span>
                    <button
                      type="button"
                      onClick={() => setQuoteRetryTick((n) => n + 1)}
                      className="shrink-0 font-semibold underline"
                    >
                      Retry
                    </button>
                  </div>
                )}
                {!quoting && quoteStale && !quoteError && quote && (
                  <p className="mt-2 text-xs text-ink-muted">
                    Refreshing totals...
                  </p>
                )}

                {blocked && (
                  <p className="mt-3 rounded-xl bg-danger-50 px-3 py-2 text-xs font-medium text-danger">
                    Some items are out of stock or exceed available quantity. Please update your cart.
                  </p>
                )}

                <Link
                  href={blocked || !canOrder ? "#" : url("/checkout")}
                  aria-disabled={blocked || !canOrder}
                  className={`mt-5 flex w-full items-center justify-center gap-2 rounded-[var(--radius-control)] px-4 py-3 text-sm font-semibold text-white shadow-card transition ${
                    blocked || !canOrder
                      ? "pointer-events-none bg-disabled text-on-disabled"
                      : "bg-[var(--brand)] hover:opacity-90"
                  }`}
                >
                  <span>Proceed to Checkout</span>
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
                <p className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-[var(--body)]">
                  <ShieldCheck className="size-3.5 text-[var(--brand)]" aria-hidden="true" />
                  <span>Verified GST &amp; branch inventory check</span>
                </p>
              </div>
            </aside>
          </div>
        )}
      </div>
    </div>
  );
}
