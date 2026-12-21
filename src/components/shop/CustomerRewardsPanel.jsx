"use client";

import { useEffect, useState } from "react";
import { Award, Gift, Share2, Wallet } from "lucide-react";

function money(v) {
  return `₹${Number(v || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function CustomerRewardsPanel({ businessSlug }) {
  const [data, setData] = useState(null);
  const [code, setCode] = useState("");
  const [msg, setMsg] = useState("");

  useEffect(() => {
    let active = true;
    fetch(`/api/v1/public/shop/${encodeURIComponent(businessSlug)}/rewards`, { cache: "no-store" })
      .then((r) => r.json())
      .then((json) => {
        if (active && json?.success && json.data?.hasProfile) setData(json.data);
      })
      .catch(() => {});
    return () => { active = false; };
  }, [businessSlug]);

  if (!data) return null;

  async function claim(e) {
    e.preventDefault();
    setMsg("");
    const res = await fetch(`/api/v1/public/shop/${encodeURIComponent(businessSlug)}/rewards`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ referralCode: code }),
    });
    const json = await res.json();
    setMsg(res.ok && json?.success ? "Referral bonus credited to your wallet!" : json?.error?.message || "Invalid code.");
  }

  return (
    <div className="rounded-2xl border border-border bg-surface p-5 shadow-card space-y-4 text-xs">
      <div className="grid gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-border bg-surface-subtle/50 p-3">
          <div className="flex items-center gap-1 text-ink-muted"><Award className="size-3.5" /> Tier</div>
          <div className="mt-1 font-display text-base font-bold">{data.tier}</div>
        </div>
        <div className="rounded-xl border border-border bg-surface-subtle/50 p-3">
          <div className="flex items-center gap-1 text-ink-muted"><Gift className="size-3.5" /> Points</div>
          <div className="mt-1 font-display text-base font-bold">{data.points}</div>
        </div>
        <div className="rounded-xl border border-border bg-surface-subtle/50 p-3">
          <div className="flex items-center gap-1 text-ink-muted"><Wallet className="size-3.5" /> Monetary Wallet</div>
          <div className="mt-1 font-display text-base font-bold text-success">{money(data.wallet?.balances?.monetaryBalance)}</div>
        </div>
        <div className="rounded-xl border border-border bg-surface-subtle/50 p-3">
          <div className="flex items-center gap-1 text-ink-muted"><Wallet className="size-3.5" /> Promo Credits</div>
          <div className="mt-1 font-display text-base font-bold text-warning">{money(data.wallet?.balances?.promoBalance)}</div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-brand-200 bg-brand-50/50 p-3">
        <div className="flex items-center gap-2">
          <Share2 className="size-4 text-brand-600" />
          <span>Your Referral Code: <strong className="font-mono">{data.referralCode}</strong></span>
        </div>
        <form onSubmit={claim} className="flex gap-2">
          <input placeholder="Have a referral code?" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} className="rounded-lg border border-border bg-surface px-2.5 py-1 font-mono" />
          <button type="submit" className="rounded-lg bg-brand-600 px-3 py-1 font-semibold text-white">Apply</button>
        </form>
      </div>
      {msg && <p className="font-medium text-ink">{msg}</p>}
    </div>
  );
}
