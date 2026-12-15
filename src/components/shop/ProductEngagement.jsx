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
    <section className="mt-6 space-y-3 rounded-xl border border-border bg-surface p-4 text-ink">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2>Customer reviews</h2>
        {avg && (
          <p className="text-sm font-semibold">
            ★ {avg} / 5 ({count} {count === 1 ? "review" : "reviews"})
          </p>
        )}
      </div>
      {count > 0 && (
        <div className="grid gap-1 text-xs">
          {[5, 4, 3, 2, 1].map((star) => {
            const n = reviews.filter((r) => Number(r.rating) === star).length;
            const pct = Math.round((n / count) * 100);
            return (
              <div key={star} className="flex items-center gap-2">
                <span className="w-8">{star}★</span>
                <div className="h-2 flex-1 overflow-hidden rounded bg-border">
                  <div
                    className="h-full bg-brand-600"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <span className="w-8 text-right">{n}</span>
              </div>
            );
          })}
        </div>
      )}
      {!reviews && <p>Reviews are temporarily unavailable.</p>}
      {reviews?.length === 0 && <p>No published reviews yet.</p>}
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          save({ action: "review", rating, content });
        }}
      >
        <label>
          Rating{" "}
          <select
            className="border border-border bg-surface p-2"
            value={rating}
            onChange={(e) => setRating(Number(e.target.value))}
          >
            {[5, 4, 3, 2, 1].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        <textarea
          className="w-full rounded-xl border border-border bg-surface p-2"
          aria-label="Your review"
          required
          maxLength={4000}
          value={content}
          onChange={(e) => setContent(e.target.value)}
        />
        <button className="action max-w-48" disabled={busy}>
          Submit review
        </button>
      </form>
      {reviews?.map((r) => (
        <article key={r.id} className="rounded border border-border p-3">
          <p>
            <strong>{r.rating}/5</strong>{" "}
            {r.isVerifiedPurchase && (
              <span className="ml-2 rounded bg-emerald-100 px-1.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                Verified Purchase
              </span>
            )}
          </p>
          <p className="mt-1">{r.content}</p>
          {r.businessReply && <p>Store reply: {r.businessReply}</p>}
          <button
            disabled={busy}
            onClick={() => save({ action: "report", reviewId: r.id })}
          >
            Report inappropriate review
          </button>
        </article>
      ))}
      {message && <p role="status">{message}</p>}
    </section>
  );
}
