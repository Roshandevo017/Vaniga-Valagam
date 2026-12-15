"use client";

import { useEffect, useMemo, useState } from "react";
import { useFlash } from "@/components/providers/FlashNotificationProvider";
import { useTranslation } from "@/components/providers/LanguageProvider";
import { Badge } from "@/components/ui/Badge";
import {
  normalizeShippingConfig,
  parsePincodeList,
  PINCODE_SERVICEABILITY_MODES,
  resolveShippingQuote,
  SHIPPING_METHOD_TYPES,
} from "@/lib/shop/shipping";

export default function StoreShippingTab({
  shop,
  business,
  branches = [],
  permissions,
  onShopUpdated,
  onNavigateTab,
}) {
  const flash = useFlash();
  const { formatCurrency } = useTranslation();
  const canManage = Boolean(permissions?.canManageSettings);
  const hasStore = Boolean(shop?.id);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [config, setConfig] = useState(() =>
    normalizeShippingConfig({}, shop?.fulfillmentBranchId || branches[0]?.id || null)
  );

  // Live quote tester state
  const [testPin, setTestPin] = useState("");
  const [testState, setTestState] = useState("");
  const [testSubtotal, setTestSubtotal] = useState("500");
  const [testType, setTestType] = useState("DELIVERY");

  useEffect(() => {
    const base = shop?.shippingConfig
      ? shop.shippingConfig
      : normalizeShippingConfig(
          shop?.deliveryConfig || {},
          shop?.fulfillmentBranchId || branches[0]?.id || null
        );
    setConfig({
      ...base,
      defaultFulfillmentBranchId:
        base.defaultFulfillmentBranchId || shop?.fulfillmentBranchId || branches[0]?.id || null,
    });
  }, [shop, branches]);

  const selectedDefaultBranch = useMemo(
    () => branches.find((b) => b.id === config.defaultFulfillmentBranchId) || branches[0] || null,
    [branches, config.defaultFulfillmentBranchId]
  );

  const liveTestQuote = useMemo(
    () =>
      resolveShippingQuote({
        shippingConfig: config,
        branches,
        pincode: testPin,
        state: testState,
        orderSubtotal: Number(testSubtotal || 0),
        fulfillmentType: testType,
      }),
    [config, branches, testPin, testState, testSubtotal, testType]
  );

  const addMethod = () => {
    setConfig((prev) => ({
      ...prev,
      methods: [
        ...prev.methods,
        {
          id: `method-${Date.now()}`,
          name: "Express Delivery",
          type: "EXPRESS",
          isActive: true,
          charge: 80,
          freeAbove: null,
          minOrderAmount: 0,
          estimatedDeliveryText: "Same day / Next day",
          description: "",
        },
      ],
    }));
  };

  const updateMethod = (index, patch) => {
    setConfig((prev) => ({
      ...prev,
      methods: prev.methods.map((m, idx) => (idx === index ? { ...m, ...patch } : m)),
    }));
  };

  const removeMethod = (index) => {
    setConfig((prev) => ({
      ...prev,
      methods: prev.methods.filter((_, idx) => idx !== index),
    }));
  };

  const addZone = () => {
    setConfig((prev) => ({
      ...prev,
      zones: [
        ...prev.zones,
        {
          id: `zone-${Date.now()}`,
          name: `Local Zone ${prev.zones.length + 1}`,
          isActive: true,
          pincodes: [],
          states: [],
          chargeOverride: null,
          freeAboveOverride: null,
          estimatedDeliveryText: "",
          fulfillmentBranchId: null,
        },
      ],
    }));
  };

  const updateZone = (index, patch) => {
    setConfig((prev) => ({
      ...prev,
      zones: prev.zones.map((z, idx) => (idx === index ? { ...z, ...patch } : z)),
    }));
  };

  const removeZone = (index) => {
    setConfig((prev) => ({
      ...prev,
      zones: prev.zones.filter((_, idx) => idx !== index),
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const res = await fetch("/api/v1/shop/shipping", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ shippingConfig: config }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || "Failed to save shipping configuration.");
      }
      flash.success("Storefront shipping & pickup settings saved.");
      if (onShopUpdated) await onShopUpdated();
    } catch (err) {
      const msg = err.message || "Unable to save shipping settings.";
      setError(msg);
      flash.error(msg);
    } finally {
      setSaving(false);
    }
  };

  if (!hasStore) {
    return (
      <div className="rounded-[var(--radius-xl)] border border-border bg-surface p-6 text-center shadow-[var(--shadow-card)]">
        <h2 className="text-base font-semibold text-ink">Create Your Online Store First</h2>
        <p className="mt-1 text-xs text-ink-muted">
          Configure your online store before setting up shipping methods, delivery zones, and pickup branches.
        </p>
        {onNavigateTab ? (
          <button
            type="button"
            onClick={() => onNavigateTab("settings")}
            className="mt-4 rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700"
          >
            Go to Store Configuration
          </button>
        ) : null}
      </div>
    );
  }

  return (
    <form onSubmit={handleSave} className="space-y-6">
      {/* Header & Activation */}
      <div className="flex flex-col gap-4 rounded-[var(--radius-xl)] border border-border bg-surface p-5 shadow-[var(--shadow-card)] sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-semibold text-ink">Shipping &amp; Fulfillment Management</h2>
            <Badge tone={config.isShippingEnabled ? "success" : "neutral"}>
              {config.isShippingEnabled ? "Delivery Active" : "Delivery Disabled"}
            </Badge>
            <Badge tone={config.pickup.isEnabled ? "brand" : "neutral"}>
              {config.pickup.isEnabled ? "Pickup Active" : "Pickup Off"}
            </Badge>
          </div>
          <p className="mt-1 text-xs text-ink-muted">
            Provider-agnostic shipping engine using your active branch addresses ({config.providerCode}).
          </p>
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-border bg-background px-3.5 py-2 text-xs font-semibold text-ink">
          <input
            type="checkbox"
            disabled={!canManage}
            checked={config.isShippingEnabled}
            onChange={(e) =>
              setConfig((p) => ({ ...p, isShippingEnabled: e.target.checked }))
            }
            className="h-4 w-4 accent-brand-600"
          />
          <span>Enable Delivery Shipping</span>
        </label>
      </div>

      {error ? (
        <div role="alert" className="rounded-xl border border-danger-200 bg-danger-50 px-4 py-3 text-xs text-danger dark:bg-danger-50/40">
          {error}
        </div>
      ) : null}

      {/* Branch-Based Fulfillment & Pickup */}
      <section className="grid gap-5 rounded-[var(--radius-xl)] border border-border bg-surface p-5 shadow-[var(--shadow-card)] lg:grid-cols-2">
        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-ink">Branch-Based Fulfillment</h3>
          <label className="block">
            <span className="block text-xs font-semibold text-ink-muted">Default Fulfillment Branch</span>
            <select
              disabled={!canManage || branches.length === 0}
              value={config.defaultFulfillmentBranchId || ""}
              onChange={(e) =>
                setConfig((p) => ({ ...p, defaultFulfillmentBranchId: e.target.value || null }))
              }
              className="mt-1.5 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-ink"
            >
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.code ? `${b.code} · ` : ""}{b.name}
                </option>
              ))}
            </select>
          </label>
          {selectedDefaultBranch ? (
            <div className="rounded-xl border border-border bg-background p-3 text-xs text-ink-muted">
              <p className="font-semibold text-ink">Origin Dispatch Address</p>
              <p className="mt-1">
                {[
                  selectedDefaultBranch.addressLine1 || business?.addressLine1,
                  selectedDefaultBranch.city || business?.city,
                  selectedDefaultBranch.state || business?.state,
                  selectedDefaultBranch.postalCode || business?.postalCode,
                ]
                  .filter(Boolean)
                  .join(", ") || "Address inherited from Business Profile"}
              </p>
              {selectedDefaultBranch.operatingHours || business?.operatingHours ? (
                <p className="mt-1 text-[11px]">
                  Hours: {selectedDefaultBranch.operatingHours || business?.operatingHours}
                </p>
              ) : null}
            </div>
          ) : null}
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-ink">Store Pickup Options</h3>
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-ink">
              <input
                type="checkbox"
                disabled={!canManage}
                checked={config.pickup.isEnabled}
                onChange={(e) =>
                  setConfig((p) => ({
                    ...p,
                    pickup: { ...p.pickup, isEnabled: e.target.checked },
                  }))
                }
                className="h-4 w-4 accent-brand-600"
              />
              <span>Enable Store Pickup</span>
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="block text-xs font-semibold text-ink-muted">Ready Timeframe</span>
              <input
                type="text"
                maxLength={120}
                disabled={!canManage}
                value={config.pickup.readyInText}
                onChange={(e) =>
                  setConfig((p) => ({
                    ...p,
                    pickup: { ...p.pickup, readyInText: e.target.value },
                  }))
                }
                className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-ink"
              />
            </label>
            <label className="block">
              <span className="block text-xs font-semibold text-ink-muted">Pickup Instructions</span>
              <input
                type="text"
                maxLength={300}
                disabled={!canManage}
                value={config.pickup.instructions}
                onChange={(e) =>
                  setConfig((p) => ({
                    ...p,
                    pickup: { ...p.pickup, instructions: e.target.value },
                  }))
                }
                className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-ink"
              />
            </label>
          </div>

          <div className="space-y-1.5">
            <span className="block text-xs font-semibold text-ink-muted">
              Pickup-Enabled Branches (leave unchecked to use default fulfillment branch)
            </span>
            <div className="flex flex-wrap gap-2">
              {branches.map((b) => {
                const checked = config.pickup.branchIds.includes(b.id);
                return (
                  <label
                    key={b.id}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 py-1 text-xs text-ink"
                  >
                    <input
                      type="checkbox"
                      disabled={!canManage}
                      checked={checked}
                      onChange={(e) => {
                        const next = e.target.checked
                          ? [...config.pickup.branchIds, b.id]
                          : config.pickup.branchIds.filter((id) => id !== b.id);
                        setConfig((p) => ({
                          ...p,
                          pickup: { ...p.pickup, branchIds: next },
                        }));
                      }}
                      className="h-3.5 w-3.5 accent-brand-600"
                    />
                    <span>{b.name}</span>
                  </label>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Shipping Methods */}
      <section className="space-y-4 rounded-[var(--radius-xl)] border border-border bg-surface p-5 shadow-[var(--shadow-card)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-ink">Shipping Methods &amp; Charges</h3>
            <p className="text-xs text-ink-muted">
              Define delivery tiers, charges, free shipping thresholds, minimum order rules, and ETAs.
            </p>
          </div>
          {canManage ? (
            <button
              type="button"
              onClick={addMethod}
              className="rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-semibold text-ink hover:bg-surface-muted"
            >
              + Add Method
            </button>
          ) : null}
        </div>

        <div className="space-y-3">
          {config.methods.map((method, idx) => (
            <div
              key={method.id}
              className="grid gap-3 rounded-xl border border-border bg-background p-4 sm:grid-cols-2 lg:grid-cols-6"
            >
              <label className="block">
                <span className="block text-[11px] font-semibold text-ink-muted">Method Name</span>
                <input
                  type="text"
                  disabled={!canManage}
                  value={method.name}
                  onChange={(e) => updateMethod(idx, { name: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs text-ink"
                />
              </label>

              <label className="block">
                <span className="block text-[11px] font-semibold text-ink-muted">Type</span>
                <select
                  disabled={!canManage}
                  value={method.type}
                  onChange={(e) => updateMethod(idx, { type: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs text-ink"
                >
                  {SHIPPING_METHOD_TYPES.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="block text-[11px] font-semibold text-ink-muted">Charge (₹)</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="0"
                  disabled={!canManage || method.type === "FREE_SHIPPING"}
                  value={method.type === "FREE_SHIPPING" ? "0" : (method.charge ?? "")}
                  onChange={(e) => updateMethod(idx, { charge: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs text-ink disabled:opacity-50"
                />
              </label>

              <label className="block">
                <span className="block text-[11px] font-semibold text-ink-muted">Free Above (₹)</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="None"
                  disabled={!canManage}
                  value={method.freeAbove ?? ""}
                  onChange={(e) =>
                    updateMethod(idx, {
                      freeAbove: e.target.value === "" ? null : e.target.value,
                    })
                  }
                  className="mt-1 w-full rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs text-ink"
                />
              </label>

              <label className="block">
                <span className="block text-[11px] font-semibold text-ink-muted">Min Order (₹)</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="0"
                  disabled={!canManage}
                  value={method.minOrderAmount ?? ""}
                  onChange={(e) =>
                    updateMethod(idx, { minOrderAmount: e.target.value })
                  }
                  className="mt-1 w-full rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs text-ink"
                />
              </label>

              <div className="flex flex-col justify-between gap-2">
                <label className="block">
                  <span className="block text-[11px] font-semibold text-ink-muted">Est. Delivery</span>
                  <input
                    type="text"
                    disabled={!canManage}
                    value={method.estimatedDeliveryText}
                    onChange={(e) =>
                      updateMethod(idx, { estimatedDeliveryText: e.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs text-ink"
                  />
                </label>
                <div className="flex items-center justify-between">
                  <label className="inline-flex items-center gap-1.5 text-[11px] text-ink">
                    <input
                      type="checkbox"
                      disabled={!canManage}
                      checked={method.isActive}
                      onChange={(e) => updateMethod(idx, { isActive: e.target.checked })}
                      className="h-3.5 w-3.5 accent-brand-600"
                    />
                    <span>Active</span>
                  </label>
                  {canManage && config.methods.length > 1 ? (
                    <button
                      type="button"
                      onClick={() => removeMethod(idx)}
                      className="text-[11px] font-semibold text-danger hover:underline"
                    >
                      Remove
                    </button>
                  ) : null}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Pincode Serviceability & Delivery Zones */}
      <section className="space-y-4 rounded-[var(--radius-xl)] border border-border bg-surface p-5 shadow-[var(--shadow-card)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-ink">Delivery Zones &amp; Pincode Serviceability</h3>
            <p className="text-xs text-ink-muted">
              Restrict or customize delivery rates and fulfillment branches by pincode (supports prefixes like <code className="font-mono">600*</code>) or state.
            </p>
          </div>
          {canManage ? (
            <button
              type="button"
              onClick={addZone}
              className="rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-semibold text-ink hover:bg-surface-muted"
            >
              + Add Delivery Zone
            </button>
          ) : null}
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <label className="block">
            <span className="block text-xs font-semibold text-ink-muted">Serviceability Mode</span>
            <select
              disabled={!canManage}
              value={config.pincodeServiceability.mode}
              onChange={(e) =>
                setConfig((p) => ({
                  ...p,
                  pincodeServiceability: { ...p.pincodeServiceability, mode: e.target.value },
                }))
              }
              className="mt-1.5 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-ink"
            >
              {PINCODE_SERVICEABILITY_MODES.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          </label>

          {config.pincodeServiceability.mode === "WHITELIST" ? (
            <label className="block sm:col-span-2">
              <span className="block text-xs font-semibold text-ink-muted">
                Allowed Pincodes (comma or space separated)
              </span>
              <input
                type="text"
                disabled={!canManage}
                placeholder="600001, 600002, 600*"
                value={config.pincodeServiceability.allowedPincodes.join(", ")}
                onChange={(e) =>
                  setConfig((p) => ({
                    ...p,
                    pincodeServiceability: {
                      ...p.pincodeServiceability,
                      allowedPincodes: parsePincodeList(e.target.value),
                    },
                  }))
                }
                className="mt-1.5 w-full rounded-xl border border-border bg-background px-3 py-2 font-mono text-xs text-ink"
              />
            </label>
          ) : (
            <label className="block sm:col-span-2">
              <span className="block text-xs font-semibold text-ink-muted">
                Blocked Pincodes (optional, comma or space separated)
              </span>
              <input
                type="text"
                disabled={!canManage}
                placeholder="e.g. 600099"
                value={config.pincodeServiceability.blockedPincodes.join(", ")}
                onChange={(e) =>
                  setConfig((p) => ({
                    ...p,
                    pincodeServiceability: {
                      ...p.pincodeServiceability,
                      blockedPincodes: parsePincodeList(e.target.value),
                    },
                  }))
                }
                className="mt-1.5 w-full rounded-xl border border-border bg-background px-3 py-2 font-mono text-xs text-ink"
              />
            </label>
          )}
        </div>

        {config.zones.length > 0 ? (
          <div className="space-y-3 pt-2">
            {config.zones.map((zone, idx) => (
              <div
                key={zone.id}
                className="grid gap-3 rounded-xl border border-border bg-background p-4 sm:grid-cols-2 lg:grid-cols-6"
              >
                <label className="block">
                  <span className="block text-[11px] font-semibold text-ink-muted">Zone Name</span>
                  <input
                    type="text"
                    disabled={!canManage}
                    value={zone.name}
                    onChange={(e) => updateZone(idx, { name: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs text-ink"
                  />
                </label>

                <label className="block lg:col-span-2">
                  <span className="block text-[11px] font-semibold text-ink-muted">
                    Pincodes / Prefixes
                  </span>
                  <input
                    type="text"
                    disabled={!canManage}
                    placeholder="600001, 600*"
                    value={zone.pincodes.join(", ")}
                    onChange={(e) =>
                      updateZone(idx, { pincodes: parsePincodeList(e.target.value) })
                    }
                    className="mt-1 w-full rounded-lg border border-border bg-surface px-2.5 py-1.5 font-mono text-xs text-ink"
                  />
                </label>

                <label className="block">
                  <span className="block text-[11px] font-semibold text-ink-muted">
                    Charge Override (₹)
                  </span>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="Default"
                    disabled={!canManage}
                    value={zone.chargeOverride ?? ""}
                    onChange={(e) =>
                      updateZone(idx, {
                        chargeOverride: e.target.value === "" ? null : Number(e.target.value),
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs text-ink"
                  />
                </label>

                <label className="block">
                  <span className="block text-[11px] font-semibold text-ink-muted">
                    Fulfillment Branch
                  </span>
                  <select
                    disabled={!canManage}
                    value={zone.fulfillmentBranchId || ""}
                    onChange={(e) =>
                      updateZone(idx, { fulfillmentBranchId: e.target.value || null })
                    }
                    className="mt-1 w-full rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs text-ink"
                  >
                    <option value="">Default Branch</option>
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="flex flex-col justify-between gap-2">
                  <label className="block">
                    <span className="block text-[11px] font-semibold text-ink-muted">Est. Delivery</span>
                    <input
                      type="text"
                      placeholder="Default"
                      disabled={!canManage}
                      value={zone.estimatedDeliveryText}
                      onChange={(e) =>
                        updateZone(idx, { estimatedDeliveryText: e.target.value })
                      }
                      className="mt-1 w-full rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs text-ink"
                    />
                  </label>
                  <div className="flex items-center justify-between">
                    <label className="inline-flex items-center gap-1.5 text-[11px] text-ink">
                      <input
                        type="checkbox"
                        disabled={!canManage}
                        checked={zone.isActive}
                        onChange={(e) => updateZone(idx, { isActive: e.target.checked })}
                        className="h-3.5 w-3.5 accent-brand-600"
                      />
                      <span>Active</span>
                    </label>
                    {canManage ? (
                      <button
                        type="button"
                        onClick={() => removeZone(idx)}
                        className="text-[11px] font-semibold text-danger hover:underline"
                      >
                        Remove
                      </button>
                    ) : null}
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : null}
      </section>

      {/* Live Serviceability & Quote Tester */}
      <section className="space-y-3 rounded-[var(--radius-xl)] border border-border bg-surface p-5 shadow-[var(--shadow-card)]">
        <h3 className="text-sm font-semibold text-ink">Live Pincode Serviceability &amp; Quote Simulator</h3>
        <div className="grid gap-3 sm:grid-cols-4">
          <select
            aria-label="Test fulfillment type"
            value={testType}
            onChange={(e) => setTestType(e.target.value)}
            className="rounded-xl border border-border bg-background px-3 py-2 text-xs text-ink"
          >
            <option value="DELIVERY">Delivery</option>
            <option value="PICKUP">Store Pickup</option>
          </select>
          <input
            type="text"
            placeholder="Pincode (e.g. 600001)"
            value={testPin}
            onChange={(e) => setTestPin(e.target.value)}
            className="rounded-xl border border-border bg-background px-3 py-2 text-xs text-ink"
          />
          <input
            type="text"
            placeholder="State (optional)"
            value={testState}
            onChange={(e) => setTestState(e.target.value)}
            className="rounded-xl border border-border bg-background px-3 py-2 text-xs text-ink"
          />
          <input
            type="number"
            min="0"
            placeholder="Order Subtotal (₹)"
            value={testSubtotal}
            onChange={(e) => setTestSubtotal(e.target.value)}
            className="rounded-xl border border-border bg-background px-3 py-2 text-xs text-ink"
          />
        </div>
        <div className="rounded-xl border border-border bg-background p-3 text-xs">
          {liveTestQuote.ok ? (
            <div className="flex flex-wrap items-center gap-3 text-ink">
              <Badge tone="success">Serviceable</Badge>
              <span>
                Method: <strong>{liveTestQuote.methodName}</strong>
              </span>
              <span>
                Fee: <strong>{formatCurrency(liveTestQuote.shippingFee)}</strong>
              </span>
              <span>
                ETA: <strong>{liveTestQuote.estimatedDeliveryText}</strong>
              </span>
              {liveTestQuote.matchedZone ? (
                <span>
                  Zone: <strong>{liveTestQuote.matchedZone.name}</strong>
                </span>
              ) : null}
            </div>
          ) : (
            <div className="flex items-center gap-2 text-danger">
              <Badge tone="danger">Not Serviceable / Blocked</Badge>
              <span>{liveTestQuote.error}</span>
            </div>
          )}
        </div>
      </section>

      {canManage ? (
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-brand-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save Shipping Configuration"}
          </button>
        </div>
      ) : null}
    </form>
  );
}
