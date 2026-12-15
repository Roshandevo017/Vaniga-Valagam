"use client";

import { useTranslation } from "@/components/providers/LanguageProvider";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { formatPlanName } from "@/lib/subscription/formatPlanName";
import { useSyncedFlash } from "@/components/providers/FlashNotificationProvider";
import { CardSkeleton, TableSkeleton } from "@/components/ui/LoadingState";

const TABS = [
  "Overview",
  "Branches",
  "Employees",
  "Customers",
  "Subscription",
  "Payment History",
  "Activity History",
];

export function AdminBusinessDetailClient({ businessId }) {
  const { currentLanguage: uiLanguage, formatDecimal, t: ui, translateStatus: localStatus } = useTranslation();
  const [detail, setDetail] = useState(null);
  const [activeTab, setActiveTab] = useState("Overview");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useSyncedFlash(error);

  const loadDetail = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/v1/admin/businesses/${businessId}`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || "Failed to load business details.");
      }
      setDetail(json.data);
    } catch (err) {
      setError(err.message || "Failed to load business details.");
    } finally {
      setLoading(false);
    }
  }, [businessId]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  if (loading) {
    return (
      <div className="space-y-4">
        <CardSkeleton count={4} />
        <TableSkeleton rows={4} columns={4} />
      </div>
    );
  }

  if (error || !detail) {
    return (
      <div className="space-y-3">
        <Link href="/admin/businesses" className="text-sm font-semibold text-brand-700 hover:underline">
          &larr; Back to Businesses
        </Link>
      </div>
    );
  }

  const { business, branches, employees, customers, subscriptions, payments, activityLogs } = detail;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/admin/businesses" className="text-sm font-semibold text-brand-700 hover:underline">
          &larr; Back to Businesses
        </Link>
        <span className="rounded-full bg-brand-50 px-3 py-1 text-xs font-bold text-brand-700">
          {ui("operations.status")}: {localStatus(business.status)}
        </span>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1.5 rounded-2xl border border-border bg-surface p-1.5">
        {TABS.map((tab) => (
          <button aria-pressed={activeTab === tab}
            key={tab}
            type="button"
            onClick={() => setActiveTab(tab)}
            className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
              activeTab === tab
                ? "bg-brand-600 text-white"
                : "text-ink-muted hover:bg-brand-50 hover:text-brand-700"
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {activeTab === "Overview" ? (
        <div className="rounded-[var(--radius-xl)] border border-border bg-surface p-6 shadow-[var(--shadow-card)]">
          <h2 className="text-xl font-bold text-ink">{business.name}</h2>
          <p className="mt-1 text-xs text-ink-muted">
            {business.email} &bull; {business.phone || "No phone"} &bull; GST: {business.taxIdentifier || "None"}
          </p>
          <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-xs font-semibold uppercase text-ink-subtle">{ui("operations.address")}</dt>
              <dd className="mt-1 text-ink">
                {[business.addressLine1, business.city, business.state, business.postalCode].filter(Boolean).join(", ")}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase text-ink-subtle">Counts</dt>
              <dd className="mt-1 text-ink">
                {branches.length} branches &bull; {employees.length} {ui("navigation.items.employees")} • {customers.length} {ui("navigation.items.customers")}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase text-ink-subtle">{ui("operations.registered")}</dt>
              <dd className="mt-1 text-ink">{new Date(business.createdAt).toLocaleString(uiLanguage.locale)}</dd>
            </div>
          </dl>
        </div>
      ) : null}

      {activeTab === "Branches" ? (
        <div tabIndex={0} className="overflow-x-auto rounded-[var(--radius-xl)] border border-border bg-surface shadow-[var(--shadow-card)]">
          <table className="min-w-full divide-y divide-border text-left text-xs">
            <thead className="bg-surface-subtle font-semibold uppercase text-ink-subtle">
              <tr><th scope="col" className="px-4 py-3">{ui("tables.name")}</th><th scope="col" className="px-4 py-3">{ui("operations.code")}</th><th scope="col" className="px-4 py-3">{ui("branches.city")}</th><th scope="col" className="px-4 py-3">{ui("operations.status")}</th></tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {branches.map((b) => (
                <tr key={b.id}><td className="px-4 py-3 font-semibold">{b.name}</td><td className="px-4 py-3 font-mono">{b.code}</td><td className="px-4 py-3">{b.city}</td><td className="px-4 py-3">{b.isActive ? ui("statuses.ACTIVE") : ui("statuses.INACTIVE")}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {activeTab === "Employees" ? (
        <div tabIndex={0} className="overflow-x-auto rounded-[var(--radius-xl)] border border-border bg-surface shadow-[var(--shadow-card)]">
          <table className="min-w-full divide-y divide-border text-left text-xs">
            <thead className="bg-surface-subtle font-semibold uppercase text-ink-subtle">
              <tr><th scope="col" className="px-4 py-3">{ui("tables.name")}</th><th scope="col" className="px-4 py-3">{ui("landing.public.email")}</th><th scope="col" className="px-4 py-3">{ui("operations.roles")}</th><th scope="col" className="px-4 py-3">{ui("operations.status")}</th></tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {employees.map((e) => (
                <tr key={e.id}><td className="px-4 py-3 font-semibold">{e.user?.fullName}</td><td className="px-4 py-3">{e.user?.email}</td><td className="px-4 py-3 font-mono">{e.roles.join(", ")}</td><td className="px-4 py-3">{e.isActive ? ui("statuses.ACTIVE") : ui("statuses.INACTIVE")}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {activeTab === "Customers" ? (
        <div tabIndex={0} className="overflow-x-auto rounded-[var(--radius-xl)] border border-border bg-surface shadow-[var(--shadow-card)]">
          <table className="min-w-full divide-y divide-border text-left text-xs">
            <thead className="bg-surface-subtle font-semibold uppercase text-ink-subtle">
              <tr><th scope="col" className="px-4 py-3">{ui("tables.name")}</th><th scope="col" className="px-4 py-3">{ui("landing.public.phone")}</th><th scope="col" className="px-4 py-3">Segment</th><th scope="col" className="px-4 py-3">Orders / Spent</th></tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {customers.length === 0 ? (
                <tr><td colSpan={4} className="px-4 py-6 text-center text-ink-subtle">No customers for this business.</td></tr>
              ) : (
                customers.map((c) => (
                  <tr key={c.id}><td className="px-4 py-3 font-semibold">{c.fullName}</td><td className="px-4 py-3">{c.phone}</td><td className="px-4 py-3">{c.segment}</td><td className="px-4 py-3">{c.totalOrders} / ₹{formatDecimal(Number(c.totalSpent || 0))}</td></tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : null}

      {activeTab === "Subscription" ? (
        <div tabIndex={0} className="overflow-x-auto rounded-[var(--radius-xl)] border border-border bg-surface shadow-[var(--shadow-card)]">
          <table className="min-w-full divide-y divide-border text-left text-xs">
            <thead className="bg-surface-subtle font-semibold uppercase text-ink-subtle">
              <tr><th scope="col" className="px-4 py-3">{ui("operations.plan")}</th><th scope="col" className="px-4 py-3">{ui("operations.cycle")}</th><th scope="col" className="px-4 py-3">{ui("operations.status")}</th><th scope="col" className="px-4 py-3">Expiry</th></tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {subscriptions.map((s) => (
                <tr key={s.id}><td className="px-4 py-3 font-semibold">{formatPlanName(s.planCode)}</td><td className="px-4 py-3">{s.billingCycle}</td><td className="px-4 py-3">{localStatus(s.status)}</td><td className="px-4 py-3">{s.endsAt ? new Date(s.endsAt).toLocaleDateString(uiLanguage.locale) : "-"}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {activeTab === "Payment History" ? (
        <div tabIndex={0} className="overflow-x-auto rounded-[var(--radius-xl)] border border-border bg-surface shadow-[var(--shadow-card)]">
          <table className="min-w-full divide-y divide-border text-left text-xs">
            <thead className="bg-surface-subtle font-semibold uppercase text-ink-subtle">
              <tr><th scope="col" className="px-4 py-3">{ui("operations.plan")}</th><th scope="col" className="px-4 py-3">{ui("operations.amount")}</th><th scope="col" className="px-4 py-3">{ui("operations.provider")}</th><th scope="col" className="px-4 py-3">{ui("operations.status")}</th><th scope="col" className="px-4 py-3">{ui("operations.date")}</th></tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {payments.length === 0 ? (
                <tr><td colSpan={5} className="px-4 py-6 text-center text-ink-subtle">No payment records.</td></tr>
              ) : (
                payments.map((p) => (
                  <tr key={p.id}><td className="px-4 py-3 font-semibold">{formatPlanName(p.planCode)}</td><td className="px-4 py-3">₹{formatDecimal(Number(p.amount || 0))}</td><td className="px-4 py-3">{p.provider}</td><td className="px-4 py-3">{localStatus(p.status)}</td><td className="px-4 py-3">{new Date(p.createdAt).toLocaleDateString(uiLanguage.locale)}</td></tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : null}

      {activeTab === "Activity History" ? (
        <div tabIndex={0} className="overflow-x-auto rounded-[var(--radius-xl)] border border-border bg-surface shadow-[var(--shadow-card)]">
          <table className="min-w-full divide-y divide-border text-left text-xs">
            <thead className="bg-surface-subtle font-semibold uppercase text-ink-subtle">
              <tr><th scope="col" className="px-4 py-3">{ui("operations.action")}</th><th scope="col" className="px-4 py-3">Summary</th><th scope="col" className="px-4 py-3">{ui("operations.reason")}</th><th scope="col" className="px-4 py-3">{ui("operations.admin")}</th><th scope="col" className="px-4 py-3">{ui("operations.date")}</th></tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {activityLogs.length === 0 ? (
                <tr><td colSpan={5} className="px-4 py-6 text-center text-ink-subtle">No administrative logs for this business.</td></tr>
              ) : (
                activityLogs.map((l) => (
                  <tr key={l.id}><td className="px-4 py-3 font-mono font-semibold text-brand-700">{l.action}</td><td className="px-4 py-3">{l.summary}</td><td className="px-4 py-3">{l.reason || "-"}</td><td className="px-4 py-3">{l.actor?.fullName || "Super Admin"}</td><td className="px-4 py-3">{new Date(l.createdAt).toLocaleString(uiLanguage.locale)}</td></tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}
