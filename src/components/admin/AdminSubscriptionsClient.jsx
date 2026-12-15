"use client";

import { useTranslation } from "@/components/providers/LanguageProvider";
import { ModalDialog } from "@/components/ui/ModalDialog";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { formatPlanName } from "@/lib/subscription/formatPlanName";
import { useFlash } from "@/components/providers/FlashNotificationProvider";
import { Skeleton } from "@/components/ui/LoadingState";
import { fetchJsonWithTimeout, isAbortError, useLatestRequest } from "@/lib/utils/asyncRequest";

export function AdminSubscriptionsClient() {
  const { currentLanguage: uiLanguage, formatDecimal, t: ui, translateStatus: localStatus } = useTranslation();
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
            { id: "SUBSCRIPTIONS", label: `${ui("navigation.items.subscriptions")} (${data.subscriptions.length})` },
            { id: "PLANS", label: `${ui("operations.plans")} (${data.plans.length})` },
            { id: "PAYMENTS", label: `${ui("operations.paymentHistory")} (${data.payments.length})` },
            {
              id: "ALERTS",
              label: `${ui("operations.expiryAlerts")} (${
                (alerts.expiringIn7Days?.length || 0) +
                (alerts.expiringIn3Days?.length || 0) +
                (alerts.expired?.length || 0)
              })`,
            },
          ].map((t) => (
            <button aria-pressed={activeTab === t.id}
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
            + {ui("operations.createPlan")}
          </button>
        ) : null}
      </div>

      {activeTab === "SUBSCRIPTIONS" ? (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-3 rounded-2xl border border-border bg-surface p-4">
            <input aria-label="Search by business or plan..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by business or plan..."
              className="w-64 rounded-xl border border-border px-3 py-2 text-xs"
            />
            <select aria-label={ui("operations.allStatuses")}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-xl border border-border px-3 py-2 text-xs"
            >
              <option value="ALL">{ui("operations.allStatuses")}</option>
              <option value="ACTIVE">{ui("statuses.ACTIVE")}</option>
              <option value="TRIAL">{ui("statuses.TRIAL")}</option>
              <option value="PENDING">{ui("statuses.PENDING")}</option>
              <option value="EXPIRED">{ui("statuses.EXPIRED")}</option>
              <option value="CANCELLED">{ui("statuses.CANCELLED")}</option>
            </select>
          </div>

          <div tabIndex={0} className="overflow-x-auto rounded-[var(--radius-xl)] border border-border bg-surface shadow-[var(--shadow-card)]">
            <table className="min-w-full divide-y divide-border text-left text-xs">
              <thead className="bg-surface-subtle font-semibold uppercase text-ink-subtle">
                <tr>
                  <th scope="col" className="px-4 py-3">{ui("operations.business")}</th>
                  <th scope="col" className="px-4 py-3">{ui("operations.plan")}</th>
                  <th scope="col" className="px-4 py-3">Start / Expiry</th>
                  <th scope="col" className="px-4 py-3">{ui("operations.status")}</th>
                  <th scope="col" className="px-4 py-3 text-right">{ui("common.actions")}</th>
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
                        {new Date(s.startsAt || s.createdAt).toLocaleDateString(uiLanguage.locale)} &rarr;{" "}
                        {s.status === "TRIAL" && s.trialEndsAt ? (
                          <>
                            {ui("statuses.TRIAL")}: <span className="font-semibold text-warning">{new Date(s.trialEndsAt).toLocaleDateString(uiLanguage.locale)}</span>
                          </>
                        ) : s.endsAt ? (
                          new Date(s.endsAt).toLocaleDateString()
                        ) : (
                          "N/A"
                        )}
                      </td>
                      <td className="px-4 py-3 font-semibold">{localStatus(s.status)}</td>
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
                          {ui("operations.changePlan")}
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
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,18rem),1fr))] gap-4 [overflow-wrap:anywhere]">
          {data.plans.map((p) => (
            <div key={p.id} className="flex flex-col justify-between rounded-[var(--radius-xl)] border border-border bg-surface p-5 shadow-[var(--shadow-card)]">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-lg font-bold text-ink">{formatPlanName(p.code, p.name)}</h3>
                  <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${p.isActive ? "bg-success-50 text-success" : "bg-surface-subtle text-ink-muted"}`}>
                    {p.isActive ? ui("statuses.ACTIVE") : ui("statuses.ARCHIVED")}
                  </span>
                </div>
                <div className="mt-2 text-2xl font-extrabold text-ink">₹{p.price} <span className="text-xs font-normal text-ink-subtle">/ {p.validityDays}d</span></div>
                <div className="mt-1 text-xs text-ink-muted">
                  {p.maxBranches} branches &bull; {p.maxEmployees} {ui("navigation.items.employees")} • {p.maxCustomers} {ui("navigation.items.customers")}
                </div>
                <ul className="mt-3 space-y-1 text-xs text-ink-muted">
                  {(p.features || []).map((f) => <li key={f}>&bull; {f}</li>)}
                </ul>
              </div>
              <div className="mt-4 flex gap-2">
                <button type="button" onClick={() => openEditPlan(p)} className="flex-1 rounded-xl border border-border py-1.5 text-xs font-semibold hover:bg-surface-subtle">{ui("common.edit")}</button>
                <button type="button" onClick={() => handleDeletePlan(p)} className="flex-1 rounded-xl border border-danger-200 py-1.5 text-xs font-semibold text-danger hover:bg-danger-50">Delete / Archive</button>
              </div>
            </div>
          ))}
        </div>
      ) : null}

      {activeTab === "PAYMENTS" ? (
        <div tabIndex={0} className="overflow-x-auto rounded-[var(--radius-xl)] border border-border bg-surface shadow-[var(--shadow-card)]">
          <table className="min-w-full divide-y divide-border text-left text-xs">
            <thead className="bg-surface-subtle font-semibold uppercase text-ink-subtle">
              <tr>
                <th scope="col" className="px-4 py-3">{ui("operations.business")}</th>
                <th scope="col" className="px-4 py-3">Payer</th>
                <th scope="col" className="px-4 py-3">{ui("operations.date")}</th>
                <th scope="col" className="px-4 py-3">{ui("operations.amount")}</th>
                <th scope="col" className="px-4 py-3">Provider / Ref</th>
                <th scope="col" className="px-4 py-3">{ui("operations.status")}</th>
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
                    <td className="px-4 py-3">{new Date(p.createdAt).toLocaleString(uiLanguage.locale)}</td>
                    <td className="px-4 py-3 font-bold">₹{formatDecimal(Number(p.amount || 0))}</td>
                    <td className="px-4 py-3 font-mono">{p.provider} {p.providerPaymentId ? `(${p.providerPaymentId})` : ""}</td>
                    <td className="px-4 py-3 font-semibold">{localStatus(p.status)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : null}

      {activeTab === "ALERTS" ? (
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,18rem),1fr))] gap-4 [overflow-wrap:anywhere]">
          {[
            { title: "Expiring in 3 Days", list: alerts.expiringIn3Days || [], cls: "border-border-strong bg-warning-50/40" },
            { title: "Expiring in 7 Days", list: alerts.expiringIn7Days || [], cls: "border-border bg-surface" },
            { title: "Expired / Overdue", list: alerts.expired || [], cls: "border-danger-200 bg-danger-50/40" },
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
                      <div className="text-ink-muted">{formatPlanName(s.planCode)} &bull; {localStatus(s.status)}</div>
                      <div className="text-ink-subtle">
                        {s.status === "TRIAL" && s.trialEndsAt ? (
                          <>
                            {ui("statuses.TRIAL")}: <span className="font-semibold text-warning">{new Date(s.trialEndsAt).toLocaleDateString(uiLanguage.locale)}</span>
                          </>
                        ) : s.endsAt ? (
                          <>
                            {ui("operations.paid")}: <span className="font-semibold">{new Date(s.endsAt).toLocaleDateString(uiLanguage.locale)}</span>
                          </>
                        ) : (
                          "No expiry"
                        )}
                      </div>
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
        <ModalDialog labelledBy="AdminSubscriptionsClient-title-1" onDismiss={() => setPlanModal(null)} className="vv-dialog max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-[var(--radius-xl)] border border-border bg-surface p-5 shadow-[var(--shadow-elevated)] sm:p-6">
          <h3 className="text-lg font-bold text-ink" id="AdminSubscriptionsClient-title-1">{planModal.mode === "CREATE" ? ui("operations.createPlan") : "Edit Plan"}</h3>
          <form onSubmit={handleSavePlan} className="mt-4 grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block min-w-0">
                <span className="block text-xs font-semibold text-ink-muted">Plan Name *</span>
                <input required value={planForm.name} onChange={(e) => setPlanForm((p) => ({ ...p, name: e.target.value }))} className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm" />
              </label>
            </div>
            <div>
              <label className="block min-w-0">
                <span className="block text-xs font-semibold text-ink-muted">{ui("operations.code")} *</span>
                <input required disabled={planModal.mode === "EDIT"} value={planForm.code} onChange={(e) => setPlanForm((p) => ({ ...p, code: e.target.value.toUpperCase() }))} className="mt-1 w-full rounded-xl border border-border px-3 py-2 font-mono text-sm uppercase" />
              </label>
            </div>
            <div>
              <label className="block min-w-0">
                <span className="block text-xs font-semibold text-ink-muted">Monthly Price (₹)</span>
                <input type="number" min="0" required value={planForm.price} onChange={(e) => setPlanForm((p) => ({ ...p, price: e.target.value }))} className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm" />
              </label>
            </div>
            <div>
              <label className="block min-w-0">
                <span className="block text-xs font-semibold text-ink-muted">Validity Days</span>
                <input type="number" min="1" required value={planForm.validityDays} onChange={(e) => setPlanForm((p) => ({ ...p, validityDays: e.target.value }))} className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm" />
              </label>
            </div>
            <div>
              <label className="block min-w-0">
                <span className="block text-xs font-semibold text-ink-muted">Max Branches</span>
                <input type="number" min="1" required value={planForm.maxBranches} onChange={(e) => setPlanForm((p) => ({ ...p, maxBranches: e.target.value }))} className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm" />
              </label>
            </div>
            <div>
              <label className="block min-w-0">
                <span className="block text-xs font-semibold text-ink-muted">Max Employees</span>
                <input type="number" min="1" required value={planForm.maxEmployees} onChange={(e) => setPlanForm((p) => ({ ...p, maxEmployees: e.target.value }))} className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm" />
              </label>
            </div>
            <div className="sm:col-span-2">
              <label className="block min-w-0">
                <span className="block text-xs font-semibold text-ink-muted">Features (one per line)</span>
                <textarea rows={3} value={planForm.features} onChange={(e) => setPlanForm((p) => ({ ...p, features: e.target.value }))} className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm" />
              </label>
              <label className="mt-2 inline-flex items-center gap-2 text-xs font-medium text-ink cursor-pointer">
                <input
                  type="checkbox"
                  checked={planForm.features.split(/\r?\n/).map((f) => f.trim().toUpperCase()).includes("ONLINE_SHOP")}
                  onChange={(e) => {
                    const lines = planForm.features.split(/\r?\n/).map((f) => f.trim()).filter(Boolean);
                    const filtered = lines.filter((f) => f.toUpperCase() !== "ONLINE_SHOP");
                    if (e.target.checked) filtered.push("ONLINE_SHOP");
                    setPlanForm((p) => ({ ...p, features: filtered.join("\n") }));
                  }}
                  className="h-4 w-4 rounded border-border accent-brand-600"
                />
                <span>Enable Public Online Shop (ONLINE_SHOP)</span>
              </label>
            </div>
            <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setPlanModal(null)} className="rounded-xl border border-border px-4 py-2 text-xs font-semibold">{ui("common.cancel")}</button>
              <button type="submit" disabled={saving} className="rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white">{saving ? ui("common.saving") : "Save Plan"}</button>
            </div>
          </form>
        </ModalDialog>
      ) : null}

      {/* Assign / Extend Modal */}
      {subModal ? (
        <ModalDialog labelledBy="AdminSubscriptionsClient-title-2" onDismiss={() => setSubModal(null)} className="vv-dialog w-full max-w-md rounded-[var(--radius-xl)] border border-border bg-surface p-5 shadow-[var(--shadow-elevated)] sm:p-6">
          <h3 className="text-lg font-bold text-ink" id="AdminSubscriptionsClient-title-2">
            {subModal.action === "EXTEND_EXPIRY" ? `Extend Expiry: ${subModal.businessName}` : `Change Plan: ${subModal.businessName}`}
          </h3>
          <form onSubmit={handleSaveSubscriptionModal} className="mt-4 space-y-3">
            {subModal.action === "EXTEND_EXPIRY" ? (
              <div>
                <label className="block min-w-0">
                  <span className="block text-xs font-semibold text-ink-muted">Extend by (Days)</span>
                  <input type="number" min="1" required value={subModal.extendDays} onChange={(e) => setSubModal((p) => ({ ...p, extendDays: Number(e.target.value) }))} className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm" />
                </label>
              </div>
            ) : (
              <>
                <div>
                  <label className="block min-w-0">
                    <span className="block text-xs font-semibold text-ink-muted">{ui("operations.plan")}</span>
                    <select value={subModal.planCode} onChange={(e) => setSubModal((p) => ({ ...p, planCode: e.target.value }))} className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm">
                      {data.plans.map((pl) => <option key={pl.code} value={pl.code}>{formatPlanName(pl.code, pl.name)}</option>)}
                    </select>
                  </label>
                </div>
                <div>
                  <label className="block min-w-0">
                    <span className="block text-xs font-semibold text-ink-muted">{ui("operations.status")}</span>
                    <select value={subModal.status} onChange={(e) => setSubModal((p) => ({ ...p, status: e.target.value }))} className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm">
                      <option value="ACTIVE">{ui("statuses.ACTIVE")}</option>
                      <option value="TRIAL">{ui("statuses.TRIAL")}</option>
                      <option value="EXPIRED">{ui("statuses.EXPIRED")}</option>
                      <option value="CANCELLED">{ui("statuses.CANCELLED")}</option>
                    </select>
                  </label>
                </div>
              </>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setSubModal(null)} className="rounded-xl border border-border px-4 py-2 text-xs font-semibold">{ui("common.cancel")}</button>
              <button type="submit" disabled={saving} className="rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white">{saving ? ui("common.saving") : ui("operations.apply")}</button>
            </div>
          </form>
        </ModalDialog>
      ) : null}
    </div>
  );
}
