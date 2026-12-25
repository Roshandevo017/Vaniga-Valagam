"use client";

import { useTranslation } from "@/components/providers/LanguageProvider";
import { ModalDialog } from "@/components/ui/ModalDialog";
import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useSyncedFlash } from "@/components/providers/FlashNotificationProvider";
import { Skeleton, TableSkeleton } from "@/components/ui/LoadingState";
import { fetchJsonWithTimeout, isAbortError, useLatestRequest } from "@/lib/utils/asyncRequest";

const StoreOffersTab = dynamic(() => import("@/components/shop/StoreOffersTab"), {
  ssr: false,
  loading: () => <TableSkeleton rows={4} columns={4} />,
});
const StoreCouponsTab = dynamic(() => import("@/components/shop/StoreCouponsTab"), {
  ssr: false,
  loading: () => <TableSkeleton rows={4} columns={4} />,
});
const RewardsHubTab = dynamic(() => import("@/components/offers/RewardsHubTab"), {
  ssr: false,
  loading: () => <TableSkeleton rows={4} columns={4} />,
});

function toDateInputValue(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString().slice(0, 16);
}

function getOfferStatusBadge(offer) {
  const now = Date.now();
  const start = new Date(offer.startsAt).getTime();
  const end = new Date(offer.endsAt).getTime();
  if (!offer.isActive) {
    return { label: "INACTIVE", cls: "bg-surface-subtle text-ink-muted" };
  }
  if (start > now) {
    return { label: "UPCOMING", cls: "bg-warning-50 text-warning" };
  }
  if (end < now) {
    return { label: "EXPIRED", cls: "bg-danger-50 text-danger" };
  }
  return { label: "ACTIVE", cls: "bg-success-50 text-success" };
}

