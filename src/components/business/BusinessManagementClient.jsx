"use client";

import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { formatPlanName } from "@/lib/subscription/formatPlanName";
import { Button } from "@/components/ui/Button";
import { useSyncedFlash } from "@/components/providers/FlashNotificationProvider";

const BUSINESS_TYPES = [
  "Grocery Store",
  "Supermarket",
  "Clothing & Fashion",
  "Electronics Shop",
  "Mobile Shop",
  "Pharmacy",
  "General Retail Store",
  "Multi-Branch Business",
];

const CURRENCY_OPTIONS = ["INR", "USD", "EUR", "GBP", "AED", "SGD"];

const TIMEZONE_OPTIONS = [
  "Asia/Kolkata",
  "Asia/Dubai",
  "Asia/Singapore",
  "Europe/London",
  "America/New_York",
  "UTC",
];

const GST_TYPE_OPTIONS = [
  { value: "UNREGISTERED", label: "Unregistered (No GSTIN)" },
  { value: "REGULAR", label: "Regular Taxpayer" },
  { value: "COMPOSITION", label: "Composition Scheme" },
  { value: "SEZ", label: "SEZ Unit / Developer" },
  { value: "ISD", label: "Input Service Distributor (ISD)" },
];

function emptyGstRegistrationForm() {
  return {
    gstin: "",
    legalName: "",
    registrationType: "REGULAR",
    state: "",
    addressLine1: "",
    city: "",
    postalCode: "",
    isDefault: false,
    isActive: true,
  };
}

