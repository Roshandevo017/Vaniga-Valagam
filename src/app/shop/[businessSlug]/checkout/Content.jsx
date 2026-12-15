"use client";

import { useTranslation } from "@/components/providers/LanguageProvider";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useStore, useStoreCart } from "@/components/shop/RetailContext";
import Link from "next/link";

import { PhoneInput } from "@/components/common/PhoneInput";

export default function PublicCheckoutPage() {
  const {
    t: ui,
    translateMessage,
    translateStatus: localStatus,
  } = useTranslation();
  const { shop, account, url, canOrder, money } = useStore();
  const router = useRouter();
  const businessSlug = shop.slug;
  const { items, blocked, subtotal, clearCart, hydrated } = useStoreCart();

  useEffect(() => {
    if (hydrated && !account?.signedIn) {
      router.replace("/customer/login?next=" + encodeURIComponent(url("/checkout")));
    }
  }, [hydrated, account?.signedIn, router, url]);

  const [form, setForm] = useState({
    customerName: "",
    customerPhone: "",
    customerEmail: "",
    line1: "",
    city: "",
    state: "",
    pincode: "",
    instructions: "",
    paymentMethod: shop.payment.cod.isEnabled ? "COD" : "MOCK_SANDBOX",
  });

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [orderConfirmation, setOrderConfirmation] = useState(null);
  const [quote, setQuote] = useState(null);

  useEffect(() => {
    if (!hydrated || items.length === 0) {
      setQuote(null);
      return;
    }
    let cancelled = false;
    fetch(`/api/v1/public/shop/${businessSlug}/cart-quote`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        branch: shop.branch || "",
        deliveryState: form.state || "",
        pincode: form.pincode || "",
        items: items.map((i) => ({ productId: i.productId, quantity: i.quantity })),
      }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((res) => {
        if (!cancelled && res?.ok && res.data) setQuote(res.data);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [hydrated, items, businessSlug, shop.branch, form.state, form.pincode]);
  const [idempotencyKey] = useState(() =>
    typeof crypto !== "undefined" && crypto.randomUUID
      ? crypto.randomUUID()
      : `chk-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (items.length === 0) return;

    setSubmitting(true);
    setError("");
    try {
      const res = await fetch(`/api/v1/public/shop/${businessSlug}/checkout`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-idempotency-key": idempotencyKey,
        },
        body: JSON.stringify({
          branch: shop.branch,
          customerName: form.customerName,
          customerPhone: form.customerPhone,
          customerEmail: form.customerEmail || null,
          deliveryAddress: {
            line1: form.line1,
            city: form.city,
            state: form.state,
            pincode: form.pincode,
            instructions: [
              form.instructions,
              ...items
                .filter((i) => i.variant)
                .map((i) => i.name + ": " + i.variant),
            ]
              .filter(Boolean)
              .join("\n"),
          },
          paymentMethod: form.paymentMethod,
          idempotencyKey,
          items: items.map((i) => ({
            productId: i.productId,
            quantity: i.quantity,
          })),
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.ok || !json?.data) {
        const message =
          (typeof json?.error === "string" && json.error) ||
          json?.error?.message ||
          json?.message ||
          "Checkout failed.";
        throw new Error(message);
      }
      clearCart();
      setOrderConfirmation(json.data);
    } catch (err) {
      setError(err.message || "Unable to place order.");
    } finally {
      setSubmitting(false);
    }
  };

  if (blocked) return <p className="wrap py-12">Some items are unavailable in this quantity. <Link className="textLink" href={url("/cart")}>Review cart</Link></p>;
  if (!canOrder)
    return (
      <p className="wrap py-12">
        Online ordering is unavailable.{" "}
        <Link href={url()}>Return to store</Link>
      </p>
    );
  if (!hydrated) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-8">
        <div className="h-40 animate-pulse rounded-2xl border border-border bg-surface" />
      </div>
    );
  }

  if (orderConfirmation) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12 text-center">
        <div className="rounded-[var(--radius-xl)] border border-success-300 bg-surface p-8 shadow-[var(--shadow-card)]">
          <h1 aria-live="polite" className="text-2xl font-bold text-success">
            {ui("operations.orderPlacedSuccessfully")}
          </h1>
          <p className="mt-2 text-sm text-ink-muted">
            {ui("operations.orderNumber")}:{" "}
            <span className="font-bold text-ink">
              {orderConfirmation.orderNumber}
            </span>
          </p>
          <p className="mt-1 text-sm text-ink-muted">
            {ui("operations.totalPayable")}:{" "}
            <span className="font-bold text-ink">
              {money(orderConfirmation.grandTotal)}
            </span>
          </p>
          <p className="mt-1 text-xs text-ink-muted">
            {ui("operations.paymentStatus")}:{" "}
            {localStatus(orderConfirmation.paymentStatus)} •{" "}
            {ui("operations.fulfillment")}:{" "}
            {localStatus(orderConfirmation.fulfillmentStatus)}
          </p>
          <Link
            href={url()}
            className="mt-6 inline-block rounded-xl bg-brand-600 px-6 py-2.5 text-xs font-semibold text-white"
          >
            {ui("operations.backToStorefront")}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-xl)] border border-border bg-surface px-4 py-3 shadow-[var(--shadow-card)]">
        <h1 className="text-xl font-bold text-ink">
          {ui("operations.checkout")}
        </h1>
        <Link
          href={url("/cart")}
          className="text-xs font-semibold text-brand-600 hover:underline"
        >
          ← {ui("operations.backToCart")}
        </Link>
      </div>

      {items.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-border bg-surface p-8 text-center">
          <p className="text-sm text-ink-muted">
            {ui("operations.yourCartIsEmpty")}
          </p>
          <Link
            href={url()}
            className="mt-4 inline-block rounded-xl bg-brand-600 px-5 py-2.5 text-xs font-semibold text-white"
          >
            {ui("operations.browseProducts")}
          </Link>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="mt-6 grid gap-6 lg:grid-cols-3 lg:items-start"
        >
          <div className="space-y-4 rounded-[var(--radius-xl)] border border-border bg-surface p-5 shadow-[var(--shadow-card)] lg:col-span-2">
            <h2 className="text-sm font-bold text-ink">
              {ui("operations.customerDeliveryDetails")}
            </h2>

            {error ? (
              <div className="rounded-xl border border-danger-200 bg-danger-50 px-4 py-3 text-xs text-danger">
                {translateMessage(error)}
              </div>
            ) : null}

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block min-w-0">
                  <span className="block text-xs font-semibold text-ink-muted">
                    {ui("operations.fullName")} *
                  </span>
                  <input
                    type="text"
                    required
                    value={form.customerName}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, customerName: e.target.value }))
                    }
                    className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-ink"
                  />
                </label>
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink-muted">
                  {ui("operations.phoneNumber")} *
                </label>
                <PhoneInput
                  value={form.customerPhone}
                  onChange={(val) =>
                    setForm((p) => ({ ...p, customerPhone: val || "" }))
                  }
                  label={ui("operations.phoneNumber")}
                  required={true}
                  defaultCountryCode="IN"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block min-w-0">
                  <span className="block text-xs font-semibold text-ink-muted">
                    {ui("operations.emailOptional")}
                  </span>
                  <input
                    type="email"
                    value={form.customerEmail}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, customerEmail: e.target.value }))
                    }
                    className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-ink"
                  />
                </label>
              </div>
              <div className="sm:col-span-2">
                <label className="block min-w-0">
                  <span className="block text-xs font-semibold text-ink-muted">
                    {ui("operations.addressLine1")} *
                  </span>
                  <input
                    type="text"
                    required
                    value={form.line1}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, line1: e.target.value }))
                    }
                    className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-ink"
                  />
                </label>
              </div>
              <div>
                <label className="block min-w-0">
                  <span className="block text-xs font-semibold text-ink-muted">
                    {ui("branches.city")} *
                  </span>
                  <input
                    type="text"
                    required
                    value={form.city}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, city: e.target.value }))
                    }
                    className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-ink"
                  />
                </label>
              </div>
              <div>
                <label className="block min-w-0">
                  <span className="block text-xs font-semibold text-ink-muted">
                    {ui("branches.state")} *
                  </span>
                  <input
                    type="text"
                    required
                    value={form.state}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, state: e.target.value }))
                    }
                    className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-ink"
                  />
                </label>
              </div>
              <div>
                <label className="block min-w-0">
                  <span className="block text-xs font-semibold text-ink-muted">
                    {ui("landing.access.postal")}
                  </span>
                  <input
                    type="text"
                    value={form.pincode}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, pincode: e.target.value }))
                    }
                    className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-ink"
                  />
                </label>
              </div>
              <div>
                <label className="block min-w-0">
                  <span className="block text-xs font-semibold text-ink-muted">
                    {ui("operations.paymentMethod")}
                  </span>
                  <select
                    value={form.paymentMethod}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, paymentMethod: e.target.value }))
                    }
                    className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-ink"
                  >
                    {shop.payment.cod.isEnabled && (
                      <option value="COD">
                        {ui("operations.cashOnDeliveryCOD")}
                      </option>
                    )}
                    {shop.mock ? (
                      <option value="MOCK_SANDBOX">
                        {ui("operations.mockPaymentDevSandbox")}
                      </option>
                    ) : null}
                  </select>
                </label>
              </div>
            </div>
          </div>

          <div className="h-fit space-y-4 rounded-[var(--radius-xl)] border border-border bg-surface p-5 shadow-[var(--shadow-card)]">
            <h2 className="text-sm font-bold text-ink">
              {ui("operations.orderSummary")}
            </h2>
            <div className="space-y-2 text-xs">
              {items.map((i) => (
                <div
                  key={i.productId}
                  className="flex justify-between text-ink-muted"
                >
                  <span>
                    {i.name} {i.variant} × {i.quantity}
                  </span>
                  <span className="font-semibold text-ink">
                    {money(i.sellingPrice * i.quantity)}
                  </span>
                </div>
              ))}
            </div>
            <div className="space-y-1.5 border-t border-border pt-3 text-xs">
              <div className="flex justify-between text-ink-muted">
                <span>{ui("operations.subtotal")}</span>
                <span className="font-semibold text-ink">
                  {money(quote ? quote.subtotal : subtotal)}
                </span>
              </div>
              {quote && quote.cgstAmount > 0 && (
                <div className="flex justify-between text-ink-muted">
                  <span>CGST</span>
                  <span>{money(quote.cgstAmount)}</span>
                </div>
              )}
              {quote && quote.sgstAmount > 0 && (
                <div className="flex justify-between text-ink-muted">
                  <span>SGST</span>
                  <span>{money(quote.sgstAmount)}</span>
                </div>
              )}
              {quote && quote.igstAmount > 0 && (
                <div className="flex justify-between text-ink-muted">
                  <span>IGST</span>
                  <span>{money(quote.igstAmount)}</span>
                </div>
              )}
              {quote &&
                quote.taxTotal > 0 &&
                quote.cgstAmount === 0 &&
                quote.sgstAmount === 0 &&
                quote.igstAmount === 0 && (
                  <div className="flex justify-between text-ink-muted">
                    <span>Tax</span>
                    <span>{money(quote.taxTotal)}</span>
                  </div>
                )}
              {quote && (
                <div className="flex justify-between text-ink-muted">
                  <span>Shipping</span>
                  <span>{quote.shippingFee > 0 ? money(quote.shippingFee) : "Free"}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-border pt-2 text-sm font-bold text-ink">
                <span>Total</span>
                <span>{money(quote ? quote.grandTotal : subtotal)}</span>
              </div>
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-brand-600 py-3 text-xs font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
            >
              {submitting
                ? ui("operations.placingOrder")
                : ui("operations.placeOrder")}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
