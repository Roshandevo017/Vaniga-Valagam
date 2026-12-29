"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { ErrorState } from "@/components/ui/EmptyState";
import { ModalDialog } from "@/components/ui/ModalDialog";
import { CardSkeleton } from "@/components/ui/LoadingState";
import { useFlash } from "@/components/providers/FlashNotificationProvider";
import { AdminPageFrame, formatMoney } from "@/components/admin/AdminSharedUi";
import { fetchJsonWithTimeout, isAbortError, useLatestRequest } from "@/lib/utils/asyncRequest";
import {
  calculatePlanGstBreakdown,
  FEATURE_CATEGORIES,
  STRUCTURED_FEATURE_CATALOG,
  UNLIMITED_LIMIT_VALUE,
} from "@/lib/subscription/planCatalog";
import {
  Archive,
  Building2,
  CalendarDays,
  CheckCircle2,
  CopyPlus,
  Edit3,
  Eye,
  EyeOff,
  Layers,
  Plus,
  RotateCcw,
  Sparkles,
  Star,
  Trash2,
  Users,
} from "lucide-react";

const DEFAULT_FORM = {
  code: "",
  name: "",
  headline: "",
  tagline: "",
  shortDescription: "",
  detailedDescription: "",
  category: "PAID",
  billingCycle: "MONTHLY",
  price: "0",
  annualPrice: "0",
  currency: "INR",
  gstRate: "18",
  gstInclusive: false,
  validityDays: "30",
  maxBranches: "1",
  maxEmployees: "2",
  maxCustomers: "500",
  maxProducts: "5000",
  maxMonthlyOrders: "1000",
  maxBusinesses: "1",
  aiUsageLimit: "100",
  storageMb: "500",
  sortOrder: "10",
  isFeatured: false,
  isActive: true,
  showOnLanding: true,
  eligibilityRules: "",
  trialDurationDays: "7",
  trialPaymentMethodRequired: false,
  trialAutoConvertToPaid: false,
  trialExpiryBehavior: "LOCK_PAID_FEATURES",
  trialEligibilityRules: "New businesses only (one trial per business)",
  selectedFeatures: [
    "POS_BILLING",
    "BUSINESS_DASHBOARD",
    "PRODUCT_MANAGEMENT",
    "INVENTORY_MANAGEMENT",
    "CUSTOMER_MANAGEMENT",
    "ORDERS_MANAGEMENT",
    "INVOICES_QUOTATIONS",
    "STORE_PICKUP_RESERVATION",
  ],
  customFeatures: "",
};

function parsePlanFeatures(plan) {
  if (Array.isArray(plan?.features)) return plan.features.map((s) => String(s).trim()).filter(Boolean);
  try {
    const parsed = JSON.parse(plan?.featuresJson || "[]");
    if (Array.isArray(parsed)) return parsed.map((s) => String(s).trim()).filter(Boolean);
  } catch {
    // ignore
  }
  return [];
}

function fmtLimit(val) {
  const n = Number(val ?? 0);
  if (!Number.isFinite(n) || n >= UNLIMITED_LIMIT_VALUE) return "Unlimited";
  return String(n);
}

