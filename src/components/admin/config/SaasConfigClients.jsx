"use client";

import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { EmptyState, ErrorState } from "@/components/ui/EmptyState";
import { ModalDialog } from "@/components/ui/ModalDialog";
import { CardSkeleton, TableSkeleton } from "@/components/ui/LoadingState";
import { useFlash } from "@/components/providers/FlashNotificationProvider";
import { AdminKpiCard, AdminPageFrame, AdminTableShell, formatDateTimeShort, formatMoney } from "@/components/admin/AdminSharedUi";
import { fetchJsonWithTimeout, isAbortError, useLatestRequest } from "@/lib/utils/asyncRequest";
import { Archive, Edit3, Globe, HardDrive, Layers, Mail, Plus, RefreshCw, RotateCcw, Save, Sliders, Trash2 } from "lucide-react";

export function AdminPlanBuilderClient() {
  const flash = useFlash();
  const { beginRequest, isCurrent } = useLatestRequest();
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [modal, setModal] = useState(null);
  const [confirmAction, setConfirmAction] = useState(null); // { type: "ARCHIVE" | "ACTIVATE" | "DELETE", plan }
  const [actionPlanId, setActionPlanId] = useState(null);
  const [form, setForm] = useState({ code: "", name: "", tagline: "", price: "0", annualPrice: "0", validityDays: "30", maxBranches: "1", maxEmployees: "5", maxCustomers: "500", features: "", isActive: true });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const { requestId, signal } = beginRequest();
    setLoading(true);
    setError("");
    try {
      const { res, json } = await fetchJsonWithTimeout("/api/v1/admin/plans", { signal });
      if (!isCurrent(requestId)) return;
      if (!res.ok || !json?.success) throw new Error(json?.error?.message || "Failed to load plans.");
      setPlans(json.data?.plans || json.data || []);
    } catch (err) {
      if (isAbortError(err) || !isCurrent(requestId)) return;
      setError(err.message || "Failed to load plans.");
    } finally {
      if (isCurrent(requestId)) setLoading(false);
    }
  }, [beginRequest, isCurrent]);

  useEffect(() => { load(); }, [load]);

  const openEdit = (p) => {
    const featList = Array.isArray(p.features)
      ? p.features
      : (() => {
          try {
            const parsed = JSON.parse(p.featuresJson || "[]");
            return Array.isArray(parsed) ? parsed : [];
          } catch {
            return String(p.featuresJson || "").split(/[\r\n,]+/).map((s) => s.trim()).filter(Boolean);
          }
        })();
    setForm({
      code: p.code, name: p.name, tagline: p.tagline || "", price: String(p.price ?? 0),
      annualPrice: String(p.annualPrice ?? 0), validityDays: String(p.validityDays ?? 30),
      maxBranches: String(p.maxBranches ?? 1), maxEmployees: String(p.maxEmployees ?? 5),
      maxCustomers: String(p.maxCustomers ?? 500), features: featList.join("\n"), isActive: Boolean(p.isActive),
    });
    setModal({ mode: "EDIT", id: p.id });
  };

  const savePlan = async (e) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      const payload = {
        ...form,
        price: Number(form.price), annualPrice: Number(form.annualPrice), validityDays: Number(form.validityDays),
        maxBranches: Number(form.maxBranches), maxEmployees: Number(form.maxEmployees), maxCustomers: Number(form.maxCustomers),
        features: String(form.features || "").split(/[\r\n,]+/).map((s) => s.trim()).filter(Boolean),
      };
      const isEdit = modal?.mode === "EDIT";
      const { res, json } = await fetchJsonWithTimeout(isEdit ? `/api/v1/admin/plans/${modal.id}` : "/api/v1/admin/plans", {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok || !json?.success) throw new Error(json?.error?.message || "Failed to save plan.");
      if (Array.isArray(json.data?.plans)) setPlans(json.data.plans);
      else load();
      flash.success(isEdit ? "Plan updated (existing subscriptions preserved)." : "Plan created.");
      setModal(null);
    } catch (err) {
      flash.error(err.message || "Failed to save plan.");
    } finally {
      setSaving(false);
    }
  };

  const runConfirmedAction = async () => {
    if (!confirmAction || actionPlanId) return;
    const { type, plan } = confirmAction;
    setActionPlanId(plan.id);
    try {
      let res;
      let json;
      if (type === "DELETE") {
        ({ res, json } = await fetchJsonWithTimeout(`/api/v1/admin/plans/${plan.id}`, { method: "DELETE" }));
      } else {
        ({ res, json } = await fetchJsonWithTimeout(`/api/v1/admin/plans/${plan.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: type }),
        }));
      }
      if (!res.ok || !json?.success) {
        throw new Error(json?.error?.message || `Failed to ${type.toLowerCase()} plan.`);
      }
      if (Array.isArray(json.data?.plans)) setPlans(json.data.plans);
      else await load();
      setConfirmAction(null);
      flash.success(
        type === "DELETE"
          ? `Plan "${plan.name}" permanently deleted.`
          : type === "ARCHIVE"
            ? `Plan "${plan.name}" archived. Existing subscribers are unaffected.`
            : `Plan "${plan.name}" activated for new signups.`
      );
    } catch (err) {
      setConfirmAction(null);
      flash.error(err.message || `Failed to ${type.toLowerCase()} plan.`);
    } finally {
      setActionPlanId(null);
    }
  };

  return (
    <AdminPageFrame>
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-card border border-brand-200 bg-brand-50/70 px-4 py-3 text-xs">
        <span>Edits apply prospectively only and never silently overwrite existing tenant subscriptions or historical billing.</span>
        <button type="button" onClick={() => { setForm({ code: "", name: "", tagline: "", price: "0", annualPrice: "0", validityDays: "30", maxBranches: "1", maxEmployees: "5", maxCustomers: "500", features: "STORE_PICKUP_RESERVATION", isActive: true }); setModal({ mode: "CREATE" }); }} className="inline-flex items-center gap-1 rounded-control bg-primary px-3 py-1.5 font-semibold text-on-primary"><Plus className="size-3.5" /> New Plan</button>
      </div>
      {loading && plans.length === 0 ? <CardSkeleton count={4} /> : error ? <ErrorState title="Plans Load Failed" message={error} onRetry={load} /> : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {plans.map((p) => (
            <div key={p.id} className="rounded-card border border-border bg-surface p-5 shadow-card flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-display text-base font-bold">{p.name}</h3>
                    <span className="font-mono text-[11px] text-ink-muted">{p.code}</span>
                  </div>
                  <Badge tone={p.isActive ? "success" : "neutral"}>{p.isActive ? "ACTIVE" : "ARCHIVED"}</Badge>
                </div>
                <p className="mt-2 text-xs text-ink-muted">{p.tagline || "SaaS Subscription Plan"}</p>
                <div className="mt-3 text-xl font-bold font-display text-primary">{formatMoney(p.price)}<span className="text-xs font-normal text-ink-muted"> / {p.validityDays || 30}d</span></div>
                <div className="text-[11px] text-ink-muted">Annual: {formatMoney(p.annualPrice)} / yr</div>
                <ul className="mt-3 space-y-1 text-xs text-ink-muted">
                  <li>Branches: {p.maxBranches >= 999999 ? "Unlimited" : p.maxBranches}</li>
                  <li>Employees: {p.maxEmployees >= 999999 ? "Unlimited" : p.maxEmployees}</li>
                  <li>Customers: {p.maxCustomers >= 999999 ? "Unlimited" : p.maxCustomers}</li>
                </ul>
                {Array.isArray(p.features) && p.features.length > 0 ? (
                  <ul className="mt-3 space-y-1 border-t border-border/60 pt-2 text-[11px] text-ink-muted">
                    {p.features.map((f) => <li key={f}>&bull; {f}</li>)}
                  </ul>
                ) : null}
              </div>
              <div className="mt-4 space-y-2">
                <button type="button" disabled={Boolean(actionPlanId)} onClick={() => openEdit(p)} className="inline-flex w-full items-center justify-center gap-1 rounded-control border border-border py-1.5 text-xs font-semibold hover:border-primary disabled:opacity-50"><Edit3 className="size-3.5" /> Edit Plan</button>
                <div className="flex gap-2">
                  {p.isActive ? (
                    <button type="button" disabled={Boolean(actionPlanId)} onClick={() => setConfirmAction({ type: "ARCHIVE", plan: p })} className="inline-flex flex-1 items-center justify-center gap-1 rounded-control border border-border py-1.5 text-xs font-semibold text-ink-muted hover:border-warning hover:text-warning disabled:opacity-50"><Archive className="size-3.5" /> Archive</button>
                  ) : (
                    <button type="button" disabled={Boolean(actionPlanId)} onClick={() => setConfirmAction({ type: "ACTIVATE", plan: p })} className="inline-flex flex-1 items-center justify-center gap-1 rounded-control border border-border py-1.5 text-xs font-semibold text-success hover:border-success disabled:opacity-50"><RotateCcw className="size-3.5" /> Activate</button>
                  )}
                  <button type="button" disabled={Boolean(actionPlanId)} onClick={() => setConfirmAction({ type: "DELETE", plan: p })} className="inline-flex flex-1 items-center justify-center gap-1 rounded-control border border-danger-200 py-1.5 text-xs font-semibold text-danger hover:bg-danger-50 disabled:opacity-50"><Trash2 className="size-3.5" /> Delete</button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
      {modal ? (
        <ModalDialog label="Subscription Plan" onDismiss={() => setModal(null)} className="m-auto w-full max-w-lg rounded-card border border-border bg-surface p-6 text-ink shadow-xl backdrop:bg-black/50">
          <h2 className="font-display text-base font-bold">{modal.mode === "EDIT" ? "Edit Plan" : "Create Plan"}</h2>
          <form onSubmit={savePlan} className="mt-4 grid gap-3 text-xs sm:grid-cols-2">
            <input required disabled={modal.mode === "EDIT"} value={form.code} onChange={(e) => setForm((f) => ({ ...f, code: e.target.value.toUpperCase() }))} placeholder="Code (e.g. PRO)" className="rounded-control border border-border bg-porcelain px-3 py-2" />
            <input required value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} placeholder="Display Name" className="rounded-control border border-border bg-porcelain px-3 py-2" />
            <input value={form.tagline} onChange={(e) => setForm((f) => ({ ...f, tagline: e.target.value }))} placeholder="Tagline / Description" className="sm:col-span-2 rounded-control border border-border bg-porcelain px-3 py-2" />
            <input type="number" min="0" value={form.price} onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))} placeholder="Monthly Price" className="rounded-control border border-border bg-porcelain px-3 py-2" />
            <input type="number" min="0" value={form.annualPrice} onChange={(e) => setForm((f) => ({ ...f, annualPrice: e.target.value }))} placeholder="Annual Price" className="rounded-control border border-border bg-porcelain px-3 py-2" />
            <input type="number" min="1" value={form.validityDays} onChange={(e) => setForm((f) => ({ ...f, validityDays: e.target.value }))} placeholder="Validity Days" className="rounded-control border border-border bg-porcelain px-3 py-2" />
            <input type="number" min="1" value={form.maxCustomers} onChange={(e) => setForm((f) => ({ ...f, maxCustomers: e.target.value }))} placeholder="Max Customers" className="rounded-control border border-border bg-porcelain px-3 py-2" />
            <input type="number" min="1" value={form.maxBranches} onChange={(e) => setForm((f) => ({ ...f, maxBranches: e.target.value }))} placeholder="Max Branches" className="rounded-control border border-border bg-porcelain px-3 py-2" />
            <input type="number" min="1" value={form.maxEmployees} onChange={(e) => setForm((f) => ({ ...f, maxEmployees: e.target.value }))} placeholder="Max Staff" className="rounded-control border border-border bg-porcelain px-3 py-2" />
            <textarea rows={3} value={form.features} onChange={(e) => setForm((f) => ({ ...f, features: e.target.value }))} placeholder="Features (one per line or comma-separated)" className="sm:col-span-2 rounded-control border border-border bg-porcelain px-3 py-2" />
            <label className="sm:col-span-2 flex items-center gap-2">
              <input
                type="checkbox"
                checked={String(form.features || "").split(/[\r\n,]+/).map((f) => f.trim().toUpperCase()).includes("ONLINE_SHOP")}
                onChange={(e) => {
                  const list = String(form.features || "").split(/[\r\n,]+/).map((f) => f.trim()).filter(Boolean).filter((f) => f.toUpperCase() !== "ONLINE_SHOP");
                  if (e.target.checked) list.push("ONLINE_SHOP");
                  setForm((f) => ({ ...f, features: list.join("\n") }));
                }}
              />
              Enable Public Online Shop (ONLINE_SHOP)
            </label>
            <label className="sm:col-span-2 flex items-center gap-2">
              <input
                type="checkbox"
                checked={String(form.features || "").split(/[\r\n,]+/).map((f) => f.trim().toUpperCase()).includes("STORE_PICKUP_RESERVATION")}
                onChange={(e) => {
                  const list = String(form.features || "").split(/[\r\n,]+/).map((f) => f.trim()).filter(Boolean).filter((f) => f.toUpperCase() !== "STORE_PICKUP_RESERVATION");
                  if (e.target.checked) list.push("STORE_PICKUP_RESERVATION");
                  setForm((f) => ({ ...f, features: list.join("\n") }));
                }}
              />
              Enable Store Pickup &amp; Reservations (STORE_PICKUP_RESERVATION)
            </label>
            <label className="sm:col-span-2 flex items-center gap-2"><input type="checkbox" checked={form.isActive} onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))} /> Active for new signups</label>
            <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setModal(null)} className="rounded-control border border-border px-4 py-2 font-semibold">Cancel</button>
              <button type="submit" disabled={saving} className="rounded-control bg-primary px-4 py-2 font-semibold text-on-primary">{saving ? "Saving..." : "Save"}</button>
            </div>
          </form>
        </ModalDialog>
      ) : null}
      {confirmAction ? (
        <ModalDialog label={confirmAction.type === "DELETE" ? "Delete Plan" : confirmAction.type === "ARCHIVE" ? "Archive Plan" : "Activate Plan"} onDismiss={() => !actionPlanId && setConfirmAction(null)} className="m-auto w-full max-w-md rounded-card border border-border bg-surface p-6 text-ink shadow-xl backdrop:bg-black/50">
          <h2 className="font-display text-base font-bold">
            {confirmAction.type === "DELETE" ? "Permanently Delete Plan?" : confirmAction.type === "ARCHIVE" ? "Archive Subscription Plan?" : "Activate Subscription Plan?"}
          </h2>
          <p className="mt-2 text-xs text-ink-muted">
            {confirmAction.type === "DELETE"
              ? `This will permanently delete "${confirmAction.plan.name}" (${confirmAction.plan.code}) from the plan catalog. Existing historical records will keep their plan code, and this action cannot be undone.`
              : confirmAction.type === "ARCHIVE"
                ? `Archiving "${confirmAction.plan.name}" (${confirmAction.plan.code}) hides it from new signups and upgrades while preserving all existing subscriptions and payment history.`
                : `Activating "${confirmAction.plan.name}" (${confirmAction.plan.code}) makes it available again for new signups and upgrades.`}
          </p>
          <div className="mt-5 flex justify-end gap-2 text-xs">
            <button type="button" disabled={Boolean(actionPlanId)} onClick={() => setConfirmAction(null)} className="rounded-control border border-border px-4 py-2 font-semibold">Cancel</button>
            <button
              type="button"
              disabled={Boolean(actionPlanId)}
              onClick={runConfirmedAction}
              className={`rounded-control px-4 py-2 font-semibold text-white disabled:opacity-50 ${
                confirmAction.type === "DELETE" ? "bg-danger hover:bg-danger/90" : "bg-primary hover:bg-primary/90"
              }`}
            >
              {actionPlanId
                ? "Processing..."
                : confirmAction.type === "DELETE"
                  ? "Confirm Permanent Delete"
                  : confirmAction.type === "ARCHIVE"
                    ? "Confirm Archive"
                    : "Confirm Activate"}
            </button>
          </div>
        </ModalDialog>
      ) : null}
    </AdminPageFrame>
  );
}

export function AdminFeaturesClient() {
  const flash = useFlash();
  const { beginRequest, isCurrent } = useLatestRequest();
  const [data, setData] = useState(null);
  const [selectedBiz, setSelectedBiz] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const { requestId, signal } = beginRequest();
    setLoading(true); setError("");
    try {
      const { res, json } = await fetchJsonWithTimeout("/api/v1/admin/features", { signal });
      if (!isCurrent(requestId)) return;
      if (!res.ok || !json?.success) throw new Error(json?.error?.message || "Failed to load features.");
      setData(json.data);
    } catch (err) {
      if (isAbortError(err) || !isCurrent(requestId)) return;
      setError(err.message || "Failed to load features.");
    } finally { if (isCurrent(requestId)) setLoading(false); }
  }, [beginRequest, isCurrent]);

  useEffect(() => { load(); }, [load]);

  const mutate = async (payload) => {
    try {
      const { res, json } = await fetchJsonWithTimeout("/api/v1/admin/features", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      if (!res.ok || !json?.success) throw new Error(json?.error?.message || "Update failed.");
      setData(json.data);
      flash.success("Feature configuration updated.");
    } catch (err) { flash.error(err.message || "Update failed."); }
  };

  if (loading && !data) return <AdminPageFrame><TableSkeleton rows={6} columns={5} /></AdminPageFrame>;
  if (error && !data) return <ErrorState title="Features Load Failed" message={error} onRetry={load} />;
  const planCodes =
    Array.isArray(data?.plans) && data.plans.length > 0
      ? data.plans.map((p) => String(p.code).toUpperCase())
      : ["FREE", "BASIC", "PREMIUM", "GOLD"];

  return (
    <AdminPageFrame>
      <AdminTableShell>
        <table className="w-full text-left text-xs">
          <thead className="border-b border-border bg-surface-muted/70 text-[11px] font-semibold uppercase text-ink-muted">
            <tr><th className="px-3 py-3">Feature</th>{planCodes.map((pc) => <th key={pc} className="px-3 py-3 text-center">{pc}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-border">
            {(data?.features || []).map((f) => (
              <tr key={f.key}>
                <td className="px-3 py-3"><div className="font-semibold text-ink">{f.name}</div><div className="text-[11px] text-ink-muted">{f.description}</div></td>
                {planCodes.map((pc) => {
                  const enabled = (f.plans || []).includes(pc);
                  return (
                    <td key={pc} className="px-3 py-3 text-center">
                      <button type="button" onClick={() => mutate({ mode: "TOGGLE_PLAN_FEATURE", featureKey: f.key, planCode: pc, enabled: !enabled })} className={`rounded-chip px-3 py-1 text-[11px] font-semibold ${enabled ? "bg-success-50 text-success-700" : "bg-surface-muted text-ink-muted"}`}>
                        {enabled ? "ON" : "OFF"}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </AdminTableShell>

      <div className="rounded-card border border-border bg-surface p-5 shadow-card space-y-3">
        <h3 className="font-display text-sm font-bold flex items-center gap-2"><Sliders className="size-4 text-primary" /> Business-Level Feature Overrides</h3>
        <select value={selectedBiz} onChange={(e) => setSelectedBiz(e.target.value)} className="w-full max-w-sm rounded-control border border-border bg-porcelain px-3 py-2 text-xs">
          <option value="">Select business to override features...</option>
          {(data?.businesses || []).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select>
        {selectedBiz ? (
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 pt-2">
            {(data?.features || []).map((f) => {
              const ov = data?.businessOverrides?.[selectedBiz]?.[f.key];
              const state = ov === true ? "ENABLED" : ov === false ? "DISABLED" : "INHERIT";
              return (
                <div key={f.key} className="flex items-center justify-between rounded-control border border-border bg-porcelain p-3 text-xs">
                  <span className="font-semibold">{f.name}</span>
                  <select value={state} onChange={(e) => mutate({ mode: "BUSINESS_OVERRIDE", businessId: selectedBiz, featureKey: f.key, state: e.target.value })} className="rounded border border-border bg-surface px-2 py-1 text-[11px]">
                    <option value="INHERIT">Inherit Plan</option>
                    <option value="ENABLED">Force ON</option>
                    <option value="DISABLED">Force OFF</option>
                  </select>
                </div>
              );
            })}
          </div>
        ) : null}
      </div>
    </AdminPageFrame>
  );
}

export function AdminUsageLimitsClient() {
  const flash = useFlash();
  const { beginRequest, isCurrent } = useLatestRequest();
  const [data, setData] = useState(null);
  const [policy, setPolicy] = useState({ warningThresholdPercent: 80, defaultMaxProducts: 5000, defaultStorageMb: 500, enforceHardLimits: true });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const { requestId, signal } = beginRequest();
    setLoading(true); setError("");
    try {
      const { res, json } = await fetchJsonWithTimeout("/api/v1/admin/usage-limits", { signal });
      if (!isCurrent(requestId)) return;
      if (!res.ok || !json?.success) throw new Error(json?.error?.message || "Failed to load usage & limits.");
      setData(json.data);
      if (json.data.policy) setPolicy(json.data.policy);
    } catch (err) {
      if (isAbortError(err) || !isCurrent(requestId)) return;
      setError(err.message || "Failed to load usage & limits.");
    } finally { if (isCurrent(requestId)) setLoading(false); }
  }, [beginRequest, isCurrent]);

  useEffect(() => { load(); }, [load]);

  const savePolicy = async (e) => {
    e.preventDefault();
    try {
      const { res, json } = await fetchJsonWithTimeout("/api/v1/admin/usage-limits", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(policy) });
      if (!res.ok || !json?.success) throw new Error(json?.error?.message || "Failed to save policy.");
      setData(json.data);
      flash.success("Usage policy updated.");
    } catch (err) { flash.error(err.message || "Failed to save policy."); }
  };

  if (loading && !data) return <AdminPageFrame><TableSkeleton rows={5} columns={5} /></AdminPageFrame>;
  if (error && !data) return <ErrorState title="Usage Load Failed" message={error} onRetry={load} />;

  return (
    <AdminPageFrame>
      <form onSubmit={savePolicy} className="grid gap-3 rounded-card border border-border bg-surface p-4 shadow-card sm:grid-cols-4 text-xs items-end">
        <div><label htmlFor="admin-threshold" className="font-semibold text-ink-muted">Warning Threshold %</label><input id="admin-threshold" type="number" min="0" max="100" value={policy.warningThresholdPercent} onChange={(e) => setPolicy((p) => ({ ...p, warningThresholdPercent: Number(e.target.value) }))} className="mt-1 w-full rounded-control border border-border bg-porcelain px-3 py-2" /></div>
        <div><label htmlFor="admin-products" className="font-semibold text-ink-muted">Default Max Products</label><input id="admin-products" type="number" min="10" value={policy.defaultMaxProducts} onChange={(e) => setPolicy((p) => ({ ...p, defaultMaxProducts: Number(e.target.value) }))} className="mt-1 w-full rounded-control border border-border bg-porcelain px-3 py-2" /></div>
        <div><label htmlFor="admin-storage" className="font-semibold text-ink-muted">Storage Quota (MB)</label><input id="admin-storage" type="number" min="50" value={policy.defaultStorageMb} onChange={(e) => setPolicy((p) => ({ ...p, defaultStorageMb: Number(e.target.value) }))} className="mt-1 w-full rounded-control border border-border bg-porcelain px-3 py-2" /></div>
        <button type="submit" className="inline-flex items-center justify-center gap-1 rounded-control bg-primary px-4 py-2 font-semibold text-on-primary"><Save className="size-3.5" /> Save Policy</button>
      </form>

      <div className="grid gap-4 sm:grid-cols-2">
        <AdminKpiCard label="Tracked Tenants" value={(data?.tenants || []).length} icon={HardDrive} />
        <AdminKpiCard label="Tenants With Warnings" value={data?.warningCount || 0} tone={(data?.warningCount || 0) > 0 ? "warning" : "success"} />
      </div>

      <AdminTableShell>
        <table className="w-full text-left text-xs">
          <thead className="border-b border-border bg-surface-muted/70 text-[11px] font-semibold uppercase text-ink-muted">
            <tr><th className="px-3 py-3">Business</th><th className="px-3 py-3">Plan</th><th className="px-3 py-3">Branches</th><th className="px-3 py-3">Staff</th><th className="px-3 py-3">Customers</th><th className="px-3 py-3">Products</th><th className="px-3 py-3">Warnings</th></tr>
          </thead>
          <tbody className="divide-y divide-border">
            {(data?.tenants || []).map((t) => (
              <tr key={t.businessId}>
                <td className="px-3 py-2.5 font-semibold">{t.businessName}</td>
                <td className="px-3 py-2.5"><Badge tone="brand">{t.planCode}</Badge></td>
                <td className="px-3 py-2.5 font-mono">{t.branches} / {t.maxBranches ?? "∞"}</td>
                <td className="px-3 py-2.5 font-mono">{t.users} / {t.maxUsers ?? "∞"}</td>
                <td className="px-3 py-2.5 font-mono">{t.customers} / {t.maxCustomers ?? "∞"}</td>
                <td className="px-3 py-2.5 font-mono">{t.products} / {t.maxProducts ?? "∞"}</td>
                <td className="px-3 py-2.5">{t.warnings.length > 0 ? <Badge tone="amber">{t.warnings.join(", ")}</Badge> : <Badge tone="emerald">OK</Badge>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </AdminTableShell>
    </AdminPageFrame>
  );
}

export function AdminSettingsClient() {
  const flash = useFlash();
  const [settings, setSettings] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchJsonWithTimeout("/api/v1/admin/settings")
      .then(({ res, json }) => { if (!res.ok || !json?.success) throw new Error(json?.error?.message); setSettings(json.data.settings); })
      .catch((err) => setError(err.message || "Failed to load settings."));
  }, []);

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { res, json } = await fetchJsonWithTimeout("/api/v1/admin/settings", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(settings) });
      if (!res.ok || !json?.success) throw new Error(json?.error?.message);
      setSettings(json.data.settings);
      flash.success("Global platform settings saved.");
    } catch (err) { flash.error(err.message || "Save failed."); } finally { setSaving(false); }
  };

  if (error) return <ErrorState title="Settings Load Failed" message={error} />;
  if (!settings) return <AdminPageFrame><CardSkeleton count={2} /></AdminPageFrame>;

  return (
    <AdminPageFrame>
      <form onSubmit={save} className="max-w-2xl rounded-card border border-border bg-surface p-6 shadow-card space-y-4 text-xs">
        <div className="grid gap-3 sm:grid-cols-2">
          <div><label htmlFor="admin-platform-name" className="font-semibold text-ink-muted">Platform Name</label><input id="admin-platform-name" required value={settings.platformName} onChange={(e) => setSettings((s) => ({ ...s, platformName: e.target.value }))} className="mt-1 w-full rounded-control border border-border bg-porcelain px-3 py-2" /></div>
          <div><label htmlFor="admin-support-email" className="font-semibold text-ink-muted">Support Email</label><input id="admin-support-email" type="email" value={settings.supportEmail} onChange={(e) => setSettings((s) => ({ ...s, supportEmail: e.target.value }))} className="mt-1 w-full rounded-control border border-border bg-porcelain px-3 py-2" /></div>
        </div>
        <div><label htmlFor="admin-tagline" className="font-semibold text-ink-muted">Platform Tagline</label><input id="admin-tagline" value={settings.tagline} onChange={(e) => setSettings((s) => ({ ...s, tagline: e.target.value }))} className="mt-1 w-full rounded-control border border-border bg-porcelain px-3 py-2" /></div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div><label htmlFor="admin-trial-days" className="font-semibold text-ink-muted">Default Trial Days</label><input id="admin-trial-days" type="number" min="0" max="90" value={settings.defaultTrialDays} onChange={(e) => setSettings((s) => ({ ...s, defaultTrialDays: Number(e.target.value) }))} className="mt-1 w-full rounded-control border border-border bg-porcelain px-3 py-2" /></div>
          <div><label htmlFor="admin-brand-color" className="font-semibold text-ink-muted">Primary Brand Color</label><input id="admin-brand-color" type="text" value={settings.primaryBrandColor} onChange={(e) => setSettings((s) => ({ ...s, primaryBrandColor: e.target.value }))} className="mt-1 w-full rounded-control border border-border bg-porcelain px-3 py-2 font-mono" /></div>
        </div>
        <div className="space-y-2 rounded-control border border-border bg-porcelain p-3">
          <label className="flex items-center gap-2"><input type="checkbox" checked={settings.allowPublicRegistration} onChange={(e) => setSettings((s) => ({ ...s, allowPublicRegistration: e.target.checked }))} /> Allow Public Business Registration</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={settings.requireEmailVerification} onChange={(e) => setSettings((s) => ({ ...s, requireEmailVerification: e.target.checked }))} /> Require Email Verification for Paid Actions</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={settings.requireAdminApprovalForNewBusinesses} onChange={(e) => setSettings((s) => ({ ...s, requireAdminApprovalForNewBusinesses: e.target.checked }))} /> Require Manual Super Admin Approval for New Businesses</label>
        </div>
        <div><label htmlFor="admin-maintenance-notice" className="font-semibold text-ink-muted">Global Maintenance Notice (Optional)</label><textarea id="admin-maintenance-notice" rows={2} value={settings.maintenanceNotice} onChange={(e) => setSettings((s) => ({ ...s, maintenanceNotice: e.target.value }))} className="mt-1 w-full rounded-control border border-border bg-porcelain px-3 py-2" /></div>
        <button type="submit" disabled={saving} className="inline-flex items-center gap-1.5 rounded-control bg-primary px-5 py-2 font-semibold text-on-primary"><Save className="size-3.5" /> {saving ? "Saving..." : "Save Global Settings"}</button>
      </form>
    </AdminPageFrame>
  );
}

export function AdminTemplatesClient() {
  const flash = useFlash();
  const [templates, setTemplates] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { res, json } = await fetchJsonWithTimeout("/api/v1/admin/notification-templates");
      if (!res.ok || !json?.success) throw new Error(json?.error?.message);
      setTemplates(json.data.templates || []);
    } catch (err) { setError(err.message || "Failed to load templates."); } finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const save = async (e) => {
    e.preventDefault();
    if (!selected) return;
    setSaving(true);
    try {
      const { res, json } = await fetchJsonWithTimeout(`/api/v1/admin/notification-templates/${selected.id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subject: selected.subject, bodyHtml: selected.bodyHtml, bodyText: selected.bodyText, isActive: selected.isActive }),
      });
      if (!res.ok || !json?.success) throw new Error(json?.error?.message);
      setTemplates(json.data.templates || []);
      setSelected(null);
      flash.success("Template saved with version history.");
    } catch (err) { flash.error(err.message || "Save failed."); } finally { setSaving(false); }
  };

  if (loading && templates.length === 0) return <AdminPageFrame><TableSkeleton rows={6} columns={4} /></AdminPageFrame>;
  if (error) return <ErrorState title="Templates Load Failed" message={error} onRetry={load} />;

  return (
    <AdminPageFrame>
      <AdminTableShell>
        <table className="w-full text-left text-xs">
          <thead className="border-b border-border bg-surface-muted/70 text-[11px] font-semibold uppercase text-ink-muted">
            <tr><th className="px-3 py-3">Template</th><th className="px-3 py-3">Subject</th><th className="px-3 py-3">Version</th><th className="px-3 py-3">Status</th><th className="px-3 py-3 text-right">Edit</th></tr>
          </thead>
          <tbody className="divide-y divide-border">
            {templates.map((t) => (
              <tr key={t.id}>
                <td className="px-3 py-2.5 font-semibold"><div className="flex items-center gap-1.5"><Mail className="size-3.5 text-primary" />{t.name}</div><div className="font-mono text-[10px] text-ink-muted">{t.templateKey}</div></td>
                <td className="px-3 py-2.5 text-ink-muted max-w-xs truncate">{t.subject}</td>
                <td className="px-3 py-2.5"><Badge tone="neutral">v{t.version}</Badge></td>
                <td className="px-3 py-2.5"><Badge tone={t.isActive ? "success" : "neutral"}>{t.isActive ? "ACTIVE" : "PAUSED"}</Badge></td>
                <td className="px-3 py-2.5 text-right"><button type="button" onClick={() => setSelected({ ...t })} className="rounded-control border border-border px-2.5 py-1 font-semibold">Edit &amp; Preview</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </AdminTableShell>
      {selected ? (
        <ModalDialog label="Edit Notification Template" onDismiss={() => setSelected(null)} className="m-auto w-full max-w-2xl rounded-card border border-border bg-surface p-6 text-ink shadow-xl backdrop:bg-black/50">
          <h2 className="font-display text-base font-bold">{selected.name} (v{selected.version})</h2>
          <form onSubmit={save} className="mt-3 space-y-3 text-xs">
            <input required value={selected.subject} onChange={(e) => setSelected((s) => ({ ...s, subject: e.target.value }))} className="w-full rounded-control border border-border bg-porcelain px-3 py-2" />
            <div className="text-[11px] text-ink-muted">Variables: {(selected.variables || []).map((v) => `{{${v}}}`).join(", ")}</div>
            <textarea rows={5} value={selected.bodyText} onChange={(e) => setSelected((s) => ({ ...s, bodyText: e.target.value }))} className="w-full rounded-control border border-border bg-porcelain px-3 py-2 font-mono text-[11px]" />
            <textarea rows={5} value={selected.bodyHtml} onChange={(e) => setSelected((s) => ({ ...s, bodyHtml: e.target.value }))} className="w-full rounded-control border border-border bg-porcelain px-3 py-2 font-mono text-[11px]" />
            {selected.history?.length > 0 ? <div className="text-[11px] text-ink-muted">Previous versions saved: {selected.history.map((h) => `v${h.version} (${formatDateTimeShort(h.createdAt)})`).slice(0, 3).join(", ")}</div> : null}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setSelected(null)} className="rounded-control border border-border px-4 py-2 font-semibold">Cancel</button>
              <button type="submit" disabled={saving} className="rounded-control bg-primary px-4 py-2 font-semibold text-on-primary">{saving ? "Saving..." : "Save New Version"}</button>
            </div>
          </form>
        </ModalDialog>
      ) : null}
    </AdminPageFrame>
  );
}

export function AdminLocalizationClient() {
  const flash = useFlash();
  const [data, setData] = useState(null);
  const [settings, setSettings] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchJsonWithTimeout("/api/v1/admin/localization").then(({ json }) => {
      if (json?.success) { setData(json.data); setSettings(json.data.settings); }
    });
  }, []);

  const toggleLang = (code) => {
    setSettings((s) => {
      const has = s.enabledLanguages.includes(code);
      const next = has ? s.enabledLanguages.filter((c) => c !== code) : [...s.enabledLanguages, code];
      return { ...s, enabledLanguages: next.length ? next : s.enabledLanguages };
    });
  };

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { res, json } = await fetchJsonWithTimeout("/api/v1/admin/localization", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(settings) });
      if (!res.ok || !json?.success) throw new Error(json?.error?.message);
      setData(json.data); setSettings(json.data.settings);
      flash.success("Localization defaults saved.");
    } catch (err) { flash.error(err.message || "Save failed."); } finally { setSaving(false); }
  };

  if (!settings) return <AdminPageFrame><CardSkeleton count={2} /></AdminPageFrame>;

  return (
    <AdminPageFrame>
      <div className="rounded-card border border-brand-200 bg-brand-50/70 px-4 py-3 text-xs flex items-center gap-2"><Globe className="size-4 text-primary" /><span>{data?.note}</span></div>
      <form onSubmit={save} className="max-w-2xl rounded-card border border-border bg-surface p-6 shadow-card space-y-4 text-xs">
        <div className="grid gap-3 sm:grid-cols-3">
          <div><label className="font-semibold text-ink-muted">Default Language</label><select value={settings.defaultLanguage} onChange={(e) => setSettings((s) => ({ ...s, defaultLanguage: e.target.value }))} className="mt-1 w-full rounded-control border border-border bg-porcelain px-3 py-2">{(data?.supportedLanguages || []).map((l) => <option key={l.code} value={l.code}>{l.name} ({l.nativeName})</option>)}</select></div>
          <div><label className="font-semibold text-ink-muted">Default Currency</label><select value={settings.defaultCurrency} onChange={(e) => setSettings((s) => ({ ...s, defaultCurrency: e.target.value }))} className="mt-1 w-full rounded-control border border-border bg-porcelain px-3 py-2">{(data?.supportedCurrencies || []).map((c) => <option key={c} value={c}>{c}</option>)}</select></div>
          <div><label className="font-semibold text-ink-muted">Date Format</label><select value={settings.dateFormat} onChange={(e) => setSettings((s) => ({ ...s, dateFormat: e.target.value }))} className="mt-1 w-full rounded-control border border-border bg-porcelain px-3 py-2"><option value="DD MMM YYYY">DD MMM YYYY</option><option value="DD/MM/YYYY">DD/MM/YYYY</option><option value="YYYY-MM-DD">YYYY-MM-DD</option></select></div>
        </div>
        <div>
          <label className="font-semibold text-ink-muted">Enabled Languages</label>
          <div className="mt-2 grid gap-2 sm:grid-cols-3">
            {(data?.supportedLanguages || []).map((l) => (
              <label key={l.code} className="flex items-center gap-2 rounded-control border border-border bg-porcelain px-3 py-2">
                <input type="checkbox" checked={settings.enabledLanguages.includes(l.code)} onChange={() => toggleLang(l.code)} />
                <span>{l.name} ({l.nativeName})</span>
              </label>
            ))}
          </div>
        </div>
        <button type="submit" disabled={saving} className="inline-flex items-center gap-1.5 rounded-control bg-primary px-5 py-2 font-semibold text-on-primary"><Save className="size-3.5" /> {saving ? "Saving..." : "Save Localization"}</button>
      </form>
    </AdminPageFrame>
  );
}
