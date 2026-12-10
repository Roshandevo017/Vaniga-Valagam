"use client";

export function emptySupplierForm(defaultBranchId = "") {
  return {
    companyName: "",
    contactPerson: "",
    phone: "",
    email: "",
    addressLine1: "",
    city: "",
    state: "",
    postalCode: "",
    country: "IN",
    taxIdentifier: "",
    branchId: defaultBranchId,
    notes: "",
    isActive: true,
  };
}

export function supplierToForm(supplier) {
  return {
    companyName: supplier?.companyName || "",
    contactPerson: supplier?.contactPerson || "",
    phone: supplier?.phone || "",
    email: supplier?.email || "",
    addressLine1: supplier?.addressLine1 || "",
    city: supplier?.city || "",
    state: supplier?.state || "",
    postalCode: supplier?.postalCode || "",
    country: supplier?.country || "IN",
    taxIdentifier: supplier?.taxIdentifier || "",
    branchId: supplier?.branchId || "",
    notes: supplier?.notes || "",
    isActive: supplier?.isActive !== false,
  };
}

const INPUT_CLASS =
  "mt-1 w-full rounded-xl border border-border bg-surface px-3.5 py-2 text-sm text-ink placeholder:text-ink-subtle focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20 disabled:cursor-not-allowed disabled:bg-surface-muted/60 disabled:text-ink-muted";

export function SupplierFormFields({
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
          Company Name <span className="text-danger-600">*</span>
        </label>
        <input
          type="text"
          required
          minLength={2}
          maxLength={140}
          disabled={disabled}
          value={form.companyName}
          onChange={(e) => setField("companyName", e.target.value)}
          placeholder="e.g., Kaveri Agro Distributors"
          className={INPUT_CLASS}
        />
      </div>

      <div>
        <label className="block text-xs font-semibold text-ink">Contact Person</label>
        <input
          type="text"
          maxLength={120}
          disabled={disabled}
          value={form.contactPerson}
          onChange={(e) => setField("contactPerson", e.target.value)}
          placeholder="e.g., Senthil Nathan"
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
          placeholder="sales@supplier.com"
          className={INPUT_CLASS}
        />
      </div>

      <div>
        <label className="block text-xs font-semibold text-ink">
          Tax / GST Identification
        </label>
        <input
          type="text"
          maxLength={60}
          disabled={disabled}
          value={form.taxIdentifier}
          onChange={(e) => setField("taxIdentifier", e.target.value.toUpperCase())}
          placeholder="33ABCDE1234F1Z5"
          className={`${INPUT_CLASS} font-mono uppercase`}
        />
      </div>

      <div>
        <label className="block text-xs font-semibold text-ink">Branch Scope</label>
        <select
          disabled={disabled}
          value={form.branchId}
          onChange={(e) => setField("branchId", e.target.value)}
          className={INPUT_CLASS}
        >
          {isBusinessWide ? <option value="">All Branches</option> : null}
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
          placeholder="Warehouse or office street address"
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
          placeholder="Madurai"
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
          placeholder="625001"
          className={INPUT_CLASS}
        />
      </div>

      <div>
        <label className="block text-xs font-semibold text-ink">Country (2-letter ISO)</label>
        <input
          type="text"
          maxLength={2}
          disabled={disabled}
          value={form.country}
          onChange={(e) => setField("country", e.target.value.toUpperCase())}
          placeholder="IN"
          className={`${INPUT_CLASS} uppercase`}
        />
      </div>

      <div className="sm:col-span-2">
        <label className="block text-xs font-semibold text-ink">Supplier Notes</label>
        <textarea
          rows={3}
          maxLength={2000}
          disabled={disabled}
          value={form.notes}
          onChange={(e) => setField("notes", e.target.value)}
          placeholder="Payment terms, delivery schedule, or quality notes..."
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
          Supplier is Active
        </label>
      </div>
    </div>
  );
}
