"use client";

import { useState } from "react";
import { useTranslation } from "@/components/providers/LanguageProvider";

export function emptyBranchForm() {
  return {
    name: "",
    code: "",
    phone: "",
    email: "",
    addressLine1: "",
    city: "",
    state: "",
    postalCode: "",
    country: "IN",
    timezone: "Asia/Kolkata",
    operatingHours: "",
    gstRegistrationId: "",
    latitude: "",
    longitude: "",
    isActive: true,
  };
}

export function branchToForm(branch) {
  const lat = branch?.coordinates?.lat;
  const lng = branch?.coordinates?.lng;
  return {
    name: branch?.name || "",
    code: branch?.code || "",
    phone: branch?.phone || "",
    email: branch?.email || "",
    addressLine1: branch?.addressLine1 || "",
    city: branch?.city || "",
    state: branch?.state || "",
    postalCode: branch?.postalCode || "",
    country: branch?.country || "IN",
    timezone: branch?.timezone || "Asia/Kolkata",
    operatingHours: branch?.operatingHours || "",
    gstRegistrationId: branch?.gstRegistrationId || "",
    latitude: lat !== undefined && lat !== null ? String(lat) : "",
    longitude: lng !== undefined && lng !== null ? String(lng) : "",
    isActive: branch?.isActive !== false,
  };
}

const INPUT_CLASS =
  "mt-1 w-full rounded-xl border border-border bg-surface px-3.5 py-2 text-sm text-ink placeholder:text-ink-subtle focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20 disabled:cursor-not-allowed disabled:bg-surface-muted/60 disabled:text-ink-muted";

