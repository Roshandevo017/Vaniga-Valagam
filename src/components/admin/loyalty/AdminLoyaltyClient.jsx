"use client";

import { useCallback, useEffect, useState } from "react";
import { ErrorState } from "@/components/ui/EmptyState";
import { CardSkeleton, TableSkeleton } from "@/components/ui/LoadingState";
import { AdminKpiCard, AdminPageFrame, AdminTableShell } from "@/components/admin/AdminSharedUi";

export function AdminLoyaltyClient() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [data, setData] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/v1/admin/loyalty", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json?.success) throw new Error(json?.error?.message || "Failed to load loyalty monitor.");
      setData(json.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading && !data) {
    return (
      <AdminPageFrame>
        <CardSkeleton count={3} />
        <TableSkeleton rows={4} columns={4} />
      </AdminPageFrame>
    );
  }
  if (error && !data) return <ErrorState title="Loyalty Monitor Error" message={error} onRetry={load} />;

  const t = data?.totals || {};
  return (
    <AdminPageFrame>
      <div className="grid gap-4 sm:grid-cols-3">
        <AdminKpiCard label="Total Gift Cards Issued" value={t.totalGiftCards ?? 0} />
        <AdminKpiCard label="Total Wallet Transactions" value={t.totalWalletTransactions ?? 0} />
        <AdminKpiCard label="Total Referral Claims" value={t.totalReferrals ?? 0} />
      </div>
      <AdminTableShell title="Business-Wise Loyalty Suite Usage">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-border bg-surface-subtle text-ink-muted">
            <tr>
              <th className="px-4 py-2.5">Business</th>
              <th className="px-4 py-2.5">Plan</th>
              <th className="px-4 py-2.5">Gift Cards</th>
              <th className="px-4 py-2.5">Wallet Tx</th>
              <th className="px-4 py-2.5">Referrals</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {(data?.businesses || []).map((b) => (
              <tr key={b.businessId}>
                <td className="px-4 py-2.5 font-semibold">{b.businessName}</td>
                <td className="px-4 py-2.5 font-mono text-[11px]">{b.planCode}</td>
                <td className="px-4 py-2.5">{b.giftCards}</td>
                <td className="px-4 py-2.5">{b.walletTransactions}</td>
                <td className="px-4 py-2.5">{b.referrals}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </AdminTableShell>
    </AdminPageFrame>
  );
}
