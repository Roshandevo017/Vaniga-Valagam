"use client";

export const SEGMENT_OPTIONS = [
  { value: "REGULAR", label: "Regular" },
  { value: "VIP", label: "VIP" },
  { value: "WHOLESALE", label: "Wholesale" },
  { value: "NEW", label: "New" },
  { value: "AT_RISK", label: "At Risk" },
];

export const LOYALTY_OPTIONS = [
  { value: "BRONZE", label: "Bronze" },
  { value: "SILVER", label: "Silver" },
  { value: "GOLD", label: "Gold" },
  { value: "PLATINUM", label: "Platinum" },
];

export function emptyCustomerForm(defaultBranchId = "") {
  return {
    fullName: "",
    phone: "",
    email: "",
    addressLine1: "",
    city: "",
    state: "",
    postalCode: "",
    branchId: defaultBranchId,
    segment: "REGULAR",
    loyaltyTier: "BRONZE",
    loyaltyPoints: 0,
    notes: "",
    isActive: true,
  };
}

export function customerToForm(customer) {
  return {
    fullName: customer?.fullName || "",
    phone: customer?.phone || "",
    email: customer?.email || "",
    addressLine1: customer?.addressLine1 || "",
    city: customer?.city || "",
    state: customer?.state || "",
    postalCode: customer?.postalCode || "",
    branchId: customer?.branchId || "",
    segment: customer?.segment || "REGULAR",
    loyaltyTier: customer?.loyaltyTier || "BRONZE",
    loyaltyPoints: customer?.loyaltyPoints ?? 0,
    notes: customer?.notes || "",
    isActive: customer?.isActive !== false,
  };
}

const INPUT_CLASS =
  "mt-1 w-full rounded-xl border border-border bg-surface px-3.5 py-2 text-sm text-ink placeholder:text-ink-subtle focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20 disabled:cursor-not-allowed disabled:bg-surface-muted/60 disabled:text-ink-muted";

export function CustomerFormFields({
  form,
  onChange,
  branches = [],
  isBusinessWide = true,
  disabled = false,
}) {
  function setField(key, value) {
    onChange({ ...form, [key]: value });
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div>
        <label className="block text-xs font-semibold text-ink">
          Full Name <span className="text-danger-600">*</span>
        </label>
        <input
          type="text"
          required
          minLength={2}
          maxLength={120}
          disabled={disabled}
          value={form.fullName}
          onChange={(e) => setField("fullName", e.target.value)}
          placeholder="e.g., Meenakshi Sundaram"
          className={INPUT_CLASS}
        />
      </div>

      <div>
        <label className="block text-xs font-semibold text-ink">
          Phone <span className="text-danger-600">*</span>
        </label>
        <input
          type="tel"
          required
          disabled={disabled}
          value={form.phone}
          onChange={(e) => setField("phone", e.target.value)}
          placeholder="+919876543210"
          className={INPUT_CLASS}
        />
      </div>

      <div>
        <label className="block text-xs font-semibold text-ink">Email</label>
        <input
          type="email"
          disabled={disabled}
          value={form.email}
          onChange={(e) => setField("email", e.target.value)}
          placeholder="customer@example.com"
          className={INPUT_CLASS}
        />
      </div>

      <div>
        <label className="block text-xs font-semibold text-ink">Home Branch</label>
        <select
          disabled={disabled}
          value={form.branchId}
          onChange={(e) => setField("branchId", e.target.value)}
          className={INPUT_CLASS}
        >
          {isBusinessWide ? <option value="">All Branches / Unassigned</option> : null}
          {branches.map((b) => (
            <option key={b.id} value={b.id}>
              {b.code} · {b.name}
            </option>
          ))}
        </select>
      </div>

      <div className="sm:col-span-2">
        <label className="block text-xs font-semibold text-ink">Address Line 1</label>
        <input
          type="text"
          maxLength={255}
          disabled={disabled}
          value={form.addressLine1}
          onChange={(e) => setField("addressLine1", e.target.value)}
          placeholder="Street address, apartment, landmark"
          className={INPUT_CLASS}
        />
      </div>

      <div>
        <label className="block text-xs font-semibold text-ink">City</label>
        <input
          type="text"
          maxLength={100}
          disabled={disabled}
          value={form.city}
          onChange={(e) => setField("city", e.target.value)}
          placeholder="Chennai"
          className={INPUT_CLASS}
        />
      </div>

      <div>
        <label className="block text-xs font-semibold text-ink">State</label>
        <input
          type="text"
          maxLength={100}
          disabled={disabled}
          value={form.state}
          onChange={(e) => setField("state", e.target.value)}
          placeholder="Tamil Nadu"
          className={INPUT_CLASS}
        />
      </div>

      <div>
        <label className="block text-xs font-semibold text-ink">Postal Code</label>
        <input
          type="text"
          maxLength={20}
          disabled={disabled}
          value={form.postalCode}
          onChange={(e) => setField("postalCode", e.target.value)}
          placeholder="600001"
          className={INPUT_CLASS}
        />
      </div>

      <div>
        <label className="block text-xs font-semibold text-ink">Customer Segment</label>
        <select
          disabled={disabled}
          value={form.segment}
          onChange={(e) => setField("segment", e.target.value)}
          className={INPUT_CLASS}
        >
          {SEGMENT_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-xs font-semibold text-ink">Loyalty Tier</label>
        <select
          disabled={disabled}
          value={form.loyaltyTier}
          onChange={(e) => setField("loyaltyTier", e.target.value)}
          className={INPUT_CLASS}
        >
          {LOYALTY_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-xs font-semibold text-ink">Loyalty Points</label>
        <input
          type="number"
          min={0}
          step={1}
          disabled={disabled}
          value={form.loyaltyPoints}
          onChange={(e) => setField("loyaltyPoints", Number(e.target.value) || 0)}
          className={INPUT_CLASS}
        />
      </div>

      <div className="sm:col-span-2">
        <label className="block text-xs font-semibold text-ink">CRM Notes</label>
        <textarea
          rows={3}
          maxLength={2000}
          disabled={disabled}
          value={form.notes}
          onChange={(e) => setField("notes", e.target.value)}
          placeholder="Preferences, delivery instructions, or account notes..."
          className={INPUT_CLASS}
        />
      </div>

      <div className="sm:col-span-2">
        <label className="inline-flex cursor-pointer items-center gap-2.5 text-xs font-semibold text-ink">
          <input
            type="checkbox"
            disabled={disabled}
            checked={Boolean(form.isActive)}
            onChange={(e) => setField("isActive", e.target.checked)}
            className="h-4 w-4 rounded border-border text-brand-600 focus:ring-brand-600"
          />
          Customer is Active
        </label>
      </div>
    </div>
  );
}
