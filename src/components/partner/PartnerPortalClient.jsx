"use client";

import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { ErrorState } from "@/components/ui/EmptyState";
import { CardSkeleton } from "@/components/ui/LoadingState";
import { useFlash } from "@/components/providers/FlashNotificationProvider";
import { Copy, Landmark, Save, Share2 } from "lucide-react";

function money(v) {
  return `₹${Number(v || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function PartnerPortalClient() {
  const flash = useFlash();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(false);

  const [regForm, setRegForm] = useState({ accountType: "INDIVIDUAL", displayName: "", companyName: "", phone: "", gstin: "", panNumber: "" });
  const [bankForm, setBankForm] = useState({ accountHolderName: "", bankName: "", accountNumber: "", ifscCode: "", upiId: "" });
  const [payoutAmt, setPayoutAmt] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/v1/partner", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json?.success) throw new Error(json?.error?.message || "Sign in to access the Partner Portal.");
      setData(json.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function post(payload, msg) {
    setBusy(true);
    try {
      const res = await fetch("/api/v1/partner", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) throw new Error(json?.error?.message || "Operation failed.");
      flash.success(msg);
      await load();
    } catch (err) {
      flash.error(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (loading && !data) return <CardSkeleton count={3} />;
  if (error && !data) return <ErrorState title="Partner Portal Unavailable" message={error} onRetry={load} />;

  if (!data?.registered) {
    return (
      <form onSubmit={(e) => { e.preventDefault(); post({ action: "REGISTER", ...regForm }, "Partner registration submitted for Super Admin approval!"); }} className="max-w-xl mx-auto rounded-2xl border border-border bg-surface p-6 shadow-card space-y-3 text-xs">
        <h2 className="font-display text-lg font-bold text-ink">Become a Vaniga Valagam Partner</h2>
        <p className="text-ink-muted">Earn {data?.policy?.commissionValue}{data?.policy?.commissionType === "PERCENTAGE" ? "%" : " INR"} ({data?.policy?.commissionMode}) commission on referred business subscriptions.</p>
        <select value={regForm.accountType} onChange={(e) => setRegForm((p) => ({ ...p, accountType: e.target.value }))} className="w-full rounded-xl border border-border bg-porcelain px-3 py-2">
          <option value="INDIVIDUAL">Individual Affiliate</option>
          <option value="AGENCY">Agency / Reseller</option>
        </select>
        <input required placeholder="Full Name" value={regForm.displayName} onChange={(e) => setRegForm((p) => ({ ...p, displayName: e.target.value }))} className="w-full rounded-xl border border-border bg-porcelain px-3 py-2" />
        <input placeholder="Company / Agency Name" value={regForm.companyName} onChange={(e) => setRegForm((p) => ({ ...p, companyName: e.target.value }))} className="w-full rounded-xl border border-border bg-porcelain px-3 py-2" />
        <div className="grid gap-2 sm:grid-cols-2">
          <input placeholder="Phone" value={regForm.phone} onChange={(e) => setRegForm((p) => ({ ...p, phone: e.target.value }))} className="rounded-xl border border-border bg-porcelain px-3 py-2" />
          <input placeholder="GSTIN (optional)" value={regForm.gstin} onChange={(e) => setRegForm((p) => ({ ...p, gstin: e.target.value.toUpperCase() }))} className="rounded-xl border border-border bg-porcelain px-3 py-2" />
        </div>
        <button type="submit" disabled={busy} className="w-full rounded-xl bg-brand-600 py-2.5 font-semibold text-white">Submit Partner Application</button>
      </form>
    );
  }

  const p = data.partner;
  const s = data.stats || {};

  return (
    <div className="space-y-5 text-xs">
      <div className="rounded-2xl border border-brand-200 bg-brand-50/60 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2 font-bold text-sm text-ink">{p.displayName} <Badge tone={p.status === "APPROVED" ? "success" : "warning"}>{p.status}</Badge></div>
          <div className="flex items-center gap-2 text-ink-muted">
            <Share2 className="size-3.5" /> Code: <strong className="font-mono text-ink">{p.referralCode}</strong>
            <button type="button" onClick={() => { navigator.clipboard?.writeText(p.referralLink); flash.success("Referral link copied!"); }} className="inline-flex items-center gap-1 rounded border border-border bg-surface px-2 py-0.5 font-semibold"><Copy className="size-3" /> Copy Link</button>
          </div>
        </div>
        <div className="font-mono text-[11px] text-ink-muted">{p.referralLink}</div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi label="Total Referrals" value={s.totalReferrals ?? 0} />
        <Kpi label="Pending Commission" value={money(s.pendingCommission)} />
        <Kpi label="Available for Payout" value={money(s.availableForPayout)} />
        <Kpi label="Paid Out Total" value={money(s.paidOutTotal)} />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <form onSubmit={(e) => { e.preventDefault(); post({ action: "UPDATE_BANK", ...bankForm }, "Bank details encrypted & saved."); setBankForm((b) => ({ ...b, accountNumber: "" })); }} className="rounded-2xl border border-border bg-surface p-4 shadow-card space-y-2.5">
          <h3 className="font-semibold text-sm flex items-center gap-1.5"><Landmark className="size-4 text-brand-600" /> Bank / UPI Details (Encrypted)</h3>
          {p.bankDetails?.hasBankDetails && <p className="text-success">Saved: {p.bankDetails.accountNumberMasked || p.bankDetails.upiId}</p>}
          <input placeholder="Account Holder Name" value={bankForm.accountHolderName} onChange={(e) => setBankForm((b) => ({ ...b, accountHolderName: e.target.value }))} className="w-full rounded-xl border border-border bg-porcelain px-3 py-2" />
          <div className="grid gap-2 grid-cols-2">
            <input placeholder="Account Number" value={bankForm.accountNumber} onChange={(e) => setBankForm((b) => ({ ...b, accountNumber: e.target.value }))} className="rounded-xl border border-border bg-porcelain px-3 py-2" />
            <input placeholder="IFSC Code" value={bankForm.ifscCode} onChange={(e) => setBankForm((b) => ({ ...b, ifscCode: e.target.value.toUpperCase() }))} className="rounded-xl border border-border bg-porcelain px-3 py-2" />
          </div>
          <input placeholder="UPI ID (optional)" value={bankForm.upiId} onChange={(e) => setBankForm((b) => ({ ...b, upiId: e.target.value }))} className="w-full rounded-xl border border-border bg-porcelain px-3 py-2" />
          <button type="submit" disabled={busy} className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 font-semibold text-white"><Save className="size-3.5" /> Save Bank Details</button>
        </form>

        <form onSubmit={(e) => { e.preventDefault(); post({ action: "REQUEST_PAYOUT", amount: Number(payoutAmt) }, "Payout request submitted for Admin review."); setPayoutAmt(""); }} className="rounded-2xl border border-border bg-surface p-4 shadow-card space-y-2.5">
          <h3 className="font-semibold text-sm">Request Payout</h3>
          <p className="text-ink-muted">Minimum payout: ₹{data.policy?.minPayoutAmount}. Payouts are processed manually only after Admin verification and payment reference entry.</p>
          <input required type="number" min="1" step="0.01" placeholder="Amount (₹)" value={payoutAmt} onChange={(e) => setPayoutAmt(e.target.value)} className="w-full rounded-xl border border-border bg-porcelain px-3 py-2" />
          <button type="submit" disabled={busy} className="rounded-xl bg-brand-600 px-4 py-2 font-semibold text-white">Submit Payout Request</button>
        </form>
      </div>
    </div>
  );
}

function Kpi({ label, value }) {
  return (
    <div className="rounded-2xl border border-border bg-surface p-4 shadow-card">
      <div className="text-[11px] font-medium uppercase tracking-wide text-ink-muted">{label}</div>
      <div className="mt-1 font-display text-2xl font-bold text-ink">{value}</div>
    </div>
  );
}
