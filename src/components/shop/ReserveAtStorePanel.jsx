"use client";

import { useState } from "react";
import { CheckCircle2, MapPin, ShieldCheck, Store, X } from "lucide-react";

/**
 * Clean deterministic visual pass for in-store pickup QR/OTP verification.
 */
function PickupQrCode({ value }) {
  const str = String(value || "VV");
  const size = 15;
  const cells = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const isFinder =
        (r < 5 && c < 5) || (r < 5 && c >= size - 5) || (r >= size - 5 && c < 5);
      let dark = false;
      if (isFinder) {
        const rr = r >= size - 5 ? r - (size - 5) : r;
        const cc = c >= size - 5 ? c - (size - 5) : c;
        dark = rr === 0 || rr === 4 || cc === 0 || cc === 4 || (rr === 2 && cc === 2);
      } else {
        const code = str.charCodeAt((r * size + c) % str.length);
        dark = ((code + r * 7 + c * 13) % 3) === 0;
      }
      if (dark) cells.push(<rect key={`${r}-${c}`} x={c * 8} y={r * 8} width="8" height="8" rx="1" />);
    }
  }
  return (
    <svg viewBox={`0 0 ${size * 8} ${size * 8}`} className="h-28 w-28 rounded-lg border border-border bg-white p-1.5 text-ink fill-current" aria-label={`Pickup code ${str}`}>
      {cells}
    </svg>
  );
}

export function ReserveAtStorePanel({ businessSlug, product, branches = [] }) {
  const availableBranches = (branches || []).filter((b) => {
    const avail = (product?.branchAvailability || []).find((a) => a.branchId === b.id);
    return avail ? avail.inStock : false;
  });

  const [open, setOpen] = useState(false);
  const [branchId, setBranchId] = useState(availableBranches[0]?.id || "");
  const [quantity, setQuantity] = useState(1);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [confirmed, setConfirmed] = useState(null);

  if (!product || !businessSlug) return null;

  async function submitReservation(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/v1/public/shop/${encodeURIComponent(businessSlug)}/reservations`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          branchId,
          customerName,
          customerPhone,
          notes,
          items: [{ productId: product.id, quantity: Number(quantity) || 1 }],
        }),
      });
      const json = await res.json();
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
    <div className="mt-4 rounded-2xl border border-brand-200 bg-brand-50/50 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-0.5">
          <div className="flex items-center gap-1.5 text-sm font-bold text-ink">
            <Store className="size-4 text-brand-600" /> Reserve at Store &amp; Pick Up In-Person
          </div>
          <p className="text-xs text-ink-muted">
            Hold stock at your preferred physical branch. <strong>Home delivery is disabled</strong> — visit the branch to pay &amp; collect.
          </p>
        </div>
        {availableBranches.length > 0 ? (
          <button
            type="button"
            onClick={() => {
              setBranchId(availableBranches[0]?.id || "");
              setConfirmed(null);
              setError("");
              setOpen(true);
            }}
            className="rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700"
          >
            Reserve at Store
          </button>
        ) : (
          <span className="rounded-xl border border-border bg-surface px-3 py-1.5 text-xs font-medium text-ink-muted">
            Unavailable for pickup
          </span>
        )}
      </div>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-5 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="font-display text-base font-bold text-ink">
                  {confirmed ? "Reservation Confirmed" : "Reserve at Physical Branch"}
                </h3>
                <p className="text-xs text-ink-muted">{product.name}</p>
              </div>
              <button type="button" onClick={() => setOpen(false)} className="rounded-lg border border-border p-1 hover:bg-surface-subtle">
                <X className="size-4" />
              </button>
            </div>

            {confirmed ? (
              <div className="space-y-3 text-xs">
                <div className="flex items-center gap-2 rounded-xl border border-success/30 bg-success-50 p-3 text-success font-semibold">
                  <CheckCircle2 className="size-4" />
                  <span>{confirmed.status === "PENDING" ? "Pending branch approval" : "Reserved & confirmed"}</span>
                </div>
                <div className="flex items-center gap-4 rounded-xl border border-border bg-surface-subtle/40 p-3">
                  <PickupQrCode value={confirmed.qrPayload} />
                  <div className="space-y-1">
                    <div>Reservation ID: <strong className="font-mono">{confirmed.reservationCode}</strong></div>
                    <div>Pickup OTP: <strong className="font-mono text-base text-brand-700">{confirmed.otp}</strong></div>
                    <div className="text-ink-muted flex items-start gap-1">
                      <MapPin className="size-3.5 shrink-0 mt-0.5" />
                      <span>{confirmed.branchName} — {confirmed.branchAddress}</span>
                    </div>
                    <div className="text-ink-muted">
                      Expires: <strong>{new Date(confirmed.expiresAt).toLocaleString("en-IN")}</strong>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 text-[11px] text-ink-muted">
                  <ShieldCheck className="size-3.5 text-brand-600" />
                  Show this Reservation ID &amp; OTP at the branch billing counter. No home delivery.
                </div>
                <button type="button" onClick={() => setOpen(false)} className="w-full rounded-xl bg-brand-600 py-2 font-semibold text-white">
                  Done
                </button>
              </div>
            ) : (
              <form onSubmit={submitReservation} className="space-y-3 text-xs">
                {error && <div className="rounded-lg border border-danger/30 bg-danger-50 p-2.5 text-danger">{error}</div>}
                <label className="block">
                  Select Branch
                  <select
                    required
                    value={branchId}
                    onChange={(e) => setBranchId(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-border bg-porcelain px-3 py-2"
                  >
                    {availableBranches.map((b) => {
                      const avail = (product?.branchAvailability || []).find((a) => a.branchId === b.id);
                      return (
                        <option key={b.id} value={b.id}>
                          {b.name} ({avail?.availableStock ?? "In stock"} avail) {b.distanceLabel ? `• ${b.distanceLabel}` : ""}
                        </option>
                      );
                    })}
                  </select>
                </label>
                <div className="grid gap-2 sm:grid-cols-2">
                  <label>
                    Your Name
                    <input
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Full name"
                      className="mt-1 w-full rounded-xl border border-border bg-porcelain px-3 py-2"
                    />
                  </label>
                  <label>
                    Mobile Number
                    <input
                      required
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="+919876543210"
                      className="mt-1 w-full rounded-xl border border-border bg-porcelain px-3 py-2"
                    />
                  </label>
                </div>
                <label className="block">
                  Quantity
                  <input
                    type="number"
                    min="1"
                    max="10"
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-border bg-porcelain px-3 py-2"
                  />
                </label>
                <label className="block">
                  Note (optional)
                  <input
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Preferred pickup time..."
                    className="mt-1 w-full rounded-xl border border-border bg-porcelain px-3 py-2"
                  />
                </label>
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full rounded-xl bg-brand-600 py-2.5 font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
                >
                  {busy ? "Reserving..." : "Confirm Store Reservation"}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
