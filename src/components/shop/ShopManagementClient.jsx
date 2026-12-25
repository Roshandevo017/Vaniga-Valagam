"use client";

import dynamic from "next/dynamic";
import { useFlash } from "@/components/providers/FlashNotificationProvider";
import { useTranslation } from "@/components/providers/LanguageProvider";
import { Badge } from "@/components/ui/Badge";
import {
  focusFirstInvalidField,
  getInvalidFieldClass,
  InlineFieldError,
} from "@/components/ui/InlineFieldError";
import { ModalDialog } from "@/components/ui/ModalDialog";
import { CardSkeleton } from "@/components/ui/LoadingState";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { VALID_FULFILLMENT_TRANSITIONS } from "@/lib/shop/order-status";

import ShopNavigation from "./ShopNavigation";

const TabLoadingFallback = () => (
  <div className="rounded-[var(--radius-xl)] border border-border bg-surface p-6">
    <CardSkeleton />
  </div>
);

const StorefrontDashboardTab = dynamic(
  () => import("@/components/shop/StorefrontDashboardTab"),
  { loading: TabLoadingFallback }
);
const StoreDesignTab = dynamic(
  () => import("@/components/shop/StoreDesignTab"),
  { loading: TabLoadingFallback }
);
const StorePagesTab = dynamic(
  () => import("@/components/shop/StorePagesTab"),
  { loading: TabLoadingFallback }
);
const StoreBannersTab = dynamic(
  () => import("@/components/shop/StoreBannersTab"),
  { loading: TabLoadingFallback }
);
const StoreCategoriesTab = dynamic(
  () => import("@/components/shop/StoreCategoriesTab"),
  { loading: TabLoadingFallback }
);
const StoreProductsTab = dynamic(
  () => import("@/components/shop/StoreProductsTab"),
  { loading: TabLoadingFallback }
);
const StoreSeoTab = dynamic(
  () => import("@/components/shop/StoreSeoTab"),
  { loading: TabLoadingFallback }
);
const StoreShippingTab = dynamic(
  () => import("@/components/shop/StoreShippingTab"),
  { loading: TabLoadingFallback }
);
const StoreEnquiriesTab = dynamic(
  () => import("@/components/shop/StoreEnquiriesTab"),
  { loading: TabLoadingFallback }
);
const StoreOperationsTab = dynamic(
  () => import("@/components/shop/StoreOperationsTab"),
  { loading: TabLoadingFallback }
);
const StorePaymentsTab = dynamic(
  () => import("@/components/shop/StorePaymentsTab"),
  { loading: TabLoadingFallback }
);
const StoreReturnsTab = dynamic(
  () => import("@/components/shop/StoreReturnsTab"),
  { loading: TabLoadingFallback }
);
const StoreOrderDetail = dynamic(
  () => import("@/components/shop/StoreOrderDetail"),
  { loading: () => null }
);

const TABS = [
  { id: "returns", labelText: "Returns" },
  { id: "reviews", labelText: "Reviews" },
  { id: "wishlist", labelText: "Wishlist Analytics" },
  { id: "domains", labelText: "Domains" },
  { id: "operations", labelText: "Advanced Settings" },
  { id: "payments", labelText: "Payments & Refunds" },
  { id: "dashboard", labelText: "Storefront Dashboard" },
  { id: "settings", label: "operations.shopSettings" },
  { id: "design", labelText: "Store Design" },
  { id: "banners", labelText: "Banners" },
  { id: "categories", labelText: "Categories" },
  { id: "pages", labelText: "Store Pages" },
  { id: "shipping", labelText: "Shipping & Pickup" },
  { id: "enquiries", labelText: "Enquiries" },
  { id: "seo", labelText: "SEO & URLs" },
  { id: "catalog", label: "operations.productCatalog" },
  { id: "orders", label: "operations.onlineOrders" },
];

const FULFILLMENT_OPTIONS = [
  "PENDING",
  "CONFIRMED",
  "PROCESSING",
  "PACKED",
  "SHIPPED",
  "DELIVERED",
  "CANCELLED",
];

function getApiErrorMessage(json, fallback) {
  if (!json) return fallback;
  if (typeof json.error === "string") return json.error;
  if (json.error && typeof json.error.message === "string") return json.error.message;
  if (typeof json.message === "string") return json.message;
  return fallback;
}

function getEntitlementMessage(reason) {
  if (reason === "PLAN_ENTITLEMENT_REQUIRED") {
    return "Your current subscription plan does not include the Public Online Shop (ONLINE_SHOP) feature. Ask your Super Admin to enable it on your plan.";
  }
  if (reason === "SUBSCRIPTION_INACTIVE") {
    return "Your business subscription is inactive. Please renew or activate a plan to use the Public Online Shop.";
  }
  return "Your current subscription plan does not include the Public Online Shop feature.";
}

function extractApiError(json, fallback) {
  if (typeof json?.error === "string" && json.error.trim()) {
    return json.error;
  }
  if (typeof json?.error?.message === "string" && json.error.message.trim()) {
    return json.error.message;
  }
  if (typeof json?.message === "string" && json.message.trim()) {
    return json.message;
  }
  return fallback;
}

const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const PUBLICATION_STATUS_META = {
  DRAFT: { label: "Draft", tone: "neutral", hint: "Saved privately while you prepare your store." },
  PUBLISHED: { label: "Published", tone: "success", hint: "Live and accessible to customers." },
  UNPUBLISHED: { label: "Unpublished", tone: "warning", hint: "Temporarily hidden from public access." },
};