function PlanCard({ plan, onEdit, onCloneYearly, onConfirm, busy }) {
  const isTrial = plan.category === "TRIAL" || plan.isTrial;
  const isYearly = !isTrial && plan.billingCycle === "YEARLY";
  const trialDays = plan.trialConfig?.durationDays ?? plan.validityDays ?? 7;
  const featureCount = parsePlanFeatures(plan).length;
  const displayPrice =
    isYearly && Number(plan.annualPrice || 0) > 0
      ? Number(plan.annualPrice)
      : Number(plan.price ?? 0);
  const gstAmt = Number(plan.gstBreakdown?.gstAmount ?? 0);
  const finalPrice = Number(plan.gstBreakdown?.finalPrice ?? displayPrice);
  const monthlyEquivalent = isYearly && displayPrice > 0 ? Math.round(displayPrice / 12) : 0;

  return (
    <div
      className={`group flex h-full flex-col justify-between rounded-2xl border bg-surface p-5 shadow-xs transition-all hover:shadow-card ${
        plan.isActive
          ? isYearly
            ? "border-brand-200/90 hover:border-primary/60"
            : isTrial
            ? "border-border hover:border-brand-300"
            : "border-border hover:border-primary/50"
          : "border-dashed border-border opacity-75"
      }`}
    >
      {/* Header */}
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <h3 className="truncate font-display text-base font-bold text-ink">{plan.name}</h3>
              {plan.isFeatured ? (
                <span className="inline-flex items-center gap-0.5 rounded-full bg-brand-100 px-2 py-0.5 text-[10px] font-bold text-brand-700">
                  <Star className="size-2.5 fill-current" /> Featured
                </span>
              ) : null}
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-ink-subtle">
              <span className="rounded bg-surface-muted px-1.5 py-0.5 font-mono font-medium text-ink-muted">
                {plan.code}
              </span>
              <span>Order #{plan.sortOrder ?? 0}</span>
            </div>
          </div>

          <div className="flex shrink-0 flex-col items-end gap-1">
            <Badge tone={plan.isActive ? "success" : "neutral"}>
              {plan.isActive ? "ACTIVE" : "ARCHIVED"}
            </Badge>
            <span className="inline-flex items-center gap-1 text-[10px] font-medium text-ink-subtle">
              {plan.showOnLanding ? (
                <><Eye className="size-3 text-primary" /> Public</>
              ) : (
                <><EyeOff className="size-3" /> Hidden</>
              )}
            </span>
          </div>
        </div>

        {/* Copy */}
        <div className="mt-3 min-h-10">
          {plan.headline && plan.headline !== plan.name ? (
            <p className="text-xs font-semibold text-primary">{plan.headline}</p>
          ) : null}
          <p className="mt-0.5 line-clamp-2 text-xs text-ink-muted">
            {plan.tagline || plan.shortDescription || (isTrial ? "Free evaluation plan." : "SaaS subscription plan.")}
          </p>
        </div>

        {/* Pricing / Trial Box */}
        {isTrial ? (
          <div className="mt-4 rounded-xl border border-brand-200/80 bg-brand-50/50 p-3.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-bold text-brand-700">
                <CalendarDays className="size-3.5" /> {trialDays} Days Free Trial
              </span>
              <span className="rounded-full bg-surface px-2 py-0.5 text-[10px] font-semibold text-ink-muted">
                ₹0
              </span>
            </div>
            <p className="mt-1.5 text-[11px] text-ink-muted">
              Card required: <strong>{plan.trialConfig?.paymentMethodRequired ? "Yes" : "No"}</strong> · Auto-convert: <strong>{plan.trialConfig?.autoConvertToPaid ? "Yes" : "No"}</strong>
            </p>
            <p className="mt-0.5 text-[11px] text-ink-subtle">
              On expiry: {String(plan.trialConfig?.expiryBehavior || "LOCK_PAID_FEATURES").replace(/_/g, " ")}
            </p>
          </div>
        ) : (
          <div className="mt-4 rounded-xl border border-border bg-porcelain/60 p-3.5">
            <div className="flex items-baseline justify-between gap-2">
              <div className="font-display text-2xl font-extrabold tracking-tight text-ink tabular-nums">
                {formatMoney(displayPrice, plan.currency)}
                <span className="ml-1 text-xs font-medium text-ink-muted">
                  / {isYearly ? "yr" : `${plan.validityDays || 30}d`}
                </span>
              </div>
              {isYearly && monthlyEquivalent > 0 ? (
                <span className="rounded-full bg-success-50 px-2 py-0.5 text-[10px] font-bold text-success">
                  ~{formatMoney(monthlyEquivalent, plan.currency)}/mo
                </span>
              ) : null}
            </div>

            <div className="mt-2 flex flex-wrap items-center justify-between gap-1 border-t border-border/70 pt-2 text-[11px] text-ink-muted tabular-nums">
              {Number(plan.gstRate || 0) > 0 ? (
                <>
                  <span>{plan.gstInclusive ? "Incl." : "Excl."} {plan.gstRate}% GST ({formatMoney(gstAmt, plan.currency)})</span>
                  <span className="font-bold text-primary">Total {formatMoney(finalPrice, plan.currency)}</span>
                </>
              ) : (
                <span>GST not configured</span>
              )}
            </div>
          </div>
        )}

        {/* Quotas */}
        <div className="mt-4 grid grid-cols-3 gap-2 text-center text-[11px]">
          <div className="rounded-lg border border-border/80 bg-surface-muted/40 px-2 py-2">
            <div className="flex items-center justify-center gap-1 text-ink-subtle">
              <Building2 className="size-3" /> Branches
            </div>
            <div className="mt-0.5 font-bold text-ink tabular-nums">{fmtLimit(plan.maxBranches)}</div>
          </div>
          <div className="rounded-lg border border-border/80 bg-surface-muted/40 px-2 py-2">
            <div className="flex items-center justify-center gap-1 text-ink-subtle">
              <Users className="size-3" /> Staff
            </div>
            <div className="mt-0.5 font-bold text-ink tabular-nums">{fmtLimit(plan.maxEmployees ?? plan.maxUsers)}</div>
          </div>
          <div className="rounded-lg border border-border/80 bg-surface-muted/40 px-2 py-2">
            <div className="flex items-center justify-center gap-1 text-ink-subtle">
              <Layers className="size-3" /> Features
            </div>
            <div className="mt-0.5 font-bold text-ink tabular-nums">{featureCount}</div>
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="mt-5 space-y-2 border-t border-border/70 pt-4">
        <div className="flex gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => onEdit(plan)}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-control border border-border bg-surface py-2 text-xs font-semibold text-ink transition hover:border-primary hover:text-primary disabled:opacity-50"
          >
            <Edit3 className="size-3.5" /> Edit
          </button>
          {!isTrial && !isYearly ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => onCloneYearly(plan)}
              title="Create a Yearly plan with 20% discount based on this Monthly plan"
              className="inline-flex items-center justify-center gap-1 rounded-control border border-brand-200 bg-brand-50/70 px-3 py-2 text-xs font-semibold text-primary transition hover:bg-brand-100 disabled:opacity-50"
            >
              <CopyPlus className="size-3.5" /> + Yearly
            </button>
          ) : null}
        </div>
        <div className="flex gap-2">
          {plan.isActive ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => onConfirm({ type: "ARCHIVE", plan })}
              className="inline-flex flex-1 items-center justify-center gap-1 rounded-control border border-border py-1.5 text-[11px] font-semibold text-ink-muted transition hover:border-warning hover:text-warning disabled:opacity-50"
            >
              <Archive className="size-3" /> Archive
            </button>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={() => onConfirm({ type: "ACTIVATE", plan })}
              className="inline-flex flex-1 items-center justify-center gap-1 rounded-control border border-border py-1.5 text-[11px] font-semibold text-success transition hover:border-success disabled:opacity-50"
            >
              <RotateCcw className="size-3" /> Activate
            </button>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={() => onConfirm({ type: "DELETE", plan })}
            className="inline-flex flex-1 items-center justify-center gap-1 rounded-control border border-danger-200 py-1.5 text-[11px] font-semibold text-danger transition hover:bg-danger-50 disabled:opacity-50"
          >
            <Trash2 className="size-3" /> Delete
          </button>
        </div>
      </div>
    </div>
  );
}

const INPUT_CLS =
  "mt-1 w-full rounded-lg border border-border bg-porcelain px-3 py-2 text-xs text-ink outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15";