export function BranchFormFields({
  form,
  onChange,
  disabled = false,
  canToggleStatus = false,
  gstRegistrations = [],
}) {
  const { t: ui } = useTranslation();
  const [lookingUpCoords, setLookingUpCoords] = useState(false);
  const [coordFeedback, setCoordFeedback] = useState("");

  function setField(key, value) {
    onChange({ ...form, [key]: value });
  }

  async function handleLookupCoordinates() {
    if (disabled || lookingUpCoords) return;
    setLookingUpCoords(true);
    setCoordFeedback("");
    try {
      const res = await fetch("/api/v1/branches/geocode", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          addressLine1: form.addressLine1,
          city: form.city,
          state: form.state,
          postalCode: form.postalCode,
          country: form.country,
        }),
      });
      const json = await res.json().catch(() => null);
      const coords = json?.data?.coordinates;
      if (res.ok && coords) {
        onChange({
          ...form,
          latitude: String(coords.lat),
          longitude: String(coords.lng),
        });
        setCoordFeedback(
          `Located: ${coords.lat}, ${coords.lng}${json.data.displayName ? ` (${json.data.displayName})` : ""}`
        );
      } else {
        setCoordFeedback(
          json?.data?.message ||
            "Could not locate coordinates from address. You can enter latitude and longitude manually."
        );
      }
    } catch {
      setCoordFeedback("Unable to contact geocoding service right now.");
    } finally {
      setLookingUpCoords(false);
    }
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div>
        <label className="block min-w-0">
          <span className="block text-xs font-semibold text-ink">
            {ui("branches.branchName")} <span className="text-danger-600">*</span>
          </span>
          <input
            type="text"
            required
            minLength={2}
            maxLength={120}
            disabled={disabled}
            value={form.name}
            onChange={(e) => setField("name", e.target.value)}
            placeholder="e.g., T. Nagar Flagship"
            className={INPUT_CLASS}
          />
        </label>
      </div>

      <div>
        <label className="block min-w-0">
          <span className="block text-xs font-semibold text-ink">
            {ui("branches.branchCode")} <span className="text-danger-600">*</span>
          </span>
          <input
            type="text"
            required
            minLength={2}
            maxLength={20}
            disabled={disabled}
            value={form.code}
            onChange={(e) => setField("code", e.target.value.toUpperCase())}
            placeholder="e.g., CHN-02"
            className={`${INPUT_CLASS} font-mono uppercase`}
          />
        </label>
        <p className="mt-1 text-[11px] text-ink-subtle">
          2–20 characters: A–Z, 0–9, hyphen, or underscore. Must be unique in your business.
        </p>
      </div>

      <div>
        <label className="block min-w-0">
          <span className="block text-xs font-semibold text-ink">{ui("common.contactPhone")}</span>
          <input
            type="tel"
            disabled={disabled}
            value={form.phone}
            onChange={(e) => setField("phone", e.target.value)}
            placeholder="+919876543210"
            className={INPUT_CLASS}
          />
        </label>
      </div>

      <div>
        <label className="block min-w-0">
          <span className="block text-xs font-semibold text-ink">Contact Email</span>
          <input
            type="email"
            disabled={disabled}
            value={form.email}
            onChange={(e) => setField("email", e.target.value)}
            placeholder="branch@business.com"
            className={INPUT_CLASS}
          />
        </label>
      </div>

      <div className="sm:col-span-2">
        <label className="block min-w-0">
          <span className="block text-xs font-semibold text-ink">
            {ui("operations.addressLine1")} <span className="text-danger-600">*</span>
          </span>
          <input
            type="text"
            required
            minLength={3}
            maxLength={255}
            disabled={disabled}
            value={form.addressLine1}
            onChange={(e) => setField("addressLine1", e.target.value)}
            placeholder="Street address, building, landmark"
            className={INPUT_CLASS}
          />
        </label>
      </div>

      <div>
        <label className="block min-w-0">
          <span className="block text-xs font-semibold text-ink">
            {ui("branches.city")} <span className="text-danger-600">*</span>
          </span>
          <input
            type="text"
            required
            minLength={2}
            maxLength={100}
            disabled={disabled}
            value={form.city}
            onChange={(e) => setField("city", e.target.value)}
            placeholder="Chennai"
            className={INPUT_CLASS}
          />
        </label>
      </div>

      <div>
        <label className="block min-w-0">
          <span className="block text-xs font-semibold text-ink">
            {ui("branches.state")} <span className="text-danger-600">*</span>
          </span>
          <input
            type="text"
            required
            minLength={2}
            maxLength={100}
            disabled={disabled}
            value={form.state}
            onChange={(e) => setField("state", e.target.value)}
            placeholder="Tamil Nadu"
            className={INPUT_CLASS}
          />
        </label>
      </div>

      <div>
        <label className="block min-w-0">
          <span className="block text-xs font-semibold text-ink">
            {ui("landing.access.postal")} <span className="text-danger-600">*</span>
          </span>
          <input
            type="text"
            required
            minLength={3}
            maxLength={20}
            disabled={disabled}
            value={form.postalCode}
            onChange={(e) => setField("postalCode", e.target.value)}
            placeholder="600017"
            className={INPUT_CLASS}
          />
        </label>
      </div>

      <div>
        <label className="block min-w-0">
          <span className="block text-xs font-semibold text-ink">
            Country (2-letter ISO) <span className="text-danger-600">*</span>
          </span>
          <input
            type="text"
            required
            minLength={2}
            maxLength={2}
            disabled={disabled}
            value={form.country}
            onChange={(e) => setField("country", e.target.value.toUpperCase())}
            placeholder="IN"
            className={`${INPUT_CLASS} uppercase`}
          />
        </label>
      </div>

      <div>
        <label className="block min-w-0">
          <span className="block text-xs font-semibold text-ink">
            Timezone <span className="text-danger-600">*</span>
          </span>
          <input
            type="text"
            required
            minLength={2}
            maxLength={60}
            disabled={disabled}
            value={form.timezone}
            onChange={(e) => setField("timezone", e.target.value)}
            placeholder="Asia/Kolkata"
            className={INPUT_CLASS}
          />
        </label>
      </div>

      <div>
        <label className="block min-w-0">
          <span className="block text-xs font-semibold text-ink">Operating Hours</span>
          <input
            type="text"
            maxLength={120}
            disabled={disabled}
            value={form.operatingHours}
            onChange={(e) => setField("operatingHours", e.target.value)}
            placeholder="e.g., Mon–Sat 09:00–21:00"
            className={INPUT_CLASS}
          />
        </label>
      </div>

      <div className="sm:col-span-2">
        <label className="block min-w-0">
          <span className="block text-xs font-semibold text-ink">
            GST Registration Mapping
          </span>
          <select
            disabled={disabled}
            value={form.gstRegistrationId || ""}
            onChange={(e) => setField("gstRegistrationId", e.target.value)}
            className={INPUT_CLASS}
          >
            <option value="">Business Default / Unassigned</option>
            {gstRegistrations
              .filter((reg) => reg.isActive || reg.id === form.gstRegistrationId)
              .map((reg) => (
                <option key={reg.id} value={reg.id}>
                  {reg.gstin} — {reg.state} ({reg.registrationType})
                  {reg.isDefault ? " [Default]" : ""}
                  {!reg.isActive ? " [Inactive]" : ""}
                </option>
              ))}
          </select>
        </label>
        <p className="mt-1 text-[11px] text-ink-subtle">
          Map this branch to a specific GSTIN for multi-state invoicing and tax reporting.
        </p>
      </div>

      <div className="sm:col-span-2 rounded-xl border border-border bg-background p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="block text-xs font-semibold text-ink">
              Store Map Coordinates (Optional)
            </span>
            <p className="text-[11px] text-ink-muted">
              Used for the public storefront map and nearest-branch distance. Leave blank to auto-locate from the branch address when saved.
            </p>
          </div>
          <button
            type="button"
            disabled={disabled || lookingUpCoords || (!form.city && !form.addressLine1 && !form.postalCode)}
            onClick={handleLookupCoordinates}
            className="rounded-lg border border-border-strong bg-surface px-3 py-1.5 text-xs font-semibold text-ink transition hover:bg-surface-muted disabled:opacity-50"
          >
            {lookingUpCoords ? "Locating..." : "Lookup from Address"}
          </button>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block min-w-0">
            <span className="block text-[11px] font-semibold text-ink-muted">Latitude</span>
            <input
              type="number"
              step="any"
              min="-90"
              max="90"
              disabled={disabled}
              value={form.latitude ?? ""}
              onChange={(e) => setField("latitude", e.target.value)}
              placeholder="e.g., 13.0418"
              className={INPUT_CLASS}
            />
          </label>
          <label className="block min-w-0">
            <span className="block text-[11px] font-semibold text-ink-muted">Longitude</span>
            <input
              type="number"
              step="any"
              min="-180"
              max="180"
              disabled={disabled}
              value={form.longitude ?? ""}
              onChange={(e) => setField("longitude", e.target.value)}
              placeholder="e.g., 80.2341"
              className={INPUT_CLASS}
            />
          </label>
        </div>

        {coordFeedback ? (
          <p className="text-[11px] text-ink-muted">{coordFeedback}</p>
        ) : null}
      </div>

      {canToggleStatus ? (
        <div className="sm:col-span-2">
          <label className="inline-flex cursor-pointer items-center gap-2.5 text-xs font-semibold text-ink">
            <input
              type="checkbox"
              disabled={disabled}
              checked={Boolean(form.isActive)}
              onChange={(e) => setField("isActive", e.target.checked)}
              className="h-4 w-4 rounded border-border text-brand-600 focus:ring-brand-600"
            />
            Branch is Active (available for operations and staff assignment)
          </label>
        </div>
      ) : null}
    </div>
  );
}

