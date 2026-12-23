"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AlertCircle, Check, CheckCircle2, Clock, Copy, Lock, LogIn, MapPin, Phone, ShieldCheck, Store, UserPlus, X } from "lucide-react";
import { PickupQrCode } from "./PickupQrCode";

function getBranchAvail(product, branchId) {
  const list = Array.isArray(product?.branchAvailability)
    ? product.branchAvailability
    : Array.isArray(product?.locations)
      ? product.locations
      : Array.isArray(product?.stock)
        ? product.stock
        : [];
  return list.find((a) => (a.branchId || a.id) === branchId) || null;
}

function formatAddress(branch) {
  return [branch?.addressLine1, branch?.city, branch?.state, branch?.postalCode]
    .filter(Boolean)
    .join(", ");
}

export function ReserveAtStorePanel({
  businessSlug,
  product,
  branches = [],
  pickup = null,
  account = null,
  defaultBranchId = "",
}) {
  const normalizedBranches = useMemo(
    () =>
      (branches || []).map((b) => ({
        ...b,
        id: b.id || b.branchId,
        name: b.name || b.branchName || "Branch",
      })),
    [branches]
  );

  const availableBranches = useMemo(
    () =>
      normalizedBranches.filter((b) => {
        const avail = getBranchAvail(product, b.id);
        return Boolean(avail?.inStock);
      }),
    [normalizedBranches, product]
  );

  const isPickupKnown = pickup !== null && pickup !== undefined;
  const isPickupEnabled = isPickupKnown ? Boolean(pickup.enabled) : true;
  const disabledReason = useMemo(() => {
    if (!isPickupKnown || isPickupEnabled) return "";
    if (!pickup.globalEnabled) {
      return "Store pickup reservations are temporarily disabled across the platform.";
    }
    if (!pickup.businessEnabled) {
      return "Store pickup reservations are currently disabled by this store.";
    }
    if (!pickup.planAllowed) {
      return `Store pickup reservations are not enabled on this store's ${pickup.planCode || "current"} plan.`;
    }
    return "Store pickup reservations are currently unavailable.";
  }, [isPickupKnown, isPickupEnabled, pickup]);

  const initialBranchId =
    (defaultBranchId && availableBranches.some((b) => b.id === defaultBranchId)
      ? defaultBranchId
      : availableBranches[0]?.id) || "";

  const isSignedIn = Boolean(account?.signedIn);
  const restoredRef = useRef(false);

  const [open, setOpen] = useState(false);
  const [branchId, setBranchId] = useState(initialBranchId);
  const [quantity, setQuantity] = useState(1);
  const [customerName, setCustomerName] = useState(account?.customerName || "");
  const [customerPhone, setCustomerPhone] = useState(account?.customerPhone || "");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [restoreNote, setRestoreNote] = useState("");
  const [confirmed, setConfirmed] = useState(null);
  const [copiedCode, setCopiedCode] = useState(false);

  async function copyReservationCode(code) {
    try {
      await navigator.clipboard.writeText(String(code || ""));
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      setCopiedCode(false);
    }
  }

  useEffect(() => {
    if (restoredRef.current || typeof window === "undefined" || !product?.id) return;
    const sp = new URLSearchParams(window.location.search);
    if (sp.get("reserve") !== "1") return;
    restoredRef.current = true;

    const reqBranchId = String(sp.get("branchId") || "").trim();
    const rawQty = Math.floor(Number(sp.get("qty") || 1));
    const maxPerResv = Math.max(1, Number(pickup?.maxQuantityPerReservation) || 10);

    let chosenBranch = availableBranches.find((b) => b.id === reqBranchId) || null;
    if (!chosenBranch && reqBranchId && availableBranches.length > 0) {
      chosenBranch = availableBranches[0];
      setRestoreNote("Your previously selected branch is no longer in stock. Please review the available branch below.");
    } else if (!chosenBranch && availableBranches.length > 0) {
      chosenBranch = availableBranches[0];
    }

    if (chosenBranch) {
      setBranchId(chosenBranch.id);
      const avail = getBranchAvail(product, chosenBranch.id);
      const cap =
        avail?.availableStock !== null && avail?.availableStock !== undefined
          ? Math.max(1, Math.min(maxPerResv, Number(avail.availableStock)))
          : maxPerResv;
      setQuantity(Math.max(1, Math.min(cap, Number.isFinite(rawQty) && rawQty > 0 ? rawQty : 1)));
    }

    // Clear one-time resume params so refreshing doesn't re-open the modal
    sp.delete("reserve");
    sp.delete("branchId");
    sp.delete("qty");
    const nextSearch = sp.toString();
    const cleanUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ""}${window.location.hash || ""}`;
    window.history.replaceState(null, "", cleanUrl);

    if (isPickupEnabled && availableBranches.length > 0) {
      setOpen(true);
    }
  }, [availableBranches, isPickupEnabled, pickup?.maxQuantityPerReservation, product]);

  if (!product || !businessSlug) return null;

  const selectedBranch =
    availableBranches.find((b) => b.id === branchId) || availableBranches[0] || null;
  const selectedAvail = selectedBranch ? getBranchAvail(product, selectedBranch.id) : null;
  const maxPerReservation = Math.max(1, Number(pickup?.maxQuantityPerReservation) || 10);
  const branchNumericCap =
    selectedAvail?.availableStock !== null && selectedAvail?.availableStock !== undefined
      ? Math.max(1, Number(selectedAvail.availableStock))
      : maxPerReservation;
  const maxQty = Math.min(maxPerReservation, branchNumericCap);

  const durationHours = Number(pickup?.reservationDurationHours) || 24;
  const requireManualApproval = Boolean(pickup?.requireManualApproval);

  const safeQty = Math.max(1, Math.min(maxQty, Math.floor(Number(quantity) || 1)));
  const returnParams = new URLSearchParams({
    reserve: "1",
    ...(selectedBranch?.id ? { branchId: selectedBranch.id } : {}),
    qty: String(safeQty),
  });
  const returnPath = `/shop/${encodeURIComponent(businessSlug)}/product/${encodeURIComponent(product.id)}?${returnParams.toString()}`;
  const loginHref = `/shop/${encodeURIComponent(businessSlug)}/account/login?next=${encodeURIComponent(returnPath)}`;
  const registerHref = `/shop/${encodeURIComponent(businessSlug)}/account/register?next=${encodeURIComponent(returnPath)}`;

  function openModal() {
    setBranchId(initialBranchId || availableBranches[0]?.id || "");
    setQuantity(1);
    if (!customerName && account?.customerName) setCustomerName(account.customerName);
    if (!customerPhone && account?.customerPhone) setCustomerPhone(account.customerPhone);
    setConfirmed(null);
    setError("");
    setRestoreNote("");
    setOpen(true);
  }

  async function submitReservation(e) {
    e.preventDefault();
    if (!isSignedIn) {
      setError("Please log in or create an account to confirm your reservation.");
      return;
    }
    if (!selectedBranch?.id) {
      setError("Please select an available branch.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/v1/public/shop/${encodeURIComponent(businessSlug)}/reservations`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          branchId: selectedBranch.id,
          customerName: customerName.trim(),
          customerPhone: customerPhone.trim(),
          notes: notes.trim(),
          items: [{ productId: product.id, quantity: safeQty }],
        }),
      });
      const json = await res.json();
      if (res.status === 401) {
        throw new Error(json?.error?.message || "Please log in or create an account to reserve products.");
      }
      if (!res.ok || !json?.success) {
        throw new Error(json?.error?.message || "Unable to reserve item.");
      }
      setConfirmed(json.data.reservation);
    } catch (err) {
      setError(err.message || "Reservation failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-4 rounded-2xl border border-emerald-900/15 bg-emerald-50/60 p-4 text-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1 min-w-0 flex-1">
          <div className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
            <Store className="size-4 shrink-0 text-emerald-700" aria-hidden="true" />
            <span>Reserve at Store &amp; Pick Up In-Person</span>
          </div>
          {!isPickupEnabled ? (
            <p className="text-xs text-slate-600 flex items-start gap-1.5">
              <AlertCircle className="size-3.5 shrink-0 mt-0.5 text-amber-700" aria-hidden="true" />
              <span>{disabledReason}</span>
            </p>
          ) : availableBranches.length > 0 ? (
            <p className="text-xs text-slate-700">
              In stock at <strong>{availableBranches.length}</strong>{" "}
              {availableBranches.length === 1 ? "physical branch" : "physical branches"} · Hold for{" "}
              <strong>{durationHours}h</strong>
              {requireManualApproval ? " (branch approval required)" : " (instant confirmation)"}.{" "}
              <strong>Home delivery is disabled</strong> — visit the branch to pay &amp; collect.
            </p>
          ) : (
            <p className="text-xs text-slate-600 flex items-start gap-1.5">
              <AlertCircle className="size-3.5 shrink-0 mt-0.5 text-rose-700" aria-hidden="true" />
              <span>
                Currently out of stock across all physical branches. Store pickup is unavailable for this item right now.
              </span>
            </p>
          )}
        </div>

        {isPickupEnabled && availableBranches.length > 0 ? (
          <button
            type="button"
            onClick={openModal}
            className="shrink-0 rounded-xl bg-emerald-800 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-emerald-900"
          >
            Reserve at Store
          </button>
        ) : (
          <span className="shrink-0 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-600">
            {!isPickupEnabled ? "Pickup disabled" : "Unavailable for pickup"}
          </span>
        )}
      </div>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby={`reserve-modal-title-${product.id}`}
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
        >
          <div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 text-slate-900 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3
                  id={`reserve-modal-title-${product.id}`}
                  className="text-base font-bold text-slate-900"
                >
                  {confirmed ? "Reservation Confirmed" : "Reserve at Physical Branch"}
                </h3>
                <p className="text-xs text-slate-600 truncate">{product.name}</p>
              </div>
              <button
                type="button"
                aria-label="Close reservation dialog"
                onClick={() => setOpen(false)}
                className="rounded-lg border border-slate-200 p-1.5 text-slate-700 hover:bg-slate-100"
              >
                <X className="size-4" />
              </button>
            </div>

            {confirmed ? (
              <div className="space-y-3 text-xs">
                <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 font-semibold text-emerald-800">
                  <CheckCircle2 className="size-4 shrink-0" />
                  <span>
                    {confirmed.status === "PENDING"
                      ? "Pending branch approval"
                      : "Reserved & confirmed"}
                  </span>
                </div>
                <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4 rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <PickupQrCode
                    value={confirmed.qrPayload}
                    label={`Pickup QR code for ${confirmed.reservationCode}`}
                  />
                  <div className="space-y-1.5 w-full">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span>
                        Reservation ID: <strong className="font-mono">{confirmed.reservationCode}</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => copyReservationCode(confirmed.reservationCode)}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-700 hover:bg-slate-100"
                        aria-label="Copy reservation code"
                      >
                        {copiedCode ? (
                          <>
                            <Check className="size-3 text-emerald-700" aria-hidden="true" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="size-3" aria-hidden="true" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    </div>
                    <div>
                      Pickup OTP:{" "}
                      <strong className="font-mono text-base text-emerald-800">
                        {confirmed.otp}
                      </strong>
                    </div>
                    <div className="text-slate-700 flex items-start gap-1">
                      <MapPin className="size-3.5 shrink-0 mt-0.5 text-emerald-700" />
                      <span>
                        <strong>{confirmed.branchName}</strong>
                        {confirmed.branchAddress ? ` — ${confirmed.branchAddress}` : ""}
                      </span>
                    </div>
                    {confirmed.branchPhone ? (
                      <div className="text-slate-700 flex items-center gap-1">
                        <Phone className="size-3.5 shrink-0" />
                        <span>{confirmed.branchPhone}</span>
                      </div>
                    ) : null}
                    <div className="text-slate-700 flex items-center gap-1">
                      <Clock className="size-3.5 shrink-0" />
                      <span>
                        Expires:{" "}
                        <strong>{new Date(confirmed.expiresAt).toLocaleString("en-IN")}</strong>
                      </span>
                    </div>
                  </div>
                </div>
                <div className="flex items-start gap-1.5 text-[11px] text-slate-600">
                  <ShieldCheck className="size-3.5 shrink-0 mt-0.5 text-emerald-700" />
                  <span>
                    Show this Reservation ID &amp; OTP at the branch billing counter to complete payment and collect. Home delivery is disabled.
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {account?.signedIn ? (
                    <Link
                      href={`/shop/${encodeURIComponent(businessSlug)}/account/reservations`}
                      onClick={() => setOpen(false)}
                      className="flex-1 rounded-xl border border-emerald-800 py-2 text-center font-semibold text-emerald-800 hover:bg-emerald-50"
                    >
                      View My Reservations
                    </Link>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    className="flex-1 rounded-xl bg-emerald-800 py-2 font-semibold text-white hover:bg-emerald-900"
                  >
                    Done
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={submitReservation} className="space-y-3 text-xs">
                {restoreNote && (
                  <div
                    role="status"
                    className="rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-amber-900"
                  >
                    {restoreNote}
                  </div>
                )}

                {error && (
                  <div
                    role="alert"
                    className="rounded-lg border border-rose-200 bg-rose-50 p-2.5 text-rose-800"
                  >
                    {error}
                  </div>
                )}

                <label className="block font-semibold text-slate-800">
                  Select Physical Branch
                  <select
                    required
                    value={selectedBranch?.id || ""}
                    onChange={(e) => {
                      setBranchId(e.target.value);
                      setQuantity(1);
                    }}
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-normal text-slate-900"
                  >
                    {availableBranches.map((b) => {
                      const avail = getBranchAvail(product, b.id);
                      const stockLabel =
                        avail?.availableStock !== null && avail?.availableStock !== undefined
                          ? `${avail.availableStock} avail`
                          : "In stock";
                      return (
                        <option key={b.id} value={b.id}>
                          {b.name} ({stockLabel}) {b.distanceLabel ? `• ${b.distanceLabel}` : ""}
                        </option>
                      );
                    })}
                  </select>
                </label>

                {selectedBranch && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-[11px] text-slate-700 space-y-1">
                    {formatAddress(selectedBranch) ? (
                      <div className="flex items-start gap-1.5">
                        <MapPin className="size-3.5 shrink-0 mt-0.5 text-emerald-700" />
                        <span>{formatAddress(selectedBranch)}</span>
                      </div>
                    ) : null}
                    <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-slate-600">
                      {selectedBranch.phone ? <span>Phone: {selectedBranch.phone}</span> : null}
                      {selectedBranch.operatingHours ? (
                        <span>Hours: {selectedBranch.operatingHours}</span>
                      ) : null}
                    </div>
                  </div>
                )}

                <label className="block font-semibold text-slate-800">
                  Quantity <span className="font-normal text-slate-500">(max {maxQty})</span>
                  <input
                    type="number"
                    min="1"
                    max={maxQty}
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-normal text-slate-900"
                  />
                </label>

                {isSignedIn ? (
                  <>
                    <div className="grid gap-2.5 sm:grid-cols-2">
                      <label className="block font-semibold text-slate-800">
                        Your Name
                        <input
                          required
                          minLength={2}
                          value={customerName}
                          onChange={(e) => setCustomerName(e.target.value)}
                          placeholder="Full name"
                          className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-normal text-slate-900"
                        />
                      </label>
                      <label className="block font-semibold text-slate-800">
                        Mobile Number
                        <input
                          required
                          type="tel"
                          value={customerPhone}
                          onChange={(e) => setCustomerPhone(e.target.value)}
                          placeholder="+919876543210"
                          className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-normal text-slate-900"
                        />
                      </label>
                    </div>

                    <label className="block font-semibold text-slate-800">
                      Note (optional)
                      <input
                        value={notes}
                        maxLength={250}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Preferred pickup time..."
                        className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-normal text-slate-900"
                      />
                    </label>

                    <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-2.5 text-[11px] text-slate-700">
                      <strong>Pickup policy:</strong>{" "}
                      {pickup?.pickupInstructions ||
                        "Please visit the selected physical branch with your Reservation ID and 6-digit OTP to complete payment and collect your items."}
                    </div>

                    <button
                      type="submit"
                      disabled={busy}
                      className="w-full rounded-xl bg-emerald-800 py-2.5 font-semibold text-white hover:bg-emerald-900 disabled:opacity-60"
                    >
                      {busy ? "Reserving..." : "Confirm Store Reservation"}
                    </button>
                  </>
                ) : (
                  <div className="space-y-3 rounded-xl border border-amber-200 bg-amber-50/80 p-3.5 text-slate-800">
                    <div className="flex items-start gap-2">
                      <Lock className="size-4 shrink-0 mt-0.5 text-amber-800" aria-hidden="true" />
                      <div className="space-y-0.5">
                        <div className="font-bold text-slate-900">Login Required to Reserve</div>
                        <p className="text-[11px] text-slate-700">
                          Please log in or create an account to confirm your in-store reservation. Your selected branch and quantity will be preserved after you sign in.
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Link
                        href={loginHref}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-800 px-3 py-2.5 font-semibold text-white hover:bg-emerald-900"
                      >
                        <LogIn className="size-3.5" aria-hidden="true" />
                        <span>Login to Reserve</span>
                      </Link>
                      <Link
                        href={registerHref}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-800 bg-white px-3 py-2.5 font-semibold text-emerald-800 hover:bg-emerald-50"
                      >
                        <UserPlus className="size-3.5" aria-hidden="true" />
                        <span>Sign Up</span>
                      </Link>
                    </div>
                  </div>
                )}
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
