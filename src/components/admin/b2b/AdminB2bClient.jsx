"use client";

import { useCallback, useEffect, useState } from "react";
import { ErrorState } from "@/components/ui/EmptyState";
import { CardSkeleton, TableSkeleton } from "@/components/ui/LoadingState";
import { AdminKpiCard, AdminPageFrame, AdminTableShell } from "@/components/admin/AdminSharedUi";

export function AdminB2bClient() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [data, setData] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/v1/admin/b2b", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json?.success) throw new Error(json?.error?.message || "Failed to load B2B monitor.");
      setData(json.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  if (loading && !data) {
    return (
      <AdminPageFrame>
        <CardSkeleton count={3} />
        <TableSkeleton rows={4} columns={4} />
      </AdminPageFrame>
    );
  }
  if (error && !data) return <ErrorState title="B2B Monitor Error" message={error} onRetry={load} />;

  const t = data?.totals || {};
  return (
    <AdminPageFrame>
      <div className="grid gap-4 sm:grid-cols-3">
        <AdminKpiCard label="Total Dealers" value={t.totalDealers ?? 0} />
        <AdminKpiCard label="Total Quotations" value={t.totalQuotations ?? 0} />
        <AdminKpiCard label="Bulk Pickup Orders" value={t.totalOrders ?? 0} />
      </div>
      <AdminTableShell title="Business-Wise B2B Wholesale Usage">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-border bg-surface-subtle text-ink-muted">
            <tr><th className="px-4 py-2.5">Business</th><th className="px-4 py-2.5">Plan</th><th className="px-4 py-2.5">Dealers</th><th className="px-4 py-2.5">Quotes</th><th className="px-4 py-2.5">Orders</th></tr>
          </thead>
          <tbody className="divide-y divide-border">
            {(data?.businesses || []).map((b) => (
              <tr key={b.businessId}>
                <td className="px-4 py-2.5 font-semibold">{b.businessName}</td>
                <td className="px-4 py-2.5 font-mono text-[11px]">{b.planCode}</td>
                <td className="px-4 py-2.5">{b.dealers}</td>
                <td className="px-4 py-2.5">{b.quotations}</td>
                <td className="px-4 py-2.5">{b.orders}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </AdminTableShell>
    </AdminPageFrame>
  );
}
