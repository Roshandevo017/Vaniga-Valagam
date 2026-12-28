"use client";

import { useTranslation } from "@/components/providers/LanguageProvider";
import { ModalDialog } from "@/components/ui/ModalDialog";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatPlanName } from "@/lib/subscription/formatPlanName";
import { BusinessSlideOverDrawer } from "./BusinessSlideOverDrawer";
import { ManagePlanTrialModal } from "./ManagePlanTrialModal";
import { useFlash } from "@/components/providers/FlashNotificationProvider";
import { useAuth } from "@/components/providers/AuthProvider";
import { Skeleton } from "@/components/ui/LoadingState";
import { ImageUploadField } from "@/components/ui/ImageUploadField";
import { fetchJsonWithTimeout, isAbortError, useLatestRequest } from "@/lib/utils/asyncRequest";

function formatUsageText(count, limit, unit) {
  const countStr = Number(count || 0).toLocaleString();
  const limitStr = limit === null || limit === undefined ? "Unlimited" : Number(limit).toLocaleString();
  return `${countStr} / ${limitStr} ${unit}`;
}

function getUsageTone(count, limit) {
  if (limit === null || limit === undefined || limit <= 0) return "text-ink-muted";
  const ratio = Number(count || 0) / Number(limit);
  if (ratio >= 1) return "font-bold text-danger";
  if (ratio >= 0.8) return "font-semibold text-warning";
  return "text-ink-muted";
}