export function AdminPlanBuilderClient() {
  const flash = useFlash();
  const { beginRequest, isCurrent } = useLatestRequest();
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [modal, setModal] = useState(null);
  const [confirmAction, setConfirmAction] = useState(null);
  const [actionPlanId, setActionPlanId] = useState(null);
  const [form, setForm] = useState(DEFAULT_FORM);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const { requestId, signal } = beginRequest();
    setLoading(true);
    setError("");
    try {
      const { res, json } = await fetchJsonWithTimeout("/api/v1/admin/plans", { signal });
      if (!isCurrent(requestId)) return;
      if (!res.ok || !json?.success) throw new Error(json?.error?.message || "Failed to load plans.");
      setPlans(json.data?.plans || json.data || []);
    } catch (err) {
      if (isAbortError(err) || !isCurrent(requestId)) return;
      setError(err.message || "Failed to load plans.");
    } finally {
      if (isCurrent(requestId)) setLoading(false);
    }
  }, [beginRequest, isCurrent]);

  useEffect(() => {
    load();
  }, [load]);

  const { trialPlans, paidMonthlyPlans, paidYearlyPlans } = useMemo(() => {
    const sorted = [...plans].sort((a, b) => Number(a.sortOrder ?? 0) - Number(b.sortOrder ?? 0));
    return {
      trialPlans: sorted.filter((p) => p.category === "TRIAL" || p.isTrial),
      paidMonthlyPlans: sorted.filter((p) => p.category !== "TRIAL" && !p.isTrial && p.billingCycle !== "YEARLY"),
      paidYearlyPlans: sorted.filter((p) => p.category !== "TRIAL" && !p.isTrial && p.billingCycle === "YEARLY"),
    };
  }, [plans]);

  const liveGstPreview = useMemo(() => {
    if (form.category === "TRIAL") return null;
    const rawPrice = Number(form.billingCycle === "YEARLY" ? (form.annualPrice || form.price) : form.price) || 0;
    const rate = Number(form.gstRate) || 0;
    const intra = calculatePlanGstBreakdown({
      price: rawPrice,
      gstRate: rate,
      gstInclusive: form.gstInclusive,
      supplierState: "Tamil Nadu",
      recipientState: "Tamil Nadu",
      currency: form.currency,
    });
    const inter = calculatePlanGstBreakdown({
      price: rawPrice,
      gstRate: rate,
      gstInclusive: form.gstInclusive,
      supplierState: "Tamil Nadu",
      recipientState: "Karnataka",
      currency: form.currency,
    });
    return { intra, inter };
  }, [form.category, form.billingCycle, form.price, form.annualPrice, form.gstRate, form.gstInclusive, form.currency]);

  const openCreate = (presetCategory = "PAID", presetCycle = "MONTHLY") => {
    setForm({
      ...DEFAULT_FORM,
      category: presetCategory,
      billingCycle: presetCategory === "TRIAL" ? "TRIAL" : presetCycle,
      validityDays: presetCategory === "TRIAL" ? "7" : presetCycle === "YEARLY" ? "365" : "30",
      sortOrder: String((plans.length + 1) * 10),
    });
    setModal({ mode: "CREATE" });
  };

  const openCloneYearly = (sourcePlan) => {
    const knownKeys = new Set(STRUCTURED_FEATURE_CATALOG.map((f) => f.key));
    const allFeatures = parsePlanFeatures(sourcePlan);
    const selectedFeatures = [];
    const customFeatures = [];
    for (const f of allFeatures) {
      if (knownKeys.has(f.toUpperCase())) selectedFeatures.push(f.toUpperCase());
      else customFeatures.push(f);
    }
    const baseMonthly = Number(sourcePlan.price || 0);
    const suggestedYearly =
      Number(sourcePlan.annualPrice || 0) > baseMonthly * 2
        ? Number(sourcePlan.annualPrice)
        : Math.round(baseMonthly * 12 * 0.8);
    const cleanCode = `${String(sourcePlan.code).replace(/_MONTHLY$|_M$/i, "")}_YEARLY`.slice(0, 40);

    setForm({
      ...DEFAULT_FORM,
      code: cleanCode,
      name: `${sourcePlan.name} (Yearly)`,
      headline: sourcePlan.headline || `Save 20% with annual billing`,
      tagline: sourcePlan.tagline || `Full ${sourcePlan.name} access billed yearly with savings.`,
      shortDescription: sourcePlan.shortDescription || "",
      detailedDescription: sourcePlan.detailedDescription || "",
      category: "PAID",
      billingCycle: "YEARLY",
      price: String(baseMonthly),
      annualPrice: String(suggestedYearly),
      currency: sourcePlan.currency || "INR",
      gstRate: String(sourcePlan.gstRate ?? 18),
      gstInclusive: Boolean(sourcePlan.gstInclusive),
      validityDays: "365",
      maxBranches: String(sourcePlan.maxBranches ?? 1),
      maxEmployees: String(sourcePlan.maxEmployees ?? sourcePlan.maxUsers ?? 2),
      maxCustomers: String(sourcePlan.maxCustomers ?? 500),
      maxProducts: String(sourcePlan.featureLimits?.maxProducts ?? 5000),
      maxMonthlyOrders: String(sourcePlan.featureLimits?.maxMonthlyOrders ?? 1000),
      maxBusinesses: String(sourcePlan.featureLimits?.maxBusinesses ?? 1),
      aiUsageLimit: String(sourcePlan.featureLimits?.aiUsageLimit ?? 100),
      storageMb: String(sourcePlan.featureLimits?.storageMb ?? 500),
      sortOrder: String(Number(sourcePlan.sortOrder ?? 10) + 5),
      isFeatured: Boolean(sourcePlan.isFeatured),
      isActive: true,
      showOnLanding: true,
      selectedFeatures,
      customFeatures: customFeatures.join("\n"),
    });
    setModal({ mode: "CREATE" });
  };

  const openEdit = (p) => {
    const knownKeys = new Set(STRUCTURED_FEATURE_CATALOG.map((f) => f.key));
    const allFeatures = parsePlanFeatures(p);
    const selectedFeatures = [];
    const customFeatures = [];
    for (const f of allFeatures) {
      if (knownKeys.has(f.toUpperCase())) selectedFeatures.push(f.toUpperCase());
      else customFeatures.push(f);
    }
    const isTrial = p.category === "TRIAL" || p.isTrial;
    setForm({
      code: p.code,
      name: p.name,
      headline: p.headline || p.name || "",
      tagline: p.tagline || "",
      shortDescription: p.shortDescription || "",
      detailedDescription: p.detailedDescription || "",
      category: isTrial ? "TRIAL" : "PAID",
      billingCycle: isTrial ? "TRIAL" : p.billingCycle === "YEARLY" ? "YEARLY" : "MONTHLY",
      price: String(p.price ?? 0),
      annualPrice: String(p.annualPrice ?? 0),
      currency: p.currency || "INR",
      gstRate: String(p.gstRate ?? 18),
      gstInclusive: Boolean(p.gstInclusive),
      validityDays: String(p.validityDays ?? (isTrial ? 7 : 30)),
      maxBranches: String(p.maxBranches ?? 1),
      maxEmployees: String(p.maxEmployees ?? p.maxUsers ?? 2),
      maxCustomers: String(p.maxCustomers ?? 500),
      maxProducts: String(p.featureLimits?.maxProducts ?? 5000),
      maxMonthlyOrders: String(p.featureLimits?.maxMonthlyOrders ?? 1000),
      maxBusinesses: String(p.featureLimits?.maxBusinesses ?? 1),
      aiUsageLimit: String(p.featureLimits?.aiUsageLimit ?? 100),
      storageMb: String(p.featureLimits?.storageMb ?? 500),
      sortOrder: String(p.sortOrder ?? 10),
      isFeatured: Boolean(p.isFeatured),
      isActive: Boolean(p.isActive),
      showOnLanding: p.showOnLanding !== false,
      eligibilityRules: p.eligibilityRules || "",
      trialDurationDays: String(p.trialConfig?.durationDays ?? p.validityDays ?? 7),
      trialPaymentMethodRequired: Boolean(p.trialConfig?.paymentMethodRequired),
      trialAutoConvertToPaid: Boolean(p.trialConfig?.autoConvertToPaid),
      trialExpiryBehavior: p.trialConfig?.expiryBehavior || "LOCK_PAID_FEATURES",
      trialEligibilityRules: p.trialConfig?.eligibilityRules || "New businesses only (one trial per business)",
      selectedFeatures,
      customFeatures: customFeatures.join("\n"),
    });
    setModal({ mode: "EDIT", id: p.id });
  };

  const toggleFeature = (key) => {
    setForm((prev) => {
      const exists = prev.selectedFeatures.includes(key);
      return {
        ...prev,
        selectedFeatures: exists
          ? prev.selectedFeatures.filter((k) => k !== key)
          : [...prev.selectedFeatures, key],
      };
    });
  };

  const toggleCategory = (catKey) => {
    const items = STRUCTURED_FEATURE_CATALOG.filter((f) => f.category === catKey).map((f) => f.key);
    setForm((prev) => {
      const allSelected = items.every((k) => prev.selectedFeatures.includes(k));
      const set = new Set(prev.selectedFeatures);
      for (const k of items) {
        if (allSelected) set.delete(k);
        else set.add(k);
      }
      return { ...prev, selectedFeatures: Array.from(set) };
    });
  };

  const savePlan = async (e) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      const isTrial = form.category === "TRIAL";
      const customList = String(form.customFeatures || "")
        .split(/[\r\n,]+/)
        .map((s) => s.trim())
        .filter(Boolean);
      const features = Array.from(new Set([...form.selectedFeatures, ...customList]));

      const payload = {
        code: form.code,
        name: form.name,
        headline: form.headline,
        tagline: form.tagline,
        shortDescription: form.shortDescription,
        detailedDescription: form.detailedDescription,
        category: form.category,
        billingCycle: isTrial ? "TRIAL" : form.billingCycle,
        price: isTrial ? 0 : Number(form.price),
        annualPrice: isTrial ? 0 : Number(form.annualPrice),
        currency: form.currency,
        gstRate: isTrial ? 0 : Number(form.gstRate),
        gstInclusive: Boolean(form.gstInclusive),
        validityDays: isTrial ? Number(form.trialDurationDays) : Number(form.validityDays),
        maxBranches: Number(form.maxBranches),
        maxEmployees: Number(form.maxEmployees),
        maxCustomers: Number(form.maxCustomers),
        sortOrder: Number(form.sortOrder),
        isFeatured: Boolean(form.isFeatured),
        isActive: Boolean(form.isActive),
        showOnLanding: Boolean(form.showOnLanding),
        eligibilityRules: form.eligibilityRules,
        featureLimits: {
          maxProducts: Number(form.maxProducts),
          maxMonthlyOrders: Number(form.maxMonthlyOrders),
          maxBusinesses: Number(form.maxBusinesses),
          aiUsageLimit: Number(form.aiUsageLimit),
          storageMb: Number(form.storageMb),
        },
        trialConfig: isTrial
          ? {
              durationDays: Number(form.trialDurationDays),
              paymentMethodRequired: Boolean(form.trialPaymentMethodRequired),
              autoConvertToPaid: Boolean(form.trialAutoConvertToPaid),
              expiryBehavior: form.trialExpiryBehavior,
              eligibilityRules: form.trialEligibilityRules,
            }
          : null,
        features,
      };

      const isEdit = modal?.mode === "EDIT";
      const { res, json } = await fetchJsonWithTimeout(
        isEdit ? `/api/v1/admin/plans/${modal.id}` : "/api/v1/admin/plans",
        {
          method: isEdit ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      if (!res.ok || !json?.success) throw new Error(json?.error?.message || "Failed to save plan.");
      if (Array.isArray(json.data?.plans)) setPlans(json.data.plans);
      else await load();
      flash.success(isEdit ? "Plan updated & synced (existing subscriptions preserved)." : "Plan created & synced.");
      setModal(null);
    } catch (err) {
      flash.error(err.message || "Failed to save plan.");
    } finally {
      setSaving(false);
    }
  };

  const runConfirmedAction = async () => {
    if (!confirmAction || actionPlanId) return;
    const { type, plan } = confirmAction;
    setActionPlanId(plan.id);
    try {
      let res;
      let json;
      if (type === "DELETE") {
        ({ res, json } = await fetchJsonWithTimeout(`/api/v1/admin/plans/${plan.id}`, { method: "DELETE" }));
      } else {
        ({ res, json } = await fetchJsonWithTimeout(`/api/v1/admin/plans/${plan.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: type }),
        }));
      }
      if (!res.ok || !json?.success) throw new Error(json?.error?.message || `Failed to ${type.toLowerCase()} plan.`);
      if (Array.isArray(json.data?.plans)) setPlans(json.data.plans);
      else await load();
      setConfirmAction(null);
      flash.success(
        type === "DELETE"
          ? `Plan "${plan.name}" permanently deleted.`
          : type === "ARCHIVE"
          ? `Plan "${plan.name}" archived. Existing subscribers are unaffected.`
          : `Plan "${plan.name}" activated.`
      );
    } catch (err) {
      setConfirmAction(null);
      flash.error(err.message || `Failed to ${type.toLowerCase()} plan.`);
    } finally {
      setActionPlanId(null);
    }
  };

  return (
    <AdminPageFrame>
      {/* Top Toolbar & Quick Stats */}
      <div className="rounded-2xl border border-brand-200/80 bg-gradient-to-r from-brand-50/90 via-surface to-brand-50/40 p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-sm font-bold text-ink">
              <CheckCircle2 className="size-4 text-primary" />
              Authoritative Plan Catalog
            </div>
            <p className="text-xs text-ink-muted">
              Changes sync automatically to Landing Page (top 3 shining glass cards), Registration, and Business Billing. Existing subscriptions preserve purchased terms.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => openCreate("TRIAL", "TRIAL")}
              className="inline-flex items-center gap-1.5 rounded-control border border-border bg-surface px-3.5 py-2 text-xs font-semibold text-ink transition hover:border-primary hover:text-primary"
            >
              <Plus className="size-3.5" /> Trial Plan
            </button>
            <button
              type="button"
              onClick={() => openCreate("PAID", "YEARLY")}
              className="inline-flex items-center gap-1.5 rounded-control border border-primary/40 bg-brand-50 px-3.5 py-2 text-xs font-semibold text-primary transition hover:bg-brand-100"
            >
              <Sparkles className="size-3.5" /> Yearly Plan
            </button>
            <button
              type="button"
              onClick={() => openCreate("PAID", "MONTHLY")}
              className="inline-flex items-center gap-1.5 rounded-control bg-primary px-3.5 py-2 text-xs font-semibold text-on-primary shadow-xs transition hover:opacity-95"
            >
              <Plus className="size-3.5" /> Monthly Plan
            </button>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 border-t border-brand-200/60 pt-4 sm:grid-cols-4">
          {[
            { label: "Total Plans", value: plans.length, color: "text-ink" },
            { label: "Trial Plans", value: trialPlans.length, color: "text-brand-700" },
            { label: "Monthly Plans", value: paidMonthlyPlans.length, color: "text-primary" },
            { label: "Yearly Plans", value: paidYearlyPlans.length, color: "text-success" },
          ].map((stat) => (
            <div key={stat.label} className="rounded-xl border border-border/60 bg-surface px-3.5 py-2.5">
              <div className="text-[11px] font-medium text-ink-subtle">{stat.label}</div>
              <div className={`font-display mt-0.5 text-xl font-extrabold tabular-nums ${stat.color}`}>
                {stat.value}
              </div>
            </div>
          ))}
        </div>
      </div>

      {loading && plans.length === 0 ? (
        <CardSkeleton count={6} columnsClass="grid gap-4 md:grid-cols-2 xl:grid-cols-3" />
      ) : error ? (
        <ErrorState title="Plans Load Failed" message={error} onRetry={load} />
      ) : (
        <div className="space-y-8">
          {/* Section 1: Trial Plans */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2.5">
              <div>
                <h2 className="font-display text-base font-bold text-ink">
                  Trial Plans ({trialPlans.length})
                </h2>
                <p className="text-xs text-ink-muted">
                  Free evaluation plans with configured duration and expiry behavior.
                </p>
              </div>
            </div>
            {trialPlans.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border bg-surface p-6 text-center text-xs text-ink-muted">
                No trial plans yet. Click <strong>Trial Plan</strong> above to create one.
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {trialPlans.map((p) => (
                  <PlanCard
                    key={p.id}
                    plan={p}
                    onEdit={openEdit}
                    onCloneYearly={openCloneYearly}
                    onConfirm={setConfirmAction}
                    busy={Boolean(actionPlanId)}
                  />
                ))}
              </div>
            )}
          </section>

          {/* Section 2: Paid Plans — Monthly */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2.5">
              <div>
                <h2 className="font-display text-base font-bold text-ink">
                  Paid Plans — Monthly ({paidMonthlyPlans.length})
                </h2>
                <p className="text-xs text-ink-muted">
                  Recurring monthly plans. Use <strong>+ Yearly</strong> on any card to clone it as an annual plan with a 20% discount.
                </p>
              </div>
            </div>
            {paidMonthlyPlans.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border bg-surface p-6 text-center text-xs text-ink-muted">
                No monthly paid plans configured yet.
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {paidMonthlyPlans.map((p) => (
                  <PlanCard
                    key={p.id}
                    plan={p}
                    onEdit={openEdit}
                    onCloneYearly={openCloneYearly}
                    onConfirm={setConfirmAction}
                    busy={Boolean(actionPlanId)}
                  />
                ))}
              </div>
            )}
          </section>

          {/* Section 3: Paid Plans — Yearly */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2.5">
              <div>
                <h2 className="font-display text-base font-bold text-ink">
                  Paid Plans — Yearly ({paidYearlyPlans.length})
                </h2>
                <p className="text-xs text-ink-muted">
                  Annual plans with dedicated pricing, GST calculation, and yearly validity (365 days).
                </p>
              </div>
              <button
                type="button"
                onClick={() => openCreate("PAID", "YEARLY")}
                className="inline-flex items-center gap-1 rounded-control border border-primary/40 bg-brand-50 px-3 py-1.5 text-xs font-semibold text-primary hover:bg-brand-100"
              >
                <Plus className="size-3.5" /> Add Yearly Plan
              </button>
            </div>
            {paidYearlyPlans.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-brand-200 bg-brand-50/30 p-6 text-center text-xs text-ink-muted">
                No yearly plans yet. Click <strong>Add Yearly Plan</strong> or use <strong>+ Yearly</strong> on a monthly plan.
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {paidYearlyPlans.map((p) => (
                  <PlanCard
                    key={p.id}
                    plan={p}
                    onEdit={openEdit}
                    onCloneYearly={openCloneYearly}
                    onConfirm={setConfirmAction}
                    busy={Boolean(actionPlanId)}
                  />
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* Create / Edit Modal */}
      {modal ? (
        <ModalDialog
          label="Subscription Plan"
          onDismiss={() => setModal(null)}
          className="m-auto max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-border bg-surface p-0 text-ink shadow-2xl backdrop:bg-black/55"
        >
          <div className="sticky top-0 z-10 flex items-center justify-between border-b border-border bg-surface/95 px-6 py-4 backdrop-blur-sm">
            <div>
              <h2 className="font-display text-lg font-bold text-ink">
                {modal.mode === "EDIT"
                  ? `Edit Plan: ${form.name}`
                  : `Create ${form.category === "TRIAL" ? "Trial" : form.billingCycle === "YEARLY" ? "Yearly Paid" : "Monthly Paid"} Plan`}
              </h2>
              <p className="text-xs text-ink-muted">
                Edits apply prospectively only and never alter existing customer subscriptions.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setModal(null)}
              className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-ink-muted hover:bg-surface-muted"
            >
              Close
            </button>
          </div>

          <form onSubmit={savePlan} className="space-y-6 p-6 text-xs">
            {/* Section 1: Identity */}
            <fieldset className="space-y-3">
              <legend className="text-xs font-bold uppercase tracking-wider text-primary">
                1. Plan Identity &amp; Copy
              </legend>
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="font-semibold text-ink-muted">Internal Plan Code *</label>
                  <input required disabled={modal.mode === "EDIT"} value={form.code} onChange={(e) => setForm((f) => ({ ...f, code: e.target.value.toUpperCase() }))} placeholder="e.g. GROWTH_YEARLY" className={`${INPUT_CLS} font-mono disabled:opacity-60`} />
                </div>
                <div>
                  <label className="font-semibold text-ink-muted">Public Plan Name *</label>
                  <input required value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} placeholder="e.g. Growth Yearly" className={INPUT_CLS} />
                </div>
                <div>
                  <label className="font-semibold text-ink-muted">Sort Order</label>
                  <input type="number" value={form.sortOrder} onChange={(e) => setForm((f) => ({ ...f, sortOrder: e.target.value }))} className={INPUT_CLS} />
                </div>
                <div>
                  <label className="font-semibold text-ink-muted">Plan Category</label>
                  <select value={form.category} onChange={(e) => {
                    const cat = e.target.value;
                    setForm((f) => ({
                      ...f,
                      category: cat,
                      billingCycle: cat === "TRIAL" ? "TRIAL" : f.billingCycle === "TRIAL" ? "MONTHLY" : f.billingCycle,
                      validityDays: cat === "TRIAL" ? "7" : f.billingCycle === "YEARLY" ? "365" : "30",
                    }));
                  }} className={INPUT_CLS}>
                    <option value="TRIAL">TRIAL (Free Evaluation)</option>
                    <option value="PAID">PAID (Subscription)</option>
                  </select>
                </div>
                {form.category === "PAID" ? (
                  <div>
                    <label className="font-semibold text-ink-muted">Billing Cycle</label>
                    <select value={form.billingCycle} onChange={(e) => setForm((f) => ({ ...f, billingCycle: e.target.value, validityDays: e.target.value === "YEARLY" ? "365" : "30" }))} className={INPUT_CLS}>
                      <option value="MONTHLY">MONTHLY</option>
                      <option value="YEARLY">YEARLY</option>
                    </select>
                  </div>
                ) : (
                  <div>
                    <label className="font-semibold text-ink-muted">Trial Duration (Days) *</label>
                    <input type="number" min="1" required value={form.trialDurationDays} onChange={(e) => setForm((f) => ({ ...f, trialDurationDays: e.target.value }))} className={INPUT_CLS} />
                  </div>
                )}
                <div>
                  <label className="font-semibold text-ink-muted">Currency</label>
                  <select value={form.currency} onChange={(e) => setForm((f) => ({ ...f, currency: e.target.value }))} className={INPUT_CLS}>
                    <option value="INR">INR (₹)</option>
                    <option value="USD">USD ($)</option>
                  </select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="font-semibold text-ink-muted">Headline</label>
                  <input value={form.headline} onChange={(e) => setForm((f) => ({ ...f, headline: e.target.value }))} placeholder="Shown under plan name on landing page" className={INPUT_CLS} />
                </div>
                <div>
                  <label className="font-semibold text-ink-muted">Tagline</label>
                  <input value={form.tagline} onChange={(e) => setForm((f) => ({ ...f, tagline: e.target.value }))} placeholder="Short value proposition" className={INPUT_CLS} />
                </div>
                <div>
                  <label className="font-semibold text-ink-muted">Short Description</label>
                  <input value={form.shortDescription} onChange={(e) => setForm((f) => ({ ...f, shortDescription: e.target.value }))} className={INPUT_CLS} />
                </div>
                <div>
                  <label className="font-semibold text-ink-muted">Eligibility Rules</label>
                  <input value={form.eligibilityRules} onChange={(e) => setForm((f) => ({ ...f, eligibilityRules: e.target.value }))} placeholder="e.g. All verified Indian retailers" className={INPUT_CLS} />
                </div>
              </div>
            </fieldset>

            {/* Section 2: Pricing & GST OR Trial Config */}
            <fieldset className="space-y-3 border-t border-border pt-5">
              <legend className="text-xs font-bold uppercase tracking-wider text-primary">
                2. {form.category === "TRIAL" ? "Trial Settings" : "Pricing & Live GST Calculator"}
              </legend>
              {form.category === "TRIAL" ? (
                <div className="grid gap-3 rounded-xl border border-brand-200 bg-brand-50/40 p-4 sm:grid-cols-2">
                  <div>
                    <label className="font-semibold text-ink-muted">Expiry Behavior</label>
                    <select value={form.trialExpiryBehavior} onChange={(e) => setForm((f) => ({ ...f, trialExpiryBehavior: e.target.value }))} className={INPUT_CLS}>
                      <option value="LOCK_PAID_FEATURES">Lock Paid Features</option>
                      <option value="DOWNGRADE_TO_FREE">Downgrade to Free</option>
                      <option value="READ_ONLY">Read-Only Access</option>
                    </select>
                  </div>
                  <div>
                    <label className="font-semibold text-ink-muted">Trial Eligibility Rules</label>
                    <input value={form.trialEligibilityRules} onChange={(e) => setForm((f) => ({ ...f, trialEligibilityRules: e.target.value }))} className={INPUT_CLS} />
                  </div>
                  <label className="flex cursor-pointer items-center gap-2 font-medium">
                    <input type="checkbox" checked={form.trialPaymentMethodRequired} onChange={(e) => setForm((f) => ({ ...f, trialPaymentMethodRequired: e.target.checked }))} />
                    Payment method required at signup
                  </label>
                  <label className="flex cursor-pointer items-center gap-2 font-medium">
                    <input type="checkbox" checked={form.trialAutoConvertToPaid} onChange={(e) => setForm((f) => ({ ...f, trialAutoConvertToPaid: e.target.checked }))} />
                    Auto-convert to paid on expiry
                  </label>
                </div>
              ) : (
                <div className="space-y-3 rounded-xl border border-border bg-porcelain/60 p-4">
                  <div className="grid gap-3 sm:grid-cols-4">
                    <div>
                      <label className="font-semibold text-ink-muted">Monthly Price</label>
                      <input type="number" min="0" step="0.01" value={form.price} onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))} className={INPUT_CLS} />
                    </div>
                    <div>
                      <label className="font-semibold text-ink-muted">Yearly Price</label>
                      <input type="number" min="0" step="0.01" value={form.annualPrice} onChange={(e) => setForm((f) => ({ ...f, annualPrice: e.target.value }))} className={INPUT_CLS} />
                    </div>
                    <div>
                      <label className="font-semibold text-ink-muted">Validity (Days)</label>
                      <input type="number" min="1" value={form.validityDays} onChange={(e) => setForm((f) => ({ ...f, validityDays: e.target.value }))} className={INPUT_CLS} />
                    </div>
                    <div>
                      <label className="font-semibold text-ink-muted">GST Rate (%)</label>
                      <input type="number" min="0" max="100" step="0.01" value={form.gstRate} onChange={(e) => setForm((f) => ({ ...f, gstRate: e.target.value }))} className={INPUT_CLS} />
                    </div>
                  </div>
                  <label className="inline-flex cursor-pointer items-center gap-2 font-semibold text-ink">
                    <input type="checkbox" checked={form.gstInclusive} onChange={(e) => setForm((f) => ({ ...f, gstInclusive: e.target.checked }))} />
                    Entered price already includes GST
                  </label>
                  {liveGstPreview ? (
                    <div className="grid gap-3 border-t border-border pt-3 sm:grid-cols-2">
                      <div className="rounded-lg border border-border bg-surface p-3 tabular-nums">
                        <div className="text-[11px] font-bold text-ink">Intra-State (CGST + SGST)</div>
                        <div className="mt-1 flex justify-between text-ink-muted"><span>Base Price</span><span>{formatMoney(liveGstPreview.intra.basePrice, form.currency)}</span></div>
                        <div className="flex justify-between text-ink-muted"><span>CGST ({liveGstPreview.intra.cgstRate}%)</span><span>{formatMoney(liveGstPreview.intra.cgstAmount, form.currency)}</span></div>
                        <div className="flex justify-between text-ink-muted"><span>SGST ({liveGstPreview.intra.sgstRate}%)</span><span>{formatMoney(liveGstPreview.intra.sgstAmount, form.currency)}</span></div>
                        <div className="mt-1 flex justify-between border-t border-border/70 pt-1 font-bold text-primary"><span>Final Payable</span><span>{formatMoney(liveGstPreview.intra.finalPrice, form.currency)}</span></div>
                      </div>
                      <div className="rounded-lg border border-border bg-surface p-3 tabular-nums">
                        <div className="text-[11px] font-bold text-ink">Inter-State (IGST)</div>
                        <div className="mt-1 flex justify-between text-ink-muted"><span>Base Price</span><span>{formatMoney(liveGstPreview.inter.basePrice, form.currency)}</span></div>
                        <div className="flex justify-between text-ink-muted"><span>IGST ({liveGstPreview.inter.igstRate}%)</span><span>{formatMoney(liveGstPreview.inter.igstAmount, form.currency)}</span></div>
                        <div className="mt-1 flex justify-between border-t border-border/70 pt-1 font-bold text-primary"><span>Final Payable</span><span>{formatMoney(liveGstPreview.inter.finalPrice, form.currency)}</span></div>
                      </div>
                    </div>
                  ) : null}
                </div>
              )}
            </fieldset>

            {/* Section 3: Quotas */}
            <fieldset className="space-y-3 border-t border-border pt-5">
              <legend className="text-xs font-bold uppercase tracking-wider text-primary">
                3. Usage Limits &amp; Quotas
              </legend>
              <div className="grid gap-3 sm:grid-cols-4">
                {[
                  { key: "maxBranches", label: "Max Branches" },
                  { key: "maxEmployees", label: "Max Staff" },
                  { key: "maxCustomers", label: "Max Customers" },
                  { key: "maxProducts", label: "Max Products" },
                  { key: "maxMonthlyOrders", label: "Max Monthly Orders" },
                  { key: "maxBusinesses", label: "Max Businesses" },
                  { key: "aiUsageLimit", label: "AI Allowance / mo" },
                  { key: "storageMb", label: "Storage (MB)" },
                ].map((lim) => (
                  <div key={lim.key}>
                    <div className="flex items-center justify-between">
                      <label className="font-semibold text-ink-muted">{lim.label}</label>
                      <button
                        type="button"
                        onClick={() => setForm((f) => ({ ...f, [lim.key]: String(UNLIMITED_LIMIT_VALUE) }))}
                        className="text-[10px] font-semibold text-primary hover:underline"
                      >
                        ∞
                      </button>
                    </div>
                    <input type="number" min="1" value={form[lim.key]} onChange={(e) => setForm((f) => ({ ...f, [lim.key]: e.target.value }))} className={INPUT_CLS} />
                  </div>
                ))}
              </div>
            </fieldset>

            {/* Section 4: Features */}
            <fieldset className="space-y-3 border-t border-border pt-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <legend className="text-xs font-bold uppercase tracking-wider text-primary">
                  4. Included Features ({form.selectedFeatures.length} selected)
                </legend>
                <div className="flex gap-3">
                  <button type="button" onClick={() => setForm((f) => ({ ...f, selectedFeatures: STRUCTURED_FEATURE_CATALOG.map((x) => x.key) }))} className="text-[11px] font-semibold text-primary hover:underline">Select All</button>
                  <button type="button" onClick={() => setForm((f) => ({ ...f, selectedFeatures: [] }))} className="text-[11px] font-semibold text-ink-muted hover:underline">Clear All</button>
                </div>
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                {FEATURE_CATEGORIES.map((cat) => {
                  const items = STRUCTURED_FEATURE_CATALOG.filter((f) => f.category === cat.key);
                  const chosenCount = items.filter((f) => form.selectedFeatures.includes(f.key)).length;
                  return (
                    <div key={cat.key} className="rounded-xl border border-border bg-porcelain/40 p-3.5">
                      <div className="mb-2 flex items-center justify-between border-b border-border/60 pb-1.5">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-ink">
                          {cat.name}
                        </span>
                        <button
                          type="button"
                          onClick={() => toggleCategory(cat.key)}
                          className="text-[10px] font-semibold text-primary hover:underline"
                        >
                          {chosenCount}/{items.length} · Toggle
                        </button>
                      </div>
                      <div className="space-y-1.5">
                        {items.map((feat) => (
                          <label key={feat.key} className="flex cursor-pointer items-start gap-2 rounded-md p-1 hover:bg-surface">
                            <input
                              type="checkbox"
                              checked={form.selectedFeatures.includes(feat.key)}
                              onChange={() => toggleFeature(feat.key)}
                              className="mt-0.5 accent-primary"
                            />
                            <span>
                              <span className="font-medium text-ink">{feat.name}</span>
                              <span className="block text-[10px] text-ink-subtle">{feat.description}</span>
                            </span>
                          </label>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </fieldset>

            {/* Visibility */}
            <div className="flex flex-wrap gap-6 border-t border-border pt-4">
              <label className="flex cursor-pointer items-center gap-2 font-medium"><input type="checkbox" className="accent-primary" checked={form.isActive} onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))} /> Active for new signups</label>
              <label className="flex cursor-pointer items-center gap-2 font-medium"><input type="checkbox" className="accent-primary" checked={form.showOnLanding} onChange={(e) => setForm((f) => ({ ...f, showOnLanding: e.target.checked }))} /> Display on landing page</label>
              <label className="flex cursor-pointer items-center gap-2 font-medium"><input type="checkbox" className="accent-primary" checked={form.isFeatured} onChange={(e) => setForm((f) => ({ ...f, isFeatured: e.target.checked }))} /> Featured / Most Popular</label>
            </div>

            <div className="flex justify-end gap-2 border-t border-border pt-4">
              <button type="button" onClick={() => setModal(null)} className="rounded-control border border-border px-4 py-2 font-semibold hover:bg-surface-muted">Cancel</button>
              <button type="submit" disabled={saving} className="rounded-control bg-primary px-6 py-2 font-semibold text-on-primary shadow-xs hover:opacity-95 disabled:opacity-60">
                {saving ? "Saving..." : modal.mode === "EDIT" ? "Save Changes" : "Create Plan"}
              </button>
            </div>
          </form>
        </ModalDialog>
      ) : null}

      {confirmAction ? (
        <ModalDialog
          label={confirmAction.type === "DELETE" ? "Delete Plan" : confirmAction.type === "ARCHIVE" ? "Archive Plan" : "Activate Plan"}
          onDismiss={() => !actionPlanId && setConfirmAction(null)}
          className="m-auto w-full max-w-md rounded-2xl border border-border bg-surface p-6 text-ink shadow-xl backdrop:bg-black/50"
        >
          <h2 className="font-display text-base font-bold">
            {confirmAction.type === "DELETE" ? "Permanently Delete Plan?" : confirmAction.type === "ARCHIVE" ? "Archive Subscription Plan?" : "Activate Subscription Plan?"}
          </h2>
          <p className="mt-2 text-xs text-ink-muted">
            {confirmAction.type === "DELETE"
              ? `This permanently deletes "${confirmAction.plan.name}" (${confirmAction.plan.code}). Existing historical subscriptions keep their plan code.`
              : confirmAction.type === "ARCHIVE"
              ? `Archiving "${confirmAction.plan.name}" hides it from new signups and upgrades while preserving existing subscriptions.`
              : `Activating "${confirmAction.plan.name}" makes it available for new signups and upgrades.`}
          </p>
          <div className="mt-5 flex justify-end gap-2 text-xs">
            <button type="button" disabled={Boolean(actionPlanId)} onClick={() => setConfirmAction(null)} className="rounded-control border border-border px-4 py-2 font-semibold">Cancel</button>
            <button
              type="button"
              disabled={Boolean(actionPlanId)}
              onClick={runConfirmedAction}
              className={`rounded-control px-4 py-2 font-semibold text-white disabled:opacity-50 ${
                confirmAction.type === "DELETE" ? "bg-danger hover:bg-danger/90" : "bg-primary hover:bg-primary/90"
              }`}
            >
              {actionPlanId ? "Processing..." : confirmAction.type === "DELETE" ? "Confirm Delete" : confirmAction.type === "ARCHIVE" ? "Confirm Archive" : "Confirm Activate"}
            </button>
          </div>
        </ModalDialog>
      ) : null}
    </AdminPageFrame>
  );
}
