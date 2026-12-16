"use client";
import { useState } from "react";
export default function ProductEngagement({ slug, productId, reviews }) {
  const [rating, setRating] = useState(5);
  const [content, setContent] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function save(payload) {
    setBusy(true);
    setMessage("");
    try {
      const res = await fetch(`/api/v1/public/shop/${slug}/engagement`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId, ...payload }),
      });
      const json = await res.json();
      if (!res.ok || !json.success)
        throw new Error(json.error?.message || "Unable to save.");
      setMessage(
        payload.action === "review"
          ? "Review submitted for moderation."
          : "Review reported.",
      );
    } catch (err) {
      setMessage(err.message);
    } finally {
      setBusy(false);
    }
  }
  const count = reviews?.length || 0;
  const avg = count
    ? (reviews.reduce((sum, r) => sum + Number(r.rating || 0), 0) / count).toFixed(1)
    : null;

  return (
    <section className="mt-8 space-y-5 rounded-[var(--radius-card)] border border-[var(--line)] bg-[var(--surface)] p-5 text-[var(--ink)] shadow-card sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line)] pb-4">
        <div>
          <h2 className="text-lg font-bold text-[var(--ink)]">Customer Reviews</h2>
          <p className="text-xs text-[var(--body)]">Verified shopper feedback and ratings</p>
        </div>
        {avg && (
          <div className="flex items-center gap-2 rounded-full border border-[var(--line)] bg-[var(--wash)] px-3.5 py-1.5 text-sm font-bold tabular-nums">
            <span className="text-amber-500">★</span>
            <span>{avg} / 5</span>
            <span className="text-xs font-medium text-[var(--body)]">
              ({count} {count === 1 ? "review" : "reviews"})
            </span>
          </div>
        )}
      </div>
      {count > 0 && (
        <div className="grid max-w-md gap-1.5 text-xs tabular-nums">
          {[5, 4, 3, 2, 1].map((star) => {
            const n = reviews.filter((r) => Number(r.rating) === star).length;
            const pct = Math.round((n / count) * 100);
            return (
              <div key={star} className="flex items-center gap-2.5">
                <span className="w-8 font-semibold text-[var(--ink)]">{star}★</span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--line)]">
                  <div
                    className="h-full rounded-full bg-[var(--brand)] transition-all duration-300"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <span className="w-8 text-right text-[var(--body)]">{n}</span>
              </div>
            );
          })}
        </div>
      )}
      {!reviews && <p className="text-xs text-[var(--body)]">Reviews are temporarily unavailable.</p>}
      {reviews?.length === 0 && <p className="text-xs text-[var(--body)]">No published reviews yet. Be the first to share your experience.</p>}
      <form
        className="space-y-3 rounded-xl border border-[var(--line)] bg-[var(--wash)] p-4"
        onSubmit={(e) => {
          e.preventDefault();
          save({ action: "review", rating, content });
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-[var(--ink)]">
            Write a Review
          </span>
          <label className="flex items-center gap-2 text-xs font-semibold text-[var(--ink)]">
            Rating
            <select
              className="rounded-lg border border-[var(--line-strong)] bg-[var(--surface)] px-2.5 py-1 text-xs"
              value={rating}
              onChange={(e) => setRating(Number(e.target.value))}
            >
              {[5, 4, 3, 2, 1].map((n) => (
                <option key={n} value={n}>
                  {n} ★
                </option>
              ))}
            </select>
          </label>
        </div>
        <textarea
          className="w-full rounded-xl border border-[var(--line-strong)] bg-[var(--surface)] p-3 text-sm"
          aria-label="Your review"
          placeholder="Share what you liked about quality, fit, or delivery..."
          required
          rows={3}
          maxLength={4000}
          value={content}
          onChange={(e) => setContent(e.target.value)}
        />
        <button className="action max-w-48" disabled={busy}>
          {busy ? "Submitting..." : "Submit Review"}
        </button>
      </form>
      <div className="space-y-3">
        {reviews?.map((r) => (
          <article key={r.id} className="space-y-2 rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="rounded-md bg-[var(--tint)] px-2 py-0.5 text-xs font-bold tabular-nums text-[var(--brand)]">
                  ★ {r.rating}/5
                </span>
                {r.isVerifiedPurchase && (
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                    Verified Purchase
                  </span>
                )}
              </div>
              <button
                type="button"
                className="text-[11px] font-medium text-[var(--body)] hover:text-[var(--ink)] hover:underline"
                disabled={busy}
                onClick={() => save({ action: "report", reviewId: r.id })}
              >
                Report
              </button>
            </div>
            <p className="text-sm leading-relaxed text-[var(--ink)]">{r.content}</p>
            {r.businessReply && (
              <div className="rounded-lg border-l-2 border-[var(--brand)] bg-[var(--wash)] px-3 py-2 text-xs text-[var(--body)]">
                <strong className="text-[var(--ink)]">Store reply:</strong> {r.businessReply}
              </div>
            )}
          </article>
        ))}
      </div>
      {message && (
        <p role="status" className="rounded-lg bg-[var(--tint)] px-3 py-2 text-xs font-semibold text-[var(--brand)]">
          {message}
        </p>
      )}
    </section>
  );
}
