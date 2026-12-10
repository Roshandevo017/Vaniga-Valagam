"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSyncedFlash } from "@/components/providers/FlashNotificationProvider";
import { CardSkeleton, Skeleton } from "@/components/ui/LoadingState";

export function OfferDetailClient({ offerId }) {
  const [offer, setOffer] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [saving, setSaving] = useState(false);
  useSyncedFlash(error, feedback);

  const loadOffer = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/v1/offers/${offerId}`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || "Failed to load offer details.");
      }
      setOffer(json.data.offer);
    } catch (err) {
      setError(err.message || "Failed to load offer details.");
    } finally {
      setLoading(false);
    }
  }, [offerId]);

  useEffect(() => {
    loadOffer();
  }, [loadOffer]);

  async function handleToggleActive() {
    if (!offer) return;
    setSaving(true);
    setError("");
    setFeedback("");
    try {
      const res = await fetch(`/api/v1/offers/${offer.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !offer.isActive }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || "Failed to update offer.");
      }
      setOffer(json.data.offer);
      setFeedback(`Offer status updated to ${json.data.offer.isActive ? "Active" : "Inactive"}.`);
    } catch (err) {
      setError(err.message || "Failed to update offer.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="rounded-2xl border border-border bg-surface p-6 space-y-4">
        <Skeleton className="h-5 w-44" />
        <CardSkeleton count={2} columnsClass="grid gap-4 sm:grid-cols-2" heightClass="h-24" />
      </div>
    );
  }

  if (error && !offer) {
    return (
      <div className="space-y-3">
        <Link
          href="/dashboard/offers"
          className="inline-block text-sm font-semibold text-brand-700 hover:underline"
        >
          &larr; Back to Offers &amp; Loyalty
        </Link>
      </div>
    );
  }

  if (!offer) return null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/dashboard/offers"
          className="text-sm font-semibold text-brand-700 hover:underline"
        >
          &larr; Back to Offers &amp; Loyalty
        </Link>
        <button
          type="button"
          disabled={saving}
          onClick={handleToggleActive}
          className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
        >
          {offer.isActive ? "Deactivate Offer" : "Activate Offer"}
        </button>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <span className="font-mono text-xs font-semibold uppercase tracking-wide text-brand-700">
              {offer.code}
            </span>
            <h2 className="mt-1 text-xl font-bold text-slate-900">{offer.name}</h2>
            {offer.description ? (
              <p className="mt-1 text-sm text-slate-600">{offer.description}</p>
            ) : null}
          </div>
          <span
            className={`rounded-full px-3 py-1 text-xs font-semibold ${
              offer.isActive
                ? "bg-emerald-100 text-emerald-700"
                : "bg-slate-100 text-slate-700"
            }`}
          >
            {offer.isActive ? "ACTIVE" : "INACTIVE"}
          </span>
        </div>

        <dl className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <dt className="text-xs font-semibold uppercase text-slate-500">Discount</dt>
            <dd className="mt-1 text-lg font-bold text-slate-900">
              {offer.discountType === "PERCENTAGE"
                ? `${Number(offer.discountValue)}%`
                : `₹${Number(offer.discountValue).toFixed(2)}`}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase text-slate-500">
              Minimum Purchase
            </dt>
            <dd className="mt-1 text-lg font-bold text-slate-900">
              ₹{Number(offer.minPurchaseAmount || 0).toFixed(2)}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase text-slate-500">Starts At</dt>
            <dd className="mt-1 text-sm font-medium text-slate-800">
              {new Date(offer.startsAt).toLocaleString()}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase text-slate-500">Ends At</dt>
            <dd className="mt-1 text-sm font-medium text-slate-800">
              {new Date(offer.endsAt).toLocaleString()}
            </dd>
          </div>
        </dl>

        <div className="mt-6 border-t border-slate-100 pt-4">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Eligibility Scope
          </h3>
          <p className="mt-1 text-sm font-medium text-slate-800">
            {offer.scopeType === "ALL"
              ? "Applies to all active products in the business."
              : offer.scopeType === "PRODUCTS"
              ? `Restricted to ${offer.eligibleProductIds?.length || 0} specific product(s).`
              : `Restricted to ${offer.eligibleCategoryIds?.length || 0} specific category(ies).`}
          </p>
        </div>
      </div>
    </div>
  );
}
