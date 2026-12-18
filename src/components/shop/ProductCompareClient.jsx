"use client";

import Link from "next/link";
import { Scale, ShoppingBag, Trash2, X } from "lucide-react";
import { buildCompareRows } from "@/lib/shop/compare";
import { Photo, useStore, useStoreCart } from "./RetailContext";
import { discount } from "./RetailProduct";

export default function ProductCompareClient() {
  const {
    shop,
    products,
    money,
    url,
    canOrder,
    compareIds,
    toggleCompare,
    clearCompare,
    notify,
  } = useStore();
  const { addItem } = useStoreCart();

  if (shop.specs?.shopping?.allowComparison === false) {
    return (
      <section className="mx-auto max-w-4xl px-4 py-14 text-center sm:px-6">
        <div className="rounded-[var(--radius-card)] border border-[var(--line)] bg-[var(--surface)] p-8 shadow-card">
          <h1 className="font-display text-xl font-bold text-[var(--ink)]">
            Product Comparison Unavailable
          </h1>
          <p className="mt-2 text-sm text-[var(--body)]">
            Product comparison is disabled for this storefront.
          </p>
          <Link
            href={url("/products")}
            className="mt-5 inline-flex items-center gap-2 rounded-[var(--radius-control)] bg-[var(--brand)] px-5 py-2.5 text-xs font-semibold text-white shadow-card hover:opacity-90"
          >
            Continue Shopping
          </Link>
        </div>
      </section>
    );
  }

  const compareProducts = compareIds
    .map((id) => products.find((p) => p.id === id))
    .filter(Boolean);
  const rows = buildCompareRows(compareProducts);

  return (
    <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--line)] pb-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <Scale className="size-5 text-[var(--brand)]" aria-hidden="true" />
            <h1 className="font-display text-2xl font-bold text-[var(--ink)]">
              Compare Products
            </h1>
            <span className="rounded-full bg-[var(--tint)] px-2.5 py-0.5 text-xs font-bold text-[var(--brand)] tabular-nums">
              {compareProducts.length} / 4
            </span>
          </div>
          <p className="text-xs text-[var(--body)]">
            Side-by-side comparison for {shop.shopName}. Differences are highlighted automatically.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href={url("/products")}
            className="rounded-[var(--radius-control)] border border-[var(--line-strong)] bg-[var(--surface)] px-4 py-2 text-xs font-semibold text-[var(--ink)] transition hover:bg-[var(--wash)]"
          >
            Continue Shopping
          </Link>
          {compareProducts.length > 0 ? (
            <button
              type="button"
              onClick={clearCompare}
              className="inline-flex items-center gap-1.5 rounded-[var(--radius-control)] border border-danger-200 bg-danger-50 px-3.5 py-2 text-xs font-semibold text-danger-700 transition hover:bg-danger-100"
            >
              <Trash2 className="size-3.5" aria-hidden="true" />
              <span>Clear All</span>
            </button>
          ) : null}
        </div>
      </header>

      {compareProducts.length === 0 ? (
        <div className="mt-8 rounded-[var(--radius-card)] border border-dashed border-[var(--line-strong)] bg-[var(--wash)] p-10 text-center">
          <Scale className="mx-auto size-10 text-[var(--muted)]" aria-hidden="true" />
          <h2 className="font-display mt-3 text-lg font-bold text-[var(--ink)]">
            No products selected for comparison
          </h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-[var(--body)]">
            Select up to 4 products from the catalog or product details page to compare specifications, pricing, and availability side by side.
          </p>
          <Link
            href={url("/products")}
            className="mt-5 inline-flex items-center gap-2 rounded-[var(--radius-control)] bg-[var(--brand)] px-5 py-2.5 text-xs font-semibold text-white shadow-card hover:opacity-90"
          >
            Browse Products
          </Link>
        </div>
      ) : (
        <div className="mt-6 overflow-x-auto rounded-[var(--radius-card)] border border-[var(--line)] bg-[var(--surface)] shadow-card">
          <table className="w-full min-w-[680px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--line)] bg-[var(--wash)]/70">
                <th
                  scope="col"
                  className="sticky left-0 z-10 w-44 min-w-[160px] border-r border-[var(--line)] bg-[var(--wash)] px-4 py-4 align-top font-semibold text-[var(--body)]"
                >
                  Product
                </th>
                {compareProducts.map((p) => {
                  const pct = discount(p);
                  return (
                    <th
                      key={p.id}
                      scope="col"
                      className="min-w-[200px] border-r border-[var(--line)] px-4 py-4 align-top font-normal last:border-r-0"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <Link
                          href={url(`/products/${p.id}`)}
                          className="group block min-w-0 flex-1 space-y-2"
                        >
                          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl border border-[var(--line)] bg-[var(--wash)]">
                            <Photo product={p} />
                            {pct > 0 ? (
                              <span className="absolute top-2 left-2 rounded-full bg-[var(--brand)] px-2 py-0.5 text-[10px] font-bold text-white">
                                {pct}% OFF
                              </span>
                            ) : null}
                          </div>
                          <p className="line-clamp-2 text-sm font-bold text-[var(--ink)] group-hover:text-[var(--brand)]">
                            {p.name}
                          </p>
                        </Link>
                        <button
                          type="button"
                          aria-label={`Remove ${p.name} from comparison`}
                          onClick={() => toggleCompare(p.id)}
                          className="shrink-0 rounded-lg border border-[var(--line)] bg-[var(--surface)] p-1 text-[var(--body)] transition hover:border-danger-300 hover:text-danger-600"
                        >
                          <X className="size-3.5" aria-hidden="true" />
                        </button>
                      </div>

                      <div className="mt-3 flex items-baseline gap-2 tabular-nums">
                        <span className="text-base font-bold text-[var(--ink)]">
                          {money(p.sellingPrice)}
                        </span>
                        {Number(p.mrp) > Number(p.sellingPrice) ? (
                          <span className="text-[11px] text-[var(--muted)] line-through">
                            {money(p.mrp)}
                          </span>
                        ) : null}
                      </div>

                      {canOrder ? (
                        <button
                          type="button"
                          disabled={!p.inStock}
                          onClick={() => {
                            const res = addItem(p);
                            notify(res?.reason || `Added ${p.name} to cart.`);
                          }}
                          className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-[var(--radius-control)] bg-[var(--brand)] px-3 py-2 text-xs font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <ShoppingBag className="size-3.5" aria-hidden="true" />
                          <span>{p.inStock ? "Add to Cart" : "Out of Stock"}</span>
                        </button>
                      ) : null}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr
                  key={row.key}
                  className={`border-b border-[var(--line)] last:border-b-0 ${
                    row.hasDifference ? "bg-[var(--tint)]/35" : "bg-[var(--surface)]"
                  }`}
                >
                  <th
                    scope="row"
                    className={`sticky left-0 z-10 border-r border-[var(--line)] px-4 py-3 font-semibold text-[var(--ink)] ${
                      row.hasDifference ? "bg-[var(--tint)]/60" : "bg-[var(--surface)]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span>{row.label}</span>
                      {row.hasDifference ? (
                        <span className="rounded bg-[var(--brand)]/15 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-[var(--brand)]">
                          Diff
                        </span>
                      ) : null}
                    </div>
                  </th>
                  {row.values.map((val, idx) => (
                    <td
                      key={`${row.key}-${compareProducts[idx]?.id || idx}`}
                      className={`border-r border-[var(--line)] px-4 py-3 text-[var(--body)] last:border-r-0 ${
                        val === "Not specified" ? "italic text-[var(--muted)]" : "font-medium text-[var(--ink)]"
                      }`}
                    >
                      {val}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
