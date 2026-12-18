"use client";

import { useTranslation } from "@/components/providers/LanguageProvider";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { formatPlanName } from "@/lib/subscription/formatPlanName";
import { useSyncedFlash } from "@/components/providers/FlashNotificationProvider";
import { CardSkeleton, TableSkeleton } from "@/components/ui/LoadingState";

const TABS = [
  "Overview",
  "Online Shop Specifications",
  "Branches",
  "Employees",
  "Customers",
  "Subscription",
  "Payment History",
  "Activity History",
];

export function AdminBusinessDetailClient({ businessId }) {
  const { currentLanguage: uiLanguage, formatDecimal, t: ui, translateStatus: localStatus } = useTranslation();
  const [detail, setDetail] = useState(null);
  const [activeTab, setActiveTab] = useState("Overview");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [shopSpecsState, setShopSpecsState] = useState(null);
  const [shopSpecsLoading, setShopSpecsLoading] = useState(false);
  const [shopSpecsSaving, setShopSpecsSaving] = useState(false);
  const [shopSpecsMsg, setShopSpecsMsg] = useState("");
  useSyncedFlash(error, shopSpecsMsg);

  const loadShopSpecs = useCallback(async () => {
    setShopSpecsLoading(true);
    try {
      const res = await fetch(`/api/v1/admin/businesses/${businessId}/shop-specs`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setShopSpecsState(json.data);
      }
    } catch {
      // handled on tab view
    } finally {
      setShopSpecsLoading(false);
    }
  }, [businessId]);

  const saveShopSpecs = async (e) => {
    e.preventDefault();
    if (!shopSpecsState?.specs) return;
    setShopSpecsSaving(true);
    setError("");
    setShopSpecsMsg("");
    try {
      const res = await fetch(`/api/v1/admin/businesses/${businessId}/shop-specs`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ specs: shopSpecsState.specs }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || "Unable to save online shop specifications.");
      }
      setShopSpecsState((prev) => (prev ? { ...prev, specs: json.data.specs } : prev));
      setShopSpecsMsg("Online Shop specifications saved.");
    } catch (err) {
      setError(err.message || "Unable to save online shop specifications.");
    } finally {
      setShopSpecsSaving(false);
    }
  };

  const loadDetail = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/v1/admin/businesses/${businessId}`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || "Failed to load business details.");
      }
      setDetail(json.data);
    } catch (err) {
      setError(err.message || "Failed to load business details.");
    } finally {
      setLoading(false);
    }
  }, [businessId]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  useEffect(() => {
    if (activeTab === "Online Shop Specifications" && !shopSpecsState && !shopSpecsLoading) {
      loadShopSpecs();
    }
  }, [activeTab, shopSpecsState, shopSpecsLoading, loadShopSpecs]);

  if (loading) {
    return (
      <div className="space-y-4">
        <CardSkeleton count={4} />
        <TableSkeleton rows={4} columns={4} />
      </div>
    );
  }

  if (error || !detail) {
    return (
      <div className="space-y-3">
        <Link href="/admin/businesses" className="text-sm font-semibold text-brand-700 hover:underline">
          &larr; Back to Businesses
        </Link>
      </div>
    );
  }

  const { business, branches, employees, customers, subscriptions, payments, activityLogs } = detail;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/admin/businesses" className="text-sm font-semibold text-brand-700 hover:underline">
          &larr; Back to Businesses
        </Link>
        <span className="rounded-full bg-brand-50 px-3 py-1 text-xs font-bold text-brand-700">
          {ui("operations.status")}: {localStatus(business.status)}
        </span>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1.5 rounded-2xl border border-border bg-surface p-1.5">
        {TABS.map((tab) => (
          <button aria-pressed={activeTab === tab}
            key={tab}
            type="button"
            onClick={() => setActiveTab(tab)}
            className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
              activeTab === tab
                ? "bg-brand-600 text-white"
                : "text-ink-muted hover:bg-brand-50 hover:text-brand-700"
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {activeTab === "Overview" ? (
        <div className="rounded-[var(--radius-xl)] border border-border bg-surface p-6 shadow-[var(--shadow-card)]">
          <h2 className="text-xl font-bold text-ink">{business.name}</h2>
          <p className="mt-1 text-xs text-ink-muted">
            {business.email} &bull; {business.phone || "No phone"} &bull; GST: {business.taxIdentifier || "None"}
          </p>
          <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-xs font-semibold uppercase text-ink-subtle">{ui("operations.address")}</dt>
              <dd className="mt-1 text-ink">
                {[business.addressLine1, business.city, business.state, business.postalCode].filter(Boolean).join(", ")}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase text-ink-subtle">Counts</dt>
              <dd className="mt-1 text-ink">
                {branches.length} branches &bull; {employees.length} {ui("navigation.items.employees")} • {customers.length} {ui("navigation.items.customers")}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase text-ink-subtle">{ui("operations.registered")}</dt>
              <dd className="mt-1 text-ink">{new Date(business.createdAt).toLocaleString(uiLanguage.locale)}</dd>
            </div>
          </dl>
        </div>
      ) : null}

      {activeTab === "Online Shop Specifications" ? (
        <div className="space-y-5 rounded-[var(--radius-xl)] border border-border bg-surface p-6 shadow-[var(--shadow-card)]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
            <div>
              <h2 className="font-display text-lg font-bold text-ink">
                Online Shop Specifications
              </h2>
              <p className="text-xs text-ink-muted">
                Configure storefront capabilities, theme permissions, customer features, and plan limits for {business.name}.
              </p>
            </div>
            {shopSpecsState?.subscription ? (
              <span className="rounded-full border border-border bg-porcelain px-3 py-1 text-xs font-semibold text-ink">
                Plan: {formatPlanName(shopSpecsState.subscription.planCode)} ({shopSpecsState.subscription.hasOnlineShopFeature ? "ONLINE_SHOP Active" : "ONLINE_SHOP Disabled"})
              </span>
            ) : null}
          </div>

          {shopSpecsLoading ? (
            <CardSkeleton count={2} />
          ) : !shopSpecsState?.hasStore ? (
            <div className="rounded-xl border border-dashed border-border-strong bg-porcelain p-6 text-center text-xs text-ink-muted">
              This business has not initialized an Online Shop yet. Once the business creates its store in Business Admin &gt; Online Shop, specifications can be customized here.
            </div>
          ) : (
            <form onSubmit={saveShopSpecs} className="space-y-6 text-xs">
              {/* Storefront & Location */}
              <section className="space-y-3 border-b border-border pb-4">
                <h3 className="text-sm font-bold text-ink">Branch &amp; Location Features</h3>
                <div className="grid gap-3 sm:grid-cols-3">
                  {[
                    ["autoDetectNearest", "Auto-detect nearest branch"],
                    ["allowManualBranchSwitch", "Allow manual branch switching"],
                    ["showBranchMap", "Show interactive branch map"],
                    ["allowBranchSpecificCatalog", "Branch-specific catalog"],
                    ["allowBranchInventory", "Branch-level inventory"],
                  ].map(([key, label]) => (
                    <label key={key} className="flex cursor-pointer items-center gap-2 rounded-xl border border-border bg-porcelain px-3 py-2.5 font-medium text-ink">
                      <input
                        type="checkbox"
                        checked={Boolean(shopSpecsState.specs.location[key])}
                        onChange={(e) =>
                          setShopSpecsState((p) => ({
                            ...p,
                            specs: {
                              ...p.specs,
                              location: { ...p.specs.location, [key]: e.target.checked },
                            },
                          }))
                        }
                        className="h-4 w-4 accent-brand-600"
                      />
                      <span>{label}</span>
                    </label>
                  ))}
                </div>
              </section>

              {/* Themes & Branding */}
              <section className="space-y-3 border-b border-border pb-4">
                <h3 className="text-sm font-bold text-ink">Themes &amp; Branding</h3>
                <div className="flex flex-wrap gap-2">
                  {[
                    ["aurelia", "AURELIA (Luxury Editorial)"],
                    ["nexora", "NEXORA (Modern Marketplace)"],
                    ["velora", "VELORA (Fashion & Lifestyle)"],
                    ["techvant", "TECHVANT (Technology Store)"],
                    ["popmart", "POPMART (Contemporary Retail)"],
                  ].map(([id, label]) => {
                    const checked = shopSpecsState.specs.themes.allowedThemes.includes(id);
                    return (
                      <label key={id} className="flex cursor-pointer items-center gap-2 rounded-xl border border-border bg-porcelain px-3 py-2 font-medium text-ink">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            const next = e.target.checked
                              ? [...new Set([...shopSpecsState.specs.themes.allowedThemes, id])]
                              : shopSpecsState.specs.themes.allowedThemes.filter((t) => t !== id);
                            if (next.length === 0) return;
                            setShopSpecsState((p) => ({
                              ...p,
                              specs: {
                                ...p.specs,
                                themes: { ...p.specs.themes, allowedThemes: next },
                              },
                            }));
                          }}
                          className="h-4 w-4 accent-brand-600"
                        />
                        <span>{label}</span>
                      </label>
                    );
                  })}
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-border bg-porcelain px-3 py-2.5 font-medium text-ink">
                    <input
                      type="checkbox"
                      checked={Boolean(shopSpecsState.specs.themes.allowCustomColors)}
                      onChange={(e) =>
                        setShopSpecsState((p) => ({
                          ...p,
                          specs: { ...p.specs, themes: { ...p.specs.themes, allowCustomColors: e.target.checked } },
                        }))
                      }
                      className="h-4 w-4 accent-brand-600"
                    />
                    <span>Allow custom brand colors</span>
                  </label>
                  <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-border bg-porcelain px-3 py-2.5 font-medium text-ink">
                    <input
                      type="checkbox"
                      checked={Boolean(shopSpecsState.specs.branding.allowCustomLogo)}
                      onChange={(e) =>
                        setShopSpecsState((p) => ({
                          ...p,
                          specs: { ...p.specs, branding: { ...p.specs.branding, allowCustomLogo: e.target.checked } },
                        }))
                      }
                      className="h-4 w-4 accent-brand-600"
                    />
                    <span>Allow custom logo</span>
                  </label>
                  <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-border bg-porcelain px-3 py-2.5 font-medium text-ink">
                    <input
                      type="checkbox"
                      checked={Boolean(shopSpecsState.specs.branding.allowCustomBanners)}
                      onChange={(e) =>
                        setShopSpecsState((p) => ({
                          ...p,
                          specs: { ...p.specs, branding: { ...p.specs.branding, allowCustomBanners: e.target.checked } },
                        }))
                      }
                      className="h-4 w-4 accent-brand-600"
                    />
                    <span>Allow promotional banners</span>
                  </label>
                  <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-border bg-porcelain px-3 py-2.5 font-medium text-ink">
                    <input
                      type="checkbox"
                      checked={shopSpecsState.specs.themes.allowPublishing !== false}
                      onChange={(e) =>
                        setShopSpecsState((p) => ({
                          ...p,
                          specs: { ...p.specs, themes: { ...p.specs.themes, allowPublishing: e.target.checked } },
                        }))
                      }
                      className="h-4 w-4 accent-brand-600"
                    />
                    <span>Allow storefront publishing</span>
                  </label>
                </div>
              </section>

              {/* Shopping & Customer Features */}
              <section className="space-y-3 border-b border-border pb-4">
                <h3 className="text-sm font-bold text-ink">Shopping &amp; Customer Features</h3>
                <div className="grid gap-3 sm:grid-cols-3">
                  {[
                    ["shopping", "allowCart", "Cart & Checkout"],
                    ["shopping", "allowComparison", "Product Comparison"],
                    ["shopping", "allowWishlist", "Customer Wishlist"],
                    ["shopping", "allowReviews", "Product Reviews"],
                    ["shopping", "allowCoupons", "Coupons & Promo Codes"],
                    ["customerFeatures", "allowCustomerLogin", "Customer Login"],
                    ["customerFeatures", "addressBook", "Multi-Address Book"],
                    ["customerFeatures", "giftDelivery", "Gift Delivery"],
                    ["customerFeatures", "giftPackaging", "Gift Packaging Option"],
                    ["customerFeatures", "allowOrderHistory", "Customer Order History"],
                  ].map(([group, key, label]) => (
                    <label key={`${group}.${key}`} className="flex cursor-pointer items-center gap-2 rounded-xl border border-border bg-porcelain px-3 py-2.5 font-medium text-ink">
                      <input
                        type="checkbox"
                        checked={Boolean(shopSpecsState.specs[group][key])}
                        onChange={(e) =>
                          setShopSpecsState((p) => ({
                            ...p,
                            specs: {
                              ...p.specs,
                              [group]: { ...p.specs[group], [key]: e.target.checked },
                            },
                          }))
                        }
                        className="h-4 w-4 accent-brand-600"
                      />
                      <span>{label}</span>
                    </label>
                  ))}
                </div>
              </section>

              {/* Delivery, Payments & Limits */}
              <section className="space-y-3">
                <h3 className="text-sm font-bold text-ink">Delivery, Payments &amp; Plan Limits</h3>
                <div className="grid gap-3 sm:grid-cols-4">
                  {[
                    ["delivery", "allowHomeDelivery", "Home Delivery"],
                    ["delivery", "allowStorePickup", "Store Pickup"],
                    ["delivery", "allowDeliveryCharges", "Delivery Charges"],
                    ["payments", "allowCod", "Cash on Delivery (COD)"],
                    ["payments", "allowMockOnline", "Dev Sandbox Payments"],
                  ].map(([group, key, label]) => (
                    <label key={`${group}.${key}`} className="flex cursor-pointer items-center gap-2 rounded-xl border border-border bg-porcelain px-3 py-2.5 font-medium text-ink">
                      <input
                        type="checkbox"
                        checked={Boolean(shopSpecsState.specs[group][key])}
                        onChange={(e) =>
                          setShopSpecsState((p) => ({
                            ...p,
                            specs: {
                              ...p.specs,
                              [group]: { ...p.specs[group], [key]: e.target.checked },
                            },
                          }))
                        }
                        className="h-4 w-4 accent-brand-600"
                      />
                      <span>{label}</span>
                    </label>
                  ))}
                </div>

                <div className="grid gap-4 pt-2 sm:grid-cols-3">
                  <label className="block">
                    <span className="block font-semibold text-ink-muted">Max Promotional Banners</span>
                    <input
                      type="number"
                      min={1}
                      max={50}
                      value={shopSpecsState.specs.limits.maxBanners}
                      onChange={(e) =>
                        setShopSpecsState((p) => ({
                          ...p,
                          specs: {
                            ...p.specs,
                            limits: { ...p.specs.limits, maxBanners: Number(e.target.value || 1) },
                          },
                        }))
                      }
                      className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-ink"
                    />
                  </label>
                  <label className="block">
                    <span className="block font-semibold text-ink-muted">Max Custom Store Pages</span>
                    <input
                      type="number"
                      min={1}
                      max={50}
                      value={shopSpecsState.specs.limits.maxCustomPages}
                      onChange={(e) =>
                        setShopSpecsState((p) => ({
                          ...p,
                          specs: {
                            ...p.specs,
                            limits: { ...p.specs.limits, maxCustomPages: Number(e.target.value || 1) },
                          },
                        }))
                      }
                      className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-ink"
                    />
                  </label>
                  <label className="block">
                    <span className="block font-semibold text-ink-muted">Max Branches</span>
                    <input
                      type="number"
                      min={1}
                      max={200}
                      value={shopSpecsState.specs.limits.maxBranches ?? 10}
                      onChange={(e) =>
                        setShopSpecsState((p) => ({
                          ...p,
                          specs: {
                            ...p.specs,
                            limits: { ...p.specs.limits, maxBranches: Number(e.target.value || 1) },
                          },
                        }))
                      }
                      className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-ink"
                    />
                  </label>
                  <label className="block">
                    <span className="block font-semibold text-ink-muted">Max Online Products</span>
                    <input
                      type="number"
                      min={1}
                      max={100000}
                      value={shopSpecsState.specs.limits.maxProducts ?? 2000}
                      onChange={(e) =>
                        setShopSpecsState((p) => ({
                          ...p,
                          specs: {
                            ...p.specs,
                            limits: { ...p.specs.limits, maxProducts: Number(e.target.value || 1) },
                          },
                        }))
                      }
                      className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-ink"
                    />
                  </label>
                  <label className="block">
                    <span className="block font-semibold text-ink-muted">Storage Limit (MB)</span>
                    <input
                      type="number"
                      min={50}
                      max={51200}
                      value={shopSpecsState.specs.limits.maxStorageMb ?? 1024}
                      onChange={(e) =>
                        setShopSpecsState((p) => ({
                          ...p,
                          specs: {
                            ...p.specs,
                            limits: { ...p.specs.limits, maxStorageMb: Number(e.target.value || 50) },
                          },
                        }))
                      }
                      className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-ink"
                    />
                  </label>
                </div>
              </section>

              <div className="flex justify-end border-t border-border pt-4">
                <button
                  type="submit"
                  disabled={shopSpecsSaving}
                  className="rounded-xl bg-brand-600 px-5 py-2.5 text-xs font-semibold text-white shadow-card transition hover:bg-brand-700 disabled:opacity-50"
                >
                  {shopSpecsSaving ? "Saving..." : "Save Specifications"}
                </button>
              </div>
            </form>
          )}
        </div>
      ) : null}

      {activeTab === "Branches" ? (
        <div tabIndex={0} className="overflow-x-auto rounded-[var(--radius-xl)] border border-border bg-surface shadow-[var(--shadow-card)]">
          <table className="min-w-full divide-y divide-border text-left text-xs">
            <thead className="bg-surface-subtle font-semibold uppercase text-ink-subtle">
              <tr><th scope="col" className="px-4 py-3">{ui("tables.name")}</th><th scope="col" className="px-4 py-3">{ui("operations.code")}</th><th scope="col" className="px-4 py-3">{ui("branches.city")}</th><th scope="col" className="px-4 py-3">{ui("operations.status")}</th></tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {branches.map((b) => (
                <tr key={b.id}><td className="px-4 py-3 font-semibold">{b.name}</td><td className="px-4 py-3 font-mono">{b.code}</td><td className="px-4 py-3">{b.city}</td><td className="px-4 py-3">{b.isActive ? ui("statuses.ACTIVE") : ui("statuses.INACTIVE")}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {activeTab === "Employees" ? (
        <div tabIndex={0} className="overflow-x-auto rounded-[var(--radius-xl)] border border-border bg-surface shadow-[var(--shadow-card)]">
          <table className="min-w-full divide-y divide-border text-left text-xs">
            <thead className="bg-surface-subtle font-semibold uppercase text-ink-subtle">
              <tr><th scope="col" className="px-4 py-3">{ui("tables.name")}</th><th scope="col" className="px-4 py-3">{ui("landing.public.email")}</th><th scope="col" className="px-4 py-3">{ui("operations.roles")}</th><th scope="col" className="px-4 py-3">{ui("operations.status")}</th></tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {employees.map((e) => (
                <tr key={e.id}><td className="px-4 py-3 font-semibold">{e.user?.fullName}</td><td className="px-4 py-3">{e.user?.email}</td><td className="px-4 py-3 font-mono">{e.roles.join(", ")}</td><td className="px-4 py-3">{e.isActive ? ui("statuses.ACTIVE") : ui("statuses.INACTIVE")}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {activeTab === "Customers" ? (
        <div tabIndex={0} className="overflow-x-auto rounded-[var(--radius-xl)] border border-border bg-surface shadow-[var(--shadow-card)]">
          <table className="min-w-full divide-y divide-border text-left text-xs">
            <thead className="bg-surface-subtle font-semibold uppercase text-ink-subtle">
              <tr><th scope="col" className="px-4 py-3">{ui("tables.name")}</th><th scope="col" className="px-4 py-3">{ui("landing.public.phone")}</th><th scope="col" className="px-4 py-3">Segment</th><th scope="col" className="px-4 py-3">Orders / Spent</th></tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {customers.length === 0 ? (
                <tr><td colSpan={4} className="px-4 py-6 text-center text-ink-subtle">No customers for this business.</td></tr>
              ) : (
                customers.map((c) => (
                  <tr key={c.id}><td className="px-4 py-3 font-semibold">{c.fullName}</td><td className="px-4 py-3">{c.phone}</td><td className="px-4 py-3">{c.segment}</td><td className="px-4 py-3">{c.totalOrders} / ₹{formatDecimal(Number(c.totalSpent || 0))}</td></tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : null}

      {activeTab === "Subscription" ? (
        <div tabIndex={0} className="overflow-x-auto rounded-[var(--radius-xl)] border border-border bg-surface shadow-[var(--shadow-card)]">
          <table className="min-w-full divide-y divide-border text-left text-xs">
            <thead className="bg-surface-subtle font-semibold uppercase text-ink-subtle">
              <tr><th scope="col" className="px-4 py-3">{ui("operations.plan")}</th><th scope="col" className="px-4 py-3">{ui("operations.cycle")}</th><th scope="col" className="px-4 py-3">{ui("operations.status")}</th><th scope="col" className="px-4 py-3">Expiry</th></tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {subscriptions.map((s) => (
                <tr key={s.id}><td className="px-4 py-3 font-semibold">{formatPlanName(s.planCode)}</td><td className="px-4 py-3">{s.billingCycle}</td><td className="px-4 py-3">{localStatus(s.status)}</td><td className="px-4 py-3">{s.endsAt ? new Date(s.endsAt).toLocaleDateString(uiLanguage.locale) : "-"}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {activeTab === "Payment History" ? (
        <div tabIndex={0} className="overflow-x-auto rounded-[var(--radius-xl)] border border-border bg-surface shadow-[var(--shadow-card)]">
          <table className="min-w-full divide-y divide-border text-left text-xs">
            <thead className="bg-surface-subtle font-semibold uppercase text-ink-subtle">
              <tr><th scope="col" className="px-4 py-3">{ui("operations.plan")}</th><th scope="col" className="px-4 py-3">{ui("operations.amount")}</th><th scope="col" className="px-4 py-3">{ui("operations.provider")}</th><th scope="col" className="px-4 py-3">{ui("operations.status")}</th><th scope="col" className="px-4 py-3">{ui("operations.date")}</th></tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {payments.length === 0 ? (
                <tr><td colSpan={5} className="px-4 py-6 text-center text-ink-subtle">No payment records.</td></tr>
              ) : (
                payments.map((p) => (
                  <tr key={p.id}><td className="px-4 py-3 font-semibold">{formatPlanName(p.planCode)}</td><td className="px-4 py-3">₹{formatDecimal(Number(p.amount || 0))}</td><td className="px-4 py-3">{p.provider}</td><td className="px-4 py-3">{localStatus(p.status)}</td><td className="px-4 py-3">{new Date(p.createdAt).toLocaleDateString(uiLanguage.locale)}</td></tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : null}

      {activeTab === "Activity History" ? (
        <div tabIndex={0} className="overflow-x-auto rounded-[var(--radius-xl)] border border-border bg-surface shadow-[var(--shadow-card)]">
          <table className="min-w-full divide-y divide-border text-left text-xs">
            <thead className="bg-surface-subtle font-semibold uppercase text-ink-subtle">
              <tr><th scope="col" className="px-4 py-3">{ui("operations.action")}</th><th scope="col" className="px-4 py-3">Summary</th><th scope="col" className="px-4 py-3">{ui("operations.reason")}</th><th scope="col" className="px-4 py-3">{ui("operations.admin")}</th><th scope="col" className="px-4 py-3">{ui("operations.date")}</th></tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {activityLogs.length === 0 ? (
                <tr><td colSpan={5} className="px-4 py-6 text-center text-ink-subtle">No administrative logs for this business.</td></tr>
              ) : (
                activityLogs.map((l) => (
                  <tr key={l.id}><td className="px-4 py-3 font-mono font-semibold text-brand-700">{l.action}</td><td className="px-4 py-3">{l.summary}</td><td className="px-4 py-3">{l.reason || "-"}</td><td className="px-4 py-3">{l.actor?.fullName || "Super Admin"}</td><td className="px-4 py-3">{new Date(l.createdAt).toLocaleString(uiLanguage.locale)}</td></tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}