function downloadCsv(filename, headers, rows) {
  const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const csv = [headers.map(esc).join(","), ...rows.map((r) => r.map(esc).join(","))].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function AdminBusinessesClient() {
  const { currentLanguage: uiLanguage, t: ui, translateStatus: localStatus } = useTranslation();
  const router = useRouter();
  const flash = useFlash();
  const [businesses, setBusinesses] = useState([]);
  const { refreshSession } = useAuth();
  const [allMatching, setAllMatching] = useState([]);
  const [availablePlans, setAvailablePlans] = useState([]);
  const [cities, setCities] = useState([]);
  const [drawerBusinessId, setDrawerBusinessId] = useState(null);
  const [planTrialBiz, setPlanTrialBiz] = useState(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 15;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [planFilter, setPlanFilter] = useState("ALL");
  const [cityFilter, setCityFilter] = useState("ALL");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  // Create / Edit Modal
  const [formModal, setFormModal] = useState(null); // { mode: "CREATE" | "EDIT", businessId? }
  const [formState, setFormState] = useState({
    name: "",
    ownerName: "",
    phone: "",
    email: "",
    addressLine1: "",
    city: "",
    state: "",
    postalCode: "",
    taxIdentifier: "",
    logoUrl: "",
    planCode: "BASIC",
  });
  const [saving, setSaving] = useState(false);

  // Confirm Modal (Suspend / Block / Archive / Activate / Impersonate)
  const [confirmModal, setConfirmModal] = useState(null);
  const [confirmReason, setConfirmReason] = useState("");
  const { beginRequest, isCurrent } = useLatestRequest();

  const loadBusinesses = useCallback(async () => {
    const { requestId, signal } = beginRequest();
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({
        page: String(page),
        pageSize: String(pageSize),
      });
      if (search.trim()) params.set("q", search.trim());
      if (statusFilter !== "ALL") params.set("status", statusFilter);
      if (planFilter !== "ALL") params.set("planCode", planFilter);
      if (cityFilter !== "ALL") params.set("city", cityFilter);
      if (fromDate) params.set("fromDate", fromDate);
      if (toDate) params.set("toDate", toDate);

      const { res, json } = await fetchJsonWithTimeout(
        `/api/v1/admin/businesses?${params.toString()}`,
        { signal }
      );
      if (!isCurrent(requestId)) return;
      if (!res.ok || !json?.success) {
        throw new Error(json?.error?.message || "Failed to load businesses.");
      }
      setBusinesses(json.data.businesses || []);
      setAllMatching(json.data.allMatching || []);
      setAvailablePlans(json.data.availablePlans || []);
      setTotal(json.data.total || 0);
      setCities(json.data.cities || []);
    } catch (err) {
      if (isAbortError(err) || !isCurrent(requestId)) return;
      setError(err.message || "Failed to load businesses.");
    } finally {
      if (isCurrent(requestId)) {
        setLoading(false);
      }
    }
  }, [page, search, statusFilter, planFilter, cityFilter, fromDate, toDate, beginRequest, isCurrent]);

  useEffect(() => {
    loadBusinesses();
  }, [loadBusinesses]);

  function openCreate() {
    setFormModal({ mode: "CREATE" });
    setFormState({
      name: "",
      ownerName: "",
      phone: "",
      email: "",
      addressLine1: "",
      city: "",
      state: "",
      postalCode: "",
      taxIdentifier: "",
      logoUrl: "",
      planCode: "BASIC",
    });
    setError("");
    setFeedback("");
  }

  function openEdit(b) {
    setFormModal({ mode: "EDIT", businessId: b.id });
    setFormState({
      name: b.name || "",
      ownerName: b.ownerName || "",
      phone: b.phone || "",
      email: b.email || "",
      addressLine1: b.addressLine1 || "",
      city: b.city || "",
      state: b.state || "",
      postalCode: b.postalCode || "",
      taxIdentifier: b.taxIdentifier || "",
      logoUrl: b.logoUrl || "",
      planCode: b.currentPlan || "BASIC",
    });
    setError("");
    setFeedback("");
  }

  async function handleSaveForm(e) {
    e.preventDefault();
    setSaving(true);
    setError("");
    setFeedback("");
    try {
      const isCreate = formModal.mode === "CREATE";
      const url = isCreate
        ? "/api/v1/admin/businesses"
        : `/api/v1/admin/businesses/${formModal.businessId}`;
      const method = isCreate ? "POST" : "PATCH";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formState),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || "Failed to save business.");
      }
      setFormModal(null);
      const okMsg = isCreate ? "Business created successfully." : "Business updated successfully.";
      setFeedback(okMsg);
      flash.success(okMsg, { title: isCreate ? "Business Created" : "Business Updated" });
      await loadBusinesses();
    } catch (err) {
      const errMsg = err.message || "Failed to save business.";
      setError(errMsg);
      flash.error(errMsg, { title: "Save Failed" });
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmAction() {
    if (!confirmModal) return;
    setSaving(true);
    setError("");
    setFeedback("");
    try {
      const { type, biz } = confirmModal;
      if (type === "IMPERSONATE") {
        const res = await fetch(`/api/v1/admin/businesses/${biz.id}/impersonate`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reason: confirmReason || null }),
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          throw new Error(json?.error?.message || "Unable to login as business.");
        }
        await refreshSession();
        router.push("/dashboard");
        router.refresh();
        return;
      }

      if (type === "ARCHIVE") {
        const res = await fetch(`/api/v1/admin/businesses/${biz.id}`, {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reason: confirmReason || "Archived by Super Admin" }),
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          throw new Error(json?.error?.message || "Unable to archive business.");
        }
        const okMsg = `Business "${biz.name}" archived.`;
        setFeedback(okMsg);
        flash.success(okMsg, { title: "Business Archived" });
      } else {
        const res = await fetch(`/api/v1/admin/businesses/${biz.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: type, reason: confirmReason }),
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          throw new Error(json?.error?.message || "Unable to update status.");
        }
        const okMsg = `Business "${biz.name}" set to ${type}.`;
        setFeedback(okMsg);
        flash.success(okMsg, { title: "Status Updated" });
      }

      setConfirmModal(null);
      setConfirmReason("");
      await loadBusinesses();
    } catch (err) {
      const errMsg = err.message || "Action failed.";
      setError(errMsg);
      flash.error(errMsg, { title: "Action Failed" });
    } finally {
      setSaving(false);
    }
  }

  function handleExportCsv() {
    downloadCsv(
      "businesses.csv",
      ["Business Name", "Owner", "Email", "Phone", "City", "Plan", "Usage", "Expiry", "Status", "Registered"],
      allMatching.map((b) => [
        b.name,
        b.ownerName,
        b.email,
        b.phone || "",
        b.city || "",
        formatPlanName(b.currentPlan),
        `${formatUsageText(b.branchCount, b.branchLimit, "Branches")} • ${formatUsageText(b.customerCount, b.customerLimit, "Customers")}`,
        b.subscriptionStatus === "TRIAL" && b.trialEndsAt ? new Date(b.trialEndsAt).toLocaleDateString() : b.subscriptionExpiry ? new Date(b.subscriptionExpiry).toLocaleDateString() : "",
        b.status,
        new Date(b.createdAt).toLocaleDateString(),
      ])
    );
  }

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <input aria-label="Search business, owner, email, phone..."
            type="text"
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            placeholder="Search business, owner, email, phone..."
            className="w-64 rounded-xl border border-border bg-surface px-3 py-2 text-xs"
          />
          <select aria-label={ui("operations.allStatuses")}
            value={statusFilter}
            onChange={(e) => {
              setPage(1);
              setStatusFilter(e.target.value);
            }}
            className="rounded-xl border border-border bg-surface px-3 py-2 text-xs"
          >
            <option value="ALL">{ui("operations.allStatuses")}</option>
            <option value="ACTIVE">{ui("statuses.ACTIVE")}</option>
            <option value="TRIAL">{ui("statuses.TRIAL")}</option>
            <option value="SUSPENDED">{ui("statuses.SUSPENDED")}</option>
            <option value="BLOCKED">{ui("statuses.BLOCKED")}</option>
            <option value="ARCHIVED">{ui("statuses.ARCHIVED")}</option>
          </select>
          <select aria-label="Subscription plan"
            value={planFilter}
            onChange={(e) => {
              setPage(1);
              setPlanFilter(e.target.value);
            }}
            className="rounded-xl border border-border bg-surface px-3 py-2 text-xs"
          >
            <option value="ALL">{ui("operations.allPlans")}</option>
            <option value="FREE">{ui("landing.registration.free")}</option>
            <option value="BASIC">{ui("landing.registration.basic")}</option>
            <option value="PREMIUM">{ui("landing.registration.premium")}</option>
          </select>
          <select aria-label="City"
            value={cityFilter}
            onChange={(e) => {
              setPage(1);
              setCityFilter(e.target.value);
            }}
            className="rounded-xl border border-border bg-surface px-3 py-2 text-xs"
          >
            <option value="ALL">All Cities</option>
            {cities.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <input aria-label="Start date"
            type="date"
            value={fromDate}
            onChange={(e) => {
              setPage(1);
              setFromDate(e.target.value);
            }}
            className="rounded-xl border border-border bg-surface px-2.5 py-2 text-xs"
          />
          <input aria-label="End date"
            type="date"
            value={toDate}
            onChange={(e) => {
              setPage(1);
              setToDate(e.target.value);
            }}
            className="rounded-xl border border-border bg-surface px-2.5 py-2 text-xs"
          />
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="rounded-xl border border-border bg-surface px-3 py-2 text-xs font-semibold text-ink hover:bg-surface-subtle"
          >
            {ui("common.exportCsv")}
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700"
          >
            + {ui("operations.createBusiness")}
          </button>
        </div>
      </div>

      <div tabIndex={0} className="overflow-x-auto rounded-[var(--radius-xl)] border border-border bg-surface shadow-[var(--shadow-card)]">
        <table className="min-w-full divide-y divide-border text-left text-xs">
          <thead className="bg-surface-subtle font-semibold uppercase text-ink-subtle">
            <tr>
              <th scope="col" className="px-4 py-3">Business &amp; Owner</th>
              <th scope="col" className="px-4 py-3">Contact &amp; City</th>
              <th scope="col" className="px-4 py-3">Plan &amp; Expiry</th>
              <th scope="col" className="px-4 py-3">{ui("superAdmin.usage")}</th>
              <th scope="col" className="px-4 py-3">{ui("operations.status")}</th>
              <th scope="col" className="px-4 py-3">{ui("operations.registered")}</th>
              <th scope="col" className="px-4 py-3 text-right">{ui("common.actions")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {loading && businesses.length === 0 ? (
              Array.from({ length: 5 }).map((_, idx) => (
                <tr key={idx}>
                  <td colSpan={7} className="px-4 py-3">
                    <Skeleton className="h-5 w-full" />
                  </td>
                </tr>
              ))
            ) : businesses.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-ink-subtle">
                  No businesses found.
                </td>
              </tr>
            ) : (
              businesses.map((b) => (
                <tr key={b.id} className="hover:bg-surface-muted">
                  <td className="px-4 py-3">
                    <Link href={`/admin/businesses/${b.id}`} className="font-bold text-ink hover:text-brand-700 hover:underline">
                      {b.name}
                    </Link>
                    <div className="text-ink-subtle">Owner: {b.ownerName}</div>
                  </td>
                  <td className="px-4 py-3 text-ink-muted">
                    <div>{b.email}</div>
                    <div>{b.phone || "-"} &bull; {b.city || "-"}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-ink">{formatPlanName(b.currentPlan)}</div>
                    <div className="text-ink-subtle">
                      {b.subscriptionStatus === "TRIAL" && b.trialEndsAt ? (
                        <>
                          {ui("statuses.TRIAL")}: <span className="font-semibold text-warning">{new Date(b.trialEndsAt).toLocaleDateString(uiLanguage.locale)}</span>
                        </>
                      ) : b.subscriptionExpiry ? (
                        new Date(b.subscriptionExpiry).toLocaleDateString()
                      ) : (
                        "No expiry"
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className={getUsageTone(b.branchCount, b.branchLimit)}>
                      {formatUsageText(b.branchCount, b.branchLimit, "Branches")}
                    </div>
                    <div className={getUsageTone(b.customerCount, b.customerLimit)}>
                      {formatUsageText(b.customerCount, b.customerLimit, "Customers")}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 font-semibold ${
                        b.status === "ACTIVE"
                          ? "bg-success-50 text-success"
                          : b.status === "SUSPENDED"
                          ? "bg-warning-50 text-warning"
                          : "bg-danger-50 text-danger"
                      }`}
                    >
                      {localStatus(b.status)}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-ink-subtle">
                    {new Date(b.createdAt).toLocaleDateString(uiLanguage.locale)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex flex-wrap justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmReason("");
                          setConfirmModal({ type: "IMPERSONATE", biz: b });
                        }}
                        className="rounded-lg bg-brand-600 px-2.5 py-1 font-semibold text-white hover:bg-brand-700"
                      >
                        Login as Business
                      </button>
                      <button
                        type="button"
                        onClick={() => setPlanTrialBiz(b)}
                        className="rounded-lg border border-brand-200 bg-brand-50/50 px-2.5 py-1 font-semibold text-brand-700 hover:bg-brand-100"
                      >
                        {ui("superAdmin.managePlanTrial")}
                      </button>
                      <button
                        type="button"
                        onClick={() => setDrawerBusinessId(b.id)}
                        className="rounded-lg border border-border px-2.5 py-1 font-semibold text-ink hover:bg-surface-subtle"
                      >
                        {ui("common.view")}
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(b)}
                        className="rounded-lg border border-border px-2.5 py-1 font-semibold text-ink hover:bg-surface-subtle"
                      >
                        {ui("common.edit")}
                      </button>
                      {b.status !== "ACTIVE" ? (
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmReason("");
                            setConfirmModal({ type: "ACTIVE", biz: b });
                          }}
                          className="rounded-lg border border-brand-200 px-2.5 py-1 font-semibold text-success hover:bg-success-50"
                        >
                          Activate
                        </button>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setConfirmReason("");
                              setConfirmModal({ type: "SUSPENDED", biz: b });
                            }}
                            className="rounded-lg border border-border-strong px-2.5 py-1 font-semibold text-warning hover:bg-warning-50"
                          >
                            {ui("operations.suspend")}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setConfirmReason("");
                              setConfirmModal({ type: "BLOCKED", biz: b });
                            }}
                            className="rounded-lg border border-danger-200 px-2.5 py-1 font-semibold text-danger hover:bg-danger-50"
                          >
                            {ui("operations.block")}
                          </button>
                        </>
                      )}
                      {b.status !== "ARCHIVED" ? (
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmReason("");
                            setConfirmModal({ type: "ARCHIVE", biz: b });
                          }}
                          className="rounded-lg border border-danger-200 px-2.5 py-1 font-semibold text-danger hover:bg-danger-50"
                        >
                          {ui("common.delete")}
                        </button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="flex items-center justify-between text-xs text-ink-muted">
        <span>{ui("common.showingOf", { count: businesses.length, total: total })} {ui("navigation.items.businesses")}</span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
            className="rounded-lg border border-border px-3 py-1 disabled:opacity-50"
          >
            {ui("common.previous")}
          </button>
          <span>{ui("common.pageOf", { page: page, total: totalPages })}</span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="rounded-lg border border-border px-3 py-1 disabled:opacity-50"
          >
            {ui("common.next")}
          </button>
        </div>
      </div>

      {/* Create / Edit Modal */}
      {formModal ? (
        <ModalDialog labelledBy="AdminBusinessesClient-title-1" onDismiss={() => setFormModal(null)} className="vv-dialog max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-[var(--radius-xl)] border border-border bg-surface p-5 shadow-[var(--shadow-elevated)] sm:p-6">
          <h3 className="text-lg font-bold text-ink" id="AdminBusinessesClient-title-1">
            {formModal.mode === "CREATE" ? ui("operations.createBusiness") : "Edit Business"}
          </h3>
          <form onSubmit={handleSaveForm} className="mt-4 grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block min-w-0">
                <span className="block text-xs font-semibold text-ink-muted">{ui("business.name")} *</span>
                <input
                  required
                  value={formState.name}
                  onChange={(e) => setFormState((p) => ({ ...p, name: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm"
                />
              </label>
            </div>
            {formModal.mode === "CREATE" ? (
              <div>
                <label className="block min-w-0">
                  <span className="block text-xs font-semibold text-ink-muted">{ui("landing.access.owner")} *</span>
                  <input
                    required
                    value={formState.ownerName}
                    onChange={(e) => setFormState((p) => ({ ...p, ownerName: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm"
                  />
                </label>
              </div>
            ) : null}
            <div>
              <label className="block min-w-0">
                <span className="block text-xs font-semibold text-ink-muted">{ui("landing.public.email")} *</span>
                <input
                  type="email"
                  required
                  value={formState.email}
                  onChange={(e) => setFormState((p) => ({ ...p, email: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm"
                />
              </label>
            </div>
            <div>
              <label className="block min-w-0">
                <span className="block text-xs font-semibold text-ink-muted">{ui("landing.public.phone")} *</span>
                <input
                  required
                  value={formState.phone}
                  onChange={(e) => setFormState((p) => ({ ...p, phone: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm"
                />
              </label>
            </div>
            <div className="sm:col-span-2">
              <label className="block min-w-0">
                <span className="block text-xs font-semibold text-ink-muted">{ui("operations.address")} *</span>
                <input
                  required
                  value={formState.addressLine1}
                  onChange={(e) => setFormState((p) => ({ ...p, addressLine1: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm"
                />
              </label>
            </div>
            <div>
              <label className="block min-w-0">
                <span className="block text-xs font-semibold text-ink-muted">{ui("branches.city")} *</span>
                <input
                  required
                  value={formState.city}
                  onChange={(e) => setFormState((p) => ({ ...p, city: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm"
                />
              </label>
            </div>
            <div>
              <label className="block min-w-0">
                <span className="block text-xs font-semibold text-ink-muted">{ui("branches.state")} *</span>
                <input
                  required
                  value={formState.state}
                  onChange={(e) => setFormState((p) => ({ ...p, state: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm"
                />
              </label>
            </div>
            <div>
              <label className="block min-w-0">
                <span className="block text-xs font-semibold text-ink-muted">PIN Code *</span>
                <input
                  required
                  value={formState.postalCode}
                  onChange={(e) => setFormState((p) => ({ ...p, postalCode: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm"
                />
              </label>
            </div>
            <div>
              <label className="block min-w-0">
                <span className="block text-xs font-semibold text-ink-muted">GST Number (Optional)</span>
                <input
                  value={formState.taxIdentifier}
                  onChange={(e) => setFormState((p) => ({ ...p, taxIdentifier: e.target.value.toUpperCase() }))}
                  placeholder="22AAAAA0000A1Z5"
                  className="mt-1 w-full rounded-xl border border-border px-3 py-2 font-mono text-sm uppercase"
                />
              </label>
            </div>
            <div className="sm:col-span-2">
              <ImageUploadField
                label="Business Logo"
                value={formState.logoUrl}
                onChange={(val) => setFormState((p) => ({ ...p, logoUrl: val }))}
                placeholder="https://example.com/logo.png or upload image"
                businessId={formModal?.business?.id || null}
                previewAlt={formState.name || "Business logo"}
                labelClassName="block text-xs font-semibold text-ink-muted"
                inputClassName="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm"
              />
            </div>

            <div className="sm:col-span-2 flex justify-end gap-2 pt-3">
              <button
                type="button"
                onClick={() => setFormModal(null)}
                className="rounded-xl border border-border px-4 py-2 text-xs font-semibold text-ink"
              >
                {ui("common.cancel")}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
              >
                {saving ? ui("common.saving") : "Save Business"}
              </button>
            </div>
          </form>
        </ModalDialog>
      ) : null}

      {/* Confirmation Modal */}
      {confirmModal ? (
        <ModalDialog labelledBy="AdminBusinessesClient-title-2" onDismiss={() => setConfirmModal(null)} className="vv-dialog w-full max-w-md rounded-[var(--radius-xl)] border border-border bg-surface p-5 shadow-[var(--shadow-elevated)] sm:p-6">
          <h3 className="text-lg font-bold text-ink" id="AdminBusinessesClient-title-2">
            {confirmModal.type === "IMPERSONATE"
              ? `Login as "${confirmModal.biz.name}"?`
              : `Confirm ${confirmModal.type}: "${confirmModal.biz.name}"`}
          </h3>
          <p className="mt-1.5 text-xs text-ink-muted">
            {confirmModal.type === "IMPERSONATE"
              ? "This starts an audited Super Admin inspection session without using or modifying the owner's password."
              : confirmModal.type === "ARCHIVE"
              ? "This archives the business safely while preserving financial, subscription, and audit history."
              : `Are you sure you want to set this business to ${confirmModal.type}?`}
          </p>
          <div className="mt-4">
            <label className="block min-w-0">
              <span className="block text-xs font-semibold text-ink-muted">
                {ui("operations.reason")} {["SUSPENDED", "BLOCKED"].includes(confirmModal.type) ? "(Required)" : "(Optional)"}
              </span>
              <input
                value={confirmReason}
                onChange={(e) => setConfirmReason(e.target.value)}
                placeholder="Enter reason for audit log..."
                className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm"
              />
            </label>
          </div>
          <div className="mt-5 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setConfirmModal(null)}
              className="rounded-xl border border-border px-4 py-2 text-xs font-semibold text-ink"
            >
              {ui("common.cancel")}
            </button>
            <button
              type="button"
              disabled={
                saving ||
                (["SUSPENDED", "BLOCKED"].includes(confirmModal.type) && !confirmReason.trim())
              }
              onClick={handleConfirmAction}
              className="rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
            >
              {saving ? ui("common.processing") : ui("common.confirm")}
            </button>
          </div>
        </ModalDialog>
      ) : null}

      {/* Manage Plan / Trial Modal */}
      {planTrialBiz ? (
        <ManagePlanTrialModal
          business={planTrialBiz}
          availablePlans={availablePlans}
          onClose={() => setPlanTrialBiz(null)}
          onSuccess={async () => {
            await loadBusinesses();
          }}
        />
      ) : null}

      {/* Right-Side Slide-Over Business Details Drawer */}
      {drawerBusinessId ? (
        <BusinessSlideOverDrawer
          businessId={drawerBusinessId}
          onClose={() => setDrawerBusinessId(null)}
          onOpenManagePlanTrial={(biz, sub) => {
            const matchedRow = businesses.find((r) => r.id === biz.id) || {
              ...biz,
              subscriptionId: sub?.id || null,
              currentPlan: sub?.planCode || "NONE",
              subscriptionStatus: sub?.status || "NONE",
              subscriptionExpiry: sub?.endsAt || null,
              trialEndsAt: sub?.trialEndsAt || null,
            };
            setPlanTrialBiz(matchedRow);
          }}
          onRequestStatusChange={(statusType, biz) => {
            setDrawerBusinessId(null);
            setConfirmReason("");
            setConfirmModal({ type: statusType, biz });
          }}
          onSwitchToBusiness={async (biz) => {
            const res = await fetch("/api/v1/workspace/switch", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                type: "BUSINESS",
                businessId: biz.id,
                reason: "Drawer Switch to Business",
              }),
            });
            const json = await res.json();
            if (res.ok && json.success) {
              await refreshSession();
              router.push(json.data.redirectTo || "/dashboard");
              router.refresh();
            }
          }}
        />
      ) : null}
    </div>
  );
}
