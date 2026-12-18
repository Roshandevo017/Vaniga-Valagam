"use client";

import Link from "next/link";
import { X, Scale } from "lucide-react";
import { Drawer } from "@/components/ui/Drawer";
import { ATTRIBUTE_LABELS, extractProductAttributes } from "@/lib/shop/filters";
import { Photo } from "./RetailContext";
import { discount } from "./RetailProduct";

export function ProductComparisonBar({ items = [], compareHref = "", onOpenCompare, onRemove, onClear }) {
  if (!items.length) return null;

  return (
    <div
      role="region"
      aria-label="Product comparison tray"
      className="fixed right-4 bottom-4 left-4 z-40 mx-auto max-w-5xl rounded-2xl border border-border-strong bg-surface/95 p-3 shadow-elevated backdrop-blur-md"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-ink">
            <Scale className="size-4 text-primary" aria-hidden="true" />
            <span>Compare ({items.length}/4)</span>
          </span>
          {items.map((p) => (
            <span
              key={p.id}
              className="inline-flex max-w-[180px] items-center gap-1.5 rounded-full border border-border bg-surface-muted px-2.5 py-1 text-xs text-ink"
            >
              <span className="truncate">{p.name}</span>
              <button
                type="button"
                aria-label={`Remove ${p.name} from comparison`}
                onClick={() => onRemove?.(p.id)}
                className="text-ink-muted hover:text-ink"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            </span>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onClear}
            className="rounded-control border border-border px-3 py-1.5 text-xs font-semibold text-ink-muted hover:bg-surface-muted"
          >
            Clear
          </button>
          {compareHref ? (
            <Link
              href={compareHref}
              className="rounded-control bg-primary px-4 py-1.5 text-xs font-semibold text-on-primary shadow-card transition hover:bg-primary-hover"
            >
              Compare ({items.length})
            </Link>
          ) : (
            <button
              type="button"
              disabled={items.length < 2}
              onClick={onOpenCompare}
              className="rounded-control bg-primary px-4 py-1.5 text-xs font-semibold text-on-primary shadow-card transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
            >
              Compare now
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function ProductComparisonDrawer({
  open,
  onClose,
  items = [],
  money,
  url,
  onRemove,
}) {
  const attrKeys = [];
  const seenKeys = new Set();
  for (const p of items) {
    const { productAttrs } = extractProductAttributes(p);
    for (const k of Object.keys(productAttrs)) {
      if (!seenKeys.has(k)) {
        seenKeys.add(k);
        attrKeys.push(k);
      }
    }
  }

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="Compare Products"
      subtitle={`Comparing ${items.length} selected product${items.length === 1 ? "" : "s"}`}
      size="lg"
    >
      {items.length < 2 ? (
        <p className="py-8 text-center text-sm text-ink-muted">
          Select at least 2 products (up to 4) to compare specifications side by side.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[540px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-border">
                <th className="w-36 py-3 pr-3 font-semibold text-ink-muted">Product</th>
                {items.map((p) => (
                  <th key={p.id} className="min-w-[150px] p-3 align-top">
                    <div className="flex items-start justify-between gap-2">
                      <Link
                        href={url("/product/" + p.id)}
                        onClick={onClose}
                        className="group block space-y-2"
                      >
                        <div className="h-20 w-20 overflow-hidden rounded-lg border border-border bg-surface-muted">
                          <Photo src={p.imageUrl || p.galleryImages?.[0]} alt={p.name} />
                        </div>
                        <span className="line-clamp-2 font-semibold text-ink group-hover:text-primary">
                          {p.name}
                        </span>
                      </Link>
                      <button
                        type="button"
                        aria-label={`Remove ${p.name}`}
                        onClick={() => onRemove?.(p.id)}
                        className="rounded p-1 text-ink-muted hover:bg-surface-muted hover:text-ink"
                      >
                        <X className="size-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              <tr>
                <td className="py-2.5 pr-3 font-semibold text-ink-muted">Price</td>
                {items.map((p) => (
                  <td key={p.id} className="p-2.5 font-bold text-ink">
                    {money(p.sellingPrice)}
                    {discount(p) > 0 ? (
                      <span className="ml-1.5 rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold text-primary">
                        {discount(p)}% OFF
                      </span>
                    ) : null}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2.5 pr-3 font-semibold text-ink-muted">Brand</td>
                {items.map((p) => (
                  <td key={p.id} className="p-2.5 text-ink">
                    {p.brand || "—"}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2.5 pr-3 font-semibold text-ink-muted">Category</td>
                {items.map((p) => (
                  <td key={p.id} className="p-2.5 text-ink">
                    {p.category || "—"}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2.5 pr-3 font-semibold text-ink-muted">Availability</td>
                {items.map((p) => (
                  <td key={p.id} className="p-2.5">
                    <span
                      className={`font-semibold ${
                        p.inStock ? "text-primary" : "text-warning"
                      }`}
                    >
                      {p.inStock ? "In Stock" : "Out of Stock"}
                    </span>
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2.5 pr-3 font-semibold text-ink-muted">Rating</td>
                {items.map((p) => (
                  <td key={p.id} className="p-2.5 text-ink">
                    {p.score?.count > 0
                      ? `★ ${(p.score.sum / p.score.count).toFixed(1)} (${p.score.count})`
                      : "No reviews yet"}
                  </td>
                ))}
              </tr>
              {attrKeys.map((key) => (
                <tr key={key}>
                  <td className="py-2.5 pr-3 font-semibold text-ink-muted">
                    {ATTRIBUTE_LABELS[key] || key}
                  </td>
                  {items.map((p) => {
                    const { productAttrs } = extractProductAttributes(p);
                    return (
                      <td key={p.id} className="p-2.5 text-ink">
                        {productAttrs[key] || "—"}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Drawer>
  );
}
