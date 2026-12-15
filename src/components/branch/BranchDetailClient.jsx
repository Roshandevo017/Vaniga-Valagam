"use client";

import { useTranslation } from "@/components/providers/LanguageProvider";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { BranchFormFields, branchToForm, emptyBranchForm } from "./BranchFormFields";
import { useSyncedFlash } from "@/components/providers/FlashNotificationProvider";

export function BranchDetailClient({ branchId }) {
  const { currentLanguage: uiLanguage, t: ui } = useTranslation();
  const [branch, setBranch] = useState(null);
  const [permissions, setPermissions] = useState({
    canEdit: false,
    canToggleStatus: false,
  });
  const [form, setForm] = useState(emptyBranchForm());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  useSyncedFlash(error, feedback);

  const loadBranch = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/v1/branches/${branchId}`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json?.error?.message || "Unable to load branch details.");
        setBranch(null);
        return;
      }
      setBranch(json.data.branch);
      setForm(branchToForm(json.data.branch));
      if (json.data.permissions) {
        setPermissions(json.data.permissions);
      }
    } catch {
      setError("Network error while loading branch details.");
    } finally {
      setLoading(false);
    }
  }, [branchId]);

  useEffect(() => {
    loadBranch();
  }, [loadBranch]);

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    setError("");
    setFeedback("");

    try {
      const payload = { ...form };
      if (!permissions.canToggleStatus) {
        delete payload.isActive;
      }

      const res = await fetch(`/api/v1/branches/${branchId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json?.error?.message || "Unable to save branch changes.");
        return;
      }
      setBranch(json.data.branch);
      setForm(branchToForm(json.data.branch));
      setFeedback("Branch details updated successfully.");
    } catch {
      setError("Network error while saving branch changes.");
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

  if (!branch) {
    return (
      <div className="rounded-2xl border border-border bg-surface p-8 text-center">
        <h2 className="text-base font-bold text-ink">Branch Unavailable</h2>
        <p className="mt-1 text-sm text-danger-700">{error || "Branch not found."}</p>
        <Link
          href="/dashboard/branch"
          className="mt-4 inline-block rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white"
        >
          Back to Branch List
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-2xl border border-border bg-surface p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md bg-surface-muted px-2 py-0.5 font-mono text-xs font-semibold text-ink">
              {branch.code}
            </span>
            <Badge tone={branch.isActive ? "success" : "neutral"}>
              {branch.isActive ? ui("statuses.ACTIVE") : ui("statuses.INACTIVE")}
            </Badge>
          </div>
          <h2 className="mt-2 text-xl font-bold text-ink">{branch.name}</h2>
          <p className="mt-1 font-mono text-xs text-ink-subtle">
            Branch ID: {branch.id} · {ui("tables.createdAt")}:{" "}
            {branch.createdAt ? new Date(branch.createdAt).toLocaleString(uiLanguage.locale) : "—"}
          </p>
        </div>

        <Link
          href="/dashboard/branch"
          className="inline-flex items-center justify-center rounded-xl border border-border px-4 py-2 text-sm font-semibold text-ink hover:bg-surface-muted"
        >
          ← {ui("navigation.workspace.allBranches")}
        </Link>
      </div>

      <form
        onSubmit={handleSave}
        className="space-y-6 rounded-2xl border border-border bg-surface p-6 shadow-xs"
      >
        <div>
          <h3 className="text-base font-bold text-ink">Branch Profile &amp; Operating Details</h3>
          <p className="text-xs text-ink-muted">
            Manage contact details, address, timezone, and operating hours for this branch.
          </p>
        </div>

        <BranchFormFields
          form={form}
          onChange={setForm}
          disabled={!permissions.canEdit || saving}
          canToggleStatus={permissions.canToggleStatus}
        />

        {permissions.canEdit ? (
          <div className="flex items-center justify-end gap-3 border-t border-border pt-4">
            <button
              type="button"
              onClick={() => {
                setForm(branchToForm(branch));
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
    </div>
  );
}
