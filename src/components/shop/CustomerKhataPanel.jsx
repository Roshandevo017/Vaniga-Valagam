"use client";

import { useEffect, useState } from "react";
import { Download, FileSpreadsheet, BookOpen } from "lucide-react";

function money(val) {
  return `₹${Number(val || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function CustomerKhataPanel({ businessSlug }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetch(`/api/v1/public/shop/${encodeURIComponent(businessSlug)}/khata`, { cache: "no-store" })
      .then((r) => r.json())
      .then((json) => {
        if (active && json?.success) setData(json.data);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [businessSlug]);

  if (loading || !data?.hasAccount) return null;
  const acc = data.account || {};

  return (
    <div className="rounded-2xl border border-border bg-surface p-5 shadow-card space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-semibold text-ink">
          <BookOpen className="size-4 text-primary" /> My Credit Account (Khata)
        </div>
        <div className="flex gap-2 text-xs">
          <a
            href={`/api/v1/public/shop/${encodeURIComponent(businessSlug)}/khata?format=pdf`}
            className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 font-semibold hover:bg-surface-subtle"
          >
            <Download className="size-3.5" /> PDF Statement
          </a>
          <a
            href={`/api/v1/public/shop/${encodeURIComponent(businessSlug)}/khata?format=csv`}
            className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 font-semibold hover:bg-surface-subtle"
          >
            <FileSpreadsheet className="size-3.5" /> CSV
          </a>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3 text-xs">
        <div className="rounded-xl border border-border bg-surface-subtle/50 p-3">
          <div className="text-ink-muted">Outstanding Balance</div>
          <div className="mt-1 font-display text-lg font-bold text-danger">{money(acc.outstandingBalance)}</div>
        </div>
        <div className="rounded-xl border border-border bg-surface-subtle/50 p-3">
          <div className="text-ink-muted">Credit Limit</div>
          <div className="mt-1 font-display text-lg font-bold text-ink">{money(acc.creditLimit)}</div>
        </div>
        <div className="rounded-xl border border-border bg-surface-subtle/50 p-3">
          <div className="text-ink-muted">Available Credit</div>
          <div className="mt-1 font-display text-lg font-bold text-success">{money(acc.availableCredit)}</div>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-border">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-border bg-surface-subtle text-ink-muted">
            <tr>
              <th className="px-3 py-2">Date</th>
              <th className="px-3 py-2">Type</th>
              <th className="px-3 py-2">Amount</th>
              <th className="px-3 py-2">Balance</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {(data.entries || []).slice(0, 15).map((e) => (
              <tr key={e.id}>
                <td className="px-3 py-2 text-ink-muted">{new Date(e.createdAt).toLocaleDateString("en-IN")}</td>
                <td className="px-3 py-2 font-medium">{e.entryType}</td>
                <td className={`px-3 py-2 font-semibold ${e.direction === "DEBIT" ? "text-danger" : "text-success"}`}>
                  {e.direction === "DEBIT" ? "+" : "-"}{money(e.amount)}
                </td>
                <td className="px-3 py-2">{money(e.balanceAfter)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
