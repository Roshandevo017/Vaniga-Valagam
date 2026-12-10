"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { formatPlanName } from "@/lib/subscription/formatPlanName";
import { useFlash } from "@/components/providers/FlashNotificationProvider";
import { Skeleton } from "@/components/ui/LoadingState";
import { fetchJsonWithTimeout, isAbortError, useLatestRequest } from "@/lib/utils/asyncRequest";

export function AdminSubscriptionsClient() {
  const flash = useFlash();
  const [activeTab, setActiveTab] = useState("SUBSCRIPTIONS");
  const [data, setData] = useState({ subscriptions: [], payments: [], plans: [], expiryAlerts: {} });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [saving, setSaving] = useState(false);

  // Plan Create/Edit modal
  const [planModal, setPlanModal] = useState(null);
  const [planForm, setPlanForm] = useState({
    code: "",
    name: "",
    tagline: "",
    price: "0",
    annualPrice: "0",
    validityDays: "30",
    maxBranches: "1",
    maxEmployees: "5",
    maxCustomers: "500",
    features: "",
    isActive: true,
  });

  // Assign/Extend Subscription modal
  const [subModal, setSubModal] = useState(null);
  const { beginRequest, isCurrent } = useLatestRequest();

  const loadAll = useCallback(async () => {
    const { requestId, signal } = beginRequest();
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("q", search.trim());
      if (statusFilter !== "ALL") params.set("status", statusFilter);
      const { res, json } = await fetchJsonWithTimeout(
        `/api/v1/admin/subscriptions?${params.toString()}`,
        { signal }
      );
      if (!isCurrent(requestId)) return;
      if (!res.ok || !json?.success) {
        throw new Error(json?.error?.message || "Failed to load subscriptions & plans.");
      }
      setData(json.data);
    } catch (err) {
      if (isAbortError(err) || !isCurrent(requestId)) return;
      const errMsg = err.message || "Failed to load subscriptions & plans.";
      setError(errMsg);
      flash.error(errMsg, {
        title: "Subscriptions Load Failed",
        action: { label: "Retry", onClick: () => loadAll() },
      });
    } finally {
      if (isCurrent(requestId)) {
        setLoading(false);
      }
    }
  }, [search, statusFilter, beginRequest, isCurrent, flash]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  function openCreatePlan() {
    setPlanModal({ mode: "CREATE" });
    setPlanForm({
      code: "",
      name: "",
      tagline: "",
      price: "0",
      annualPrice: "0",
      validityDays: "30",
      maxBranches: "1",
      maxEmployees: "5",
      maxCustomers: "500",
      features: "",
      isActive: true,
    });
  }

  function openEditPlan(p) {
    setPlanModal({ mode: "EDIT", planId: p.id });
    setPlanForm({
      code: p.code,
      name: p.name,
      tagline: p.tagline || "",
      price: String(p.price ?? 0),
      annualPrice: String(p.annualPrice ?? 0),
      validityDays: String(p.validityDays ?? 30),
      maxBranches: String(p.maxBranches ?? 1),
      maxEmployees: String(p.maxEmployees ?? 2),
      maxCustomers: String(p.maxCustomers ?? 500),
      features: Array.isArray(p.features) ? p.features.join("\n") : "",
      isActive: Boolean(p.isActive),
    });
  }

  async function handleSavePlan(e) {
    e.preventDefault();
    setSaving(true);
    setError("");
    setFeedback("");
    try {
      const isCreate = planModal.mode === "CREATE";
      const url = isCreate ? "/api/v1/admin/plans" : `/api/v1/admin/plans/${planModal.planId}`;
      const method = isCreate ? "POST" : "PATCH";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...planForm,
          price: Number(planForm.price),
          annualPrice: Number(planForm.annualPrice),
          validityDays: Number(planForm.validityDays),
          maxBranches: Number(planForm.maxBranches),
          maxEmployees: Number(planForm.maxEmployees),
          maxCustomers: Number(planForm.maxCustomers),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || "Failed to save plan.");
      }
      setPlanModal(null);
      const okMsg = isCreate ? "Plan created." : "Plan updated.";
      setFeedback(okMsg);
      flash.success(okMsg, { title: isCreate ? "Plan Created" : "Plan Updated" });
      await loadAll();
    } catch (err) {
      const errMsg = err.message || "Failed to save plan.";
      setError(errMsg);
      flash.error(errMsg, { title: "Plan Save Failed" });
    } finally {
      setSaving(false);
    }
  }

  async function handleDeletePlan(p) {
    if (!window.confirm(`Delete or archive plan "${p.name}"? Referenced plans will be archived safely.`)) {
      return;
    }
    setSaving(true);
    setError("");
    try {
      const res = await fetch(`/api/v1/admin/plans/${p.id}`, { method: "DELETE" });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || "Failed to delete plan.");
      }
      const okMsg = json.data.archived ? `Plan "${p.name}" archived.` : `Plan "${p.name}" deleted.`;
      setFeedback(okMsg);
      flash.success(okMsg, { title: json.data.archived ? "Plan Archived" : "Plan Deleted" });
      await loadAll();
    } catch (err) {
      const errMsg = err.message || "Failed to delete plan.";
      setError(errMsg);
      flash.error(errMsg, { title: "Plan Delete Failed" });
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveSubscriptionModal(e) {
    e.preventDefault();
    setSaving(true);
    setError("");
    setFeedback("");
    try {
      const res = await fetch("/api/v1/admin/subscriptions", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(subModal),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || "Failed to update subscription.");
      }
      setSubModal(null);
      setFeedback("Subscription updated.");
      flash.success("Subscription updated.", { title: "Subscription Updated" });
      await loadAll();
    } catch (err) {
      const errMsg = err.message || "Failed to update subscription.";
      setError(errMsg);
      flash.error(errMsg, { title: "Subscription Update Failed" });
    } finally {
      setSaving(false);
    }
  }

  const alerts = data.expiryAlerts || {};

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5 rounded-2xl border border-border bg-surface p-1.5 text-xs font-semibold">
          {[
            { id: "SUBSCRIPTIONS", label: `Subscriptions (${data.subscriptions.length})` },
            { id: "PLANS", label: `Plans CRUD (${data.plans.length})` },
            { id: "PAYMENTS", label: `Payment History (${data.payments.length})` },
            {
              id: "ALERTS",
              label: `Expiry Alerts (${
                (alerts.expiringIn7Days?.length || 0) +
                (alerts.expiringIn3Days?.length || 0) +
                (alerts.expired?.length || 0)
              })`,
            },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`rounded-xl px-3.5 py-2 transition ${
                activeTab === t.id ? "bg-brand-600 text-white" : "text-ink-muted hover:bg-brand-50"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {activeTab === "PLANS" ? (
          <button
            type="button"
            onClick={openCreatePlan}
            className="rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700"
          >
            + Create Plan
          </button>
        ) : null}
      </div>

      {activeTab === "SUBSCRIPTIONS" ? (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-3 rounded-2xl border border-border bg-surface p-4">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by business or plan..."
              className="w-64 rounded-xl border border-border px-3 py-2 text-xs"
            />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-xl border border-border px-3 py-2 text-xs"
            >
              <option value="ALL">All Statuses</option>
              <option value="ACTIVE">ACTIVE</option>
              <option value="TRIAL">TRIAL</option>
              <option value="PENDING">PENDING</option>
              <option value="EXPIRED">EXPIRED</option>
              <option value="CANCELLED">CANCELLED</option>
            </select>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-border bg-surface shadow-xs">
            <table className="min-w-full divide-y divide-border text-left text-xs">
              <thead className="bg-surface-subtle font-semibold uppercase text-ink-subtle">
                <tr>
                  <th className="px-4 py-3">Business</th>
                  <th className="px-4 py-3">Plan</th>
                  <th className="px-4 py-3">Start / Expiry</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {loading && data.subscriptions.length === 0 ? (
                  Array.from({ length: 5 }).map((_, idx) => (
                    <tr key={idx}>
                      <td colSpan={5} className="px-4 py-3">
                        <Skeleton className="h-5 w-full" />
                      </td>
                    </tr>
                  ))
                ) : (
                  data.subscriptions.map((s) => (
                    <tr key={s.id}>
                      <td className="px-4 py-3 font-semibold text-ink">
                        <Link href={`/admin/businesses/${s.businessId}`} className="hover:text-brand-700 hover:underline">
                          {s.business?.name || s.businessId}
                        </Link>
                      </td>
                      <td className="px-4 py-3 font-semibold">{formatPlanName(s.planCode)} ({s.billingCycle})</td>
                      <td className="px-4 py-3 text-ink-muted">
                        {new Date(s.startsAt || s.createdAt).toLocaleDateString()} &rarr;{" "}
                        {s.endsAt ? new Date(s.endsAt).toLocaleDateString() : "N/A"}
                      </td>
                      <td className="px-4 py-3 font-semibold">{s.status}</td>
                      <td className="px-4 py-3 text-right space-x-2">
                        <button
                          type="button"
                          onClick={() =>
                            setSubModal({
                              action: "ASSIGN_PLAN",
                              businessId: s.businessId,
                              businessName: s.business?.name,
                              planCode: s.planCode,
                              billingCycle: s.billingCycle,
                              status: "ACTIVE",
                            })
                          }
                          className="rounded-lg border border-border px-2.5 py-1 font-semibold hover:bg-surface-subtle"
                        >
                          Change Plan
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setSubModal({
                              action: "EXTEND_EXPIRY",
                              subscriptionId: s.id,
                              businessName: s.business?.name,
                              extendDays: 30,
                            })
                          }
                          className="rounded-lg border border-border px-2.5 py-1 font-semibold hover:bg-surface-subtle"
                        >
                          Extend Expiry
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      {activeTab === "PLANS" ? (
        <div className="grid gap-4 lg:grid-cols-3">
          {data.plans.map((p) => (
            <div key={p.id} className="flex flex-col justify-between rounded-2xl border border-border bg-surface p-5 shadow-xs">
              <div>
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-bold text-ink">{formatPlanName(p.code, p.name)}</h3>
                  <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${p.isActive ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>
                    {p.isActive ? "ACTIVE" : "ARCHIVED"}
                  </span>
                </div>
                <div className="mt-2 text-2xl font-extrabold text-ink">₹{p.price} <span className="text-xs font-normal text-ink-subtle">/ {p.validityDays}d</span></div>
                <div className="mt-1 text-xs text-ink-muted">
                  {p.maxBranches} branches &bull; {p.maxEmployees} employees &bull; {p.maxCustomers} customers
                </div>
                <ul className="mt-3 space-y-1 text-xs text-ink-muted">
                  {(p.features || []).map((f) => <li key={f}>&bull; {f}</li>)}
                </ul>
              </div>
              <div className="mt-4 flex gap-2">
                <button type="button" onClick={() => openEditPlan(p)} className="flex-1 rounded-xl border border-border py-1.5 text-xs font-semibold hover:bg-surface-subtle">Edit</button>
                <button type="button" onClick={() => handleDeletePlan(p)} className="flex-1 rounded-xl border border-rose-200 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50">Delete / Archive</button>
              </div>
            </div>
          ))}
        </div>
      ) : null}

      {activeTab === "PAYMENTS" ? (
        <div className="overflow-x-auto rounded-2xl border border-border bg-surface shadow-xs">
          <table className="min-w-full divide-y divide-border text-left text-xs">
            <thead className="bg-surface-subtle font-semibold uppercase text-ink-subtle">
              <tr>
                <th className="px-4 py-3">Business</th>
                <th className="px-4 py-3">Payer</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Amount</th>
                <th className="px-4 py-3">Provider / Ref</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {data.payments.length === 0 ? (
                <tr><td colSpan={6} className="px-4 py-8 text-center text-ink-subtle">No payment records.</td></tr>
              ) : (
                data.payments.map((p) => (
                  <tr key={p.id}>
                    <td className="px-4 py-3 font-semibold">{p.business?.name || p.businessId}</td>
                    <td className="px-4 py-3">{p.actor?.fullName || "-"}</td>
                    <td className="px-4 py-3">{new Date(p.createdAt).toLocaleString()}</td>
                    <td className="px-4 py-3 font-bold">₹{Number(p.amount || 0).toFixed(2)}</td>
                    <td className="px-4 py-3 font-mono">{p.provider} {p.providerPaymentId ? `(${p.providerPaymentId})` : ""}</td>
                    <td className="px-4 py-3 font-semibold">{p.status}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : null}

      {activeTab === "ALERTS" ? (
        <div className="grid gap-4 lg:grid-cols-3">
          {[
            { title: "Expiring in 3 Days", list: alerts.expiringIn3Days || [], cls: "border-amber-300 bg-amber-50/40" },
            { title: "Expiring in 7 Days", list: alerts.expiringIn7Days || [], cls: "border-border bg-surface" },
            { title: "Expired / Overdue", list: alerts.expired || [], cls: "border-rose-300 bg-rose-50/40" },
          ].map((grp) => (
            <div key={grp.title} className={`rounded-2xl border p-4 ${grp.cls}`}>
              <h3 className="text-sm font-bold text-ink">{grp.title} ({grp.list.length})</h3>
              <div className="mt-3 space-y-2 text-xs">
                {grp.list.length === 0 ? (
                  <p className="text-ink-subtle">No subscriptions in this bucket.</p>
                ) : (
                  grp.list.map((s) => (
                    <div key={s.id} className="rounded-xl border border-border bg-surface p-2.5">
                      <div className="font-bold text-ink">{s.business?.name || s.businessId}</div>
                      <div className="text-ink-muted">{formatPlanName(s.planCode)} &bull; {s.status}</div>
                      <div className="text-ink-subtle">Expiry: {new Date(s.endsAt || s.trialEndsAt).toLocaleDateString()}</div>
                    </div>
                  ))
                )}
              </div>
            </div>
          ))}
        </div>
      ) : null}

      {/* Plan Modal */}
      {planModal ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-surface p-6 shadow-xl">
            <h3 className="text-lg font-bold text-ink">{planModal.mode === "CREATE" ? "Create Plan" : "Edit Plan"}</h3>
            <form onSubmit={handleSavePlan} className="mt-4 grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-ink-muted">Plan Name *</label>
                <input required value={planForm.name} onChange={(e) => setPlanForm((p) => ({ ...p, name: e.target.value }))} className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink-muted">Code *</label>
                <input required disabled={planModal.mode === "EDIT"} value={planForm.code} onChange={(e) => setPlanForm((p) => ({ ...p, code: e.target.value.toUpperCase() }))} className="mt-1 w-full rounded-xl border border-border px-3 py-2 font-mono text-sm uppercase" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink-muted">Monthly Price (₹)</label>
                <input type="number" min="0" required value={planForm.price} onChange={(e) => setPlanForm((p) => ({ ...p, price: e.target.value }))} className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink-muted">Validity Days</label>
                <input type="number" min="1" required value={planForm.validityDays} onChange={(e) => setPlanForm((p) => ({ ...p, validityDays: e.target.value }))} className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink-muted">Max Branches</label>
                <input type="number" min="1" required value={planForm.maxBranches} onChange={(e) => setPlanForm((p) => ({ ...p, maxBranches: e.target.value }))} className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink-muted">Max Employees</label>
                <input type="number" min="1" required value={planForm.maxEmployees} onChange={(e) => setPlanForm((p) => ({ ...p, maxEmployees: e.target.value }))} className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm" />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-ink-muted">Features (one per line)</label>
                <textarea rows={3} value={planForm.features} onChange={(e) => setPlanForm((p) => ({ ...p, features: e.target.value }))} className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm" />
              </div>
              <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setPlanModal(null)} className="rounded-xl border border-border px-4 py-2 text-xs font-semibold">Cancel</button>
                <button type="submit" disabled={saving} className="rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white">{saving ? "Saving..." : "Save Plan"}</button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* Assign / Extend Modal */}
      {subModal ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-surface p-6 shadow-xl">
            <h3 className="text-lg font-bold text-ink">
              {subModal.action === "EXTEND_EXPIRY" ? `Extend Expiry: ${subModal.businessName}` : `Change Plan: ${subModal.businessName}`}
            </h3>
            <form onSubmit={handleSaveSubscriptionModal} className="mt-4 space-y-3">
              {subModal.action === "EXTEND_EXPIRY" ? (
                <div>
                  <label className="block text-xs font-semibold text-ink-muted">Extend by (Days)</label>
                  <input type="number" min="1" required value={subModal.extendDays} onChange={(e) => setSubModal((p) => ({ ...p, extendDays: Number(e.target.value) }))} className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm" />
                </div>
              ) : (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-ink-muted">Plan</label>
                    <select value={subModal.planCode} onChange={(e) => setSubModal((p) => ({ ...p, planCode: e.target.value }))} className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm">
                      {data.plans.map((pl) => <option key={pl.code} value={pl.code}>{formatPlanName(pl.code, pl.name)}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-ink-muted">Status</label>
                    <select value={subModal.status} onChange={(e) => setSubModal((p) => ({ ...p, status: e.target.value }))} className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm">
                      <option value="ACTIVE">ACTIVE</option>
                      <option value="TRIAL">TRIAL</option>
                      <option value="EXPIRED">EXPIRED</option>
                      <option value="CANCELLED">CANCELLED</option>
                    </select>
                  </div>
                </>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setSubModal(null)} className="rounded-xl border border-border px-4 py-2 text-xs font-semibold">Cancel</button>
                <button type="submit" disabled={saving} className="rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white">{saving ? "Saving..." : "Apply"}</button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