export function OffersLoyaltyClient() {
  const { currentLanguage: uiLanguage, formatDecimal, t: ui } = useTranslation();
  const [activeTab, setActiveTab] = useState("OFFERS");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  useSyncedFlash(error, feedback);

  // Offers state
  const [offers, setOffers] = useState([]);
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [permissions, setPermissions] = useState({ canRead: true, canManage: false });
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  // Offer modal state
  const [showOfferModal, setShowOfferModal] = useState(false);
  const [editingOfferId, setEditingOfferId] = useState(null);
  const [savingOffer, setSavingOffer] = useState(false);
  const [offerForm, setOfferForm] = useState({
    name: "",
    code: "",
    description: "",
    discountType: "PERCENTAGE",
    discountValue: "10",
    minPurchaseAmount: "0",
    scopeType: "ALL",
    eligibleProductIds: [],
    eligibleCategoryIds: [],
    startsAt: "",
    endsAt: "",
    isActive: true,
  });

  // Loyalty state
  const [loyaltyConfig, setLoyaltyConfig] = useState(null);
  const [loyaltyCustomers, setLoyaltyCustomers] = useState([]);
  const [loyaltyTransactions, setLoyaltyTransactions] = useState([]);
  const [savingConfig, setSavingConfig] = useState(false);
  const [adjustForm, setAdjustForm] = useState({
    customerId: "",
    points: "",
    description: "",
  });
  const [savingAdjust, setSavingAdjust] = useState(false);
  const { beginRequest, isCurrent } = useLatestRequest();

  const loadData = useCallback(async () => {
    const { requestId, signal } = beginRequest();
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("q", search.trim());
      if (statusFilter !== "ALL") params.set("status", statusFilter.toLowerCase());

      const [offersOut, loyaltyOut] = await Promise.all([
        fetchJsonWithTimeout(`/api/v1/offers?${params.toString()}`, { signal }),
        fetchJsonWithTimeout("/api/v1/loyalty", { signal }),
      ]);
      if (!isCurrent(requestId)) return;

      const { res: offersRes, json: offersJson } = offersOut;
      const { res: loyaltyRes, json: loyaltyJson } = loyaltyOut;

      if (!offersRes.ok || !offersJson?.success) {
        throw new Error(offersJson?.error?.message || "Failed to load offers.");
      }
      if (!loyaltyRes.ok || !loyaltyJson?.success) {
        throw new Error(loyaltyJson?.error?.message || "Failed to load loyalty data.");
      }

      setOffers(offersJson.data.offers || []);
      setProducts(offersJson.data.products || []);
      setCategories(offersJson.data.categories || []);
      setPermissions(offersJson.data.permissions || { canRead: true, canManage: false });

      setLoyaltyConfig(loyaltyJson.data.config || null);
      setLoyaltyCustomers(loyaltyJson.data.customers || []);
      setLoyaltyTransactions(loyaltyJson.data.transactions || []);
      if (
        Array.isArray(loyaltyJson.data.customers) &&
        loyaltyJson.data.customers.length > 0
      ) {
        const defaultCustomerId = loyaltyJson.data.customers[0].id;
        setAdjustForm((prev) =>
          prev.customerId ? prev : { ...prev, customerId: defaultCustomerId }
        );
      }
    } catch (err) {
      if (isAbortError(err) || !isCurrent(requestId)) return;
      setError(err.message || "Failed to load Offers & Loyalty data.");
    } finally {
      if (isCurrent(requestId)) {
        setLoading(false);
      }
    }
  }, [search, statusFilter, beginRequest, isCurrent]);

  const hasMountedRef = useRef(false);
  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      loadData();
      return;
    }
    const timer = setTimeout(() => {
      loadData();
    }, 200);
    return () => clearTimeout(timer);
  }, [loadData]);

  function openCreateOffer() {
    const now = new Date();
    const nextMonth = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
    setEditingOfferId(null);
    setOfferForm({
      name: "",
      code: "",
      description: "",
      discountType: "PERCENTAGE",
      discountValue: "10",
      minPurchaseAmount: "0",
      scopeType: "ALL",
      eligibleProductIds: [],
      eligibleCategoryIds: [],
      startsAt: toDateInputValue(now.toISOString()),
      endsAt: toDateInputValue(nextMonth.toISOString()),
      isActive: true,
    });
    setShowOfferModal(true);
    setFeedback("");
    setError("");
  }

  function openEditOffer(offer) {
    setEditingOfferId(offer.id);
    setOfferForm({
      name: offer.name || "",
      code: offer.code || "",
      description: offer.description || "",
      discountType: offer.discountType || "PERCENTAGE",
      discountValue: String(offer.discountValue ?? 0),
      minPurchaseAmount: String(offer.minPurchaseAmount ?? 0),
      scopeType: offer.scopeType || "ALL",
      eligibleProductIds: offer.eligibleProductIds || [],
      eligibleCategoryIds: offer.eligibleCategoryIds || [],
      startsAt: toDateInputValue(offer.startsAt),
      endsAt: toDateInputValue(offer.endsAt),
      isActive: Boolean(offer.isActive),
    });
    setShowOfferModal(true);
    setFeedback("");
    setError("");
  }

  function toggleSelection(field, id) {
    setOfferForm((prev) => {
      const current = new Set(prev[field]);
      if (current.has(id)) current.delete(id);
      else current.add(id);
      return { ...prev, [field]: Array.from(current) };
    });
  }

  async function handleSaveOffer(e) {
    e.preventDefault();
    setSavingOffer(true);
    setError("");
    setFeedback("");
    try {
      const payload = {
        name: offerForm.name,
        code: offerForm.code,
        description: offerForm.description || null,
        discountType: offerForm.discountType,
        discountValue: Number(offerForm.discountValue),
        minPurchaseAmount: Number(offerForm.minPurchaseAmount || 0),
        scopeType: offerForm.scopeType,
        eligibleProductIds:
          offerForm.scopeType === "PRODUCTS" ? offerForm.eligibleProductIds : [],
        eligibleCategoryIds:
          offerForm.scopeType === "CATEGORIES" ? offerForm.eligibleCategoryIds : [],
        startsAt: offerForm.startsAt ? new Date(offerForm.startsAt).toISOString() : "",
        endsAt: offerForm.endsAt ? new Date(offerForm.endsAt).toISOString() : "",
        isActive: offerForm.isActive,
      };

      const url = editingOfferId
        ? `/api/v1/offers/${editingOfferId}`
        : "/api/v1/offers";
      const method = editingOfferId ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || "Failed to save offer.");
      }

      setShowOfferModal(false);
      setFeedback(
        editingOfferId
          ? `Offer ${json.data.offer.code} updated.`
          : `Offer ${json.data.offer.code} created.`
      );
      await loadData();
    } catch (err) {
      setError(err.message || "Failed to save offer.");
    } finally {
      setSavingOffer(false);
    }
  }

  async function handleToggleOfferStatus(offer) {
    setError("");
    setFeedback("");
    try {
      const res = await fetch(`/api/v1/offers/${offer.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !offer.isActive }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || "Failed to update offer status.");
      }
      setFeedback(
        `Offer ${offer.code} is now ${!offer.isActive ? "active" : "inactive"}.`
      );
      await loadData();
    } catch (err) {
      setError(err.message || "Failed to update offer status.");
    }
  }

  async function handleSaveLoyaltyConfig(e) {
    e.preventDefault();
    if (!loyaltyConfig) return;
    setSavingConfig(true);
    setError("");
    setFeedback("");
    try {
      const res = await fetch("/api/v1/loyalty", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          isEnabled: Boolean(loyaltyConfig.isEnabled),
          earnAmountPerPoint: Number(loyaltyConfig.earnAmountPerPoint),
          redeemValuePerPoint: Number(loyaltyConfig.redeemValuePerPoint),
          minRedeemPoints: Number(loyaltyConfig.minRedeemPoints),
          maxRedeemPercent: Number(loyaltyConfig.maxRedeemPercent),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || "Failed to update loyalty settings.");
      }
      setLoyaltyConfig(json.data.config);
      setFeedback("Loyalty program rules saved.");
    } catch (err) {
      setError(err.message || "Failed to update loyalty settings.");
    } finally {
      setSavingConfig(false);
    }
  }

  async function handleAdjustPoints(e) {
    e.preventDefault();
    setSavingAdjust(true);
    setError("");
    setFeedback("");
    try {
      const res = await fetch("/api/v1/loyalty", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerId: adjustForm.customerId,
          points: Number(adjustForm.points),
          description: adjustForm.description,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || "Failed to adjust loyalty points.");
      }
      setAdjustForm((prev) => ({ ...prev, points: "", description: "" }));
      setFeedback(
        `Updated loyalty points (New balance: ${json.data.balanceAfter} pts).`
      );
      await loadData();
    } catch (err) {
      setError(err.message || "Failed to adjust loyalty points.");
    } finally {
      setSavingAdjust(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex w-full max-w-full items-center gap-2 overflow-x-auto rounded-xl border border-border-strong bg-white p-1 lg:w-auto">
          <button aria-pressed={activeTab === "OFFERS"}
            type="button"
            onClick={() => setActiveTab("OFFERS")}
            className={`shrink-0 whitespace-nowrap rounded-lg px-4 py-2 text-sm font-semibold transition ${
              activeTab === "OFFERS"
                ? "bg-brand-600 text-white"
                : "text-ink-muted hover:bg-surface-subtle"
            }`}
          >
            Promotional Offers ({offers.length})
          </button>
          <button aria-pressed={activeTab === "LOYALTY"}
            type="button"
            onClick={() => setActiveTab("LOYALTY")}
            className={`shrink-0 whitespace-nowrap rounded-lg px-4 py-2 text-sm font-semibold transition ${
              activeTab === "LOYALTY"
                ? "bg-brand-600 text-white"
                : "text-ink-muted hover:bg-surface-subtle"
            }`}
          >
            {ui("operations.loyaltyProgram")}
          </button>
          <button aria-pressed={activeTab === "STORE_OFFERS"}
            type="button"
            onClick={() => setActiveTab("STORE_OFFERS")}
            className={`shrink-0 whitespace-nowrap rounded-lg px-4 py-2 text-sm font-semibold transition ${
              activeTab === "STORE_OFFERS"
                ? "bg-brand-600 text-white"
                : "text-ink-muted hover:bg-surface-subtle"
            }`}
          >
            Storefront Offers
          </button>
          <button aria-pressed={activeTab === "STORE_COUPONS"}
            type="button"
            onClick={() => setActiveTab("STORE_COUPONS")}
            className={`shrink-0 whitespace-nowrap rounded-lg px-4 py-2 text-sm font-semibold transition ${
              activeTab === "STORE_COUPONS"
                ? "bg-brand-600 text-white"
                : "text-ink-muted hover:bg-surface-subtle"
            }`}
          >
            Storefront Coupons
          </button>
          <button aria-pressed={activeTab === "REWARDS_HUB"}
            type="button"
            onClick={() => setActiveTab("REWARDS_HUB")}
            className={`shrink-0 whitespace-nowrap rounded-lg px-4 py-2 text-sm font-semibold transition ${
              activeTab === "REWARDS_HUB"
                ? "bg-brand-600 text-white"
                : "text-ink-muted hover:bg-surface-subtle"
            }`}
          >
            Wallet, Tiers &amp; Gift Cards
          </button>
        </div>

        {activeTab === "OFFERS" && permissions.canManage ? (
          <button
            type="button"
            onClick={openCreateOffer}
            className="w-full rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-700 sm:w-auto"
          >
            + {ui("operations.newOffer")}
          </button>
        ) : null}
      </div>

      {activeTab === "REWARDS_HUB" ? (
        <RewardsHubTab />
      ) : activeTab === "STORE_OFFERS" ? (
        <StoreOffersTab permissions={{ canManageSettings: permissions.canManage, canRead: true }} />
      ) : activeTab === "STORE_COUPONS" ? (
        <StoreCouponsTab permissions={{ canManageSettings: permissions.canManage, canRead: true }} />
      ) : activeTab === "OFFERS" ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-border-strong bg-white p-4">
            <input aria-label="Search offers by title or code..."
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search offers by title or code..."
              className="min-w-0 flex-1 rounded-xl border border-border-strong px-3 py-2 text-sm sm:min-w-[220px]"
            />
            <select aria-label={ui("operations.allStatuses")}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full rounded-xl border border-border-strong px-3 py-2 text-sm sm:w-auto"
            >
              <option value="ALL">{ui("operations.allStatuses")}</option>
              <option value="ACTIVE">Active Now</option>
              <option value="UPCOMING">Upcoming</option>
              <option value="EXPIRED">{ui("statuses.EXPIRED")}</option>
              <option value="INACTIVE">{ui("statuses.INACTIVE")}</option>
            </select>
          </div>

          <div tabIndex={0} className="overflow-x-auto rounded-2xl border border-border-strong bg-white shadow-sm">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-surface-subtle text-xs font-semibold uppercase tracking-wide text-ink-muted">
                <tr>
                  <th scope="col" className="px-4 py-3">{ui("operations.code")}</th>
                  <th scope="col" className="px-4 py-3">Offer Title</th>
                  <th scope="col" className="px-4 py-3">{ui("operations.discount")}</th>
                  <th scope="col" className="px-4 py-3">Scope</th>
                  <th scope="col" className="px-4 py-3">Min Purchase</th>
                  <th scope="col" className="px-4 py-3">Validity</th>
                  <th scope="col" className="px-4 py-3">{ui("operations.status")}</th>
                  <th scope="col" className="px-4 py-3 text-right">{ui("common.actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading && offers.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="p-4">
                      <div className="space-y-2.5">
                        <Skeleton className="h-8 w-full" />
                        <Skeleton className="h-8 w-full" />
                        <Skeleton className="h-8 w-full" />
                      </div>
                    </td>
                  </tr>
                ) : offers.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-8 text-center text-ink-muted">
                      No promotional offers found.
                    </td>
                  </tr>
                ) : (
                  offers.map((offer) => {
                    const badge = getOfferStatusBadge(offer);
                    return (
                      <tr key={offer.id} className="hover:bg-surface-subtle">
                        <td className="px-4 py-3 font-mono text-xs font-semibold text-brand-700">
                          {offer.code}
                        </td>
                        <td className="px-4 py-3 font-medium text-ink">
                          {offer.name}
                        </td>
                        <td className="px-4 py-3 font-semibold text-ink">
                          {offer.discountType === "PERCENTAGE"
                            ? `${Number(offer.discountValue)}%`
                            : `₹${Number(offer.discountValue).toFixed(2)}`}
                        </td>
                        <td className="px-4 py-3 text-xs text-ink-muted">
                          {offer.scopeType === "ALL"
                            ? ui("operations.allProducts")
                            : offer.scopeType === "PRODUCTS"
                            ? `${offer.eligibleProductIds?.length || 0} Products`
                            : `${offer.eligibleCategoryIds?.length || 0} Categories`}
                        </td>
                        <td className="px-4 py-3 text-ink-muted">
                          ₹{formatDecimal(Number(offer.minPurchaseAmount || 0))}
                        </td>
                        <td className="px-4 py-3 text-xs text-ink-muted">
                          <div>{new Date(offer.startsAt).toLocaleDateString(uiLanguage.locale)}</div>
                          <div className="text-ink-muted">
                            {ui("forms.toDate")} {new Date(offer.endsAt).toLocaleDateString(uiLanguage.locale)}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${badge.cls}`}
                          >
                            {badge.label}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-2">
                            <Link
                              href={`/dashboard/offers/${offer.id}`}
                              className="rounded-lg border border-border-strong px-2.5 py-1 text-xs font-semibold text-ink-muted hover:bg-surface-subtle"
                            >
                              {ui("operations.details")}
                            </Link>
                            {permissions.canManage ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => openEditOffer(offer)}
                                  className="rounded-lg border border-border-strong px-2.5 py-1 text-xs font-semibold text-ink-muted hover:bg-surface-subtle"
                                >
                                  {ui("common.edit")}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleToggleOfferStatus(offer)}
                                  className="rounded-lg border border-border-strong px-2.5 py-1 text-xs font-semibold text-ink-muted hover:bg-surface-subtle"
                                >
                                  {offer.isActive ? ui("announcements.deactivate") : "Activate"}
                                </button>
                              </>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Loyalty Program Rules */}
            <form
              onSubmit={handleSaveLoyaltyConfig}
              className="space-y-4 rounded-2xl border border-border-strong bg-white p-5 shadow-sm"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-ink">
                  Loyalty Program Rules
                </h2>
                <label className="flex items-center gap-2 text-sm font-medium text-ink-muted">
                  <input
                    type="checkbox"
                    disabled={!permissions.canManage || !loyaltyConfig}
                    checked={Boolean(loyaltyConfig?.isEnabled)}
                    onChange={(e) =>
                      setLoyaltyConfig((prev) => ({
                        ...prev,
                        isEnabled: e.target.checked,
                      }))
                    }
                    className="h-4 w-4 rounded border-border-strong"
                  />
                  Program Enabled
                </label>
              </div>

              {loyaltyConfig ? (
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block min-w-0">
                      <span className="block text-xs font-semibold text-ink-muted">
                        Spend per 1 Point Earned (₹)
                      </span>
                      <input
                        type="number"
                        step="0.01"
                        min="1"
                        disabled={!permissions.canManage}
                        value={loyaltyConfig.earnAmountPerPoint}
                        onChange={(e) =>
                          setLoyaltyConfig((prev) => ({
                            ...prev,
                            earnAmountPerPoint: e.target.value,
                          }))
                        }
                        className="mt-1 w-full rounded-xl border border-border-strong px-3 py-2 text-sm"
                      />
                    </label>
                  </div>
                  <div>
                    <label className="block min-w-0">
                      <span className="block text-xs font-semibold text-ink-muted">
                        Redemption Value per Point (₹)
                      </span>
                      <input
                        type="number"
                        step="0.01"
                        min="0.01"
                        disabled={!permissions.canManage}
                        value={loyaltyConfig.redeemValuePerPoint}
                        onChange={(e) =>
                          setLoyaltyConfig((prev) => ({
                            ...prev,
                            redeemValuePerPoint: e.target.value,
                          }))
                        }
                        className="mt-1 w-full rounded-xl border border-border-strong px-3 py-2 text-sm"
                      />
                    </label>
                  </div>
                  <div>
                    <label className="block min-w-0">
                      <span className="block text-xs font-semibold text-ink-muted">
                        Minimum Redeem Points
                      </span>
                      <input
                        type="number"
                        min="0"
                        disabled={!permissions.canManage}
                        value={loyaltyConfig.minRedeemPoints}
                        onChange={(e) =>
                          setLoyaltyConfig((prev) => ({
                            ...prev,
                            minRedeemPoints: e.target.value,
                          }))
                        }
                        className="mt-1 w-full rounded-xl border border-border-strong px-3 py-2 text-sm"
                      />
                    </label>
                  </div>
                  <div>
                    <label className="block min-w-0">
                      <span className="block text-xs font-semibold text-ink-muted">
                        Max Bill Redemption (%)
                      </span>
                      <input
                        type="number"
                        min="1"
                        max="100"
                        step="1"
                        disabled={!permissions.canManage}
                        value={loyaltyConfig.maxRedeemPercent}
                        onChange={(e) =>
                          setLoyaltyConfig((prev) => ({
                            ...prev,
                            maxRedeemPercent: e.target.value,
                          }))
                        }
                        className="mt-1 w-full rounded-xl border border-border-strong px-3 py-2 text-sm"
                      />
                    </label>
                  </div>
                </div>
              ) : null}

              {permissions.canManage ? (
                <button
                  type="submit"
                  disabled={savingConfig}
                  className="rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
                >
                  {savingConfig ? ui("common.saving") : "Save Loyalty Rules"}
                </button>
              ) : (
                <p className="text-xs text-ink-muted">
                  Only Business Owners and Admins can modify loyalty program rules.
                </p>
              )}
            </form>

            {/* Manual Points Adjustment */}
            <form
              onSubmit={handleAdjustPoints}
              className="space-y-4 rounded-2xl border border-border-strong bg-white p-5 shadow-sm"
            >
              <h2 className="text-base font-semibold text-ink">
                Customer Points Adjustment
              </h2>
              <div className="space-y-3">
                <div>
                  <label className="block min-w-0">
                    <span className="block text-xs font-semibold text-ink-muted">
                      {ui("operations.customer")}
                    </span>
                    <select
                      disabled={!permissions.canManage}
                      value={adjustForm.customerId}
                      onChange={(e) =>
                        setAdjustForm((prev) => ({ ...prev, customerId: e.target.value }))
                      }
                      className="mt-1 w-full rounded-xl border border-border-strong px-3 py-2 text-sm"
                    >
                      {loyaltyCustomers.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.fullName} ({c.loyaltyPoints || 0} {ui("operations.loyaltyPoints")})
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <div>
                  <label className="block min-w-0">
                    <span className="block text-xs font-semibold text-ink-muted">
                      Points Delta (positive to add, negative to deduct)
                    </span>
                    <input
                      type="number"
                      required
                      disabled={!permissions.canManage}
                      value={adjustForm.points}
                      onChange={(e) =>
                        setAdjustForm((prev) => ({
                          ...prev,
                          points: e.target.value,
                        }))
                      }
                      placeholder="e.g. 50 or -20"
                      className="mt-1 w-full rounded-xl border border-border-strong px-3 py-2 text-sm"
                    />
                  </label>
                </div>
                <div>
                  <label className="block min-w-0">
                    <span className="block text-xs font-semibold text-ink-muted">
                      {ui("operations.reason")}
                    </span>
                    <input
                      type="text"
                      required
                      disabled={!permissions.canManage}
                      value={adjustForm.description}
                      onChange={(e) =>
                        setAdjustForm((prev) => ({ ...prev, description: e.target.value }))
                      }
                      placeholder="e.g. Goodwill bonus or correction"
                      className="mt-1 w-full rounded-xl border border-border-strong px-3 py-2 text-sm"
                    />
                  </label>
                </div>
              </div>
              {permissions.canManage ? (
                <button
                  type="submit"
                  disabled={savingAdjust || loyaltyCustomers.length === 0}
                  className="rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-hover disabled:opacity-60"
                >
                  {savingAdjust ? "Applying..." : "Apply Points Adjustment"}
                </button>
              ) : (
                <p className="text-xs text-ink-muted">
                  Manual balance adjustments require Owner or Admin permission.
                </p>
              )}
            </form>
          </div>

          {/* Loyalty Transaction History */}
          <div tabIndex={0} className="overflow-x-auto rounded-2xl border border-border-strong bg-white shadow-sm">
            <div className="border-b border-border-strong px-5 py-4">
              <h2 className="text-base font-semibold text-ink">
                Loyalty Transaction History
              </h2>
            </div>
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-surface-subtle text-xs font-semibold uppercase tracking-wide text-ink-muted">
                <tr>
                  <th scope="col" className="px-4 py-3">{ui("operations.date")}</th>
                  <th scope="col" className="px-4 py-3">{ui("operations.customer")}</th>
                  <th scope="col" className="px-4 py-3">{ui("operations.type")}</th>
                  <th scope="col" className="px-4 py-3">Points</th>
                  <th scope="col" className="px-4 py-3">Balance After</th>
                  <th scope="col" className="px-4 py-3">Reason / Reference</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loyaltyTransactions.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-ink-muted">
                      No loyalty point transactions recorded yet.
                    </td>
                  </tr>
                ) : (
                  loyaltyTransactions.map((tx) => (
                    <tr key={tx.id}>
                      <td className="px-4 py-3 text-xs text-ink-muted">
                        {new Date(tx.createdAt).toLocaleString(uiLanguage.locale)}
                      </td>
                      <td className="px-4 py-3 font-medium text-ink">
                        {tx.customer?.fullName || "Customer"}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            tx.type === "EARN"
                              ? "bg-success-50 text-success"
                              : tx.type === "REDEEM"
                              ? "bg-warning-50 text-warning"
                              : "bg-surface-subtle text-ink-muted"
                          }`}
                        >
                          {tx.type}
                        </span>
                      </td>
                      <td
                        className={`px-4 py-3 font-semibold ${
                          tx.points >= 0 ? "text-success" : "text-danger"
                        }`}
                      >
                        {tx.points >= 0 ? `+${tx.points}` : tx.points}
                      </td>
                      <td className="px-4 py-3 text-ink-muted">{tx.balanceAfter} {ui("operations.loyaltyPoints")}</td>
                      <td className="px-4 py-3 text-xs text-ink-muted">
                        {tx.description || "-"}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create / Edit Offer Modal */}
      {showOfferModal ? (
        <ModalDialog labelledBy="OffersLoyaltyClient-title-1" onDismiss={() => setShowOfferModal(false)} className="vv-dialog max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
          <div className="flex items-center justify-between border-b border-border-strong pb-3">
            <h3 className="text-lg font-semibold text-ink" id="OffersLoyaltyClient-title-1">
              {editingOfferId ? "Edit Promotional Offer" : "Create Promotional Offer"}
            </h3>
            <button
              type="button"
              onClick={() => setShowOfferModal(false)}
              className="rounded-lg px-2 py-1 text-sm text-ink-muted hover:bg-surface-subtle"
            >
              {ui("common.close")}
            </button>
          </div>

          <form onSubmit={handleSaveOffer} className="mt-4 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block min-w-0">
                  <span className="block text-xs font-semibold text-ink-muted">
                    Offer Title
                  </span>
                  <input
                    type="text"
                    required
                    value={offerForm.name}
                    onChange={(e) =>
                      setOfferForm((prev) => ({ ...prev, name: e.target.value }))
                    }
                    className="mt-1 w-full rounded-xl border border-border-strong px-3 py-2 text-sm"
                  />
                </label>
              </div>
              <div>
                <label className="block min-w-0">
                  <span className="block text-xs font-semibold text-ink-muted">
                    Promo Code
                  </span>
                  <input
                    type="text"
                    required
                    value={offerForm.code}
                    onChange={(e) =>
                      setOfferForm((prev) => ({
                        ...prev,
                        code: e.target.value.toUpperCase(),
                      }))
                    }
                    className="mt-1 w-full rounded-xl border border-border-strong px-3 py-2 font-mono text-sm uppercase"
                  />
                </label>
              </div>
              <div>
                <label className="block min-w-0">
                  <span className="block text-xs font-semibold text-ink-muted">
                    Discount Type
                  </span>
                  <select
                    value={offerForm.discountType}
                    onChange={(e) =>
                      setOfferForm((prev) => ({ ...prev, discountType: e.target.value }))
                    }
                    className="mt-1 w-full rounded-xl border border-border-strong px-3 py-2 text-sm"
                  >
                    <option value="PERCENTAGE">Percentage (%)</option>
                    <option value="FIXED">Fixed Amount (₹)</option>
                  </select>
                </label>
              </div>
              <div>
                <label className="block min-w-0">
                  <span className="block text-xs font-semibold text-ink-muted">
                    Discount Value
                  </span>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={offerForm.discountValue}
                    onChange={(e) =>
                      setOfferForm((prev) => ({
                        ...prev,
                        discountValue: e.target.value,
                      }))
                    }
                    className="mt-1 w-full rounded-xl border border-border-strong px-3 py-2 text-sm"
                  />
                </label>
              </div>
              <div>
                <label className="block min-w-0">
                  <span className="block text-xs font-semibold text-ink-muted">
                    Minimum Purchase Amount (₹)
                  </span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={offerForm.minPurchaseAmount}
                    onChange={(e) =>
                      setOfferForm((prev) => ({
                        ...prev,
                        minPurchaseAmount: e.target.value,
                      }))
                    }
                    className="mt-1 w-full rounded-xl border border-border-strong px-3 py-2 text-sm"
                  />
                </label>
              </div>
              <div>
                <label className="block min-w-0">
                  <span className="block text-xs font-semibold text-ink-muted">
                    Eligibility Scope
                  </span>
                  <select
                    value={offerForm.scopeType}
                    onChange={(e) =>
                      setOfferForm((prev) => ({ ...prev, scopeType: e.target.value }))
                    }
                    className="mt-1 w-full rounded-xl border border-border-strong px-3 py-2 text-sm"
                  >
                    <option value="ALL">{ui("operations.allProducts")}</option>
                    <option value="PRODUCTS">Specific Products</option>
                    <option value="CATEGORIES">Specific Categories</option>
                  </select>
                </label>
              </div>
              <div>
                <label className="block min-w-0">
                  <span className="block text-xs font-semibold text-ink-muted">
                    Starts At
                  </span>
                  <input
                    type="datetime-local"
                    required
                    value={offerForm.startsAt}
                    onChange={(e) =>
                      setOfferForm((prev) => ({ ...prev, startsAt: e.target.value }))
                    }
                    className="mt-1 w-full rounded-xl border border-border-strong px-3 py-2 text-sm"
                  />
                </label>
              </div>
              <div>
                <label className="block min-w-0">
                  <span className="block text-xs font-semibold text-ink-muted">
                    Ends At
                  </span>
                  <input
                    type="datetime-local"
                    required
                    value={offerForm.endsAt}
                    onChange={(e) =>
                      setOfferForm((prev) => ({ ...prev, endsAt: e.target.value }))
                    }
                    className="mt-1 w-full rounded-xl border border-border-strong px-3 py-2 text-sm"
                  />
                </label>
              </div>
            </div>

            {offerForm.scopeType === "PRODUCTS" ? (
              <div>
                <label className="block text-xs font-semibold text-ink-muted">
                  Select Eligible Products
                </label>
                <div className="mt-1 max-h-36 space-y-1 overflow-y-auto rounded-xl border border-border-strong p-3">
                  {products.map((p) => (
                    <label key={p.id} className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={offerForm.eligibleProductIds.includes(p.id)}
                        onChange={() => toggleSelection("eligibleProductIds", p.id)}
                      />
                      <span>
                        {p.name} ({p.sku})
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            ) : null}

            {offerForm.scopeType === "CATEGORIES" ? (
              <div>
                <label className="block text-xs font-semibold text-ink-muted">
                  Select Eligible Categories
                </label>
                <div className="mt-1 max-h-36 space-y-1 overflow-y-auto rounded-xl border border-border-strong p-3">
                  {categories.map((c) => (
                    <label key={c.id} className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={offerForm.eligibleCategoryIds.includes(c.id)}
                        onChange={() => toggleSelection("eligibleCategoryIds", c.id)}
                      />
                      <span>{c.name}</span>
                    </label>
                  ))}
                </div>
              </div>
            ) : null}

            <div>
              <label className="block min-w-0">
                <span className="block text-xs font-semibold text-ink-muted">
                  {ui("operations.description")}
                </span>
                <textarea
                  rows={2}
                  value={offerForm.description}
                  onChange={(e) =>
                    setOfferForm((prev) => ({ ...prev, description: e.target.value }))
                  }
                  className="mt-1 w-full rounded-xl border border-border-strong px-3 py-2 text-sm"
                />
              </label>
            </div>

            <label className="flex items-center gap-2 text-sm font-medium text-ink-muted">
              <input
                type="checkbox"
                checked={offerForm.isActive}
                onChange={(e) =>
                  setOfferForm((prev) => ({ ...prev, isActive: e.target.checked }))
                }
              />
              Offer Active
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowOfferModal(false)}
                className="rounded-xl border border-border-strong px-4 py-2 text-sm font-semibold text-ink-muted hover:bg-surface-subtle"
              >
                {ui("common.cancel")}
              </button>
              <button
                type="submit"
                disabled={savingOffer}
                className="rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
              >
                {savingOffer ? ui("common.saving") : editingOfferId ? ui("operations.saveChanges") : "Create Offer"}
              </button>
            </div>
          </form>
        </ModalDialog>
      ) : null}
    </div>
  );
}
