"use client";

import { useTranslation } from "@/components/providers/LanguageProvider";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, CreditCard, Gift, Lock, MapPin, Truck } from "lucide-react";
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

  const [savedAddresses, setSavedAddresses] = useState([]);
  const [selectedAddressId, setSelectedAddressId] = useState("");
  const [saveAddressToBook, setSaveAddressToBook] = useState(false);
  const [saveAddressType, setSaveAddressType] = useState("HOME");
  const [isGift, setIsGift] = useState(false);
  const [giftForm, setGiftForm] = useState({
    recipientName: "",
    recipientPhone: "",
    line1: "",
    city: "",
    state: "",
    pincode: "",
    giftMessage: "",
    giftPackaging: false,
  });

  const giftEnabled = shop.specs?.customerFeatures?.giftDelivery !== false;
  const giftPackagingEnabled = Boolean(shop.specs?.customerFeatures?.giftPackaging);
  const addressBookEnabled = shop.specs?.customerFeatures?.addressBook !== false;

  useEffect(() => {
    if (!hydrated || !account?.signedIn || !addressBookEnabled) return;
    let cancelled = false;
    fetch(`/api/v1/public/shop/${businessSlug}/addresses`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled || !Array.isArray(data?.addresses) || !data.addresses.length) return;
        setSavedAddresses(data.addresses);
        const def =
          data.addresses.find((a) => a.id === data.defaultAddressId) ||
          data.addresses.find((a) => a.isDefault) ||
          data.addresses[0];
        if (def) {
          setSelectedAddressId(def.id);
          setForm((prev) => ({
            ...prev,
            customerName: prev.customerName || def.fullName || "",
            customerPhone: prev.customerPhone || def.phone || "",
            line1: prev.line1 || def.line1 || "",
            city: prev.city || def.city || "",
            state: prev.state || def.state || "",
            pincode: prev.pincode || def.postalCode || "",
          }));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [hydrated, account?.signedIn, addressBookEnabled, businessSlug]);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [orderConfirmation, setOrderConfirmation] = useState(null);
  const [quote, setQuote] = useState(null);
  const [quoting, setQuoting] = useState(false);
  const [quoteError, setQuoteError] = useState("");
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
      return;
    }

    let cancelled = false;
    const controller = new AbortController();
    const requestItems = JSON.parse(itemsKey);

    setQuoting(true);
    setQuoteError("");

    const timer = setTimeout(() => {
      fetch(`/api/v1/public/shop/${businessSlug}/cart-quote`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        branch: shop.branch || "",
        deliveryState: (isGift ? giftForm.state : form.state) || "",
        pincode: (isGift ? giftForm.pincode : form.pincode) || "",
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
            "Unable to calculate order totals.";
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
        setQuoteError("");
      })
      .catch((err) => {
        if (cancelled || err?.name === "AbortError") return;
        setQuoteError(err?.message || "Unable to calculate order totals.");
      })
      .finally(() => {
        if (!cancelled) setQuoting(false);
      });
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
      controller.abort();
    };
  }, [hydrated, itemsKey, items.length, businessSlug, shop.branch, form.state, form.pincode, isGift, giftForm.state, giftForm.pincode, quoteRetryTick]);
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
    const activeAddress = isGift
      ? {
          line1: giftForm.line1,
          city: giftForm.city,
          state: giftForm.state,
          pincode: giftForm.pincode,
        }
      : {
          line1: form.line1,
          city: form.city,
          state: form.state,
          pincode: form.pincode,
        };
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
            ...activeAddress,
            instructions: [
              form.instructions,
              ...items
                .filter((i) => i.variant)
                .map((i) => i.name + ": " + i.variant),
            ]
              .filter(Boolean)
              .join("\n"),
          },
          gift: isGift
            ? {
                isGift: true,
                recipientName: giftForm.recipientName,
                recipientPhone: giftForm.recipientPhone,
                giftMessage: giftForm.giftMessage,
                giftPackaging: giftPackagingEnabled ? giftForm.giftPackaging : false,
                senderName: form.customerName,
              }
            : { isGift: false },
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
      if (saveAddressToBook && addressBookEnabled && !isGift && !selectedAddressId) {
        fetch(`/api/v1/public/shop/${businessSlug}/addresses`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            addressType: saveAddressType,
            label: saveAddressType === "WORK" ? "Work" : saveAddressType === "HOME" ? "Home" : "Other",
            fullName: form.customerName,
            phone: form.customerPhone,
            line1: form.line1,
            city: form.city,
            state: form.state,
            postalCode: form.pincode,
            country: "India",
            isDefault: savedAddresses.length === 0,
          }),
        }).catch(() => {});
      }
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
      <div className="mx-auto max-w-xl px-4 py-14 text-center">
        <div className="rounded-[var(--radius-card)] border border-success-300 bg-[var(--surface)] p-8 shadow-elevated">
          <div className="mx-auto grid size-14 place-items-center rounded-full bg-success-50 text-success">
            <CheckCircle2 className="size-7" aria-hidden="true" />
          </div>
          <h1 aria-live="polite" className="font-display mt-4 text-2xl font-bold text-ink">
            {ui("operations.orderPlacedSuccessfully")}
          </h1>
          <div className="mt-5 grid gap-2 rounded-xl border border-[var(--line)] bg-[var(--wash)] p-4 text-sm tabular-nums">
            <div className="flex items-center justify-between">
              <span className="text-[var(--body)]">{ui("operations.orderNumber")}</span>
              <span className="font-mono font-bold text-[var(--ink)]">
                {orderConfirmation.orderNumber}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[var(--body)]">{ui("operations.totalPayable")}</span>
              <span className="font-bold text-[var(--ink)]">
                {money(orderConfirmation.grandTotal)}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-[var(--body)]">{ui("operations.paymentStatus")}</span>
              <span className="font-semibold text-[var(--ink)]">
                {localStatus(orderConfirmation.paymentStatus)}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-[var(--body)]">{ui("operations.fulfillment")}</span>
              <span className="font-semibold text-[var(--ink)]">
                {localStatus(orderConfirmation.fulfillmentStatus)}
              </span>
            </div>
          </div>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              href={url("/account/orders")}
              className="rounded-[var(--radius-control)] border border-[var(--line-strong)] bg-[var(--surface)] px-5 py-2.5 text-xs font-semibold text-[var(--ink)] hover:bg-[var(--wash)]"
            >
              View My Orders
            </Link>
            <Link
              href={url()}
              className="rounded-[var(--radius-control)] bg-[var(--brand)] px-6 py-2.5 text-xs font-semibold text-white shadow-card hover:opacity-90"
            >
              {ui("operations.backToStorefront")}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      {/* Header & Progress Stepper */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-card)] border border-[var(--line)] bg-[var(--surface)] px-5 py-4 shadow-card">
          <div>
            <h1 className="font-display text-xl font-bold text-[var(--ink)] sm:text-2xl">
              {ui("operations.checkout")}
            </h1>
            {shop.activeBranch?.name ? (
              <p className="mt-0.5 flex items-center gap-1.5 text-xs text-[var(--body)]">
                <MapPin className="size-3.5 text-[var(--brand)]" aria-hidden="true" />
                <span>Branch: <strong className="text-[var(--ink)]">{shop.activeBranch.name}</strong></span>
              </p>
            ) : null}
          </div>
          <Link
            href={url("/cart")}
            className="text-xs font-semibold text-[var(--brand)] hover:underline"
          >
            ← {ui("operations.backToCart")}
          </Link>
        </div>

        <ol aria-label="Checkout progress" className="grid grid-cols-3 gap-2 rounded-[var(--radius-card)] border border-[var(--line)] bg-[var(--surface)] p-3 text-xs">
          <li className="flex items-center gap-2 font-semibold text-[var(--ink)]">
            <span className="grid size-6 shrink-0 place-items-center rounded-full bg-[var(--brand)] text-[11px] font-bold text-white">
              1
            </span>
            <span className="truncate">Delivery Address</span>
          </li>
          <li className="flex items-center gap-2 font-semibold text-[var(--ink)]">
            <span className="grid size-6 shrink-0 place-items-center rounded-full bg-[var(--tint)] text-[11px] font-bold text-[var(--brand)]">
              2
            </span>
            <span className="truncate">Payment</span>
          </li>
          <li className="flex items-center gap-2 text-[var(--body)]">
            <span className="grid size-6 shrink-0 place-items-center rounded-full border border-[var(--line-strong)] text-[11px] font-bold">
              3
            </span>
            <span className="truncate">Confirmation</span>
          </li>
        </ol>
      </div>

      {items.length === 0 ? (
        <div className="mt-8 rounded-[var(--radius-card)] border border-[var(--line)] bg-[var(--surface)] p-10 text-center shadow-card">
          <p className="text-sm text-[var(--body)]">
            {ui("operations.yourCartIsEmpty")}
          </p>
          <Link
            href={url()}
            className="mt-4 inline-block rounded-[var(--radius-control)] bg-[var(--brand)] px-5 py-2.5 text-xs font-semibold text-white"
          >
            {ui("operations.browseProducts")}
          </Link>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,62fr)_minmax(0,38fr)] lg:items-start"
        >
          <div className="space-y-5">
            <div className="space-y-4 rounded-[var(--radius-card)] border border-[var(--line)] bg-[var(--surface)] p-5 shadow-card sm:p-6">
              <div className="flex items-center gap-2 border-b border-[var(--line)] pb-3">
                <Truck className="size-4 text-[var(--brand)]" aria-hidden="true" />
                <h2 className="font-display text-sm font-bold text-[var(--ink)]">
                  {ui("operations.customerDeliveryDetails")}
                </h2>
              </div>

              {error ? (
                <div role="alert" className="rounded-xl border border-danger-200 bg-danger-50 px-4 py-3 text-xs text-danger">
                  {translateMessage(error)}
                </div>
              ) : null}

              {addressBookEnabled && savedAddresses.length > 0 && !isGift ? (
                <div className="space-y-2 rounded-xl border border-[var(--line)] bg-[var(--wash)] p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[var(--ink)]">Saved Addresses</span>
                    <Link href={url("/account/addresses")} className="text-[11px] font-semibold text-[var(--brand)] hover:underline">
                      Manage Addresses
                    </Link>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {savedAddresses.map((addr) => {
                      const active = selectedAddressId === addr.id;
                      return (
                        <button
                          key={addr.id}
                          type="button"
                          onClick={() => {
                            setSelectedAddressId(addr.id);
                            setForm((p) => ({
                              ...p,
                              customerName: addr.fullName || p.customerName,
                              customerPhone: addr.phone || p.customerPhone,
                              line1: addr.line1 || "",
                              city: addr.city || "",
                              state: addr.state || "",
                              pincode: addr.postalCode || "",
                            }));
                          }}
                          className={`rounded-lg border p-2.5 text-left text-xs transition ${
                            active
                              ? "border-[var(--brand)] bg-[var(--tint)] ring-1 ring-primary/20"
                              : "border-[var(--line)] bg-[var(--surface)] hover:border-[var(--line-strong)]"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1 font-bold text-[var(--ink)]">
                            <span>{addr.label || "Address"}</span>
                            {addr.isDefault ? (
                              <span className="rounded-full bg-[var(--brand)] px-1.5 py-0.5 text-[9px] text-white">
                                Default
                              </span>
                            ) : null}
                          </div>
                          <p className="mt-0.5 truncate text-[11px] text-[var(--body)]">
                            {addr.fullName} · {addr.line1}, {addr.city}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : null}

              <div className="grid gap-3.5 sm:grid-cols-2">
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
                    required={!isGift}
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
                    required={!isGift}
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
                    required={!isGift}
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
              {addressBookEnabled && !isGift && !selectedAddressId ? (
                <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--line)] bg-[var(--wash)] px-3.5 py-2.5">
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[var(--ink)]">
                    <input
                      type="checkbox"
                      checked={saveAddressToBook}
                      onChange={(e) => setSaveAddressToBook(e.target.checked)}
                      className="size-4 accent-[var(--brand)]"
                    />
                    <span>Save this address to my address book</span>
                  </label>
                  {saveAddressToBook ? (
                    <select
                      aria-label="Address type"
                      value={saveAddressType}
                      onChange={(e) => setSaveAddressType(e.target.value)}
                      className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1 text-xs font-medium text-[var(--ink)]"
                    >
                      <option value="HOME">Home</option>
                      <option value="WORK">Work</option>
                      <option value="OTHER">Other</option>
                    </select>
                  ) : null}
                </div>
              ) : null}
              </div>
            </div>

            {/* Gift Delivery Section */}
            {giftEnabled ? (
              <div className="space-y-4 rounded-[var(--radius-card)] border border-[var(--line)] bg-[var(--surface)] p-5 shadow-card sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Gift className="size-4 text-[var(--brand)]" aria-hidden="true" />
                    <div>
                      <h2 className="font-display text-sm font-bold text-[var(--ink)]">
                        Gift Delivery
                      </h2>
                      <p className="text-[11px] text-[var(--body)]">
                        Send this order to someone special without changing your default address.
                      </p>
                    </div>
                  </div>
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-[var(--line-strong)] bg-[var(--wash)] px-3 py-1.5 text-xs font-semibold text-[var(--ink)]">
                    <input
                      type="checkbox"
                      checked={isGift}
                      onChange={(e) => setIsGift(e.target.checked)}
                      className="size-4 accent-[var(--brand)]"
                    />
                    <span>Is this a gift?</span>
                  </label>
                </div>

                {isGift ? (
                  <div className="grid gap-3.5 border-t border-[var(--line)] pt-4 sm:grid-cols-2">
                    <label className="block min-w-0">
                      <span className="block text-xs font-semibold text-ink-muted">
                        Recipient Name *
                      </span>
                      <input
                        type="text"
                        required={isGift}
                        value={giftForm.recipientName}
                        onChange={(e) =>
                          setGiftForm((p) => ({ ...p, recipientName: e.target.value }))
                        }
                        className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-ink"
                      />
                    </label>
                    <label className="block min-w-0">
                      <span className="block text-xs font-semibold text-ink-muted">
                        Recipient Mobile *
                      </span>
                      <input
                        type="tel"
                        required={isGift}
                        placeholder="+91 98765 43210"
                        value={giftForm.recipientPhone}
                        onChange={(e) =>
                          setGiftForm((p) => ({ ...p, recipientPhone: e.target.value }))
                        }
                        className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-ink"
                      />
                    </label>
                    <label className="block min-w-0 sm:col-span-2">
                      <span className="block text-xs font-semibold text-ink-muted">
                        Gift Delivery Address *
                      </span>
                      <input
                        type="text"
                        required={isGift}
                        value={giftForm.line1}
                        onChange={(e) =>
                          setGiftForm((p) => ({ ...p, line1: e.target.value }))
                        }
                        className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-ink"
                      />
                    </label>
                    <label className="block min-w-0">
                      <span className="block text-xs font-semibold text-ink-muted">
                        Recipient City *
                      </span>
                      <input
                        type="text"
                        required={isGift}
                        value={giftForm.city}
                        onChange={(e) =>
                          setGiftForm((p) => ({ ...p, city: e.target.value }))
                        }
                        className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-ink"
                      />
                    </label>
                    <label className="block min-w-0">
                      <span className="block text-xs font-semibold text-ink-muted">
                        Recipient State *
                      </span>
                      <input
                        type="text"
                        required={isGift}
                        value={giftForm.state}
                        onChange={(e) =>
                          setGiftForm((p) => ({ ...p, state: e.target.value }))
                        }
                        className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-ink"
                      />
                    </label>
                    <label className="block min-w-0">
                      <span className="block text-xs font-semibold text-ink-muted">
                        Recipient Postal Code
                      </span>
                      <input
                        type="text"
                        value={giftForm.pincode}
                        onChange={(e) =>
                          setGiftForm((p) => ({ ...p, pincode: e.target.value }))
                        }
                        className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-ink"
                      />
                    </label>
                    <label className="block min-w-0 sm:col-span-2">
                      <span className="block text-xs font-semibold text-ink-muted">
                        Gift Message (optional)
                      </span>
                      <textarea
                        rows={2}
                        maxLength={300}
                        placeholder="Write a personal note for the recipient..."
                        value={giftForm.giftMessage}
                        onChange={(e) =>
                          setGiftForm((p) => ({ ...p, giftMessage: e.target.value }))
                        }
                        className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-ink"
                      />
                    </label>
                    {giftPackagingEnabled ? (
                      <label className="flex items-center gap-2 text-xs font-semibold text-[var(--ink)] sm:col-span-2">
                        <input
                          type="checkbox"
                          checked={giftForm.giftPackaging}
                          onChange={(e) =>
                            setGiftForm((p) => ({ ...p, giftPackaging: e.target.checked }))
                          }
                          className="size-4 accent-[var(--brand)]"
                        />
                        <span>Include complimentary gift packaging</span>
                      </label>
                    ) : null}
                  </div>
                ) : null}
              </div>
            ) : null}

            {/* Payment Method Cards */}
            <div className="space-y-3 rounded-[var(--radius-card)] border border-[var(--line)] bg-[var(--surface)] p-5 shadow-card sm:p-6">
              <div className="flex items-center justify-between border-b border-[var(--line)] pb-3">
                <div className="flex items-center gap-2">
                  <CreditCard className="size-4 text-[var(--brand)]" aria-hidden="true" />
                  <h2 className="font-display text-sm font-bold text-[var(--ink)]">
                    {ui("operations.paymentMethod")}
                  </h2>
                </div>
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--body)]">
                  <Lock className="size-3" aria-hidden="true" />
                  Verified checkout
                </span>
              </div>

              <div role="radiogroup" aria-label={ui("operations.paymentMethod")} className="grid gap-3 sm:grid-cols-2">
                {shop.payment.cod.isEnabled && (
                  <label
                    className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition ${
                      form.paymentMethod === "COD"
                        ? "border-[var(--brand)] bg-[var(--tint)] ring-2 ring-primary/15"
                        : "border-[var(--line)] bg-[var(--wash)] hover:border-[var(--line-strong)]"
                    }`}
                  >
                    <input
                      type="radio"
                      name="paymentMethod"
                      value="COD"
                      checked={form.paymentMethod === "COD"}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, paymentMethod: e.target.value }))
                      }
                      className="mt-0.5 size-4 accent-[var(--brand)]"
                    />
                    <div className="min-w-0">
                      <span className="block text-xs font-bold text-[var(--ink)]">
                        {shop.payment.cod.label || ui("operations.cashOnDeliveryCOD")}
                      </span>
                      <span className="mt-0.5 block text-[11px] text-[var(--body)]">
                        {shop.payment.cod.instructions || "Pay at delivery"}
                        {shop.payment.cod.maxOrderAmount
                          ? ` · Max ${money(shop.payment.cod.maxOrderAmount)}`
                          : ""}
                      </span>
                    </div>
                  </label>
                )}

                {shop.mock ? (
                  <label
                    className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition ${
                      form.paymentMethod === "MOCK_SANDBOX"
                        ? "border-[var(--brand)] bg-[var(--tint)] ring-2 ring-primary/15"
                        : "border-[var(--line)] bg-[var(--wash)] hover:border-[var(--line-strong)]"
                    }`}
                  >
                    <input
                      type="radio"
                      name="paymentMethod"
                      value="MOCK_SANDBOX"
                      checked={form.paymentMethod === "MOCK_SANDBOX"}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, paymentMethod: e.target.value }))
                      }
                      className="mt-0.5 size-4 accent-[var(--brand)]"
                    />
                    <div className="min-w-0">
                      <span className="block text-xs font-bold text-[var(--ink)]">
                        {shop.payment.mockOnline?.label || ui("operations.mockPaymentDevSandbox")}
                      </span>
                      <span className="mt-0.5 block text-[11px] text-[var(--body)]">
                        Simulated development sandbox payment
                      </span>
                    </div>
                  </label>
                ) : null}
              </div>
            </div>
          </div>

          <div className="h-fit space-y-4 rounded-[var(--radius-card)] border border-[var(--line)] bg-[var(--surface)] p-5 shadow-card sm:p-6 lg:sticky lg:top-24">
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
              {quote && quote.discountTotal > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Discount</span>
                  <span>−{money(quote.discountTotal)}</span>
                </div>
              )}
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
              <div className="flex justify-between text-ink-muted">
                <span>Shipping</span>
                <span>{quote ? money(quote.shippingFee) : "Calculated"}</span>
              </div>
              <div className="flex justify-between border-t border-border pt-2 text-sm font-bold text-ink">
                <span>Total</span>
                <span>{quoting ? "Updating..." : money(quote ? quote.grandTotal : subtotal)}</span>
              </div>
              {quoteError && (
                <div className="mt-2 flex items-center justify-between gap-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
                  <span>{quoteError}</span>
                  <button
                    type="button"
                    onClick={() => setQuoteRetryTick((n) => n + 1)}
                    className="shrink-0 font-semibold underline hover:text-amber-950"
                  >
                    Retry
                  </button>
                </div>
              )}
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-[var(--radius-control)] bg-[var(--brand)] py-3 text-sm font-semibold text-white shadow-card transition hover:opacity-90 disabled:opacity-50"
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
