"use client";

import { useCallback, useEffect, useState } from "react";
import { ErrorState } from "@/components/ui/EmptyState";
import { CardSkeleton, TableSkeleton } from "@/components/ui/LoadingState";
import { AdminKpiCard, AdminPageFrame, AdminTableShell } from "@/components/admin/AdminSharedUi";
import { ShieldCheck } from "lucide-react";

export function AdminHrClient() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [data, setData] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/v1/admin/hr", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json?.success) throw new Error(json?.error?.message || "Failed to load HR monitor.");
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
  if (error && !data) return <ErrorState title="HR Monitor Error" message={error} onRetry={load} />;

  const t = data?.totals || {};
  return (
    <AdminPageFrame>
      <div className="flex items-center gap-2 rounded-card border border-brand-200 bg-brand-50/70 px-4 py-3 text-xs">
        <ShieldCheck className="size-4 text-primary shrink-0" />
        <span>Privacy-safe view: displays aggregate HR activity counts only without exposing employee salary details.</span>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <AdminKpiCard label="Total Attendance Logs" value={t.totalAttendanceLogs ?? 0} />
        <AdminKpiCard label="Total Leave Requests" value={t.totalLeaves ?? 0} />
        <AdminKpiCard label="Payrolls Generated" value={t.totalPayrollsGenerated ?? 0} />
      </div>
      <AdminTableShell title="Business-Wise HR Suite Usage">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-border bg-surface-subtle text-ink-muted">
            <tr><th className="px-4 py-2.5">Business</th><th className="px-4 py-2.5">Plan</th><th className="px-4 py-2.5">Attendance</th><th className="px-4 py-2.5">Leaves</th><th className="px-4 py-2.5">Payrolls</th></tr>
          </thead>
          <tbody className="divide-y divide-border">
            {(data?.businesses || []).map((b) => (
              <tr key={b.businessId}>
                <td className="px-4 py-2.5 font-semibold">{b.businessName}</td>
                <td className="px-4 py-2.5 font-mono text-[11px]">{b.planCode}</td>
                <td className="px-4 py-2.5">{b.attendanceLogs}</td>
                <td className="px-4 py-2.5">{b.leaves}</td>
                <td className="px-4 py-2.5">{b.payrolls}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </AdminTableShell>
    </AdminPageFrame>
  );
}
