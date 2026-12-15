"use client";

import { useTranslation } from "@/components/providers/LanguageProvider";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { useSyncedFlash } from "@/components/providers/FlashNotificationProvider";

export function ExpenseDetailClient({ expenseId }) {
  const { currentLanguage: uiLanguage, formatDecimal, t: ui, translateStatus: localStatus } = useTranslation();
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [busy, setBusy] = useState(false);
  useSyncedFlash(error, feedback);

  const loadDetail = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/v1/expenses/${expenseId}`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json?.error?.message || "Unable to load expense.");
        return;
      }
      setDetail(json.data);
    } catch {
      setError("Network error while loading expense.");
    } finally {
      setLoading(false);
    }
  }, [expenseId]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  async function handleAction(action) {
    setBusy(true);
    setError("");
    setFeedback("");
    try {
      const res = await fetch(`/api/v1/expenses/${expenseId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json?.error?.message || "Unable to update expense.");
        return;
      }
      setDetail(json.data);
      setFeedback(`Expense ${action === "APPROVE" ? "approved" : "rejected"}.`);
    } catch {
      setError("Network error while updating expense.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return <div className="h-64 animate-pulse rounded-2xl border border-border bg-surface" />;
  }
  if (!detail) {
    return (
      <div className="rounded-2xl border border-border bg-surface p-8 text-center">
        <p className="text-sm text-danger-700">{error || "Expense not found."}</p>
        <Link href="/dashboard/expenses" className="mt-4 inline-block text-sm font-semibold text-brand-700">
          &larr; Back to Expenses
        </Link>
      </div>
    );
  }

  const { expense, history, permissions } = detail;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-2xl border border-border bg-surface p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge
              tone={
                expense.status === "APPROVED"
                  ? "success"
                  : expense.status === "REJECTED"
                    ? "danger"
                    : "aqua"
              }
            >
              {localStatus(expense.status)}
            </Badge>
            <Badge tone="brand">{expense.category?.name || "Uncategorized"}</Badge>
          </div>
          <h2 className="mt-2 text-xl font-bold text-ink">{expense.title}</h2>
          <p className="mt-1 text-xs text-ink-muted">
            {ui("dashboard.branchFilter")}: {expense.branch?.code} · {expense.branch?.name} &middot;{" "}
            {new Date(expense.expenseDate).toLocaleDateString(uiLanguage.locale)}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href="/dashboard/expenses"
            className="rounded-xl border border-border px-3.5 py-2 text-xs font-semibold text-ink"
          >
            &larr; All Expenses
          </Link>
          {permissions?.canApprove && expense.status === "PENDING" ? (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleAction("APPROVE")}
                className="rounded-xl bg-success-600 px-3.5 py-2 text-xs font-semibold text-white"
              >
                {ui("operations.approve")}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleAction("REJECT")}
                className="rounded-xl border border-border px-3.5 py-2 text-xs font-semibold text-danger-700"
              >
                {ui("operations.reject")}
              </button>
            </>
          ) : null}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-border bg-surface p-4 shadow-xs">
          <p className="text-xs font-semibold text-ink-muted">{ui("operations.amount")}</p>
          <p className="mt-1 text-2xl font-bold text-ink">
            {formatDecimal(Number(expense.amount))}
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-surface p-4 shadow-xs">
          <p className="text-xs font-semibold text-ink-muted">{ui("operations.paymentMethod")}</p>
          <p className="mt-1 text-base font-bold text-ink">{expense.paymentMethod}</p>
        </div>
        <div className="rounded-2xl border border-border bg-surface p-4 shadow-xs">
          <p className="text-xs font-semibold text-ink-muted">Recorded By</p>
          <p className="mt-1 text-sm font-bold text-ink">
            {expense.recordedBy?.fullName || "—"}
          </p>
        </div>
      </div>

      <div className="rounded-2xl border border-border bg-surface p-5 shadow-xs space-y-2 text-sm">
        <h3 className="font-bold text-ink">Description &amp; Receipt</h3>
        <p className="text-xs text-ink-muted">
          {expense.description || "No description provided."}
        </p>
        {expense.receiptUrl ? (
          <a
            href={expense.receiptUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-block text-xs font-semibold text-brand-700 underline"
          >
            View Receipt Attachment &rarr;
          </a>
        ) : null}
      </div>

      <div className="rounded-2xl border border-border bg-surface p-5 shadow-xs">
        <h3 className="text-sm font-bold text-ink">Expense History</h3>
        <ul className="mt-3 space-y-2 text-xs">
          {history.map((h) => (
            <li key={h.id} className="rounded-lg border border-border p-2.5">
              <span className="font-bold text-ink">{h.action}</span> by{" "}
              {h.actor?.fullName || "System"} &middot;{" "}
              {new Date(h.createdAt).toLocaleString(uiLanguage.locale)}
              {h.notes ? <div className="text-ink-muted">{h.notes}</div> : null}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
