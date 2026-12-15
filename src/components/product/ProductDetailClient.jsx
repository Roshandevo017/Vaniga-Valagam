"use client";

import { useTranslation } from "@/components/providers/LanguageProvider";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { emptyProductForm, ProductFormFields, productToForm } from "./ProductFormFields";
import { useSyncedFlash } from "@/components/providers/FlashNotificationProvider";

export function ProductDetailClient({ productId }) {
  const { formatDecimal, t: ui } = useTranslation();
  const [product, setProduct] = useState(null);
  const [categories, setCategories] = useState([]);
  const [branches, setBranches] = useState([]);
  const [permissions, setPermissions] = useState({ canWrite: false, isBusinessWide: true });
  const [form, setForm] = useState(emptyProductForm());

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  useSyncedFlash(error, feedback);

  const loadProduct = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [detailRes, listRes] = await Promise.all([
        fetch(`/api/v1/products/${productId}`, { cache: "no-store" }),
        fetch("/api/v1/products?pageSize=1", { cache: "no-store" }),
      ]);
      const detailJson = await detailRes.json();
      if (!detailRes.ok || !detailJson.success) {
        setError(detailJson?.error?.message || "Unable to load product.");
        setProduct(null);
        return;
      }
      setProduct(detailJson.data.product);
      setForm(productToForm(detailJson.data.product));
      if (detailJson.data.permissions) setPermissions(detailJson.data.permissions);

      if (listRes.ok) {
        const listJson = await listRes.json();
        if (listJson?.data?.categories) setCategories(listJson.data.categories);
        if (listJson?.data?.branches) setBranches(listJson.data.branches);
      }
    } catch {
      setError("Network error while loading product.");
    } finally {
      setLoading(false);
    }
  }, [productId]);

  useEffect(() => {
    loadProduct();
  }, [loadProduct]);

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    setError("");
    setFeedback("");

    try {
      const parsedCost = form.costPrice === "" ? NaN : Number(form.costPrice);
      const parsedSelling = form.sellingPrice === "" ? NaN : Number(form.sellingPrice);
      if (!Number.isFinite(parsedCost) || parsedCost < 0) {
        setError("Cost price must be a non-negative number.");
        setSaving(false);
        return;
      }
      if (!Number.isFinite(parsedSelling) || parsedSelling < 0) {
        setError("Selling price must be a non-negative number.");
        setSaving(false);
        return;
      }

      const res = await fetch(`/api/v1/products/${productId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          costPrice: parsedCost,
          sellingPrice: parsedSelling,
          variants: Array.isArray(form.variants)
            ? form.variants.map((v) => ({
                ...v,
                costPrice: v.costPrice === "" ? 0 : Number(v.costPrice ?? 0),
                sellingPrice: v.sellingPrice === "" ? 0 : Number(v.sellingPrice ?? 0),
              }))
            : [],
          categoryId: form.categoryId || null,
          branchId: form.branchId || null,
          barcode: form.barcode || null,
          description: form.description || null,
          brand: form.brand || null,
          imageUrl: form.imageUrl || null,
          hsnCode: form.hsnCode || null,
          taxClassification: form.taxClassification || "TAXABLE",
          taxInclusive:
            (form.taxClassification || "TAXABLE") === "TAXABLE"
              ? Boolean(form.taxInclusive)
              : false,
          taxRate:
            (form.taxClassification || "TAXABLE") !== "TAXABLE"
              ? 0
              : form.taxRate === ""
                ? null
                : Number(form.taxRate),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json?.error?.message || "Unable to update product.");
        return;
      }
      setProduct(json.data.product);
      setForm(productToForm(json.data.product));
      setFeedback("Product updated successfully.");
    } catch {
      setError("Network error while saving product.");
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

  if (!product) {
    return (
      <div className="rounded-2xl border border-border bg-surface p-8 text-center">
        <h2 className="text-base font-bold text-ink">Product Unavailable</h2>
        <p className="mt-1 text-sm text-danger-700">{error || "Product not found."}</p>
        <Link
          href="/dashboard/products"
          className="mt-4 inline-block rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white"
        >
          Back to Products
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-[var(--radius-xl)] border border-border bg-surface p-5 shadow-[var(--shadow-card)] sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md bg-surface-muted px-2 py-0.5 font-mono text-xs font-semibold text-ink">
              {product.sku}
            </span>
            <Badge tone="brand">{product.productType}</Badge>
            <Badge tone={product.isActive ? "success" : "neutral"}>
              {product.isActive ? ui("statuses.ACTIVE") : ui("statuses.INACTIVE")}
            </Badge>
          </div>
          <h2 className="mt-2 text-xl font-bold text-ink">{product.name}</h2>
          <p className="mt-1 text-xs text-ink-muted">
            {ui("operations.category")}: {product.category?.name || "Uncategorized"} &middot; Selling:{" "}
            {formatDecimal(Number(product.sellingPrice))} &middot; Cost:{" "}
            {formatDecimal(Number(product.costPrice))}
          </p>
        </div>

        <Link
          href="/dashboard/products"
          className="inline-flex items-center justify-center rounded-xl border border-border px-4 py-2 text-sm font-semibold text-ink hover:bg-surface-muted"
        >
          ← {ui("operations.allProducts")}
        </Link>
      </div>

      <form
        onSubmit={handleSave}
        className="space-y-6 rounded-[var(--radius-xl)] border border-border bg-surface p-5 shadow-[var(--shadow-card)] sm:p-6"
      >
        <div>
          <h3 className="text-base font-bold text-ink">Product Details, Pricing &amp; Tax</h3>
          <p className="text-xs text-ink-muted">
            Edit catalog information, SKU, barcode, pricing, tax rate, and variations.
          </p>
        </div>

        <ProductFormFields
          form={form}
          onChange={setForm}
          categories={categories}
          branches={branches}
          isBusinessWide={permissions.isBusinessWide}
          disabled={!permissions.canWrite || saving}
        />

        {permissions.canWrite ? (
          <div className="flex items-center justify-end gap-3 border-t border-border pt-4">
            <button
              type="button"
              onClick={() => {
                setForm(productToForm(product));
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
    </div>
  );
}