function isValidClientMediaUrl(value) {
  if (!value) return true;
  if (value.startsWith("/")) return !value.startsWith("//");
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export default function ShopManagementClient({ permissions }) {
  const { t: ui, translateMessage, translateStatus: localStatus, formatCurrency } = useTranslation();
  const flash = useFlash();
  const formRef = useRef(null);
  const labels = Object.fromEntries(TABS.filter(tab => {
    if (["dashboard", "wishlist"].includes(tab.id)) return permissions?.canViewReports;
    if (tab.id === "reviews") return permissions?.canManageReviews;
    if (tab.id === "payments") return permissions?.canManagePayments || permissions?.canApproveRefunds;
    if (tab.id === "returns") return permissions?.canManageOrders || permissions?.canApproveRefunds;
    if (tab.id === "orders") return permissions?.canManageOrders;
    if (tab.id === "catalog") return permissions?.canManageCatalog;
    if (tab.id === "categories") return permissions?.canManageCategories;
    return permissions?.canManageSettings;
  }).map(tab => [tab.id, tab.labelText || ui(tab.label)]));
  const [activeTab, setActiveTab] = useState(() =>
    ["dashboard", "orders", "catalog", "settings", ...Object.keys(labels)].find(id => labels[id])
  );
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [copiedKey, setCopiedKey] = useState("");
  const [confirmAction, setConfirmAction] = useState(null);
  const [uploadingMediaField, setUploadingMediaField] = useState("");

  const [data, setData] = useState(null);
  const [search, setSearch] = useState("");
  const [orderStatusFilter, setOrderStatusFilter] = useState("ALL");

  const [form, setForm] = useState({
    shopName: "",
    slug: "",
    tagline: "",
    description: "",
    logoUrl: "",
    bannerUrl: "",
    fulfillmentBranchId: "",
    isEnabled: false,
    publicationStatus: "DRAFT",
    contactEmail: "",
    contactPhone: "",
    addressLine1: "",
    city: "",
    state: "",
    postalCode: "",
    country: "IN",
    operatingHours: "",
    deliveryFee: "0",
    freeDeliveryAbove: "",
    minOrderAmount: "0",
    estimatedDeliveryText: "2-4 business days",
  });

  const loadShop = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/v1/shop", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(extractApiError(json, "Failed to load online shop data."));
      }
      setData(json.data);
      const shop = json.data?.shop;
      const business = json.data?.business;
      const branches = json.data?.branches || [];
      const delivery = shop?.deliveryConfig || {};
      setForm({
        shopName: shop?.shopName || business?.name || "",
        slug: shop?.slug || business?.slug || "",
        tagline: shop?.tagline || "",
        description: shop?.description ?? business?.description ?? "",
        logoUrl: shop?.logoUrl || business?.logoUrl || "",
        bannerUrl: shop?.bannerUrl || "",
        fulfillmentBranchId: shop?.fulfillmentBranchId || branches[0]?.id || "",
        isEnabled: Boolean(shop?.isEnabled),
        publicationStatus: shop?.publicationStatus || (shop?.isPublished ? "PUBLISHED" : "DRAFT"),
        contactEmail: shop?.contactEmail || business?.email || "",
        contactPhone: shop?.contactPhone || business?.phone || "",
        addressLine1: business?.addressLine1 || "",
        city: business?.city || "",
        state: business?.state || "",
        postalCode: business?.postalCode || "",
        country: business?.country || "IN",
        operatingHours: business?.operatingHours || "",
        deliveryFee: String(delivery.deliveryFee ?? 0),
        freeDeliveryAbove: delivery.freeDeliveryAbove != null ? String(delivery.freeDeliveryAbove) : "",
        minOrderAmount: String(delivery.minOrderAmount ?? 0),
        estimatedDeliveryText: delivery.estimatedDeliveryText || "2-4 business days",
      });
      setFieldErrors({});
    } catch (err) {
      setError(err.message || "Unable to load online shop.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadShop();
  }, [loadShop]);

  const validateForm = useCallback((candidate) => {
    const nextErrors = {};
    const name = String(candidate.shopName || "").trim();
    const slug = String(candidate.slug || "").trim().toLowerCase();

    if (name.length < 2 || name.length > 140) {
      nextErrors.shopName = "Store name must be between 2 and 140 characters.";
    }
    if (slug.length < 3 || slug.length > 80 || !SLUG_REGEX.test(slug)) {
      nextErrors.slug = "Store URL slug must be 3-80 lowercase letters, numbers, or hyphens.";
    }
    if (candidate.logoUrl && !isValidClientMediaUrl(candidate.logoUrl.trim())) {
      nextErrors.logoUrl = "Logo URL must start with http://, https://, or /.";
    }
    if (candidate.bannerUrl && !isValidClientMediaUrl(candidate.bannerUrl.trim())) {
      nextErrors.bannerUrl = "Banner URL must start with http://, https://, or /.";
    }
    if (candidate.contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(candidate.contactEmail.trim())) {
      nextErrors.contactEmail = "Enter a valid store contact email address.";
    }
    if (candidate.contactPhone && !/^\+?[1-9]\d{6,14}$/.test(candidate.contactPhone.trim().replace(/[\s()-]/g, ""))) {
      nextErrors.contactPhone = "Enter a valid phone number (e.g. +919840012345).";
    }
    if (candidate.country && !/^[A-Za-z]{2}$/.test(candidate.country.trim())) {
      nextErrors.country = "Country must be a 2-letter ISO code (e.g. IN).";
    }
    if (candidate.publicationStatus === "PUBLISHED" && !candidate.isEnabled) {
      nextErrors.publicationStatus = "Activate the store before setting status to Published.";
    }
    const fee = Number(candidate.deliveryFee || 0);
    if (!Number.isFinite(fee) || fee < 0) {
      nextErrors.deliveryFee = "Delivery fee must be 0 or greater.";
    }
    const minOrder = Number(candidate.minOrderAmount || 0);
    if (!Number.isFinite(minOrder) || minOrder < 0) {
      nextErrors.minOrderAmount = "Minimum order amount must be 0 or greater.";
    }
    if (candidate.freeDeliveryAbove !== "" && (!Number.isFinite(Number(candidate.freeDeliveryAbove)) || Number(candidate.freeDeliveryAbove) < 0)) {
      nextErrors.freeDeliveryAbove = "Free delivery threshold must be 0 or greater.";
    }
    return nextErrors;
  }, []);

  const persistSettings = useCallback(async (payloadForm) => {
    setSaving(true);
    setError("");
    setSuccess("");
    setFieldErrors({});
    try {
      const res = await fetch("/api/v1/shop", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shopName: payloadForm.shopName,
          slug: payloadForm.slug,
          tagline: payloadForm.tagline,
          description: payloadForm.description,
          logoUrl: payloadForm.logoUrl,
          bannerUrl: payloadForm.bannerUrl,
          fulfillmentBranchId: payloadForm.fulfillmentBranchId,
          isEnabled: payloadForm.isEnabled,
          publicationStatus: payloadForm.publicationStatus,
          isPublished: payloadForm.isEnabled && payloadForm.publicationStatus === "PUBLISHED",
          contactEmail: payloadForm.contactEmail,
          contactPhone: payloadForm.contactPhone,
          addressLine1: payloadForm.addressLine1,
          city: payloadForm.city,
          state: payloadForm.state,
          postalCode: payloadForm.postalCode,
          country: payloadForm.country,
          operatingHours: payloadForm.operatingHours,
          deliveryConfig: {
            deliveryFee: Number(payloadForm.deliveryFee || 0),
            freeDeliveryAbove: payloadForm.freeDeliveryAbove !== "" ? Number(payloadForm.freeDeliveryAbove) : null,
            minOrderAmount: Number(payloadForm.minOrderAmount || 0),
            estimatedDeliveryText: payloadForm.estimatedDeliveryText,
          },
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        const serverFieldErrors = json?.error?.details?.fieldErrors || {};
        if (Object.keys(serverFieldErrors).length > 0) {
          setFieldErrors(serverFieldErrors);
          requestAnimationFrame(() => focusFirstInvalidField(formRef.current));
        }
        throw new Error(extractApiError(json, "Failed to save store configuration."));
      }
      const msg = data?.shop ? "Store configuration saved." : "Online store created and configured.";
      setSuccess(msg);
      flash.success(msg);
      await loadShop();
    } catch (err) {
      const msg = err.message || "Failed to save store configuration.";
      setError(msg);
      flash.error(msg);
    } finally {
      setSaving(false);
    }
  }, [data?.shop, flash, loadShop]);

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    const validationErrors = validateForm(form);
    if (Object.keys(validationErrors).length > 0) {
      setFieldErrors(validationErrors);
      setError(Object.values(validationErrors)[0]);
      requestAnimationFrame(() => focusFirstInvalidField(formRef.current));
      return;
    }

    const wasLive = Boolean(data?.shop?.isEnabled && data?.shop?.isPublished);
    const willGoOffline = wasLive && (!form.isEnabled || form.publicationStatus !== "PUBLISHED");
    if (willGoOffline) {
      setConfirmAction({
        title: form.isEnabled ? "Unpublish Online Store?" : "Deactivate Online Store?",
        description: form.isEnabled
          ? "Your storefront will no longer be visible to customers at its public URL. Your configuration and catalog will be preserved."
          : "Deactivating your store takes the public storefront offline and changes its publication status from Published. You can reactivate it anytime.",
        confirmLabel: form.isEnabled ? "Unpublish & Save" : "Deactivate & Save",
        nextForm: form,
      });
      return;
    }

    await persistSettings(form);
  };

  const handleCopyValue = async (key, text) => {
    if (!text || typeof navigator === "undefined" || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      flash.info("Copied to clipboard.");
      setTimeout(() => setCopiedKey((curr) => (curr === key ? "" : curr)), 2000);
    } catch {
      flash.error("Unable to copy to clipboard.");
    }
  };

  const handleMediaUpload = async (fieldKey, file) => {
    if (!file || !permissions?.canManageSettings) return;
    const allowed = new Set(["image/png", "image/jpeg", "image/webp", "image/gif"]);
    setFieldErrors((prev) => ({ ...prev, [fieldKey]: undefined }));
    if (!allowed.has(file.type)) {
      const msg = "Only PNG, JPG, WEBP, or GIF images are allowed.";
      setFieldErrors((prev) => ({ ...prev, [fieldKey]: msg }));
      flash.error(msg);
      return;
    }
    if (file.size <= 0 || file.size > 2 * 1024 * 1024) {
      const msg = "Image must be 2 MB or smaller.";
      setFieldErrors((prev) => ({ ...prev, [fieldKey]: msg }));
      flash.error(msg);
      return;
    }
    setUploadingMediaField(fieldKey);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/v1/shop/banners/upload", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || "Failed to upload image.");
      }
      setForm((p) => ({ ...p, [fieldKey]: json.data.imageUrl }));
      flash.success("Image uploaded. Save settings to persist.");
    } catch (err) {
      const msg = err.message || "Unable to upload image.";
      setFieldErrors((prev) => ({ ...prev, [fieldKey]: msg }));
      flash.error(msg);
    } finally {
      setUploadingMediaField("");
    }
  };

  const handleSyncFromBusiness = () => {
    const business = data?.business;
    if (!business) return;
    setForm((prev) => ({
      ...prev,
      shopName: prev.shopName || business.name || "",
      description: business.description || prev.description,
      logoUrl: business.logoUrl || prev.logoUrl,
      contactEmail: business.email || "",
      contactPhone: business.phone || "",
      addressLine1: business.addressLine1 || "",
      city: business.city || "",
      state: business.state || "",
      postalCode: business.postalCode || "",
      country: business.country || "IN",
      operatingHours: business.operatingHours || "",
    }));
    flash.info("Loaded identity, address, and operating hours from Business Profile.");
  };

  const handleToggleProduct = async (product) => {
    setError("");
    setSuccess("");
    try {
      const res = await fetch(`/api/v1/shop/products/${product.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isPublished: !product.isPublished }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(extractApiError(json, "Failed to update product visibility."));
      }
      setData((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          products: prev.products.map((p) =>
            p.id === product.id ? { ...p, isPublished: !product.isPublished } : p
          ),
        };
      });
      setSuccess(`${product.name} ${!product.isPublished ? "published to" : "removed from"} online shop.`);
    } catch (err) {
      setError(err.message || "Failed to update product.");
    }
  };

  const handleUpdateOrderStatus = async (saleId, fulfillmentStatus) => {
    setError("");
    setSuccess("");
    try {
      const res = await fetch(`/api/v1/shop/orders/${saleId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fulfillmentStatus }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(getApiErrorMessage(json, "Failed to update fulfillment status."));
      }
      setData((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          orders: prev.orders.map((o) =>
            o.id === saleId ? { ...o, fulfillmentStatus } : o
          ),
        };
      });
      setSuccess(`Order status updated to ${fulfillmentStatus}.`);
    } catch (err) {
      setError(err.message || "Failed to update order status.");
    }
  };

  const filteredProducts = useMemo(() => {
    const list = data?.products || [];
    if (!search.trim()) return list;
    const q = search.trim().toLowerCase();
    return list.filter(
      (p) =>
        p.name?.toLowerCase().includes(q) ||
        p.sku?.toLowerCase().includes(q) ||
        p.category?.toLowerCase().includes(q)
    );
  }, [data?.products, search]);

  const filteredOrders = useMemo(() => {
    const list = data?.orders || [];
    return list.filter((o) => {
      if (orderStatusFilter !== "ALL" && o.fulfillmentStatus !== orderStatusFilter) return false;
      if (!search.trim()) return true;
      const q = search.trim().toLowerCase();
      return (
        o.invoiceNumber?.toLowerCase().includes(q) ||
        o.customerPhone?.toLowerCase().includes(q) ||
        o.customerEmail?.toLowerCase().includes(q)
      );
    });
  }, [data?.orders, orderStatusFilter, search]);

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-10 w-64 animate-pulse rounded-xl bg-surface-muted" />
        <div className="h-64 animate-pulse rounded-2xl border border-border bg-surface" />
      </div>
    );
  }

  const entitlement = data?.entitlement;
  const shop = data?.shop;
  const branches = data?.branches || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-4xl font-medium tracking-tight text-ink">{ui("navigation.items.shop")}</h1>
          <p className="text-xs text-ink-muted">
            Configure your public storefront, publish catalog items, and fulfill online orders.
          </p>
        </div>
      </div>

      {!entitlement?.allowed ? (
        <div className="rounded-2xl border border-border-strong/60 bg-warning-50/70 p-4 text-xs text-warning dark:border-border-strong/50 dark:bg-warning-50/30 dark:text-warning">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-semibold">Online Shop Entitlement Inactive</p>
            <Badge tone="warning">Public Storefront Paused</Badge>
          </div>
          <p className="mt-1">
            {getEntitlementMessage(entitlement?.reason)} Note: Your saved configuration ({form.publicationStatus === "PUBLISHED" ? "Published" : form.publicationStatus}) will take effect once your plan includes Online Shop access.
          </p>
        </div>
      ) : null}

      {error ? (
        <div role="alert" className="rounded-xl border border-danger-200 bg-danger-50 px-4 py-3 text-xs text-danger dark:border-danger-200 dark:bg-danger-50/40 dark:text-danger">
          {translateMessage(error)}
        </div>
      ) : null}
      {success ? (
        <div role="status" className="rounded-xl border border-brand-200 bg-success-50 px-4 py-3 text-xs text-success dark:border-brand-200 dark:bg-success-50/40 dark:text-success">
          {translateMessage(success)}
        </div>
      ) : null}

      <ShopNavigation
        active={activeTab}
        onSelect={setActiveTab}
        orders={data?.orders || []}
        labels={labels}
      />
      {!activeTab && <p className="text-sm text-ink-muted">No shop sections are available for your role.</p>}
      {["reviews", "wishlist", "domains", "operations"].includes(activeTab) && <StoreOperationsTab key={activeTab} section={activeTab === "operations" ? "settings" : activeTab} />}
      {activeTab === "payments" && <StorePaymentsTab shop={shop} permissions={permissions} onShopUpdated={loadShop} onNavigateTab={setActiveTab} />}
      {activeTab === "returns" && <StoreReturnsTab />}
      {activeTab === "orders" && selectedOrder && <StoreOrderDetail saleId={selectedOrder} branches={data?.branches || []} onClose={() => setSelectedOrder(null)} onUpdated={loadShop} />}
      {activeTab === "dashboard" ? (
        <StorefrontDashboardTab onNavigateTab={setActiveTab} />
      ) : null}

      {activeTab === "design" ? (
        <StoreDesignTab
          shop={shop}
          business={data?.business}
          products={data?.products || []}
          permissions={permissions}
          onShopUpdated={loadShop}
          onNavigateTab={setActiveTab}
        />
      ) : null}

      {activeTab === "pages" ? (
        <StorePagesTab
          shop={shop}
          business={data?.business}
          permissions={permissions}
          onShopUpdated={loadShop}
          onNavigateTab={setActiveTab}
        />
      ) : null}

      {activeTab === "seo" ? (
        <StoreSeoTab
          shop={shop}
          products={data?.products || []}
          permissions={permissions}
          onShopUpdated={loadShop}
          onNavigateTab={setActiveTab}
        />
      ) : null}

      {activeTab === "shipping" ? (
        <StoreShippingTab
          shop={shop}
          business={data?.business}
          branches={branches}
          permissions={permissions}
          onShopUpdated={loadShop}
          onNavigateTab={setActiveTab}
        />
      ) : null}

      {activeTab === "enquiries" ? (
        <StoreEnquiriesTab
          permissions={permissions}
          onNavigateTab={setActiveTab}
        />
      ) : null}

      {activeTab === "banners" ? (
        <StoreBannersTab
          shop={shop}
          products={data?.products || []}
          permissions={permissions}
          onShopUpdated={loadShop}
          onNavigateTab={setActiveTab}
        />
      ) : null}

      {activeTab === "categories" ? (
        <StoreCategoriesTab
          permissions={permissions}
          onShopUpdated={loadShop}
        />
      ) : null}

      {activeTab === "settings" ? (
        <div className="space-y-6">
          {!shop?.id ? (
            <div className="rounded-[var(--radius-xl)] border border-brand-200 bg-brand-50/60 p-4 text-xs text-ink dark:border-brand-700/40 dark:bg-brand-950/30">
              <p className="font-semibold text-ink">Create Your Online Store</p>
              <p className="mt-1 text-ink-muted">
                No online store has been configured for this business yet. We have pre-filled your business identity, address, and operating hours below—review and save to create your store.
              </p>
            </div>
          ) : null}

          <div className="grid gap-4 rounded-[var(--radius-xl)] border border-border bg-surface p-5 shadow-[var(--shadow-card)] lg:grid-cols-3">
            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">Store Status</p>
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={form.isEnabled ? "success" : "neutral"}>
                  {form.isEnabled ? "Active" : "Inactive"}
                </Badge>
                <Badge tone={PUBLICATION_STATUS_META[form.publicationStatus]?.tone || "neutral"}>
                  {PUBLICATION_STATUS_META[form.publicationStatus]?.label || form.publicationStatus}
                </Badge>
              </div>
              <p className="text-xs text-ink-muted">
                {!form.isEnabled
                  ? "Store is deactivated and unreachable to customers."
                  : PUBLICATION_STATUS_META[form.publicationStatus]?.hint}
              </p>
            </div>

            <div className="space-y-1.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">Unique Store Identifier</p>
              <div className="flex items-center gap-2">
                <code className="truncate rounded-lg border border-border bg-background px-2.5 py-1.5 font-mono text-xs text-ink">
                  {shop?.id || "Assigned upon creation"}
                </code>
                {shop?.id ? (
                  <button
                    type="button"
                    onClick={() => handleCopyValue("storeId", shop.id)}
                    className="shrink-0 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs font-medium text-ink hover:bg-surface-muted"
                  >
                    {copiedKey === "storeId" ? "Copied" : "Copy"}
                  </button>
                ) : null}
              </div>
            </div>

            <div className="space-y-1.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">Store URL</p>
              <div className="flex items-center gap-2">
                <code className="truncate rounded-lg border border-border bg-background px-2.5 py-1.5 font-mono text-xs text-ink">
                  {form.slug ? `/shop/${form.slug}` : "/shop/your-store-slug"}
                </code>
                {form.slug ? (
                  <button
                    type="button"
                    onClick={() => {
                      const origin = typeof window !== "undefined" ? window.location.origin : "";
                      handleCopyValue("storeUrl", `${origin}/shop/${form.slug}`);
                    }}
                    className="shrink-0 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs font-medium text-ink hover:bg-surface-muted"
                  >
                    {copiedKey === "storeUrl" ? "Copied" : "Copy URL"}
                  </button>
                ) : null}
              </div>
            </div>
          </div>

          <form ref={formRef} onSubmit={handleSaveSettings} noValidate className="space-y-6">
            <section className="rounded-[var(--radius-xl)] border border-border bg-surface p-5 shadow-[var(--shadow-card)]">
              <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-base font-semibold text-ink">Activation & Publication Status</h2>
                  <p className="text-xs text-ink-muted">
                    Control whether your online store is active and its visibility state (Draft, Published, or Unpublished).
                  </p>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-border bg-background p-4">
                  <label className="flex cursor-pointer items-start gap-3">
                    <input
                      type="checkbox"
                      disabled={!permissions?.canManageSettings}
                      checked={form.isEnabled}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setForm((p) => ({
                          ...p,
                          isEnabled: checked,
                          publicationStatus:
                            !checked && p.publicationStatus === "PUBLISHED"
                              ? "UNPUBLISHED"
                              : p.publicationStatus,
                        }));
                        setFieldErrors((prev) => ({ ...prev, publicationStatus: undefined }));
                      }}
                      className="mt-0.5 h-4 w-4 rounded border-border accent-brand-600"
                    />
                    <div>
                      <span className="block text-sm font-semibold text-ink">
                        {form.isEnabled ? "Store Active" : "Store Inactive"}
                      </span>
                      <span className="mt-0.5 block text-xs text-ink-muted">
                        Activate to allow storefront publishing and online checkout. Deactivate to take the store offline.
                      </span>
                    </div>
                  </label>
                </div>

                <div>
                  <label className="block min-w-0">
                    <span className="block text-xs font-semibold text-ink-muted">Publication Status</span>
                    <select
                      aria-invalid={Boolean(fieldErrors.publicationStatus)}
                      disabled={!permissions?.canManageSettings}
                      value={form.publicationStatus}
                      onChange={(e) => {
                        const nextStatus = e.target.value;
                        setForm((p) => ({ ...p, publicationStatus: nextStatus }));
                        setFieldErrors((prev) => ({ ...prev, publicationStatus: undefined }));
                      }}
                      className={`mt-1.5 w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-sm text-ink focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20 disabled:opacity-60 ${getInvalidFieldClass(Boolean(fieldErrors.publicationStatus))}`}
                    >
                      <option value="DRAFT">Draft (Private preparation)</option>
                      <option value="PUBLISHED" disabled={!form.isEnabled}>
                        Published (Live storefront)
                      </option>
                      <option value="UNPUBLISHED">Unpublished (Hidden from public)</option>
                    </select>
                    <InlineFieldError id="err-publicationStatus" error={fieldErrors.publicationStatus} />
                  </label>
                </div>
              </div>
            </section>

            <section className="rounded-[var(--radius-xl)] border border-border bg-surface p-5 shadow-[var(--shadow-card)]">
              <div className="mb-4">
                <h2 className="text-base font-semibold text-ink">Store Identity, URL & Branding</h2>
                <p className="text-xs text-ink-muted">
                  Configure your store name, unique storefront URL slug, description, and visual branding.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block min-w-0">
                    <span className="block text-xs font-semibold text-ink-muted">{ui("operations.shopName")} *</span>
                    <input
                      type="text"
                      required
                      aria-invalid={Boolean(fieldErrors.shopName)}
                      disabled={!permissions?.canManageSettings}
                      value={form.shopName}
                      onChange={(e) => {
                        setForm((p) => ({ ...p, shopName: e.target.value }));
                        setFieldErrors((prev) => ({ ...prev, shopName: undefined }));
                      }}
                      className={`mt-1.5 w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-sm text-ink focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20 ${getInvalidFieldClass(Boolean(fieldErrors.shopName))}`}
                    />
                    <InlineFieldError id="err-shopName" error={fieldErrors.shopName} />
                  </label>
                </div>

                <div>
                  <label className="block min-w-0">
                    <span className="block text-xs font-semibold text-ink-muted">Store URL Slug *</span>
                    <div className="mt-1.5 flex items-center rounded-xl border border-border bg-surface focus-within:border-brand-600 focus-within:ring-2 focus-within:ring-brand-600/20">
                      <span className="shrink-0 border-r border-border bg-background px-3 py-2.5 text-xs text-ink-muted">
                        /shop/
                      </span>
                      <input
                        type="text"
                        required
                        aria-invalid={Boolean(fieldErrors.slug)}
                        disabled={!permissions?.canManageSettings}
                        value={form.slug}
                        onChange={(e) => {
                          setForm((p) => ({
                            ...p,
                            slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"),
                          }));
                          setFieldErrors((prev) => ({ ...prev, slug: undefined }));
                        }}
                        className="w-full bg-transparent px-3 py-2.5 text-sm text-ink focus:outline-none"
                      />
                    </div>
                    <InlineFieldError id="err-slug" error={fieldErrors.slug} />
                  </label>
                </div>

                <div>
                  <label className="block min-w-0">
                    <span className="block text-xs font-semibold text-ink-muted">Fulfillment Branch *</span>
                    <select
                      aria-invalid={Boolean(fieldErrors.fulfillmentBranchId)}
                      disabled={!permissions?.canManageSettings || branches.length === 0}
                      value={form.fulfillmentBranchId}
                      onChange={(e) => {
                        setForm((p) => ({ ...p, fulfillmentBranchId: e.target.value }));
                        setFieldErrors((prev) => ({ ...prev, fulfillmentBranchId: undefined }));
                      }}
                      className={`mt-1.5 w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-sm text-ink focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20 disabled:opacity-60 ${getInvalidFieldClass(Boolean(fieldErrors.fulfillmentBranchId))}`}
                    >
                      {branches.length === 0 ? (
                        <option value="">No active branches available</option>
                      ) : (
                        branches.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.name} {b.isMain ? "(Main)" : ""}
                          </option>
                        ))
                      )}
                    </select>
                    <InlineFieldError id="err-fulfillmentBranchId" error={fieldErrors.fulfillmentBranchId} />
                  </label>
                </div>

                <div>
                  <label className="block min-w-0">
                    <span className="block text-xs font-semibold text-ink-muted">Tagline</span>
                    <input
                      type="text"
                      maxLength={140}
                      placeholder="Fresh groceries & daily essentials"
                      disabled={!permissions?.canManageSettings}
                      value={form.tagline}
                      onChange={(e) => setForm((p) => ({ ...p, tagline: e.target.value }))}
                      className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-sm text-ink focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
                    />
                  </label>
                </div>

                <div className="sm:col-span-2">
                  <label className="block min-w-0">
                    <span className="block text-xs font-semibold text-ink-muted">{ui("operations.description")}</span>
                    <textarea
                      rows={3}
                      maxLength={500}
                      placeholder="Tell customers about your store, products, and service..."
                      disabled={!permissions?.canManageSettings}
                      value={form.description}
                      onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                      className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-sm text-ink focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
                    />
                  </label>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="block text-xs font-semibold text-ink-muted">Store Logo</span>
                    <div className="flex items-center gap-2">
                      {permissions?.canManageSettings ? (
                        <label className="cursor-pointer rounded-lg border border-border-strong bg-background px-2.5 py-1 text-[11px] font-semibold text-ink hover:bg-surface-muted">
                          {uploadingMediaField === "logoUrl" ? "Uploading..." : form.logoUrl ? "Replace" : "Upload"}
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp,image/gif"
                            disabled={Boolean(uploadingMediaField)}
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              e.target.value = "";
                              handleMediaUpload("logoUrl", f);
                            }}
                            className="hidden"
                          />
                        </label>
                      ) : null}
                      {form.logoUrl && permissions?.canManageSettings ? (
                        <button
                          type="button"
                          onClick={() => setForm((p) => ({ ...p, logoUrl: "" }))}
                          className="text-[11px] font-semibold text-danger hover:underline"
                        >
                          Remove
                        </button>
                      ) : null}
                    </div>
                  </div>
                  <input
                    type="text"
                    aria-label="Store Logo URL"
                    aria-invalid={Boolean(fieldErrors.logoUrl)}
                    placeholder="https://example.com/logo.png or upload"
                    disabled={!permissions?.canManageSettings}
                    value={form.logoUrl}
                    onChange={(e) => {
                      setForm((p) => ({ ...p, logoUrl: e.target.value }));
                      setFieldErrors((prev) => ({ ...prev, logoUrl: undefined }));
                    }}
                    className={`w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-sm text-ink focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20 ${getInvalidFieldClass(Boolean(fieldErrors.logoUrl))}`}
                  />
                  <InlineFieldError id="err-logoUrl" error={fieldErrors.logoUrl} />
                  {form.logoUrl && isValidClientMediaUrl(form.logoUrl.trim()) ? (
                    <div className="flex items-center gap-2 rounded-xl border border-border bg-background p-2">
                      <img
                        src={form.logoUrl}
                        alt="Store logo preview"
                        className="h-10 w-10 rounded-lg border border-border object-cover"
                      />
                      <span className="text-[11px] text-ink-muted">Logo preview</span>
                    </div>
                  ) : null}
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="block text-xs font-semibold text-ink-muted">Store Banner (optional)</span>
                    <div className="flex items-center gap-2">
                      {permissions?.canManageSettings ? (
                        <label className="cursor-pointer rounded-lg border border-border-strong bg-background px-2.5 py-1 text-[11px] font-semibold text-ink hover:bg-surface-muted">
                          {uploadingMediaField === "bannerUrl" ? "Uploading..." : form.bannerUrl ? "Replace" : "Upload"}
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp,image/gif"
                            disabled={Boolean(uploadingMediaField)}
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              e.target.value = "";
                              handleMediaUpload("bannerUrl", f);
                            }}
                            className="hidden"
                          />
                        </label>
                      ) : null}
                      {form.bannerUrl && permissions?.canManageSettings ? (
                        <button
                          type="button"
                          onClick={() => setForm((p) => ({ ...p, bannerUrl: "" }))}
                          className="text-[11px] font-semibold text-danger hover:underline"
                        >
                          Remove
                        </button>
                      ) : null}
                    </div>
                  </div>
                  <input
                    type="text"
                    aria-label="Store Banner URL"
                    aria-invalid={Boolean(fieldErrors.bannerUrl)}
                    placeholder="https://example.com/banner.jpg or upload"
                    disabled={!permissions?.canManageSettings}
                    value={form.bannerUrl}
                    onChange={(e) => {
                      setForm((p) => ({ ...p, bannerUrl: e.target.value }));
                      setFieldErrors((prev) => ({ ...prev, bannerUrl: undefined }));
                    }}
                    className={`w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-sm text-ink focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20 ${getInvalidFieldClass(Boolean(fieldErrors.bannerUrl))}`}
                  />
                  <InlineFieldError id="err-bannerUrl" error={fieldErrors.bannerUrl} />
                  {form.bannerUrl && isValidClientMediaUrl(form.bannerUrl.trim()) ? (
                    <div className="flex items-center gap-2.5 rounded-xl border border-border bg-background p-2">
                      <img
                        src={form.bannerUrl}
                        alt="Store banner preview"
                        className="h-10 w-24 rounded-lg border border-border object-cover"
                      />
                      <span className="text-[11px] text-ink-muted">Cover banner preview</span>
                    </div>
                  ) : null}
                </div>
              </div>
            </section>

            <section className="rounded-[var(--radius-xl)] border border-border bg-surface p-5 shadow-[var(--shadow-card)]">
              <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-base font-semibold text-ink">Contact Information, Business Address & Operating Hours</h2>
                  <p className="text-xs text-ink-muted">
                    Integrated with your Business Profile. Address and operating hours update your shared business record.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {permissions?.canManageSettings ? (
                    <button
                      type="button"
                      onClick={handleSyncFromBusiness}
                      className="rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-semibold text-ink hover:bg-surface-muted"
                    >
                      Sync from Business Profile
                    </button>
                  ) : null}
                  <Link
                    href="/dashboard/business"
                    className="rounded-xl border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-brand-600 hover:bg-surface-muted"
                  >
                    Business Settings →
                  </Link>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block min-w-0">
                    <span className="block text-xs font-semibold text-ink-muted">Store Contact Email</span>
                    <input
                      type="email"
                      aria-invalid={Boolean(fieldErrors.contactEmail)}
                      placeholder="store@business.com"
                      disabled={!permissions?.canManageSettings}
                      value={form.contactEmail}
                      onChange={(e) => {
                        setForm((p) => ({ ...p, contactEmail: e.target.value }));
                        setFieldErrors((prev) => ({ ...prev, contactEmail: undefined }));
                      }}
                      className={`mt-1.5 w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-sm text-ink focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20 ${getInvalidFieldClass(Boolean(fieldErrors.contactEmail))}`}
                    />
                    <InlineFieldError id="err-contactEmail" error={fieldErrors.contactEmail} />
                  </label>
                </div>

                <div>
                  <label className="block min-w-0">
                    <span className="block text-xs font-semibold text-ink-muted">Store Contact Phone</span>
                    <input
                      type="tel"
                      aria-invalid={Boolean(fieldErrors.contactPhone)}
                      placeholder="+919840012345"
                      disabled={!permissions?.canManageSettings}
                      value={form.contactPhone}
                      onChange={(e) => {
                        setForm((p) => ({ ...p, contactPhone: e.target.value }));
                        setFieldErrors((prev) => ({ ...prev, contactPhone: undefined }));
                      }}
                      className={`mt-1.5 w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-sm text-ink focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20 ${getInvalidFieldClass(Boolean(fieldErrors.contactPhone))}`}
                    />
                    <InlineFieldError id="err-contactPhone" error={fieldErrors.contactPhone} />
                  </label>
                </div>

                <div className="sm:col-span-2">
                  <label className="block min-w-0">
                    <span className="block text-xs font-semibold text-ink-muted">Business Address</span>
                    <input
                      type="text"
                      maxLength={255}
                      placeholder="Street address, building, landmark"
                      disabled={!permissions?.canManageSettings}
                      value={form.addressLine1}
                      onChange={(e) => setForm((p) => ({ ...p, addressLine1: e.target.value }))}
                      className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-sm text-ink focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
                    />
                  </label>
                </div>

                <div>
                  <label className="block min-w-0">
                    <span className="block text-xs font-semibold text-ink-muted">City</span>
                    <input
                      type="text"
                      maxLength={100}
                      disabled={!permissions?.canManageSettings}
                      value={form.city}
                      onChange={(e) => setForm((p) => ({ ...p, city: e.target.value }))}
                      className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-sm text-ink focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
                    />
                  </label>
                </div>

                <div>
                  <label className="block min-w-0">
                    <span className="block text-xs font-semibold text-ink-muted">State</span>
                    <input
                      type="text"
                      maxLength={100}
                      disabled={!permissions?.canManageSettings}
                      value={form.state}
                      onChange={(e) => setForm((p) => ({ ...p, state: e.target.value }))}
                      className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-sm text-ink focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
                    />
                  </label>
                </div>

                <div>
                  <label className="block min-w-0">
                    <span className="block text-xs font-semibold text-ink-muted">Postal Code</span>
                    <input
                      type="text"
                      maxLength={20}
                      disabled={!permissions?.canManageSettings}
                      value={form.postalCode}
                      onChange={(e) => setForm((p) => ({ ...p, postalCode: e.target.value }))}
                      className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-sm text-ink focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
                    />
                  </label>
                </div>

                <div>
                  <label className="block min-w-0">
                    <span className="block text-xs font-semibold text-ink-muted">Country (ISO 2-letter)</span>
                    <input
                      type="text"
                      maxLength={2}
                      aria-invalid={Boolean(fieldErrors.country)}
                      disabled={!permissions?.canManageSettings}
                      value={form.country}
                      onChange={(e) => {
                        setForm((p) => ({ ...p, country: e.target.value.toUpperCase() }));
                        setFieldErrors((prev) => ({ ...prev, country: undefined }));
                      }}
                      className={`mt-1.5 w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-sm uppercase text-ink focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20 ${getInvalidFieldClass(Boolean(fieldErrors.country))}`}
                    />
                    <InlineFieldError id="err-country" error={fieldErrors.country} />
                  </label>
                </div>

                <div className="sm:col-span-2">
                  <label className="block min-w-0">
                    <span className="block text-xs font-semibold text-ink-muted">Operating Hours</span>
                    <input
                      type="text"
                      maxLength={120}
                      placeholder="Mon–Sat 9:00 AM – 9:00 PM, Sun 10:00 AM – 6:00 PM"
                      disabled={!permissions?.canManageSettings}
                      value={form.operatingHours}
                      onChange={(e) => setForm((p) => ({ ...p, operatingHours: e.target.value }))}
                      className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-sm text-ink focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
                    />
                  </label>
                </div>
              </div>
            </section>

            <section className="rounded-[var(--radius-xl)] border border-border bg-surface p-5 shadow-[var(--shadow-card)]">
              <div className="mb-4">
                <h2 className="text-base font-semibold text-ink">Delivery & Order Rules</h2>
                <p className="text-xs text-ink-muted">
                  Configure delivery charges, minimum order thresholds, and estimated delivery timeframes.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block min-w-0">
                    <span className="block text-xs font-semibold text-ink-muted">Delivery Fee (₹)</span>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      aria-invalid={Boolean(fieldErrors.deliveryFee)}
                      disabled={!permissions?.canManageSettings}
                      value={form.deliveryFee}
                      onChange={(e) => {
                        setForm((p) => ({ ...p, deliveryFee: e.target.value }));
                        setFieldErrors((prev) => ({ ...prev, deliveryFee: undefined }));
                      }}
                      className={`mt-1.5 w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-sm text-ink focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20 ${getInvalidFieldClass(Boolean(fieldErrors.deliveryFee))}`}
                    />
                    <InlineFieldError id="err-deliveryFee" error={fieldErrors.deliveryFee} />
                  </label>
                </div>

                <div>
                  <label className="block min-w-0">
                    <span className="block text-xs font-semibold text-ink-muted">Free Delivery Above (₹, optional)</span>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      aria-invalid={Boolean(fieldErrors.freeDeliveryAbove)}
                      disabled={!permissions?.canManageSettings}
                      value={form.freeDeliveryAbove}
                      onChange={(e) => {
                        setForm((p) => ({ ...p, freeDeliveryAbove: e.target.value }));
                        setFieldErrors((prev) => ({ ...prev, freeDeliveryAbove: undefined }));
                      }}
                      className={`mt-1.5 w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-sm text-ink focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20 ${getInvalidFieldClass(Boolean(fieldErrors.freeDeliveryAbove))}`}
                    />
                    <InlineFieldError id="err-freeDeliveryAbove" error={fieldErrors.freeDeliveryAbove} />
                  </label>
                </div>

                <div>
                  <label className="block min-w-0">
                    <span className="block text-xs font-semibold text-ink-muted">Minimum Order Amount (₹)</span>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      aria-invalid={Boolean(fieldErrors.minOrderAmount)}
                      disabled={!permissions?.canManageSettings}
                      value={form.minOrderAmount}
                      onChange={(e) => {
                        setForm((p) => ({ ...p, minOrderAmount: e.target.value }));
                        setFieldErrors((prev) => ({ ...prev, minOrderAmount: undefined }));
                      }}
                      className={`mt-1.5 w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-sm text-ink focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20 ${getInvalidFieldClass(Boolean(fieldErrors.minOrderAmount))}`}
                    />
                    <InlineFieldError id="err-minOrderAmount" error={fieldErrors.minOrderAmount} />
                  </label>
                </div>

                <div>
                  <label className="block min-w-0">
                    <span className="block text-xs font-semibold text-ink-muted">Estimated Delivery Timeframe</span>
                    <input
                      type="text"
                      maxLength={120}
                      disabled={!permissions?.canManageSettings}
                      value={form.estimatedDeliveryText}
                      onChange={(e) => setForm((p) => ({ ...p, estimatedDeliveryText: e.target.value }))}
                      className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-sm text-ink focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
                    />
                  </label>
                </div>
              </div>
            </section>

            {permissions?.canManageSettings ? (
              <div className="flex flex-wrap items-center justify-end gap-3">
                <button
                  type="button"
                  disabled={saving}
                  onClick={loadShop}
                  className="rounded-xl border border-border bg-surface px-4 py-2.5 text-xs font-semibold text-ink hover:bg-surface-muted disabled:opacity-50"
                >
                  Discard Changes
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-brand-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
                >
                  {saving ? ui("common.saving") : shop?.id ? "Save Store Configuration" : "Create Online Store"}
                </button>
              </div>
            ) : null}
          </form>

          {confirmAction ? (
            <ModalDialog
              label={confirmAction.title}
              onDismiss={() => setConfirmAction(null)}
              className="m-auto w-full max-w-md rounded-2xl border border-border bg-surface p-6 text-ink shadow-xl backdrop:bg-black/50"
            >
              <h3 className="text-base font-semibold text-ink">{confirmAction.title}</h3>
              <p className="mt-2 text-xs leading-relaxed text-ink-muted">{confirmAction.description}</p>
              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmAction(null)}
                  className="rounded-xl border border-border bg-surface px-4 py-2 text-xs font-semibold text-ink hover:bg-surface-muted"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={async () => {
                    const pendingForm = confirmAction.nextForm;
                    setConfirmAction(null);
                    await persistSettings(pendingForm);
                  }}
                  className="rounded-xl bg-danger-600 px-4 py-2 text-xs font-semibold text-white hover:bg-danger-700 disabled:opacity-50"
                >
                  {confirmAction.confirmLabel}
                </button>
              </div>
            </ModalDialog>
          ) : null}
        </div>
      ) : null}

      {activeTab === "catalog" ? (
        <StoreProductsTab
          products={data?.products || []}
          categories={data?.categories || []}
          permissions={permissions}
          onTogglePublish={handleToggleProduct}
          onShopUpdated={loadShop}
        />
      ) : null}

      {activeTab === "orders" ? (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-3">
            <input aria-label="Search order #, phone, or email..."
              type="search"
              placeholder="Search order #, phone, or email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full max-w-xs rounded-xl border border-border bg-surface px-3 py-2 text-sm text-ink"
            />
            <select aria-label={ui("operations.allStatuses")}
              value={orderStatusFilter}
              onChange={(e) => setOrderStatusFilter(e.target.value)}
              className="rounded-xl border border-border bg-surface px-3 py-2 text-sm text-ink"
            >
              <option value="ALL">{ui("operations.allStatuses")}</option>
              {FULFILLMENT_OPTIONS.map((st) => (
                <option key={st} value={st}>{localStatus(st)}</option>
              ))}
            </select>
          </div>
          <div tabIndex={0} className="overflow-x-auto rounded-[var(--radius-xl)] border border-border bg-surface shadow-[var(--shadow-card)]">
            <table className="min-w-full divide-y divide-border text-left text-xs">
              <thead className="bg-surface-muted text-ink-muted">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">Order #</th>
                  <th scope="col" className="px-4 py-3 font-semibold">{ui("operations.customer")}</th>
                  <th scope="col" className="px-4 py-3 font-semibold">{ui("operations.total")}</th>
                  <th scope="col" className="px-4 py-3 font-semibold">{ui("operations.payment")}</th>
                  <th scope="col" className="px-4 py-3 font-semibold">{ui("operations.fulfillment")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredOrders.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-ink-muted">
                      No online orders yet.
                    </td>
                  </tr>
                ) : (
                  filteredOrders.map((order) => (
                    <tr key={order.id}>
                      <td className="px-4 py-3 font-medium text-ink"><button onClick={() => setSelectedOrder(order.id)} className="underline">{order.invoiceNumber}</button></td>
                      <td className="px-4 py-3 text-ink-muted">
                        <div>{order.customerPhone || "—"}</div>
                        {order.customerEmail ? <div className="text-[11px]">{order.customerEmail}</div> : null}
                      </td>
                      <td className="px-4 py-3 font-medium text-ink">{formatCurrency(order.grandTotal)}</td>
                      <td className="px-4 py-3 text-ink-muted">{localStatus(order.paymentStatus)}</td>
                      <td className="px-4 py-3">
                        <select
                          aria-label={`${ui("operations.fulfillment")} · ${order.invoiceNumber}`}
                          disabled={!permissions?.canManageOrders}
                          value={order.fulfillmentStatus || "PENDING"}
                          onChange={(e) => handleUpdateOrderStatus(order.id, e.target.value)}
                          className="rounded-lg border border-border bg-background px-2.5 py-1 text-xs text-ink"
                        >
                          {[order.fulfillmentStatus || "PENDING", ...(VALID_FULFILLMENT_TRANSITIONS[order.fulfillmentStatus || "PENDING"] || [])].map((st) => (
                            <option key={st} value={st}>{localStatus(st)}</option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
      <div className="flex flex-wrap gap-4 border-t border-border pt-4 text-xs text-ink-muted"><Link href="/dashboard/customers">Customers / CRM</Link><Link href="/dashboard/reports">Shared reports</Link><Link href="/dashboard/employees">Staff & permissions</Link></div>
    </div>
  );
}
