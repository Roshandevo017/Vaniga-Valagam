"use client";

import { useTranslation } from "@/components/providers/LanguageProvider";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { CustomerFormFields, customerToForm, emptyCustomerForm } from "./CustomerFormFields";
import { useSyncedFlash } from "@/components/providers/FlashNotificationProvider";

export function CustomerDetailClient({ customerId }) {
  const { currentLanguage: uiLanguage, formatDecimal, t: ui } = useTranslation();
  const [customer, setCustomer] = useState(null);
  const [purchaseHistory, setPurchaseHistory] = useState([]);
  const [onlineOnly, setOnlineOnly] = useState(false);
  const [communicationPreferences, setCommunicationPreferences] = useState({ email: false, sms: false, orderUpdates: true });
  const [activityHistory, setActivityHistory] = useState([]);
  const [branches, setBranches] = useState([]);
  const [permissions, setPermissions] = useState({ canWrite: false, isBusinessWide: true });
  const [form, setForm] = useState(emptyCustomerForm());

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  useSyncedFlash(error, feedback);

  const loadCustomer = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [detailRes, listRes] = await Promise.all([
        fetch(`/api/v1/customers/${customerId}`, { cache: "no-store" }),
        fetch("/api/v1/customers?pageSize=1", { cache: "no-store" }),
      ]);
      const detailJson = await detailRes.json();
      if (!detailRes.ok || !detailJson.success) {
        setError(detailJson?.error?.message || "Unable to load customer profile.");
        setCustomer(null);
        return;
      }
      setCustomer(detailJson.data.customer);
      try { setCommunicationPreferences(JSON.parse(detailJson.data.customer.communicationPreferencesJson || '{"email":false,"sms":false,"orderUpdates":true}')); } catch { /* Keep privacy-preserving defaults. */ }
      setForm(customerToForm(detailJson.data.customer));
      setPurchaseHistory(detailJson.data.purchaseHistory || []);
      setActivityHistory(detailJson.data.activityHistory || []);
      if (detailJson.data.permissions) setPermissions(detailJson.data.permissions);

      if (listRes.ok) {
        const listJson = await listRes.json();
        if (listJson?.data?.branches) setBranches(listJson.data.branches);
      }
    } catch {
      setError("Network error while loading customer profile.");
    } finally {
      setLoading(false);
    }
  }, [customerId]);

  useEffect(() => {
    loadCustomer();
  }, [loadCustomer]);

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    setError("");
    setFeedback("");

    try {
      const res = await fetch(`/api/v1/customers/${customerId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          branchId: form.branchId || null,
          email: form.email || null,
          notes: form.notes || null,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json?.error?.message || "Unable to update customer.");
        return;
      }
      setCustomer(json.data.customer);
      setForm(customerToForm(json.data.customer));
      setFeedback("Customer profile updated successfully.");
    } catch {
      setError("Network error while saving customer.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-28 animate-pulse rounded-2xl border border-border bg-surface" />
        <div className="h-80 animate-pulse rounded-2xl border border-border bg-surface" />
      </div>
    );
  }

  if (!customer) {
    return (
      <div className="rounded-2xl border border-border bg-surface p-8 text-center">
        <h2 className="text-base font-bold text-ink">Customer Unavailable</h2>
        <p className="mt-1 text-sm text-danger-700">{error || "Customer not found."}</p>
        <Link
          href="/dashboard/customers"
          className="mt-4 inline-block rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white"
        >
          Back to Customer CRM
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-[var(--radius-xl)] border border-border bg-surface p-5 shadow-[var(--shadow-card)] sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="brand">{customer.segment}</Badge>
            <Badge tone="aqua">
              {customer.loyaltyTier} · {customer.loyaltyPoints} {ui("operations.loyaltyPoints")}
            </Badge>
            <Badge tone={customer.isActive ? "success" : "neutral"}>
              {customer.isActive ? ui("statuses.ACTIVE") : ui("statuses.INACTIVE")}
            </Badge>
          </div>
          <h2 className="mt-2 text-xl font-bold text-ink">{customer.fullName}</h2>
          <p className="mt-1 font-mono text-xs text-ink-subtle">
            ID: {customer.id} · {ui("landing.public.phone")}: {customer.phone}
          </p>
        </div>

        <Link
          href="/dashboard/customers"
          className="inline-flex items-center justify-center rounded-xl border border-border px-4 py-2 text-sm font-semibold text-ink hover:bg-surface-muted"
        >
          ← {ui("operations.allCustomers")}
        </Link>
      </div>

      {/* Purchase & Loyalty Summary */}
      <div className="vv-metrics">
        <div className="rounded-[var(--radius-xl)] border border-border bg-surface p-4 shadow-[var(--shadow-card)]">
          <p className="text-xs font-semibold text-ink-muted">{ui("operations.totalOrders")}</p>
          <p className="mt-1 text-2xl font-bold text-ink">{customer.totalOrders ?? 0}</p>
        </div>
        <div className="rounded-[var(--radius-xl)] border border-border bg-surface p-4 shadow-[var(--shadow-card)]">
          <p className="text-xs font-semibold text-ink-muted">{ui("operations.totalSpent")}</p>
          <p className="mt-1 text-2xl font-bold text-ink">
            {formatDecimal(Number(customer.totalSpent ?? 0))}
          </p>
        </div>
        <div className="rounded-[var(--radius-xl)] border border-border bg-surface p-4 shadow-[var(--shadow-card)]">
          <p className="text-xs font-semibold text-ink-muted">{ui("operations.lastPurchase")}</p>
          <p className="mt-1 text-sm font-semibold text-ink">
            {customer.lastPurchaseAt
              ? new Date(customer.lastPurchaseAt).toLocaleString()
              : "No purchases yet"}
          </p>
        </div>
      </div>

      {/* Editable Profile & Notes */}
      <form
        onSubmit={handleSave}
        className="space-y-6 rounded-[var(--radius-xl)] border border-border bg-surface p-5 shadow-[var(--shadow-card)] sm:p-6"
      >
        <div>
          <h3 className="text-base font-bold text-ink">Customer Details, Segmentation &amp; Notes</h3>
          <p className="text-xs text-ink-muted">
            Update contact details, segment, loyalty points, and CRM notes.
          </p>
        </div>

        <CustomerFormFields
          form={form}
          onChange={setForm}
          branches={branches}
          isBusinessWide={permissions.isBusinessWide}
          disabled={!permissions.canWrite || saving}
        />

        {permissions.canWrite ? (
          <div className="flex items-center justify-end gap-3 border-t border-border pt-4">
            <button
              type="button"
              onClick={() => {
                setForm(customerToForm(customer));
                setError("");
                setFeedback("");
              }}
              disabled={saving}
              className="rounded-xl border border-border px-4 py-2 text-sm font-semibold text-ink-muted hover:bg-surface-muted"
            >
              {ui("operations.reset")}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-brand-600 px-5 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-brand-700 disabled:opacity-60"
            >
              {saving ? ui("common.saving") : ui("operations.saveChanges")}
            </button>
          </div>
        ) : null}
      </form>

      {/* Purchase & Activity History */}
      <form
        className="space-y-4 rounded-[var(--radius-xl)] border border-border bg-surface p-5 text-ink shadow-[var(--shadow-card)]"
        onSubmit={async e => { e.preventDefault(); setSaving(true); try { const res = await fetch(`/api/v1/customers/${customerId}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ communicationPreferences }) }); const json = await res.json(); if (!res.ok) throw new Error(json.error?.message || "Unable to save preferences."); setFeedback("Communication preferences saved."); } catch (err) { setError(err.message); } finally { setSaving(false); } }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
          <div>
            <h3 className="text-sm font-bold text-ink">Online Communication Preferences</h3>
            <p className="text-xs text-ink-muted">Customer opt-in settings for transactional updates and promotions.</p>
          </div>
          {permissions.canWrite && (
            <button
              disabled={saving}
              className="rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-brand-700 disabled:opacity-60"
            >
              Save preferences
            </button>
          )}
        </div>
        <div className="flex flex-wrap gap-5 text-xs font-medium text-ink">
          {Object.entries(communicationPreferences).map(([key, value]) => (
            <label className="flex cursor-pointer items-center gap-2" key={key}>
              <input
                type="checkbox"
                className="h-4 w-4 accent-brand-600"
                disabled={!permissions.canWrite || saving}
                checked={value}
                onChange={e => setCommunicationPreferences({ ...communicationPreferences, [key]: e.target.checked })}
              />
              <span>{key === "orderUpdates" ? "Order updates" : key === "email" ? "Marketing email" : "Marketing SMS"}</span>
            </label>
          ))}
        </div>
      </form>
      <div className="grid gap-5 xl:grid-cols-2">
        <div className="rounded-[var(--radius-xl)] border border-border bg-surface p-5 shadow-[var(--shadow-card)]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-ink">{ui("operations.purchaseHistory")}</h3>
            <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-ink-muted">
              <input type="checkbox" className="h-4 w-4 accent-brand-600" checked={onlineOnly} onChange={e => setOnlineOnly(e.target.checked)} />
              <span>Online orders only</span>
            </label>
          </div>
          <p className="mt-2 text-xs font-medium text-ink-muted tabular-nums">
            Online purchase value:{" "}
            <strong className="text-ink">
              {formatDecimal(purchaseHistory.filter(p => p.transactionType === "ONLINE_SHOP" && p.status !== "CANCELLED" && p.fulfillmentStatus !== "CANCELLED").reduce((sum, p) => sum + Math.max(0, Number(p.totalAmount) - Number(p.refundedAmount || 0)), 0))}
            </strong>
          </p>
          {purchaseHistory.length === 0 ? (
            <p className="mt-2 text-xs text-ink-muted">
              No sales transactions recorded yet. POS &amp; invoice orders will appear here automatically.
            </p>
          ) : (
            <ul className="mt-3 space-y-2 text-xs text-ink">
              {purchaseHistory.filter(p => !onlineOnly || p.transactionType === "ONLINE_SHOP").map((p) => (
                <li key={p.id} className="rounded-lg border border-border p-2.5">
                  {p.summary}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-[var(--radius-xl)] border border-border bg-surface p-5 shadow-[var(--shadow-card)]">
          <h3 className="text-sm font-bold text-ink">{ui("operations.customerActivity")}</h3>
          <ul className="mt-3 space-y-2 text-xs text-ink-muted">
            {activityHistory.map((act) => (
              <li key={act.id} className="rounded-lg border border-border p-2.5">
                <span className="font-semibold text-ink">{act.title}</span> &middot;{" "}
                {act.timestamp ? new Date(act.timestamp).toLocaleString(uiLanguage.locale) : "—"}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
