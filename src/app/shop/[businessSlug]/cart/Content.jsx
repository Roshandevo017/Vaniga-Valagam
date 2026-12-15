"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useStore, useStoreCart } from "@/components/shop/RetailContext";
import { getMaxAllowedQuantity } from "@/components/shop/PublicCartContext";

export default function PublicCartPage() {
  const { shop, url, canOrder, products, money } = useStore();
  const { items, blocked, subtotal, updateQuantity, removeItem, hydrated } =
    useStoreCart();

  const [quote, setQuote] = useState(null);
  const [quoting, setQuoting] = useState(false);

  useEffect(() => {
    if (!hydrated || items.length === 0) {
      setQuote(null);
      return;
    }
    let cancelled = false;
    setQuoting(true);
    fetch(`/api/v1/public/shop/${shop.slug}/cart-quote`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        branch: shop.branch || "",
        items: items.map((i) => ({ productId: i.productId, quantity: i.quantity })),
      }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((res) => {
        if (!cancelled && res?.ok && res.data) {
          setQuote(res.data);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setQuoting(false);
      });
    return () => {
      cancelled = true;
    };
  }, [hydrated, items, shop.slug, shop.branch]);

  if (!hydrated) {
    return (
      <div className="min-h-[70vh] bg-[#FAF9F6] px-4 py-8">
        <div className="mx-auto max-w-5xl">
          <div className="h-40 animate-pulse rounded-xl border border-stone-200 bg-white" />
        </div>
      </div>
    );
  }

  const totalCount = items.reduce((sum, i) => sum + Number(i.quantity || 0), 0);
  const displaySubtotal = quote ? quote.subtotal : subtotal;
  const displayTax = quote ? quote.taxTotal : 0;
  const displayDiscount = quote ? quote.discountTotal : 0;
  const displayTotal = quote ? quote.grandTotal : subtotal;

  return (
    <div className="min-h-[75vh] bg-[#FAF9F6] px-4 py-8 text-stone-900 sm:px-6">
      <div className="mx-auto max-w-5xl">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 pb-4">
          <div>
            <h1 className="text-xl font-semibold text-stone-900 sm:text-2xl">
              Shopping Cart{" "}
              <span className="text-sm font-normal text-stone-500">
                ({totalCount} {totalCount === 1 ? "item" : "items"})
              </span>
            </h1>
          </div>
          <Link
            href={url()}
            className="text-sm font-medium text-emerald-700 hover:underline"
          >
            ← Continue Shopping
          </Link>
        </div>

        {items.length === 0 ? (
          <div className="mt-8 rounded-xl border border-stone-200 bg-white p-10 text-center shadow-sm">
            <p className="text-base font-medium text-stone-800">
              Your shopping cart is empty
            </p>
            <p className="mt-1 text-sm text-stone-500">
              Explore our catalog and add items to get started.
            </p>
            <Link
              href={url()}
              className="mt-5 inline-flex rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-medium text-white hover:bg-emerald-800"
            >
              Browse Products
            </Link>
          </div>
        ) : (
          <div className="mt-6 grid gap-6 lg:grid-cols-12">
            <div className="space-y-3 lg:col-span-8">
              {items.map((item) => {
                const product = products.find((p) => p.id === item.productId);
                const maxAllowed = product ? getMaxAllowedQuantity(product) : 0;
                const inStock = Boolean(product?.inStock);
                const lineTotal = Number(item.sellingPrice || 0) * Number(item.quantity || 0);

                return (
                  <article
                    key={`${item.productId}:${item.variantId || ""}`}
                    className="flex flex-col gap-4 rounded-xl border border-stone-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center"
                  >
                    <div className="h-20 w-20 shrink-0 overflow-hidden rounded-lg border border-stone-200 bg-stone-50">
                      {item.imageUrl || product?.imageUrl ? (
                        <img
                          src={item.imageUrl || product?.imageUrl}
                          alt={item.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-xs text-stone-400">
                          No image
                        </div>
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <Link
                        href={url(`/product/${item.productId}`)}
                        className="text-sm font-semibold text-stone-900 hover:underline"
                      >
                        {item.name}
                      </Link>
                      <div className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-stone-500">
                        {item.variantLabel && <span>Variant: {item.variantLabel}</span>}
                        {(item.sku || product?.sku) && (
                          <span>SKU: {item.sku || product?.sku}</span>
                        )}
                      </div>
                      <p className="mt-1 text-xs font-medium text-stone-600">
                        Unit price: {money(item.sellingPrice)}
                      </p>
                      <p
                        className={`mt-1 text-xs font-medium ${
                          inStock ? "text-emerald-700" : "text-red-600"
                        }`}
                      >
                        {inStock
                          ? `In stock (${product?.availableStock ?? "Available"})`
                          : "Out of stock"}
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-4 sm:flex-col sm:items-end">
                      <p className="text-sm font-semibold text-stone-900">
                        {money(lineTotal)}
                      </p>
                      <div className="flex items-center gap-2">
                        <div className="inline-flex items-center rounded-lg border border-stone-300 bg-white">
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
                            className="px-2.5 py-1 text-sm font-medium text-stone-700 hover:bg-stone-100"
                          >
                            −
                          </button>
                          <span className="min-w-[2rem] text-center text-xs font-semibold text-stone-900">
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
                            className="px-2.5 py-1 text-sm font-medium text-stone-700 hover:bg-stone-100 disabled:opacity-40"
                          >
                            +
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeItem(item.productId, item.variantId)}
                          className="text-xs font-medium text-red-600 hover:underline"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            <aside className="lg:col-span-4">
              <div className="rounded-xl border border-stone-200 bg-white p-5 shadow-sm">
                <h2 className="border-b border-stone-200 pb-3 text-base font-semibold text-stone-900">
                  Order Summary
                </h2>
                <dl className="mt-4 space-y-2.5 text-sm">
                  <div className="flex justify-between text-stone-600">
                    <dt>Item Subtotal</dt>
                    <dd className="font-medium text-stone-900">
                      {money(displaySubtotal)}
                    </dd>
                  </div>
                  {displayDiscount > 0 && (
                    <div className="flex justify-between text-emerald-700">
                      <dt>Discount</dt>
                      <dd>−{money(displayDiscount)}</dd>
                    </div>
                  )}
                  {quote && quote.cgstAmount > 0 && (
                    <div className="flex justify-between text-stone-600">
                      <dt>CGST</dt>
                      <dd>{money(quote.cgstAmount)}</dd>
                    </div>
                  )}
                  {quote && quote.sgstAmount > 0 && (
                    <div className="flex justify-between text-stone-600">
                      <dt>SGST</dt>
                      <dd>{money(quote.sgstAmount)}</dd>
                    </div>
                  )}
                  {quote && quote.igstAmount > 0 && (
                    <div className="flex justify-between text-stone-600">
                      <dt>IGST</dt>
                      <dd>{money(quote.igstAmount)}</dd>
                    </div>
                  )}
                  {quote &&
                    displayTax > 0 &&
                    quote.cgstAmount === 0 &&
                    quote.sgstAmount === 0 &&
                    quote.igstAmount === 0 && (
                      <div className="flex justify-between text-stone-600">
                        <dt>Tax</dt>
                        <dd>{money(displayTax)}</dd>
                      </div>
                    )}
                  <div className="flex justify-between text-stone-600">
                    <dt>Shipping</dt>
                    <dd className="text-xs text-stone-500">Calculated at checkout</dd>
                  </div>
                  <div className="flex justify-between border-t border-stone-200 pt-3 text-base font-semibold text-stone-900">
                    <dt>Estimated Total</dt>
                    <dd>{quoting ? "Updating..." : money(displayTotal)}</dd>
                  </div>
                </dl>

                {blocked && (
                  <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                    Some items are out of stock or exceed available quantity. Please update your cart.
                  </p>
                )}

                <Link
                  href={blocked || !canOrder ? "#" : url("/checkout")}
                  aria-disabled={blocked || !canOrder}
                  className={`mt-5 flex w-full items-center justify-center rounded-lg px-4 py-2.5 text-sm font-semibold text-white ${
                    blocked || !canOrder
                      ? "pointer-events-none bg-stone-400"
                      : "bg-emerald-700 hover:bg-emerald-800"
                  }`}
                >
                  Proceed to Checkout
                </Link>
              </div>
            </aside>
          </div>
        )}
      </div>
    </div>
  );
}
