"use client";

export const UNIT_OPTIONS = ["PCS", "KG", "G", "L", "ML", "BOX", "PACK", "DOZEN", "SET"];
export const TAX_CLASSIFICATION_OPTIONS = [
  { value: "TAXABLE", label: "Taxable (GST Applicable)" },
  { value: "EXEMPT", label: "Exempt (Nil / Exempt Supply)" },
  { value: "ZERO_RATED", label: "Zero-Rated (0% Exports / SEZ)" },
  { value: "NON_GST", label: "Non-GST Supply" },
];
export const GST_SLABS = [0, 5, 12, 18, 28];

export function emptyProductForm(defaultBranchId = "") {
  return {
    name: "",
    sku: "",
    barcode: "",
    description: "",
    brand: "",
    unit: "PCS",
    categoryId: "",
    branchId: defaultBranchId,
    productType: "SIMPLE",
    costPrice: 0,
    sellingPrice: 0,
    taxRate: "",
    taxInclusive: false,
    hsnCode: "",
    taxClassification: "TAXABLE",
    imageUrl: "",
    variants: [],
    isActive: true,
  };
}

export function productToForm(product) {
  return {
    name: product?.name || "",
    sku: product?.sku || "",
    barcode: product?.barcode || "",
    description: product?.description || "",
    brand: product?.brand || "",
    unit: product?.unit || "PCS",
    categoryId: product?.categoryId || "",
    branchId: product?.branchId || "",
    productType: product?.productType || "SIMPLE",
    costPrice: product?.costPrice ?? 0,
    sellingPrice: product?.sellingPrice ?? 0,
    taxRate:
      product?.taxRate !== null && product?.taxRate !== undefined
        ? String(product.taxRate)
        : "",
    taxInclusive: Boolean(product?.taxInclusive),
    hsnCode: product?.hsnCode || "",
    taxClassification: product?.taxClassification || "TAXABLE",
    imageUrl: product?.imageUrl || "",
    variants: Array.isArray(product?.variants) ? product.variants : [],
    isActive: product?.isActive !== false,
  };
}

const INPUT_CLASS =
  "mt-1.5 w-full rounded-[var(--radius-md)] border border-border bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-subtle shadow-xs transition-colors focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20 disabled:cursor-not-allowed disabled:bg-surface-muted/60 disabled:text-ink-muted";