export function BusinessManagementClient() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [canEdit, setCanEdit] = useState(false);
  const [businessMeta, setBusinessMeta] = useState(null);
  const [gstRegistrations, setGstRegistrations] = useState([]);
  const [gstModalMode, setGstModalMode] = useState(null); // "create" | "edit" | null
  const [editingGst, setEditingGst] = useState(null);
  const [gstForm, setGstForm] = useState(emptyGstRegistrationForm);
  const [gstSaving, setGstSaving] = useState(false);
  const [deletingGstId, setDeletingGstId] = useState(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  useSyncedFlash(errorMessage, successMessage);

  const [form, setForm] = useState({
    name: "",
    businessType: "General Retail Store",
    description: "",
    logoUrl: "",
    email: "",
    phone: "",
    addressLine1: "",
    city: "",
    state: "",
    postalCode: "",
    country: "IN",
    timezone: "Asia/Kolkata",
    currency: "INR",
    taxIdentifier: "",
    gstRegistrationType: "UNREGISTERED",
    taxRate: "",
    operatingHours: "",
  });

  const hydrateFromBusiness = (biz) => {
    setBusinessMeta({
      id: biz.id,
      slug: biz.slug,
      isActive: biz.isActive,
      createdAt: biz.createdAt,
      updatedAt: biz.updatedAt,
      subscription: biz.subscription || null,
    });
    setForm({
      name: biz.name || "",
      businessType: biz.businessType || "General Retail Store",
      description: biz.description || "",
      logoUrl: biz.logoUrl || "",
      email: biz.email || "",
      phone: biz.phone || "",
      addressLine1: biz.addressLine1 || "",
      city: biz.city || "",
      state: biz.state || "",
      postalCode: biz.postalCode || "",
      country: biz.country || "IN",
      timezone: biz.timezone || "Asia/Kolkata",
      currency: biz.currency || "INR",
      taxIdentifier: biz.taxIdentifier || "",
      gstRegistrationType:
        biz.gstRegistrationType || (biz.taxIdentifier ? "REGULAR" : "UNREGISTERED"),
      taxRate:
        biz.taxRate !== null && biz.taxRate !== undefined ? String(biz.taxRate) : "",
      operatingHours: biz.operatingHours || "",
    });
    setGstRegistrations(Array.isArray(biz.gstRegistrations) ? biz.gstRegistrations : []);
  };

  useEffect(() => {
    const loadBusiness = async () => {
      setLoading(true);
      setErrorMessage("");
      try {
        const res = await fetch("/api/v1/businesses/current", {
          cache: "no-store",
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          setErrorMessage(
            json?.error?.message || "Unable to load business profile."
          );
          return;
        }
        setCanEdit(Boolean(json.data?.canEdit));
        if (json.data?.business) {
          hydrateFromBusiness(json.data.business);
        }
      } catch {
        setErrorMessage("Network error while loading business details.");
      } finally {
        setLoading(false);
      }
    };

    loadBusiness();
  }, []);

  const updateField = (field, value) => {
    setSuccessMessage("");
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!canEdit) return;

    setErrorMessage("");
    setSuccessMessage("");
    setSaving(true);

    try {
      const payload = {
        name: form.name,
        businessType: form.businessType || null,
        description: form.description || null,
        logoUrl: form.logoUrl || null,
        email: form.email,
        phone: form.phone || null,
        addressLine1: form.addressLine1 || null,
        city: form.city || null,
        state: form.state || null,
        postalCode: form.postalCode || null,
        country: form.country,
        timezone: form.timezone,
        currency: form.currency,
        taxIdentifier: form.taxIdentifier || null,
        gstRegistrationType: form.gstRegistrationType || "UNREGISTERED",
        taxRate: form.taxRate === "" ? null : Number(form.taxRate),
        operatingHours: form.operatingHours || null,
      };

      const res = await fetch("/api/v1/businesses/current", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        setErrorMessage(
          json?.error?.message || "Unable to save business settings."
        );
        return;
      }

      if (json.data?.business) {
        hydrateFromBusiness(json.data.business);
      }
      setSuccessMessage("Business profile and settings updated successfully.");
    } catch {
      setErrorMessage("Network error while saving changes.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div
        role="status"
        className="space-y-4 rounded-2xl border border-border bg-surface p-6 shadow-xs"
      >
        <div className="h-5 w-48 animate-pulse rounded bg-surface-subtle" />
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="h-11 animate-pulse rounded-xl bg-surface-muted" />
          <div className="h-11 animate-pulse rounded-xl bg-surface-muted" />
          <div className="h-11 animate-pulse rounded-xl bg-surface-muted" />
          <div className="h-11 animate-pulse rounded-xl bg-surface-muted" />
        </div>
      </div>
    );
  }

  if (!businessMeta && errorMessage) {
    return (
      <div className="rounded-2xl border border-border bg-surface p-8 text-center shadow-xs">
        <p className="text-sm font-semibold text-ink-muted">Unable to load business profile.</p>
      </div>
    );
  }

  if (!businessMeta) {
    return (
      <div className="rounded-2xl border border-border bg-surface p-8 text-center shadow-xs">
        <p className="text-base font-bold text-ink">No business profile found</p>
        <p className="mt-1 text-sm text-ink-muted">
          Your account is not linked to an active business record.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Status & Registration Metadata Banner */}
      <div className="grid gap-4 rounded-2xl border border-border bg-surface p-6 shadow-xs md:grid-cols-4">
        <div>
          <p className="text-xs font-semibold text-ink-subtle uppercase">
            Business Status
          </p>
          <div className="mt-2">
            <Badge tone={businessMeta.isActive ? "success" : "warning"}>
              {businessMeta.isActive ? "Active" : "Inactive"}
            </Badge>
          </div>
        </div>

        <div>
          <p className="text-xs font-semibold text-ink-subtle uppercase">
            Business ID &amp; Slug
          </p>
          <p className="mt-1.5 font-mono text-xs font-semibold text-ink">
            {businessMeta.slug}
          </p>
          <p className="mt-0.5 truncate font-mono text-[11px] text-ink-subtle">
            {businessMeta.id}
          </p>
        </div>

        <div>
          <p className="text-xs font-semibold text-ink-subtle uppercase">
            Registered On
          </p>
          <p className="mt-1.5 text-sm font-semibold text-ink">
            {new Date(businessMeta.createdAt).toLocaleDateString()}
          </p>
          <p className="mt-0.5 text-[11px] text-ink-subtle">
            Updated: {new Date(businessMeta.updatedAt).toLocaleDateString()}
          </p>
        </div>

        <div>
          <p className="text-xs font-semibold text-ink-subtle uppercase">
            Subscription Plan
          </p>
          <p className="mt-1.5 text-sm font-bold text-brand-700">
            {businessMeta.subscription
              ? `${formatPlanName(businessMeta.subscription.planCode)} (${businessMeta.subscription.status})`
              : "Standard"}
          </p>
          {businessMeta.subscription ? (
            <p className="mt-0.5 text-[11px] text-ink-muted">
              Max {businessMeta.subscription.maxBranches} branches &middot;{" "}
              {businessMeta.subscription.maxUsers} users
            </p>
          ) : null}
        </div>
      </div>

      {!canEdit ? (
        <div
          role="status"
          className="rounded-xl border border-brand-200 bg-brand-50 px-4 py-3 text-xs font-semibold text-brand-700"
        >
          Read-only view: only users with <span className="font-mono">business:write</span>{" "}
          permission (Business Owner) can modify business profile and settings.
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="space-y-6" noValidate>
        {/* Section 1: Business Profile */}
        <section className="rounded-2xl border border-border bg-surface p-6 shadow-xs">
          <div className="border-b border-border pb-4">
            <h2 className="text-lg font-bold text-ink">Business Profile</h2>
            <p className="mt-0.5 text-xs text-ink-muted">
              Core identity, contact details, address, and storefront branding.
            </p>
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold text-ink uppercase">
                Business Name *
              </label>
              <input
                type="text"
                disabled={!canEdit}
                required
                value={form.name}
                onChange={(e) => updateField("name", e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-border-strong bg-surface px-3.5 py-2.5 text-sm text-ink disabled:bg-surface-muted disabled:text-ink-muted focus:border-brand-600 focus:outline-2 focus:outline-brand-600/25"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-ink uppercase">
                Business Type
              </label>
              <select
                disabled={!canEdit}
                value={form.businessType}
                onChange={(e) => updateField("businessType", e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-border-strong bg-surface px-3.5 py-2.5 text-sm text-ink disabled:bg-surface-muted disabled:text-ink-muted focus:border-brand-600 focus:outline-2 focus:outline-brand-600/25"
              >
                {BUSINESS_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-ink uppercase">
                Contact Email *
              </label>
              <input
                type="email"
                disabled={!canEdit}
                required
                value={form.email}
                onChange={(e) => updateField("email", e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-border-strong bg-surface px-3.5 py-2.5 text-sm text-ink disabled:bg-surface-muted disabled:text-ink-muted focus:border-brand-600 focus:outline-2 focus:outline-brand-600/25"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-ink uppercase">
                Contact Phone (E.164)
              </label>
              <input
                type="tel"
                disabled={!canEdit}
                value={form.phone}
                onChange={(e) => updateField("phone", e.target.value)}
                placeholder="+919840012345"
                className="mt-1.5 w-full rounded-xl border border-border-strong bg-surface px-3.5 py-2.5 text-sm text-ink disabled:bg-surface-muted disabled:text-ink-muted focus:border-brand-600 focus:outline-2 focus:outline-brand-600/25"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-ink uppercase">
                Logo URL
              </label>
              <input
                type="url"
                disabled={!canEdit}
                value={form.logoUrl}
                onChange={(e) => updateField("logoUrl", e.target.value)}
                placeholder="https://example.com/logo.png"
                className="mt-1.5 w-full rounded-xl border border-border-strong bg-surface px-3.5 py-2.5 text-sm text-ink disabled:bg-surface-muted disabled:text-ink-muted focus:border-brand-600 focus:outline-2 focus:outline-brand-600/25"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-ink uppercase">
                Business Description
              </label>
              <textarea
                rows={3}
                disabled={!canEdit}
                value={form.description}
                onChange={(e) => updateField("description", e.target.value)}
                placeholder="Short summary of your retail business..."
                className="mt-1.5 w-full rounded-xl border border-border-strong bg-surface px-3.5 py-2.5 text-sm text-ink disabled:bg-surface-muted disabled:text-ink-muted focus:border-brand-600 focus:outline-2 focus:outline-brand-600/25"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-ink uppercase">
                Street Address
              </label>
              <input
                type="text"
                disabled={!canEdit}
                value={form.addressLine1}
                onChange={(e) => updateField("addressLine1", e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-border-strong bg-surface px-3.5 py-2.5 text-sm text-ink disabled:bg-surface-muted disabled:text-ink-muted focus:border-brand-600 focus:outline-2 focus:outline-brand-600/25"
              />
            </div>

            <div className="grid gap-4 sm:col-span-2 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-bold text-ink uppercase">
                  City
                </label>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={form.city}
                  onChange={(e) => updateField("city", e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-border-strong bg-surface px-3.5 py-2.5 text-sm text-ink disabled:bg-surface-muted disabled:text-ink-muted focus:border-brand-600 focus:outline-2 focus:outline-brand-600/25"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-ink uppercase">
                  State
                </label>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={form.state}
                  onChange={(e) => updateField("state", e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-border-strong bg-surface px-3.5 py-2.5 text-sm text-ink disabled:bg-surface-muted disabled:text-ink-muted focus:border-brand-600 focus:outline-2 focus:outline-brand-600/25"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-ink uppercase">
                  Postal Code
                </label>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={form.postalCode}
                  onChange={(e) => updateField("postalCode", e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-border-strong bg-surface px-3.5 py-2.5 text-sm text-ink disabled:bg-surface-muted disabled:text-ink-muted focus:border-brand-600 focus:outline-2 focus:outline-brand-600/25"
                />
              </div>
            </div>
          </div>
        </section>

        {/* Section 2: Business Settings */}
        <section className="rounded-2xl border border-border bg-surface p-6 shadow-xs">
          <div className="border-b border-border pb-4">
            <h2 className="text-lg font-bold text-ink">
              Regional, Tax &amp; Operating Settings
            </h2>
            <p className="mt-0.5 text-xs text-ink-muted">
              Currency, timezone, tax registration, and operating hours.
            </p>
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-bold text-ink uppercase">
                Currency *
              </label>
              <select
                disabled={!canEdit}
                value={form.currency}
                onChange={(e) => updateField("currency", e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-border-strong bg-surface px-3.5 py-2.5 text-sm text-ink disabled:bg-surface-muted disabled:text-ink-muted focus:border-brand-600 focus:outline-2 focus:outline-brand-600/25"
              >
                {CURRENCY_OPTIONS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-ink uppercase">
                Country (ISO) *
              </label>
              <input
                type="text"
                maxLength={2}
                disabled={!canEdit}
                value={form.country}
                onChange={(e) => updateField("country", e.target.value.toUpperCase())}
                className="mt-1.5 w-full rounded-xl border border-border-strong bg-surface px-3.5 py-2.5 font-mono text-sm text-ink disabled:bg-surface-muted disabled:text-ink-muted focus:border-brand-600 focus:outline-2 focus:outline-brand-600/25"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-ink uppercase">
                Timezone *
              </label>
              <select
                disabled={!canEdit}
                value={form.timezone}
                onChange={(e) => updateField("timezone", e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-border-strong bg-surface px-3.5 py-2.5 text-sm text-ink disabled:bg-surface-muted disabled:text-ink-muted focus:border-brand-600 focus:outline-2 focus:outline-brand-600/25"
              >
                {TIMEZONE_OPTIONS.map((tz) => (
                  <option key={tz} value={tz}>
                    {tz}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-ink uppercase">
                GST Registration Type
              </label>
              <select
                disabled={!canEdit}
                value={form.gstRegistrationType}
                onChange={(e) => updateField("gstRegistrationType", e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-border-strong bg-surface px-3.5 py-2.5 text-sm text-ink disabled:bg-surface-muted disabled:text-ink-muted focus:border-brand-600 focus:outline-2 focus:outline-brand-600/25"
              >
                {GST_TYPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-ink uppercase">
                Primary GSTIN / Tax Identifier
              </label>
              <input
                type="text"
                maxLength={15}
                disabled={!canEdit || form.gstRegistrationType === "UNREGISTERED"}
                value={form.taxIdentifier}
                onChange={(e) =>
                  updateField("taxIdentifier", e.target.value.toUpperCase())
                }
                placeholder="e.g. 33AABCU9603R1ZM"
                className="mt-1.5 w-full rounded-xl border border-border-strong bg-surface px-3.5 py-2.5 font-mono text-sm uppercase text-ink disabled:bg-surface-muted disabled:text-ink-muted focus:border-brand-600 focus:outline-2 focus:outline-brand-600/25"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-ink uppercase">
                Default Tax Rate (%)
              </label>
              <input
                type="number"
                min="0"
                max="100"
                step="0.01"
                disabled={!canEdit}
                value={form.taxRate}
                onChange={(e) => updateField("taxRate", e.target.value)}
                placeholder="e.g. 18"
                className="mt-1.5 w-full rounded-xl border border-border-strong bg-surface px-3.5 py-2.5 font-mono text-sm text-ink disabled:bg-surface-muted disabled:text-ink-muted focus:border-brand-600 focus:outline-2 focus:outline-brand-600/25"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-ink uppercase">
                Operating Hours
              </label>
              <input
                type="text"
                disabled={!canEdit}
                value={form.operatingHours}
                onChange={(e) => updateField("operatingHours", e.target.value)}
                placeholder="Mon–Sat 9:00 AM – 9:00 PM"
                className="mt-1.5 w-full rounded-xl border border-border-strong bg-surface px-3.5 py-2.5 text-sm text-ink disabled:bg-surface-muted disabled:text-ink-muted focus:border-brand-600 focus:outline-2 focus:outline-brand-600/25"
              />
            </div>
          </div>

          {canEdit ? (
            <div className="mt-6 flex justify-end border-t border-border pt-5">
              <Button
                type="submit"
                variant="primary"
                size="lg"
                className={saving ? "opacity-75 pointer-events-none" : ""}
              >
                {saving ? "Saving Changes..." : "Save Business Settings"}
              </Button>
            </div>
          ) : null}
        </section>
      </form>

      {/* Multi-GST Registrations Management */}
      <section className="rounded-2xl border border-border bg-surface p-6 shadow-xs">
        <div className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-extrabold text-ink">
              GST Registrations (Multi-State / Multi-GSTIN)
            </h2>
            <p className="mt-0.5 text-xs text-ink-muted">
              Manage state-wise or vertical GSTINs and assign them to branches in Branch Management.
            </p>
          </div>
          {canEdit ? (
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => {
                setGstModalMode("create");
                setEditingGst(null);
                setGstForm({
                  ...emptyGstRegistrationForm(),
                  gstin: form.taxIdentifier || "",
                  legalName: form.name || "",
                  registrationType:
                    form.gstRegistrationType && form.gstRegistrationType !== "UNREGISTERED"
                      ? form.gstRegistrationType
                      : "REGULAR",
                  state: form.state || "",
                  addressLine1: form.addressLine1 || "",
                  city: form.city || "",
                  postalCode: form.postalCode || "",
                  isDefault: gstRegistrations.length === 0,
                  isActive: true,
                });
              }}
            >
              + Add GST Registration
            </Button>
          ) : null}
        </div>

        {gstRegistrations.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-border bg-surface-subtle p-6 text-center text-xs text-ink-muted">
            No additional GST registrations configured yet. Add one to map state-specific GSTINs to individual branches.
          </div>
        ) : (
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {gstRegistrations.map((reg) => (
              <div
                key={reg.id}
                className="flex flex-col justify-between rounded-xl border border-border bg-surface-subtle/40 p-4"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-sm font-bold text-ink">{reg.gstin}</span>
                    <div className="flex items-center gap-1.5">
                      {reg.isDefault ? <Badge tone="brand">Default</Badge> : null}
                      <Badge tone={reg.isActive ? "success" : "neutral"}>
                        {reg.isActive ? "Active" : "Inactive"}
                      </Badge>
                    </div>
                  </div>
                  <p className="mt-1.5 text-sm font-semibold text-ink">{reg.legalName}</p>
                  <p className="mt-0.5 text-xs text-ink-muted">
                    Type: <span className="font-semibold text-ink">{reg.registrationType}</span>{" "}
                    &middot; State: <span className="font-semibold text-ink">{reg.state}</span>
                  </p>
                  <p className="mt-1 text-xs text-ink-muted">
                    {reg.addressLine1}
                    {reg.city ? `, ${reg.city}` : ""}
                    {reg.postalCode ? ` ${reg.postalCode}` : ""}
                  </p>
                </div>

                {canEdit ? (
                  <div className="mt-3 flex items-center gap-2 border-t border-border pt-3">
                    <button
                      type="button"
                      onClick={() => {
                        setGstModalMode("edit");
                        setEditingGst(reg);
                        setGstForm({
                          gstin: reg.gstin || "",
                          legalName: reg.legalName || "",
                          registrationType: reg.registrationType || "REGULAR",
                          state: reg.state || "",
                          addressLine1: reg.addressLine1 || "",
                          city: reg.city || "",
                          postalCode: reg.postalCode || "",
                          isDefault: Boolean(reg.isDefault),
                          isActive: reg.isActive !== false,
                        });
                      }}
                      className="rounded-lg border border-border px-3 py-1 text-xs font-semibold text-brand-700 hover:bg-brand-50"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      disabled={deletingGstId === reg.id}
                      onClick={async () => {
                        setErrorMessage("");
                        setSuccessMessage("");
                        setDeletingGstId(reg.id);
                        try {
                          const res = await fetch(
                            `/api/v1/businesses/gst-registrations/${reg.id}`,
                            { method: "DELETE" }
                          );
                          const json = await res.json().catch(() => null);
                          if (!res.ok || !json?.success) {
                            setErrorMessage(
                              json?.error?.message || "Unable to delete GST registration."
                            );
                            return;
                          }
                          setGstRegistrations((prev) =>
                            prev.filter((item) => item.id !== reg.id)
                          );
                          setSuccessMessage(`GST registration ${reg.gstin} deleted.`);
                        } catch {
                          setErrorMessage("Network error while deleting GST registration.");
                        } finally {
                          setDeletingGstId(null);
                        }
                      }}
                      className="rounded-lg border border-border px-3 py-1 text-xs font-semibold text-danger-600 hover:bg-danger-50 disabled:opacity-50"
                    >
                      {deletingGstId === reg.id ? "Deleting..." : "Delete"}
                    </button>
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </section>

      {gstModalMode ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-border bg-surface p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div>
                <h3 className="text-base font-bold text-ink">
                  {gstModalMode === "create"
                    ? "Add GST Registration"
                    : `Edit GST Registration · ${editingGst?.gstin}`}
                </h3>
                <p className="text-xs text-ink-muted">
                  Enter the registered GSTIN, legal name, state, and address.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setGstModalMode(null);
                  setEditingGst(null);
                }}
                className="rounded-lg px-2.5 py-1 text-sm font-semibold text-ink-muted hover:bg-surface-muted"
              >
                ✕
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setGstSaving(true);
                setErrorMessage("");
                setSuccessMessage("");
                try {
                  const isCreate = gstModalMode === "create";
                  const url = isCreate
                    ? "/api/v1/businesses/gst-registrations"
                    : `/api/v1/businesses/gst-registrations/${editingGst.id}`;
                  const method = isCreate ? "POST" : "PATCH";
                  const res = await fetch(url, {
                    method,
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(gstForm),
                  });
                  const json = await res.json().catch(() => null);
                  if (!res.ok || !json?.success) {
                    setErrorMessage(
                      json?.error?.message || "Unable to save GST registration."
                    );
                    return;
                  }
                  const savedRegistration = json?.data?.registration || null;
                  let refreshed = false;
                  try {
                    const listRes = await fetch("/api/v1/businesses/gst-registrations", {
                      cache: "no-store",
                    });
                    const listJson = await listRes.json().catch(() => null);
                    if (listRes.ok && listJson?.success) {
                      setGstRegistrations(listJson.data?.registrations || []);
                      refreshed = true;
                    }
                  } catch {
                    // Ignore transient refresh error; fall back to local state update below.
                  }
                  if (!refreshed && savedRegistration?.id) {
                    setGstRegistrations((prev) => {
                      const next = isCreate
                        ? [savedRegistration, ...prev]
                        : prev.map((item) =>
                            item.id === savedRegistration.id ? savedRegistration : item
                          );
                      return savedRegistration.isDefault
                        ? next.map((item) => ({
                            ...item,
                            isDefault: item.id === savedRegistration.id,
                          }))
                        : next;
                    });
                  }
                  const savedGstin = savedRegistration?.gstin || gstForm.gstin;
                  setGstModalMode(null);
                  setEditingGst(null);
                  setSuccessMessage(
                    isCreate
                      ? `GSTIN ${savedGstin} added.`
                      : `GSTIN ${savedGstin} updated.`
                  );
                } catch {
                  setErrorMessage("Network error while saving GST registration.");
                } finally {
                  setGstSaving(false);
                }
              }}
              className="mt-4 space-y-4"
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-ink">
                    GSTIN <span className="text-danger-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={15}
                    disabled={gstSaving}
                    value={gstForm.gstin}
                    onChange={(e) =>
                      setGstForm((prev) => ({
                        ...prev,
                        gstin: e.target.value.toUpperCase(),
                      }))
                    }
                    placeholder="33AABCU9603R1ZM"
                    className="mt-1 w-full rounded-xl border border-border bg-surface px-3.5 py-2 font-mono text-sm uppercase text-ink"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink">
                    Registration Type <span className="text-danger-600">*</span>
                  </label>
                  <select
                    disabled={gstSaving}
                    value={gstForm.registrationType}
                    onChange={(e) =>
                      setGstForm((prev) => ({
                        ...prev,
                        registrationType: e.target.value,
                      }))
                    }
                    className="mt-1 w-full rounded-xl border border-border bg-surface px-3.5 py-2 text-sm text-ink"
                  >
                    <option value="REGULAR">Regular</option>
                    <option value="COMPOSITION">Composition</option>
                    <option value="SEZ">SEZ</option>
                    <option value="ISD">ISD</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-ink">
                    Legal Name <span className="text-danger-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={180}
                    disabled={gstSaving}
                    value={gstForm.legalName}
                    onChange={(e) =>
                      setGstForm((prev) => ({ ...prev, legalName: e.target.value }))
                    }
                    className="mt-1 w-full rounded-xl border border-border bg-surface px-3.5 py-2 text-sm text-ink"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink">
                    Registered State <span className="text-danger-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={100}
                    disabled={gstSaving}
                    value={gstForm.state}
                    onChange={(e) =>
                      setGstForm((prev) => ({ ...prev, state: e.target.value }))
                    }
                    placeholder="Tamil Nadu"
                    className="mt-1 w-full rounded-xl border border-border bg-surface px-3.5 py-2 text-sm text-ink"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink">City</label>
                  <input
                    type="text"
                    maxLength={100}
                    disabled={gstSaving}
                    value={gstForm.city}
                    onChange={(e) =>
                      setGstForm((prev) => ({ ...prev, city: e.target.value }))
                    }
                    className="mt-1 w-full rounded-xl border border-border bg-surface px-3.5 py-2 text-sm text-ink"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-ink">
                    Registered Address <span className="text-danger-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    minLength={3}
                    maxLength={255}
                    disabled={gstSaving}
                    value={gstForm.addressLine1}
                    onChange={(e) =>
                      setGstForm((prev) => ({ ...prev, addressLine1: e.target.value }))
                    }
                    className="mt-1 w-full rounded-xl border border-border bg-surface px-3.5 py-2 text-sm text-ink"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink">Postal Code</label>
                  <input
                    type="text"
                    maxLength={20}
                    disabled={gstSaving}
                    value={gstForm.postalCode}
                    onChange={(e) =>
                      setGstForm((prev) => ({ ...prev, postalCode: e.target.value }))
                    }
                    className="mt-1 w-full rounded-xl border border-border bg-surface px-3.5 py-2 text-sm text-ink"
                  />
                </div>
                <div className="flex flex-col justify-end gap-2">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-ink">
                    <input
                      type="checkbox"
                      disabled={gstSaving}
                      checked={Boolean(gstForm.isDefault)}
                      onChange={(e) =>
                        setGstForm((prev) => ({
                          ...prev,
                          isDefault: e.target.checked,
                          isActive: e.target.checked ? true : prev.isActive,
                        }))
                      }
                      className="h-4 w-4 rounded border-border text-brand-600"
                    />
                    Default business GSTIN
                  </label>
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-ink">
                    <input
                      type="checkbox"
                      disabled={gstSaving}
                      checked={Boolean(gstForm.isActive)}
                      onChange={(e) =>
                        setGstForm((prev) => ({
                          ...prev,
                          isActive: e.target.checked,
                          isDefault: e.target.checked ? prev.isDefault : false,
                        }))
                      }
                      className="h-4 w-4 rounded border-border text-brand-600"
                    />
                    Registration is Active
                  </label>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-border pt-4">
                <button
                  type="button"
                  disabled={gstSaving}
                  onClick={() => {
                    setGstModalMode(null);
                    setEditingGst(null);
                  }}
                  className="rounded-xl border border-border px-4 py-2 text-sm font-semibold text-ink-muted hover:bg-surface-muted"
                >
                  Cancel
                </button>
                <Button type="submit" variant="primary" size="md" disabled={gstSaving}>
                  {gstSaving
                    ? "Saving..."
                    : gstModalMode === "create"
                      ? "Add GSTIN"
                      : "Save Changes"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
