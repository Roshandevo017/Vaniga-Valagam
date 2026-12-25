"use client";

import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { ErrorState } from "@/components/ui/EmptyState";
import { CardSkeleton, TableSkeleton } from "@/components/ui/LoadingState";
import { useFlash } from "@/components/providers/FlashNotificationProvider";
import { Award, Gift, RefreshCw, Save, Share2, Wallet } from "lucide-react";

function money(v) {
  return `₹${Number(v || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export default function RewardsHubTab() {
  const flash = useFlash();
  const [sub, setSub] = useState("OVERVIEW");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(false);

  const [walletForm, setWalletForm] = useState({ customerId: "", direction: "CREDIT", creditKind: "PROMOTIONAL", amount: "", note: "" });
  const [gcForm, setGcForm] = useState({ initialValue: "500", expiryDays: "365", recipientName: "", recipientPhone: "" });
  const [redeemForm, setRedeemForm] = useState({ code: "", amount: "" });
  const [configDraft, setConfigDraft] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/v1/loyalty/rewards", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json?.success) throw new Error(json?.error?.message || "Failed to load rewards hub.");
      setData(json.data);
      setConfigDraft(json.data.config);
      if (json.data.customers?.[0]?.id) {
        const defaultCustomerId = json.data.customers[0].id;
        setWalletForm((p) => (p.customerId ? p : { ...p, customerId: defaultCustomerId }));
      }
    } catch (err) {
      setError(err.message || "Unable to load rewards hub.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function postAction(payload, msg) {
    setBusy(true);
    try {
      const res = await fetch("/api/v1/loyalty/rewards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) throw new Error(json?.error?.message || "Action failed.");
      flash.success(msg);
      await load();
    } catch (err) {
      flash.error(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function saveConfig(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/v1/loyalty/rewards", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(configDraft),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) throw new Error(json?.error?.message || "Save failed.");
      flash.success("Tiers, wallet & referral rules saved.");
      await load();
    } catch (err) {
      flash.error(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (loading && !data) {
    return (
      <div className="space-y-4">
        <CardSkeleton count={4} />
        <TableSkeleton rows={4} columns={4} />
      </div>
    );
  }
  if (error && !data) return <ErrorState title="Rewards Hub Error" message={error} onRetry={load} />;

  const a = data?.analytics || {};

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi label="Points Outstanding" value={a.totalPointsOutstanding ?? 0} sub={`${a.totalCustomers ?? 0} customer(s)`} />
        <Kpi label="Active Gift Cards" value={a.activeGiftCards ?? 0} sub={`Liability: ${money(a.giftCardLiability)}`} />
        <Kpi label="Wallet Transactions" value={a.walletTransactionsCount ?? 0} sub="Monetary & promo separated" />
        <Kpi label="Referral Conversions" value={a.totalReferrals ?? 0} sub="Fraud-protected claims" />
      </div>

      <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-border bg-surface p-1.5">
        {[
          { id: "OVERVIEW", label: "Tiers & Rules", icon: Award },
          { id: "WALLET", label: "Customer Wallet", icon: Wallet },
          { id: "GIFT_CARDS", label: "Gift Cards", icon: Gift },
          { id: "REFERRALS", label: "Referrals", icon: Share2 },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSub(t.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold ${sub === t.id ? "bg-brand-600 text-white" : "text-ink-muted hover:bg-surface-subtle"}`}
            >
              <Icon className="size-3.5" /> {t.label}
            </button>
          );
        })}
        <button type="button" onClick={load} className="ml-auto inline-flex items-center gap-1 rounded-xl border border-border px-3 py-1.5 text-xs font-semibold hover:bg-surface-subtle">
          <RefreshCw className="size-3.5" /> Refresh
        </button>
      </div>

      {sub === "OVERVIEW" && configDraft && (
        <form onSubmit={saveConfig} className="rounded-2xl border border-border bg-surface p-5 shadow-card space-y-4 text-xs">
          <h3 className="text-sm font-semibold text-ink">Membership Tiers &amp; Expiry Policy</h3>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {(configDraft.tiers || []).map((t, idx) => (
              <div key={t.code} className="rounded-xl border border-border bg-surface-subtle/40 p-3 space-y-2">
                <div className="font-bold text-ink">{t.name} ({t.code})</div>
                <label className="block">Min Spend (₹)
                  <input type="number" min="0" value={t.minSpent} onChange={(e) => setConfigDraft((p) => ({ ...p, tiers: p.tiers.map((x, i) => i === idx ? { ...x, minSpent: Number(e.target.value) } : x) }))} className="mt-1 w-full rounded-lg border border-border bg-surface px-2 py-1" />
                </label>
                <label className="block">Points Multiplier
                  <input type="number" step="0.05" min="0.5" value={t.earnMultiplier} onChange={(e) => setConfigDraft((p) => ({ ...p, tiers: p.tiers.map((x, i) => i === idx ? { ...x, earnMultiplier: Number(e.target.value) } : x) }))} className="mt-1 w-full rounded-lg border border-border bg-surface px-2 py-1" />
                </label>
              </div>
            ))}
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <label>Points Expiry (days)
              <input type="number" min="0" value={configDraft.pointsExpiryDays} onChange={(e) => setConfigDraft((p) => ({ ...p, pointsExpiryDays: Number(e.target.value) }))} className="mt-1 w-full rounded-xl border border-border bg-porcelain px-3 py-2" />
            </label>
            <label>Referrer Bonus (₹ promo)
              <input type="number" min="0" value={configDraft.referral?.referrerRewardValue ?? 0} onChange={(e) => setConfigDraft((p) => ({ ...p, referral: { ...p.referral, referrerRewardValue: Number(e.target.value) } }))} className="mt-1 w-full rounded-xl border border-border bg-porcelain px-3 py-2" />
            </label>
            <label>Referee Bonus (₹ promo)
              <input type="number" min="0" value={configDraft.referral?.refereeRewardValue ?? 0} onChange={(e) => setConfigDraft((p) => ({ ...p, referral: { ...p.referral, refereeRewardValue: Number(e.target.value) } }))} className="mt-1 w-full rounded-xl border border-border bg-porcelain px-3 py-2" />
            </label>
          </div>
          <button type="submit" disabled={busy} className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 font-semibold text-white">
            <Save className="size-3.5" /> Save Policies
          </button>
        </form>
      )}

      {sub === "WALLET" && (
        <div className="space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              postAction({ action: "WALLET_TX", ...walletForm, amount: Number(walletForm.amount) }, "Wallet transaction recorded.");
              setWalletForm((p) => ({ ...p, amount: "", note: "" }));
            }}
            className="rounded-2xl border border-border bg-surface p-5 shadow-card grid gap-3 sm:grid-cols-5 text-xs"
          >
            <select value={walletForm.customerId} onChange={(e) => setWalletForm((p) => ({ ...p, customerId: e.target.value }))} className="rounded-xl border border-border bg-porcelain px-3 py-2">
              {(data?.customers || []).map((c) => (
                <option key={c.id} value={c.id}>{c.fullName}</option>
              ))}
            </select>
            <select value={walletForm.direction} onChange={(e) => setWalletForm((p) => ({ ...p, direction: e.target.value }))} className="rounded-xl border border-border bg-porcelain px-3 py-2">
              <option value="CREDIT">Credit (+)</option>
              <option value="DEBIT">Debit (-)</option>
            </select>
            <select value={walletForm.creditKind} onChange={(e) => setWalletForm((p) => ({ ...p, creditKind: e.target.value }))} className="rounded-xl border border-border bg-porcelain px-3 py-2">
              <option value="PROMOTIONAL">Promotional Credit</option>
              <option value="MONETARY">Monetary Balance</option>
            </select>
            <input required type="number" step="0.01" min="0.01" placeholder="Amount (₹)" value={walletForm.amount} onChange={(e) => setWalletForm((p) => ({ ...p, amount: e.target.value }))} className="rounded-xl border border-border bg-porcelain px-3 py-2" />
            <button type="submit" disabled={busy} className="rounded-xl bg-brand-600 px-4 py-2 font-semibold text-white">Post Wallet Tx</button>
            <input placeholder="Reason / note..." value={walletForm.note} onChange={(e) => setWalletForm((p) => ({ ...p, note: e.target.value }))} className="sm:col-span-5 rounded-xl border border-border bg-porcelain px-3 py-2" />
          </form>

          <div className="overflow-x-auto rounded-2xl border border-border bg-surface shadow-card">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-surface-subtle text-ink-muted">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Kind</th>
                  <th className="px-4 py-3">Direction</th>
                  <th className="px-4 py-3">Amount</th>
                  <th className="px-4 py-3">Monetary / Promo After</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {(data?.walletLogs || []).length === 0 ? (
                  <tr><td colSpan={5} className="px-4 py-6 text-center text-ink-muted">No wallet transactions yet.</td></tr>
                ) : (
                  (data?.walletLogs || []).map((w) => (
                    <tr key={w.id}>
                      <td className="px-4 py-3 text-ink-muted">{new Date(w.createdAt).toLocaleString("en-IN")}</td>
                      <td className="px-4 py-3"><Badge tone={w.creditKind === "MONETARY" ? "success" : "warning"}>{w.creditKind}</Badge></td>
                      <td className="px-4 py-3">{w.direction}</td>
                      <td className="px-4 py-3 font-semibold">{money(w.amount)}</td>
                      <td className="px-4 py-3 text-ink-muted">{money(w.monetaryBalanceAfter)} / {money(w.promoBalanceAfter)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {sub === "GIFT_CARDS" && (
        <div className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2 text-xs">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                postAction({ action: "CREATE_GIFT_CARD", ...gcForm, initialValue: Number(gcForm.initialValue), expiryDays: Number(gcForm.expiryDays) }, "Gift card created.");
              }}
              className="rounded-2xl border border-border bg-surface p-5 shadow-card space-y-3"
            >
              <h3 className="text-sm font-semibold text-ink">Create Fixed-Value Gift Card</h3>
              <div className="grid gap-2 sm:grid-cols-2">
                <input required type="number" min="1" placeholder="Value (₹)" value={gcForm.initialValue} onChange={(e) => setGcForm((p) => ({ ...p, initialValue: e.target.value }))} className="rounded-xl border border-border bg-porcelain px-3 py-2" />
                <input required type="number" min="1" placeholder="Validity (days)" value={gcForm.expiryDays} onChange={(e) => setGcForm((p) => ({ ...p, expiryDays: e.target.value }))} className="rounded-xl border border-border bg-porcelain px-3 py-2" />
                <input placeholder="Recipient Name" value={gcForm.recipientName} onChange={(e) => setGcForm((p) => ({ ...p, recipientName: e.target.value }))} className="rounded-xl border border-border bg-porcelain px-3 py-2" />
                <input placeholder="Recipient Phone" value={gcForm.recipientPhone} onChange={(e) => setGcForm((p) => ({ ...p, recipientPhone: e.target.value }))} className="rounded-xl border border-border bg-porcelain px-3 py-2" />
              </div>
              <button type="submit" disabled={busy} className="rounded-xl bg-brand-600 px-4 py-2 font-semibold text-white">Generate Gift Card</button>
            </form>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                postAction({ action: "REDEEM_GIFT_CARD", code: redeemForm.code, amount: Number(redeemForm.amount) }, "Gift card redeemed.");
                setRedeemForm({ code: "", amount: "" });
              }}
              className="rounded-2xl border border-border bg-surface p-5 shadow-card space-y-3"
            >
              <h3 className="text-sm font-semibold text-ink">Partial / Full Gift Card Redemption</h3>
              <input required placeholder="Gift Card Code (VVGC-...)" value={redeemForm.code} onChange={(e) => setRedeemForm((p) => ({ ...p, code: e.target.value.toUpperCase() }))} className="w-full rounded-xl border border-border bg-porcelain px-3 py-2 font-mono" />
              <input required type="number" step="0.01" min="0.01" placeholder="Redeem Amount (₹)" value={redeemForm.amount} onChange={(e) => setRedeemForm((p) => ({ ...p, amount: e.target.value }))} className="w-full rounded-xl border border-border bg-porcelain px-3 py-2" />
              <button type="submit" disabled={busy} className="rounded-xl border border-border px-4 py-2 font-semibold hover:bg-surface-subtle">Redeem Gift Card</button>
            </form>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-border bg-surface shadow-card">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-surface-subtle text-ink-muted">
                <tr>
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3">Recipient</th>
                  <th className="px-4 py-3">Initial / Remaining</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Expires</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {(data?.giftCards || []).length === 0 ? (
                  <tr><td colSpan={5} className="px-4 py-6 text-center text-ink-muted">No gift cards issued yet.</td></tr>
                ) : (
                  (data?.giftCards || []).map((g) => (
                    <tr key={g.code}>
                      <td className="px-4 py-3 font-mono font-semibold">{g.code}</td>
                      <td className="px-4 py-3">{g.recipientName || "-"} {g.recipientPhone ? `(${g.recipientPhone})` : ""}</td>
                      <td className="px-4 py-3">{money(g.initialValue)} / <strong className="text-success">{money(g.remainingBalance)}</strong></td>
                      <td className="px-4 py-3"><Badge tone={g.status === "ACTIVE" ? "success" : "neutral"}>{g.status}</Badge></td>
                      <td className="px-4 py-3 text-ink-muted">{new Date(g.expiresAt).toLocaleDateString("en-IN")}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {sub === "REFERRALS" && (
        <div className="overflow-x-auto rounded-2xl border border-border bg-surface shadow-card p-5 text-xs space-y-3">
          <h3 className="text-sm font-semibold text-ink">Referral Conversions</h3>
          {(data?.referrals || []).length === 0 ? (
            <p className="text-ink-muted">No referral claims yet. Customers get unique referral codes automatically on their storefront rewards dashboard.</p>
          ) : (
            <ul className="divide-y divide-border">
              {(data?.referrals || []).map((r) => (
                <li key={r.id} className="py-2 flex justify-between">
                  <span className="font-medium">{r.summary}</span>
                  <span className="text-ink-muted">{new Date(r.createdAt).toLocaleString("en-IN")}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

function Kpi({ label, value, sub }) {
  return (
    <div className="rounded-2xl border border-border bg-surface p-4 shadow-card">
      <div className="text-[11px] font-medium uppercase tracking-wide text-ink-muted">{label}</div>
      <div className="mt-1 font-display text-2xl font-bold text-ink">{value}</div>
      {sub && <div className="mt-0.5 text-xs text-ink-muted">{sub}</div>}
    </div>
  );
}