export function ProductFormFields({
  form,
  onChange,
  categories = [],
  branches = [],
  isBusinessWide = true,
  disabled = false,
}) {
  const { t: ui } = useTranslation();
  function setField(key, value) {
    onChange({ ...form, [key]: value });
  }

  function addVariant() {
    const next = [
      ...(form.variants || []),
      {
        name: "",
        sku: "",
        barcode: "",
        costPrice: 0,
        sellingPrice: 0,
      },
    ];
    setField("variants", next);
  }

  function updateVariant(idx, key, val) {
    const next = (form.variants || []).map((v, i) =>
      i === idx ? { ...v, [key]: val } : v
    );
    setField("variants", next);
  }

  function removeVariant(idx) {
    setField(
      "variants",
      (form.variants || []).filter((_, i) => i !== idx)
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className="block min-w-0">
            <span className="block text-xs font-semibold text-ink">
              {ui("operations.productName")} <span className="text-danger-600">*</span>
            </span>
            <input
              type="text"
              required
              minLength={2}
              maxLength={160}
              disabled={disabled}
              value={form.name}
              onChange={(e) => setField("name", e.target.value)}
              placeholder="e.g., Ponni Boiled Rice 5kg"
              className={INPUT_CLASS}
            />
          </label>
        </div>

        <div>
          <label className="block min-w-0">
            <span className="block text-xs font-semibold text-ink">
              {ui("products.sku")} <span className="text-danger-600">*</span>
            </span>
            <input
              type="text"
              required
              minLength={2}
              maxLength={64}
              disabled={disabled}
              value={form.sku}
              onChange={(e) => setField("sku", e.target.value.toUpperCase())}
              placeholder="RICE-PONNI-5KG"
              className={`${INPUT_CLASS} font-mono uppercase`}
            />
          </label>
        </div>

        <div>
          <label className="block min-w-0">
            <span className="block text-xs font-semibold text-ink">{ui("products.barcode")}</span>
            <input
              type="text"
              maxLength={64}
              disabled={disabled}
              value={form.barcode}
              onChange={(e) => setField("barcode", e.target.value)}
              placeholder="8901234567890"
              className={`${INPUT_CLASS} font-mono`}
            />
          </label>
        </div>

        <div>
          <label className="block min-w-0">
            <span className="block text-xs font-semibold text-ink">{ui("operations.category")}</span>
            <select
              disabled={disabled}
              value={form.categoryId}
              onChange={(e) => setField("categoryId", e.target.value)}
              className={INPUT_CLASS}
            >
              <option value="">{ui("operations.uncategorized")}</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} {!c.isActive ? "(Inactive)" : ""}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div>
          <label className="block min-w-0">
            <span className="block text-xs font-semibold text-ink">Branch Scope</span>
            <select
              disabled={disabled}
              value={form.branchId}
              onChange={(e) => setField("branchId", e.target.value)}
              className={INPUT_CLASS}
            >
              {isBusinessWide ? <option value="">{ui("navigation.workspace.allBranches")}</option> : null}
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.code} · {b.name}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div>
          <label className="block min-w-0">
            <span className="block text-xs font-semibold text-ink">{ui("operations.brand")}</span>
            <input
              type="text"
              maxLength={100}
              disabled={disabled}
              value={form.brand}
              onChange={(e) => setField("brand", e.target.value)}
              placeholder="e.g., Vaniga Organics"
              className={INPUT_CLASS}
            />
          </label>
        </div>

        <div>
          <label className="block min-w-0">
            <span className="block text-xs font-semibold text-ink">{ui("operations.unit")}</span>
            <select
              disabled={disabled}
              value={form.unit}
              onChange={(e) => setField("unit", e.target.value)}
              className={INPUT_CLASS}
            >
              {UNIT_OPTIONS.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div>
          <label className="block min-w-0">
            <span className="block text-xs font-semibold text-ink">{ui("operations.productType")}</span>
            <select
              disabled={disabled}
              value={form.productType}
              onChange={(e) => setField("productType", e.target.value)}
              className={INPUT_CLASS}
            >
              <option value="SIMPLE">Simple Product</option>
              <option value="VARIANT">Product with Variations</option>
            </select>
          </label>
        </div>

        <div>
          <label className="block min-w-0">
            <span className="block text-xs font-semibold text-ink">Image URL</span>
            <input
              type="url"
              maxLength={500}
              disabled={disabled}
              value={form.imageUrl}
              onChange={(e) => setField("imageUrl", e.target.value)}
              placeholder="https://example.com/product.jpg"
              className={INPUT_CLASS}
            />
          </label>
        </div>

        <div>
          <label className="block min-w-0">
            <span className="block text-xs font-semibold text-ink">
              {ui("products.costPrice")} <span className="text-danger-600">*</span>
            </span>
            <input
              type="number"
              inputMode="decimal"
              min={0}
              step="0.01"
              required
              disabled={disabled}
              value={form.costPrice}
              onChange={(e) => {
                const raw = e.target.value;
                if (raw === "") {
                  setField("costPrice", "");
                  return;
                }
                if (raw.startsWith("-")) return;
                setField("costPrice", raw);
              }}
              onBlur={(e) => {
                const raw = e.target.value;
                if (raw === "") {
                  setField("costPrice", 0);
                  return;
                }
                const parsed = Number(raw);
                setField("costPrice", Number.isFinite(parsed) && parsed >= 0 ? parsed : 0);
              }}
              className={INPUT_CLASS}
            />
          </label>
        </div>

        <div>
          <label className="block min-w-0">
            <span className="block text-xs font-semibold text-ink">
              {ui("operations.sellingPrice")} <span className="text-danger-600">*</span>
            </span>
            <input
              type="number"
              inputMode="decimal"
              min={0}
              step="0.01"
              required
              disabled={disabled}
              value={form.sellingPrice}
              onChange={(e) => {
                const raw = e.target.value;
                if (raw === "") {
                  setField("sellingPrice", "");
                  return;
                }
                if (raw.startsWith("-")) return;
                setField("sellingPrice", raw);
              }}
              onBlur={(e) => {
                const raw = e.target.value;
                if (raw === "") {
                  setField("sellingPrice", 0);
                  return;
                }
                const parsed = Number(raw);
                setField("sellingPrice", Number.isFinite(parsed) && parsed >= 0 ? parsed : 0);
              }}
              className={INPUT_CLASS}
            />
          </label>
        </div>

        <div className="sm:col-span-2 rounded-xl border border-border bg-surface-muted/40 p-4 space-y-3">
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wide text-ink">
              GST &amp; Tax Settings
            </h4>
            <p className="text-[11px] text-ink-muted">
              Configure HSN/SAC code, tax classification, GST rate slab, and inclusive/exclusive pricing.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block min-w-0">
                <span className="block text-xs font-semibold text-ink">
                  HSN / SAC Code <span className="text-ink-subtle">(4–8 digits)</span>
                </span>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={8}
                  disabled={disabled}
                  value={form.hsnCode || ""}
                  onChange={(e) =>
                    setField("hsnCode", e.target.value.replace(/[^0-9]/g, ""))
                  }
                  placeholder="e.g., 1006 or 85171300"
                  className={`${INPUT_CLASS} font-mono`}
                />
              </label>
            </div>

            <div>
              <label className="block min-w-0">
                <span className="block text-xs font-semibold text-ink">
                  Tax Classification <span className="text-danger-600">*</span>
                </span>
                <select
                  disabled={disabled}
                  value={form.taxClassification || "TAXABLE"}
                  onChange={(e) => {
                    const nextClass = e.target.value;
                    if (nextClass !== "TAXABLE") {
                      onChange({
                        ...form,
                        taxClassification: nextClass,
                        taxRate: "0",
                        taxInclusive: false,
                      });
                    } else {
                      setField("taxClassification", nextClass);
                    }
                  }}
                  className={INPUT_CLASS}
                >
                  {TAX_CLASSIFICATION_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div>
              <label className="block min-w-0">
                <span className="block text-xs font-semibold text-ink">
                  Applicable GST Rate (%)
                </span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step="0.01"
                  disabled={disabled || (form.taxClassification || "TAXABLE") !== "TAXABLE"}
                  value={
                    (form.taxClassification || "TAXABLE") !== "TAXABLE"
                      ? "0"
                      : form.taxRate
                  }
                  onChange={(e) => setField("taxRate", e.target.value)}
                  placeholder="e.g., 5, 12, 18, 28"
                  className={INPUT_CLASS}
                />
              </label>
              {(form.taxClassification || "TAXABLE") === "TAXABLE" && !disabled ? (
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {GST_SLABS.map((slab) => (
                    <button
                      key={slab}
                      type="button"
                      onClick={() => setField("taxRate", String(slab))}
                      className={`rounded-lg border px-2 py-0.5 text-[11px] font-semibold transition ${
                        String(form.taxRate) === String(slab)
                          ? "border-brand-600 bg-brand-600 text-white"
                          : "border-border bg-surface text-ink-muted hover:bg-surface-muted"
                      }`}
                    >
                      {slab}%
                    </button>
                  ))}
                </div>
              ) : null}
            </div>

            <div>
              <label className="block min-w-0">
                <span className="block text-xs font-semibold text-ink">
                  Price Tax Mode
                </span>
                <select
                  disabled={disabled || (form.taxClassification || "TAXABLE") !== "TAXABLE"}
                  value={form.taxInclusive ? "inclusive" : "exclusive"}
                  onChange={(e) =>
                    setField("taxInclusive", e.target.value === "inclusive")
                  }
                  className={INPUT_CLASS}
                >
                  <option value="exclusive">GST-Exclusive (Tax added at billing)</option>
                  <option value="inclusive">GST-Inclusive (Tax included in selling price)</option>
                </select>
              </label>
            </div>
          </div>
        </div>

        <div className="sm:col-span-2">
          <label className="block min-w-0">
            <span className="block text-xs font-semibold text-ink">{ui("operations.description")}</span>
            <textarea
              rows={2}
              maxLength={4000}
              disabled={disabled}
              value={form.description}
              onChange={(e) => setField("description", e.target.value)}
              placeholder="Product specifications or notes..."
              className={INPUT_CLASS}
            />
          </label>
        </div>
      </div>

      {/* Variations Editor */}
      {form.productType === "VARIANT" ? (
        <div className="rounded-xl border border-border bg-surface-muted/40 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wide text-ink">
                Product Variations
              </h4>
              <p className="text-[11px] text-ink-muted">
                Define size, pack, or color variants with unique SKUs.
              </p>
            </div>
            {!disabled ? (
              <button
                type="button"
                onClick={addVariant}
                className="rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-brand-700 hover:bg-brand-50"
              >
                + Add Variant
              </button>
            ) : null}
          </div>

          {(form.variants || []).length === 0 ? (
            <p className="text-xs text-ink-muted">
              No variations added yet. Click &ldquo;+ Add Variant&rdquo; above.
            </p>
          ) : (
            <div className="space-y-2">
              {form.variants.map((v, idx) => (
                <div
                  key={idx}
                  className="grid gap-2 rounded-lg border border-border bg-surface p-3 sm:grid-cols-2 lg:grid-cols-5"
                >
                  <input aria-label="Variant (e.g. 1kg)"
                    type="text"
                    required
                    disabled={disabled}
                    value={v.name || ""}
                    onChange={(e) => updateVariant(idx, "name", e.target.value)}
                    placeholder="Variant (e.g. 1kg)"
                    className="rounded-lg border border-border px-2.5 py-1.5 text-xs text-ink"
                  />
                  <input aria-label="Variant SKU"
                    type="text"
                    required
                    disabled={disabled}
                    value={v.sku || ""}
                    onChange={(e) =>
                      updateVariant(idx, "sku", e.target.value.toUpperCase())
                    }
                    placeholder="Variant SKU"
                    className="rounded-lg border border-border px-2.5 py-1.5 font-mono text-xs uppercase text-ink"
                  />
                  <input
                    type="number"
                    inputMode="decimal"
                    min={0}
                    step="0.01"
                    disabled={disabled}
                    value={v.costPrice ?? 0}
                    onChange={(e) => {
                      const raw = e.target.value;
                      if (raw.startsWith("-")) return;
                      updateVariant(idx, "costPrice", raw === "" ? "" : raw);
                    }}
                    onBlur={(e) => {
                      const raw = e.target.value;
                      const parsed = raw === "" ? 0 : Number(raw);
                      updateVariant(
                        idx,
                        "costPrice",
                        Number.isFinite(parsed) && parsed >= 0 ? parsed : 0
                      );
                    }}
                    placeholder="Cost"
                    className="rounded-lg border border-border px-2.5 py-1.5 text-xs text-ink"
                  />
                  <input
                    type="number"
                    inputMode="decimal"
                    min={0}
                    step="0.01"
                    disabled={disabled}
                    value={v.sellingPrice ?? 0}
                    onChange={(e) => {
                      const raw = e.target.value;
                      if (raw.startsWith("-")) return;
                      updateVariant(idx, "sellingPrice", raw === "" ? "" : raw);
                    }}
                    onBlur={(e) => {
                      const raw = e.target.value;
                      const parsed = raw === "" ? 0 : Number(raw);
                      updateVariant(
                        idx,
                        "sellingPrice",
                        Number.isFinite(parsed) && parsed >= 0 ? parsed : 0
                      );
                    }}
                    placeholder="Selling"
                    className="rounded-lg border border-border px-2.5 py-1.5 text-xs text-ink"
                  />
                  {!disabled ? (
                    <button
                      type="button"
                      onClick={() => removeVariant(idx)}
                      className="rounded-lg border border-border px-2.5 py-1.5 text-xs font-semibold text-danger-700 hover:bg-danger-50"
                    >
                      {ui("operations.remove")}
                    </button>
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </div>
      ) : null}

      <div>
        <label className="inline-flex cursor-pointer items-center gap-2.5 text-xs font-semibold text-ink">
          <input
            type="checkbox"
            disabled={disabled}
            checked={Boolean(form.isActive)}
            onChange={(e) => setField("isActive", e.target.checked)}
            className="h-4 w-4 rounded border-border text-brand-600 focus:ring-brand-600"
          />
          Product is Active (visible in catalog &amp; POS)
        </label>
      </div>
    </div>
  );
}import { useTranslation } from "@/components/providers/LanguageProvider";

