"use client";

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
          Status: {business.status}
        </span>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1.5 rounded-2xl border border-border bg-surface p-1.5">
        {TABS.map((tab) => (
          <button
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
        <div className="rounded-2xl border border-border bg-surface p-6 shadow-xs">
          <h2 className="text-xl font-bold text-ink">{business.name}</h2>
          <p className="mt-1 text-xs text-ink-muted">
            {business.email} &bull; {business.phone || "No phone"} &bull; GST: {business.taxIdentifier || "None"}
          </p>
          <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-xs font-semibold uppercase text-ink-subtle">Address</dt>
              <dd className="mt-1 text-ink">
                {[business.addressLine1, business.city, business.state, business.postalCode].filter(Boolean).join(", ")}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase text-ink-subtle">Counts</dt>
              <dd className="mt-1 text-ink">
                {branches.length} branches &bull; {employees.length} employees &bull; {customers.length} customers
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase text-ink-subtle">Registered</dt>
              <dd className="mt-1 text-ink">{new Date(business.createdAt).toLocaleString()}</dd>
            </div>
          </dl>
        </div>
      ) : null}

      {activeTab === "Branches" ? (
        <div className="overflow-x-auto rounded-2xl border border-border bg-surface shadow-xs">
          <table className="min-w-full divide-y divide-border text-left text-xs">
            <thead className="bg-surface-subtle font-semibold uppercase text-ink-subtle">
              <tr><th className="px-4 py-3">Name</th><th className="px-4 py-3">Code</th><th className="px-4 py-3">City</th><th className="px-4 py-3">Status</th></tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {branches.map((b) => (
                <tr key={b.id}><td className="px-4 py-3 font-semibold">{b.name}</td><td className="px-4 py-3 font-mono">{b.code}</td><td className="px-4 py-3">{b.city}</td><td className="px-4 py-3">{b.isActive ? "Active" : "Inactive"}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {activeTab === "Employees" ? (
        <div className="overflow-x-auto rounded-2xl border border-border bg-surface shadow-xs">
          <table className="min-w-full divide-y divide-border text-left text-xs">
            <thead className="bg-surface-subtle font-semibold uppercase text-ink-subtle">
              <tr><th className="px-4 py-3">Name</th><th className="px-4 py-3">Email</th><th className="px-4 py-3">Roles</th><th className="px-4 py-3">Status</th></tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {employees.map((e) => (
                <tr key={e.id}><td className="px-4 py-3 font-semibold">{e.user?.fullName}</td><td className="px-4 py-3">{e.user?.email}</td><td className="px-4 py-3 font-mono">{e.roles.join(", ")}</td><td className="px-4 py-3">{e.isActive ? "Active" : "Inactive"}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {activeTab === "Customers" ? (
        <div className="overflow-x-auto rounded-2xl border border-border bg-surface shadow-xs">
          <table className="min-w-full divide-y divide-border text-left text-xs">
            <thead className="bg-surface-subtle font-semibold uppercase text-ink-subtle">
              <tr><th className="px-4 py-3">Name</th><th className="px-4 py-3">Phone</th><th className="px-4 py-3">Segment</th><th className="px-4 py-3">Orders / Spent</th></tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {customers.length === 0 ? (
                <tr><td colSpan={4} className="px-4 py-6 text-center text-ink-subtle">No customers for this business.</td></tr>
              ) : (
                customers.map((c) => (
                  <tr key={c.id}><td className="px-4 py-3 font-semibold">{c.fullName}</td><td className="px-4 py-3">{c.phone}</td><td className="px-4 py-3">{c.segment}</td><td className="px-4 py-3">{c.totalOrders} / ₹{Number(c.totalSpent || 0).toFixed(2)}</td></tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : null}

      {activeTab === "Subscription" ? (
        <div className="overflow-x-auto rounded-2xl border border-border bg-surface shadow-xs">
          <table className="min-w-full divide-y divide-border text-left text-xs">
            <thead className="bg-surface-subtle font-semibold uppercase text-ink-subtle">
              <tr><th className="px-4 py-3">Plan</th><th className="px-4 py-3">Cycle</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Expiry</th></tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {subscriptions.map((s) => (
                <tr key={s.id}><td className="px-4 py-3 font-semibold">{formatPlanName(s.planCode)}</td><td className="px-4 py-3">{s.billingCycle}</td><td className="px-4 py-3">{s.status}</td><td className="px-4 py-3">{s.endsAt ? new Date(s.endsAt).toLocaleDateString() : "-"}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {activeTab === "Payment History" ? (
        <div className="overflow-x-auto rounded-2xl border border-border bg-surface shadow-xs">
          <table className="min-w-full divide-y divide-border text-left text-xs">
            <thead className="bg-surface-subtle font-semibold uppercase text-ink-subtle">
              <tr><th className="px-4 py-3">Plan</th><th className="px-4 py-3">Amount</th><th className="px-4 py-3">Provider</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Date</th></tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {payments.length === 0 ? (
                <tr><td colSpan={5} className="px-4 py-6 text-center text-ink-subtle">No payment records.</td></tr>
              ) : (
                payments.map((p) => (
                  <tr key={p.id}><td className="px-4 py-3 font-semibold">{formatPlanName(p.planCode)}</td><td className="px-4 py-3">₹{Number(p.amount || 0).toFixed(2)}</td><td className="px-4 py-3">{p.provider}</td><td className="px-4 py-3">{p.status}</td><td className="px-4 py-3">{new Date(p.createdAt).toLocaleDateString()}</td></tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : null}

      {activeTab === "Activity History" ? (
        <div className="overflow-x-auto rounded-2xl border border-border bg-surface shadow-xs">
          <table className="min-w-full divide-y divide-border text-left text-xs">
            <thead className="bg-surface-subtle font-semibold uppercase text-ink-subtle">
              <tr><th className="px-4 py-3">Action</th><th className="px-4 py-3">Summary</th><th className="px-4 py-3">Reason</th><th className="px-4 py-3">Admin</th><th className="px-4 py-3">Date</th></tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {activityLogs.length === 0 ? (
                <tr><td colSpan={5} className="px-4 py-6 text-center text-ink-subtle">No administrative logs for this business.</td></tr>
              ) : (
                activityLogs.map((l) => (
                  <tr key={l.id}><td className="px-4 py-3 font-mono font-semibold text-brand-700">{l.action}</td><td className="px-4 py-3">{l.summary}</td><td className="px-4 py-3">{l.reason || "-"}</td><td className="px-4 py-3">{l.actor?.fullName || "Super Admin"}</td><td className="px-4 py-3">{new Date(l.createdAt).toLocaleString()}</td></tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}
