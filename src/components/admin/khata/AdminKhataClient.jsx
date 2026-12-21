"use client";

import { useCallback, useEffect, useState } from "react";
import { ErrorState } from "@/components/ui/EmptyState";
import { CardSkeleton, TableSkeleton } from "@/components/ui/LoadingState";
import { AdminKpiCard, AdminPageFrame, AdminTableShell, formatMoney } from "@/components/admin/AdminSharedUi";
import { ShieldCheck } from "lucide-react";

export function AdminKhataClient() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [data, setData] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/v1/admin/khata", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json?.success) throw new Error(json?.error?.message || "Failed to load Khata usage.");
      setData(json.data);
    } catch (err) {
      setError(err.message || "Failed to load Khata usage.");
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
        <CardSkeleton count={4} />
        <TableSkeleton rows={5} columns={5} />
      </AdminPageFrame>
    );
  }

  if (error && !data) {
    return <ErrorState title="Khata Monitor Error" message={error} onRetry={load} />;
  }

  const t = data?.totals || {};

  return (
    <AdminPageFrame>
      <div className="flex items-center gap-2 rounded-card border border-brand-200 bg-brand-50/70 px-4 py-3 text-xs">
        <ShieldCheck className="size-4 text-primary shrink-0" />
        <span>Privacy-safe view: displays aggregate tenant Khata adoption and ledger volume only without exposing private customer financial details.</span>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <AdminKpiCard label="Active Khata Businesses" value={t.activeBusinesses ?? 0} helper={`${t.enabledAccounts ?? 0} enabled credit accounts`} />
        <AdminKpiCard label="Total Ledger Entries" value={t.totalEntries ?? 0} helper="Immutable debit & credit entries" />
        <AdminKpiCard label="Total Credit Issued" value={formatMoney(t.totalCreditIssued)} helper="Aggregate credit sales" />
        <AdminKpiCard label="Total Collected" value={formatMoney(t.totalCollected)} helper="Payments, advances & returns" />
      </div>

      <AdminTableShell title="Business-Wise Khata Usage">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-border bg-surface-subtle text-ink-muted">
            <tr>
              <th className="px-4 py-2.5">Business</th>
              <th className="px-4 py-2.5">Plan</th>
              <th className="px-4 py-2.5">Enabled Accounts</th>
              <th className="px-4 py-2.5">Ledger Entries</th>
              <th className="px-4 py-2.5">Credit Issued</th>
              <th className="px-4 py-2.5">Collected</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {(data?.businesses || []).map((b) => (
              <tr key={b.businessId}>
                <td className="px-4 py-2.5 font-semibold">{b.businessName}</td>
                <td className="px-4 py-2.5 font-mono text-[11px]">{b.planCode}</td>
                <td className="px-4 py-2.5">{b.enabledAccounts} / {b.totalAccounts}</td>
                <td className="px-4 py-2.5">{b.ledgerEntries}</td>
                <td className="px-4 py-2.5">{formatMoney(b.debitVolume)}</td>
                <td className="px-4 py-2.5">{formatMoney(b.creditVolume)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </AdminTableShell>
    </AdminPageFrame>
  );
}
