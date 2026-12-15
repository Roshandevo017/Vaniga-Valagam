"use client";

import { useTranslation } from "@/components/providers/LanguageProvider";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import {
  emptySupplierForm,
  SupplierFormFields,
  supplierToForm,
} from "./SupplierFormFields";
import { useSyncedFlash } from "@/components/providers/FlashNotificationProvider";

export function SupplierDetailClient({ supplierId }) {
  const { formatDecimal, t: ui } = useTranslation();
  const [supplier, setSupplier] = useState(null);
  const [purchaseHistory, setPurchaseHistory] = useState([]);
  const [branches, setBranches] = useState([]);
  const [permissions, setPermissions] = useState({ canWrite: false, isBusinessWide: true });
  const [form, setForm] = useState(emptySupplierForm());

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  useSyncedFlash(error, feedback);

  const loadSupplier = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [detailRes, listRes] = await Promise.all([
        fetch(`/api/v1/suppliers/${supplierId}`, { cache: "no-store" }),
        fetch("/api/v1/suppliers?pageSize=1", { cache: "no-store" }),
      ]);
      const detailJson = await detailRes.json();
      if (!detailRes.ok || !detailJson.success) {
        setError(detailJson?.error?.message || "Unable to load supplier profile.");
        setSupplier(null);
        return;
      }
      setSupplier(detailJson.data.supplier);
      setForm(supplierToForm(detailJson.data.supplier));
      setPurchaseHistory(detailJson.data.purchaseHistory || []);
      if (detailJson.data.permissions) setPermissions(detailJson.data.permissions);

      if (listRes.ok) {
        const listJson = await listRes.json();
        if (listJson?.data?.branches) setBranches(listJson.data.branches);
      }
    } catch {
      setError("Network error while loading supplier profile.");
    } finally {
      setLoading(false);
    }
  }, [supplierId]);

  useEffect(() => {
    loadSupplier();
  }, [loadSupplier]);

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    setError("");
    setFeedback("");

    try {
      const res = await fetch(`/api/v1/suppliers/${supplierId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          branchId: form.branchId || null,
          email: form.email || null,
          contactPerson: form.contactPerson || null,
          taxIdentifier: form.taxIdentifier || null,
          notes: form.notes || null,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json?.error?.message || "Unable to update supplier.");
        return;
      }
      setSupplier(json.data.supplier);
      setForm(supplierToForm(json.data.supplier));
      setFeedback("Supplier profile updated successfully.");
    } catch {
      setError("Network error while saving supplier.");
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

  if (!supplier) {
    return (
      <div className="rounded-2xl border border-border bg-surface p-8 text-center">
        <h2 className="text-base font-bold text-ink">Supplier Unavailable</h2>
        <p className="mt-1 text-sm text-danger-700">{error || "Supplier not found."}</p>
        <Link
          href="/dashboard/suppliers"
          className="mt-4 inline-block rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white"
        >
          Back to Suppliers
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-[var(--radius-xl)] border border-border bg-surface p-5 shadow-[var(--shadow-card)] sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={supplier.isActive ? "success" : "neutral"}>
              {supplier.isActive ? ui("statuses.ACTIVE") : ui("statuses.INACTIVE")}
            </Badge>
            {supplier.taxIdentifier ? (
              <span className="rounded-md bg-surface-muted px-2 py-0.5 font-mono text-xs font-semibold text-ink">
                {ui("operations.tax")}: {supplier.taxIdentifier}
              </span>
            ) : null}
          </div>
          <h2 className="mt-2 text-xl font-bold text-ink">{supplier.companyName}</h2>
          <p className="mt-1 font-mono text-xs text-ink-subtle">
            ID: {supplier.id} · {ui("landing.public.phone")}: {supplier.phone}
          </p>
        </div>

        <Link
          href="/dashboard/suppliers"
          className="inline-flex items-center justify-center rounded-xl border border-border px-4 py-2 text-sm font-semibold text-ink hover:bg-surface-muted"
        >
          &larr; All Suppliers
        </Link>
      </div>

      {/* Purchase & Outstanding Summary */}
      <div className="vv-metrics">
        <div className="rounded-[var(--radius-xl)] border border-border bg-surface p-4 shadow-[var(--shadow-card)]">
          <p className="text-xs font-semibold text-ink-muted">Outstanding Amount</p>
          <p className="mt-1 text-2xl font-bold text-ink">
            {formatDecimal(Number(supplier.outstandingAmount ?? 0))}
          </p>
        </div>
        <div className="rounded-[var(--radius-xl)] border border-border bg-surface p-4 shadow-[var(--shadow-card)]">
          <p className="text-xs font-semibold text-ink-muted">Total Purchases</p>
          <p className="mt-1 text-2xl font-bold text-ink">
            {supplier.totalPurchases ?? 0}
          </p>
        </div>
        <div className="rounded-[var(--radius-xl)] border border-border bg-surface p-4 shadow-[var(--shadow-card)]">
          <p className="text-xs font-semibold text-ink-muted">Total Purchased Value</p>
          <p className="mt-1 text-2xl font-bold text-ink">
            {formatDecimal(Number(supplier.totalPurchasedAmount ?? 0))}
          </p>
        </div>
      </div>

      <form
        onSubmit={handleSave}
        className="space-y-6 rounded-[var(--radius-xl)] border border-border bg-surface p-5 shadow-[var(--shadow-card)] sm:p-6"
      >
        <div>
          <h3 className="text-base font-bold text-ink">Supplier Details &amp; Notes</h3>
          <p className="text-xs text-ink-muted">
            Update vendor contact info, address, tax identification, and procurement notes.
          </p>
        </div>

        <SupplierFormFields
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
                setForm(supplierToForm(supplier));
                setError("");
                setFeedback("");
              }}
              disabled={saving}
              className="rounded-xl border border-border px-4 py-2 text-sm font-semibold text-ink-muted"
            >
              {ui("operations.reset")}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-brand-600 px-5 py-2 text-sm font-semibold text-white shadow-xs hover:bg-brand-700 disabled:opacity-60"
            >
              {saving ? ui("common.saving") : ui("operations.saveChanges")}
            </button>
          </div>
        ) : null}
      </form>

      {/* Purchase History */}
      <div className="rounded-[var(--radius-xl)] border border-border bg-surface p-5 shadow-[var(--shadow-card)]">
        <h3 className="text-sm font-bold text-ink">{ui("operations.purchaseHistory")}</h3>
        {purchaseHistory.length === 0 ? (
          <p className="mt-2 text-xs text-ink-muted">
            No purchase orders recorded yet. Supplier purchase bills and payments will appear here automatically.
          </p>
        ) : (
          <ul className="mt-3 space-y-2 text-xs text-ink">
            {purchaseHistory.map((p) => (
              <li key={p.id} className="rounded-lg border border-border p-2.5">
                {p.summary}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
