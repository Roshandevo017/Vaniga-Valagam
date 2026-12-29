"use client";

import { useTranslation } from "@/components/providers/LanguageProvider";
import { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { formatPlanName } from "@/lib/subscription/formatPlanName";
import { calculatePlanGstBreakdown } from "@/lib/subscription/planCatalog";
import { useSyncedFlash } from "@/components/providers/FlashNotificationProvider";
import { useAuth } from "@/components/providers/AuthProvider";
import { Badge } from "@/components/ui/Badge";
import { CardSkeleton, Spinner, TableSkeleton } from "@/components/ui/LoadingState";

const SubscriptionInvoiceView = dynamic(
  () => import("@/components/subscription/SubscriptionInvoiceView").then((m) => m.SubscriptionInvoiceView),
  { ssr: false }
);

const STATUS_BADGE = {
  ACTIVE: "bg-success-50 text-success",
  TRIAL: "bg-warning-50 text-warning",
  PENDING: "bg-success-50 text-success",
  EXPIRED: "bg-surface-subtle text-ink-muted",
  CANCELLED: "bg-danger-50 text-danger",
  VERIFIED: "bg-success-50 text-success",
  FAILED: "bg-danger-50 text-danger",
};

function loadRazorpayCheckoutScript() {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined") return reject(new Error("Browser required."));
    if (window.Razorpay) return resolve(window.Razorpay);
    const existing = document.querySelector('script[src="https://checkout.razorpay.com/v1/checkout.js"]');
    if (existing) {
      existing.addEventListener("load", () => resolve(window.Razorpay));
      existing.addEventListener("error", () => reject(new Error("Failed to load Razorpay Checkout.")));
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(window.Razorpay);
    script.onerror = () => reject(new Error("Failed to load Razorpay Checkout."));
    document.body.appendChild(script);
  });
}

export function SubscriptionClient() {
  const { currentLanguage: uiLanguage, formatDecimal, t: ui, translateStatus: localStatus } = useTranslation();
  const router = useRouter();
  const { refreshSession } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  useSyncedFlash(error, feedback);
  const [billingCycle, setBillingCycle] = useState("MONTHLY");
  const [submitting, setSubmitting] = useState(false);
  const [orderPlan, setOrderPlan] = useState(null);
  const [orderAction, setOrderAction] = useState("CHANGE_PLAN");
  const [mockSession, setMockSession] = useState(null);
  const [invoiceDoc, setInvoiceDoc] = useState(null);
  const [invoiceLoadingId, setInvoiceLoadingId] = useState(null);

  const loadSubscription = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/v1/subscription", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || "Failed to load subscription.");
      }
      setData(json.data);
    } catch (err) {
      setError(err.message || "Failed to load subscription.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSubscription();
  }, [loadSubscription]);

  async function handleConfirmOrder(plan) {
    if (!plan || submitting) return;
    setSubmitting(true);
    setError("");
    setFeedback("");
    try {
      const res = await fetch("/api/v1/subscription", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: orderAction,
          planCode: plan.code,
          billingCycle,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || "Unable to initiate subscription upgrade.");
      }

      if (json.data.activated) {
        setOrderPlan(null);
        setFeedback(`Subscription activated on ${formatPlanName(plan.code, plan.name)} (${billingCycle}).`);
        if (json.data.overview) {
          setData((prev) => ({ ...json.data.overview, permissions: prev?.permissions }));
        } else {
          await loadSubscription();
        }
        await refreshSession();
        router.refresh();
        return;
      }

      if (
        json.data.requiresPayment &&
        json.data.provider === "MOCK_SANDBOX" &&
        json.data.paymentId
      ) {
        setOrderPlan(null);
        setMockSession({
          paymentId: json.data.paymentId,
          orderId: json.data.orderId,
          amount: json.data.amount,
          currency: json.data.currency || "INR",
          planCode: json.data.planCode || plan.code,
          planName: json.data.planName || plan.name,
          billingCycle: json.data.billingCycle || billingCycle,
        });
        return;
      }

      if (
        json.data.requiresPayment &&
        String(json.data.provider || "").startsWith("RAZORPAY_") &&
        json.data.paymentId &&
        json.data.orderId &&
        json.data.keyId
      ) {
        const payData = json.data;
        setOrderPlan(null);
        const Razorpay = await loadRazorpayCheckoutScript();
        const rzp = new Razorpay({
          key: payData.keyId,
          amount: payData.amountPaise || Math.round(Number(payData.amount || 0) * 100),
          currency: payData.currency || "INR",
          name: "Vaniga Valagam",
          description: `${formatPlanName(payData.planCode, payData.planName)} (${payData.billingCycle})${
            payData.isTestMode ? " — TEST MODE" : ""
          }`,
          order_id: payData.orderId,
          theme: { color: "#0f766e" },
          modal: {
            ondismiss: async () => {
              await handleRazorpayCancelOrFail(payData, "CANCELLED");
            },
          },
          handler: async (response) => {
            await handleRazorpayVerify(payData, response);
          },
        });
        rzp.on("payment.failed", async () => {
          await handleRazorpayCancelOrFail(payData, "FAILED");
        });
        rzp.open();
        return;
      }

      throw new Error(
        json.data?.message ||
          "Online payment checkout is currently unavailable until a payment gateway is integrated."
      );
    } catch (err) {
      setError(err.message || "Unable to update subscription.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRazorpayVerify(payData, response) {
    setSubmitting(true);
    setError("");
    setFeedback("");
    try {
      const res = await fetch("/api/v1/subscription/verify-payment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: payData.provider,
          paymentId: payData.paymentId,
          razorpay_order_id: response?.razorpay_order_id,
          razorpay_payment_id: response?.razorpay_payment_id,
          razorpay_signature: response?.razorpay_signature,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || "Payment verification failed.");
      }

      const targetLabel = formatPlanName(payData.planCode, payData.planName);
      if (json.data?.verified) {
        setFeedback(
          `${payData.isTestMode ? "[RAZORPAY TEST] " : ""}Payment verified & ${targetLabel} (${payData.billingCycle}) activated.${
            json.data.invoiceNumber ? ` Invoice: ${json.data.invoiceNumber}` : ""
          }`
        );
        if (json.data.overview) {
          setData((prev) => ({ ...json.data.overview, permissions: prev?.permissions }));
        } else {
          await loadSubscription();
        }
        await refreshSession();
        router.refresh();
      } else {
        setError("Payment was not verified. Subscription was not activated.");
        await loadSubscription();
      }
    } catch (err) {
      setError(err.message || "Unable to verify Razorpay payment.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRazorpayCancelOrFail(payData, outcome) {
    setError(
      outcome === "CANCELLED"
        ? "Payment cancelled. Subscription was not activated."
        : "Payment failed. Subscription was not activated."
    );
    try {
      const res = await fetch("/api/v1/subscription/verify-payment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: payData.provider,
          paymentId: payData.paymentId,
          outcome,
        }),
      });
      const json = await res.json();
      if (res.ok && json.success && json.data?.overview) {
        setData((prev) => ({ ...json.data.overview, permissions: prev?.permissions }));
      } else {
        await loadSubscription();
      }
    } catch {
      await loadSubscription();
    }
  }

  async function handleMockOutcome(outcome) {
    if (!mockSession || submitting) return;
    setSubmitting(true);
    setError("");
    setFeedback("");
    try {
      const res = await fetch("/api/v1/subscription/verify-payment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          outcome,
          paymentId: mockSession.paymentId,
          providerOrderId: mockSession.orderId,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || "Unable to process simulated payment.");
      }

      const targetLabel = formatPlanName(mockSession.planCode, mockSession.planName);
      setMockSession(null);

      if (json.data?.verified) {
        setFeedback(
          `[TEST / SIMULATED] Payment verified & ${targetLabel} (${mockSession.billingCycle}) activated.${
            json.data.invoiceNumber ? ` Invoice: ${json.data.invoiceNumber}` : ""
          }`
        );
        if (json.data.overview) {
          setData((prev) => ({ ...json.data.overview, permissions: prev?.permissions }));
        } else {
          await loadSubscription();
        }
        await refreshSession();
        router.refresh();
      } else {
        setError(
          outcome === "CANCELLED"
            ? "[TEST / SIMULATED] Payment cancelled. Subscription was not activated."
            : "[TEST / SIMULATED] Simulated payment failed. Subscription was not activated."
        );
        if (json.data?.overview) {
          setData((prev) => ({ ...json.data.overview, permissions: prev?.permissions }));
        } else {
          await loadSubscription();
        }
      }
    } catch (err) {
      setError(err.message || "Unable to verify simulated payment.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleOpenInvoice(paymentId) {
    if (!paymentId || invoiceLoadingId) return;
    setInvoiceLoadingId(paymentId);
    setError("");
    try {
      const res = await fetch(`/api/v1/subscription/invoices/${paymentId}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || "Unable to load invoice.");
      }
      setInvoiceDoc(json.data);
    } catch (err) {
      setError(err.message || "Unable to load invoice.");
    } finally {
      setInvoiceLoadingId(null);
    }
  }

  async function handleCancelSubscription() {
    setSubmitting(true);
    setError("");
    setFeedback("");
    try {
      const res = await fetch("/api/v1/subscription", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "CANCEL" }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || "Unable to cancel subscription.");
      }
      setFeedback("Subscription cancelled.");
      await loadSubscription();
    } catch (err) {
      setError(err.message || "Unable to cancel subscription.");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <CardSkeleton count={3} columnsClass="grid gap-4 md:grid-cols-3" />
        <TableSkeleton rows={4} columns={4} />
      </div>
    );
  }

  const current = data?.currentSubscription;
  const plans = data?.plans || [];
  const gstInfo = data?.gstInfo || {};
  const history = data?.history || [];
  const payments = data?.payments || [];
  const usage = data?.usage || {};
  const canManage = Boolean(data?.permissions?.canManage);

  const computePlanOrderPricing = (plan, cycle) => {
    const isTrial = plan?.category === "TRIAL" || plan?.isTrial;
    const isYearly = cycle === "ANNUAL" || cycle === "YEARLY" || plan?.billingCycle === "YEARLY";
    const monthlyAmt = Number(plan?.monthlyPrice ?? plan?.price ?? 0);
    const annualAmt = Number(plan?.annualPrice ?? 0);
    const rawPrice = isTrial
      ? 0
      : isYearly
      ? annualAmt > monthlyAmt * 2
        ? annualAmt
        : annualAmt > 0
        ? annualAmt * 12
        : monthlyAmt * 12
      : monthlyAmt;
    const gstRate = isTrial ? 0 : Number(plan?.gstRate ?? gstInfo?.gstRate ?? 0);
    const gst = calculatePlanGstBreakdown({
      price: rawPrice,
      gstRate,
      gstInclusive: Boolean(plan?.gstInclusive),
      supplierState: gstInfo?.supplierState || null,
      supplierGstin: gstInfo?.supplierGstin || null,
      recipientState: gstInfo?.buyerState || null,
      recipientGstin: gstInfo?.buyerGstin || null,
      currency: plan?.currency || "INR",
    });
    return { rawPrice, isTrial, isYearly, gst };
  };

  return (
    <div className="space-y-6">
      {/* Current Subscription Overview */}
      <div className="rounded-2xl border border-border-strong bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border-strong pb-4">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
              Current Subscription
            </span>
            <h2 className="mt-1 text-2xl font-bold text-ink">
              {current ? formatPlanName(current.planCode) : "No Active Subscription"}
            </h2>
            {current ? (
              <p className="mt-1 text-xs text-ink-muted">
                {ui("operations.billingCycle")}: {current.billingCycle} &bull; Started:{" "}
                {new Date(current.startsAt || current.createdAt).toLocaleDateString(uiLanguage.locale)}
                {current.status === "TRIAL" && current.trialEndsAt ? (
                  <>
                    {" • Trial Expires: "}
                    <span className="font-semibold text-warning">
                      {new Date(current.trialEndsAt).toLocaleDateString(uiLanguage.locale)}
                    </span>
                  </>
                ) : current.endsAt ? (
                  ` • Renews / Expires: ${new Date(current.endsAt).toLocaleDateString(uiLanguage.locale)}`
                ) : ""}
              </p>
            ) : null}
          </div>

          <div className="flex items-center gap-2">
            {current ? (
              <span
                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                  STATUS_BADGE[current.status] || "bg-surface-subtle text-ink-muted"
                }`}
              >
                {localStatus(current.status)}
              </span>
            ) : null}
            {canManage &&
            current &&
            ["ACTIVE", "TRIAL"].includes(current.status) ? (
              <button
                type="button"
                disabled={submitting}
                onClick={handleCancelSubscription}
                className="rounded-xl border border-danger-200 px-3 py-1.5 text-xs font-semibold text-danger hover:bg-danger-50 disabled:opacity-60"
              >
                Cancel Plan
              </button>
            ) : null}
          </div>
        </div>

        <div className="mt-4 vv-metrics">
          <div className="rounded-xl border border-border-strong bg-surface-subtle p-4">
            <div className="text-xs font-semibold text-ink-muted">Branch Quota</div>
            <div className="mt-1 text-lg font-bold text-ink">
              {usage.usedBranches ?? 0} /{" "}
              {usage.maxBranches === null || usage.maxBranches >= 999999
                ? "Unlimited"
                : usage.maxBranches}{" "}
              branches
            </div>
          </div>
          <div className="rounded-xl border border-border-strong bg-surface-subtle p-4">
            <div className="text-xs font-semibold text-ink-muted">User Quota</div>
            <div className="mt-1 text-lg font-bold text-ink">
              {usage.usedUsers ?? 0} /{" "}
              {usage.maxUsers === null || usage.maxUsers >= 999999
                ? "Unlimited"
                : usage.maxUsers}{" "}
              active users
            </div>
          </div>
          <div className="rounded-xl border border-border-strong bg-surface-subtle p-4">
            <div className="text-xs font-semibold text-ink-muted">Customer Quota</div>
            <div className="mt-1 text-lg font-bold text-ink">
              {usage.usedCustomers ?? 0} /{" "}
              {usage.maxCustomers === null || usage.maxCustomers >= 999999
                ? "Unlimited"
                : usage.maxCustomers}{" "}
              {ui("navigation.items.customers")}
            </div>
          </div>
          <div className="rounded-xl border border-border-strong bg-surface-subtle p-4">
            <div className="text-xs font-semibold text-ink-muted">Public Online Shop</div>
            <div className="mt-1 flex items-center gap-2">
              {(current?.features || []).some((f) =>
                String(f || "").trim().toUpperCase().includes("ONLINE_SHOP")
              ) ? (
                <span className="inline-flex items-center rounded-full bg-success-50 px-2.5 py-0.5 text-xs font-semibold text-success">
                  Included (ONLINE_SHOP)
                </span>
              ) : (
                <span className="inline-flex items-center rounded-full bg-surface-subtle px-2.5 py-0.5 text-xs font-semibold text-ink-muted">
                  Not Included
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Configured Plans Comparison */}
      {plans.length > 0 ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-ink">
                Available Plans
              </h2>
              {!data?.paymentProvider?.configured ? (
                <p className="text-xs text-warning">
                  No online payment provider is currently configured; paid plan upgrades are recorded as PENDING until verified.
                </p>
              ) : null}
            </div>
            <div className="inline-flex rounded-xl border border-border-strong bg-white p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setBillingCycle("MONTHLY")}
                className={`rounded-lg px-3 py-1.5 ${
                  billingCycle === "MONTHLY"
                    ? "bg-brand-600 text-white"
                    : "text-ink-muted"
                }`}
              >
                {ui("landing.feedback.monthly")}
              </button>
              <button
                type="button"
                onClick={() => setBillingCycle("ANNUAL")}
                className={`rounded-lg px-3 py-1.5 ${
                  billingCycle === "ANNUAL"
                    ? "bg-brand-600 text-white"
                    : "text-ink-muted"
                }`}
              >
                {ui("landing.feedback.yearly")}
              </button>
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            {plans
              .filter(
                (p) =>
                  p.isActive !== false &&
                  p.category !== "TRIAL" &&
                  !p.isTrial &&
                  !/^(QA_|NEG_|FREE_\d+|UPG_\d+|UNLIM_\d+|TRAIL|TRIAL(_.*)?|TR12|CST70)$/i.test(String(p.code || "")) &&
                  (billingCycle === "ANNUAL" ? p.billingCycle === "YEARLY" || Number(p.annualPrice || 0) > 0 : p.billingCycle !== "YEARLY")
              )
              .map((plan) => {
              const { gst, isYearly } = computePlanOrderPricing(plan, billingCycle);
              const price = gst.basePrice;
              const isCurrent =
                current?.planCode === plan.code &&
                ["ACTIVE", "TRIAL"].includes(current?.effectiveStatus || current?.status) &&
                (current?.billingCycle === billingCycle || (billingCycle === "ANNUAL" && current?.billingCycle === "YEARLY"));
              const daysCount = Number(plan.validityDays || (isYearly ? 365 : 30));
              const limitsText = String(plan.limits || "")
                .replace(/\b1 Branches\b/g, "1 Branch")
                .replace(/\b1 Users\b/g, "1 User");
              const currencySym = plan.currency && plan.currency !== "INR" ? `${plan.currency} ` : "₹";
              return (
                <div
                  key={plan.code}
                  className={`flex flex-col justify-between rounded-2xl border p-5 shadow-sm ${
                    isCurrent
                      ? "border-brand-600 bg-brand-50/30"
                      : "border-border-strong bg-white"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <h3 className="text-lg font-bold text-ink">{formatPlanName(plan.code, plan.name)}</h3>
                        <span className="font-mono text-[11px] text-ink-muted">{plan.code}</span>
                      </div>
                      {isCurrent ? (
                        <span className="rounded-full bg-brand-600 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                          {ui("navigation.workspace.current")}
                        </span>
                      ) : (
                        <span className="rounded-full bg-success-50 px-2 py-0.5 text-[10px] font-semibold text-success">
                          {plan.isActive === false ? "ARCHIVED" : "ACTIVE"}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-ink-muted">{plan.tagline}</p>
                    <div className="mt-4 text-2xl font-extrabold text-ink tabular-nums">
                      {currencySym}{formatDecimal(price)}
                      <span className="text-xs font-medium text-ink-muted">
                        {" "}
                        / {isYearly ? "year" : daysCount === 1 ? "1 day" : `${daysCount} days`}
                      </span>
                    </div>
                    {gst.isTaxApplicable ? (
                      <div className="mt-2.5 space-y-1 rounded-xl border border-border bg-surface-subtle p-2.5 text-[11px] text-ink-muted tabular-nums">
                        <div className="flex justify-between">
                          <span>Base Price (Excl. GST)</span>
                          <span className="font-medium text-ink">{currencySym}{formatDecimal(gst.basePrice)}</span>
                        </div>
                        {gst.supplyType === "INTER_STATE" ? (
                          <div className="flex justify-between">
                            <span>IGST ({gst.igstRate}%)</span>
                            <span>{currencySym}{formatDecimal(gst.igstAmount)}</span>
                          </div>
                        ) : (
                          <>
                            <div className="flex justify-between">
                              <span>CGST ({gst.cgstRate}%)</span>
                              <span>{currencySym}{formatDecimal(gst.cgstAmount)}</span>
                            </div>
                            <div className="flex justify-between">
                              <span>SGST ({gst.sgstRate}%)</span>
                              <span>{currencySym}{formatDecimal(gst.sgstAmount)}</span>
                            </div>
                          </>
                        )}
                        <div className="flex justify-between border-t border-border pt-1 font-bold text-primary">
                          <span>Total Payable (Incl. GST)</span>
                          <span>{currencySym}{formatDecimal(gst.finalPrice)}</span>
                        </div>
                        {gst.placeOfSupply ? (
                          <div className="text-[10px] text-ink-subtle">
                            {gst.supplyType === "INTER_STATE" ? "Inter-State" : "Intra-State"} · Place of Supply: {gst.placeOfSupply}
                          </div>
                        ) : null}
                      </div>
                    ) : null}
                    <div className="mt-3 text-xs font-semibold text-brand-700">
                      {limitsText}
                    </div>
                    <ul className="mt-3 space-y-1.5 text-xs text-ink-muted">
                      {(plan.featureLabels?.length ? plan.featureLabels : plan.features).map((f) => (
                        <li key={f}>&bull; {f}</li>
                      ))}
                    </ul>
                  </div>

                  {canManage ? (
                    <button
                      type="button"
                      disabled={submitting || (isCurrent && Number(gst.finalPrice) <= 0)}
                      onClick={() => {
                        setOrderAction(isCurrent ? "RENEW" : "CHANGE_PLAN");
                        setOrderPlan(plan);
                      }}
                      className="mt-5 w-full rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
                    >
                      {isCurrent
                        ? Number(gst.finalPrice) > 0
                          ? `Renew ${formatPlanName(plan.code, plan.name)}`
                          : "Active Plan"
                        : `Select ${formatPlanName(plan.code, plan.name)}`}
                    </button>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* Subscription History & Billing History */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div tabIndex={0} className="overflow-x-auto rounded-2xl border border-border-strong bg-white shadow-sm">
          <div className="border-b border-border-strong px-5 py-4">
            <h3 className="text-base font-semibold text-ink">
              Subscription History
            </h3>
          </div>
          <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
            <thead className="bg-surface-subtle font-semibold uppercase text-ink-muted">
              <tr>
                <th scope="col" className="px-4 py-3">{ui("operations.plan")}</th>
                <th scope="col" className="px-4 py-3">{ui("operations.cycle")}</th>
                <th scope="col" className="px-4 py-3">{ui("operations.status")}</th>
                <th scope="col" className="px-4 py-3">{ui("tables.createdAt")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {history.map((h) => (
                <tr key={h.id}>
                  <td className="px-4 py-3 font-semibold text-ink">{formatPlanName(h.planCode)}</td>
                  <td className="px-4 py-3 text-ink-muted">{h.billingCycle}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2 py-0.5 font-semibold ${
                        STATUS_BADGE[h.status] || "bg-surface-subtle text-ink-muted"
                      }`}
                    >
                      {localStatus(h.status)}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-ink-muted">
                    {new Date(h.createdAt).toLocaleDateString(uiLanguage.locale)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div tabIndex={0} className="overflow-x-auto rounded-2xl border border-border-strong bg-white shadow-sm">
          <div className="border-b border-border-strong px-5 py-4">
            <h3 className="text-base font-semibold text-ink">
              Billing &amp; Payment History
            </h3>
          </div>
          <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
            <thead className="bg-surface-subtle font-semibold uppercase text-ink-muted">
              <tr>
                <th scope="col" className="px-4 py-3">{ui("operations.plan")}</th>
                <th scope="col" className="px-4 py-3">{ui("operations.amount")}</th>
                <th scope="col" className="px-4 py-3">{ui("operations.provider")}</th>
                <th scope="col" className="px-4 py-3">{ui("operations.status")}</th>
                <th scope="col" className="px-4 py-3">{ui("operations.date")}</th>
                <th scope="col" className="px-4 py-3 text-right">{ui("operations.invoice")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {payments.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-ink-muted">
                    No billing transactions recorded yet.
                  </td>
                </tr>
              ) : (
                payments.map((p) => {
                  const providerUpper = String(p.provider || "").toUpperCase();
                  const isMock = providerUpper.startsWith("MOCK");
                  const isTestRzp = providerUpper === "RAZORPAY_TEST";
                  return (
                    <tr key={p.id}>
                      <td className="px-4 py-3 font-semibold text-ink">
                        {formatPlanName(p.planCode)}
                      </td>
                      <td className="px-4 py-3 text-ink-muted">
                        ₹{formatDecimal(Number(p.amount || 0))}
                      </td>
                      <td className="px-4 py-3 text-ink-muted">
                        <span>{p.provider}</span>
                        {isMock || isTestRzp ? (
                          <span className="ml-1.5 rounded bg-warning-50 px-1.5 py-0.5 text-[10px] font-bold text-warning">
                            TEST
                          </span>
                        ) : null}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-2 py-0.5 font-semibold ${
                            STATUS_BADGE[p.status] || "bg-surface-subtle text-ink-muted"
                          }`}
                        >
                          {localStatus(p.status)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-ink-muted">
                        {new Date(p.createdAt).toLocaleDateString(uiLanguage.locale)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {String(p.status || "").toUpperCase() === "VERIFIED" ? (
                          <button
                            type="button"
                            disabled={invoiceLoadingId === p.id}
                            onClick={() => handleOpenInvoice(p.id)}
                            className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1 text-[11px] font-semibold text-brand-700 hover:bg-brand-50 disabled:opacity-50"
                          >
                            {invoiceLoadingId === p.id ? <Spinner size="xs" /> : null}
                            {invoiceLoadingId === p.id ? ui("common.loading") : "Invoice / PDF"}
                          </button>
                        ) : (
                          <span className="text-[11px] text-ink-muted">-</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
      {/* Order Summary Modal */}
      {orderPlan ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => !submitting && setOrderPlan(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-border bg-surface p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-border pb-3">
              <div>
                <h3 className="text-lg font-extrabold text-ink">Subscription Order Summary</h3>
                <p className="mt-0.5 text-xs text-ink-muted">
                  Review your selected plan details before confirming.
                </p>
              </div>
              <button
                type="button"
                disabled={submitting}
                onClick={() => setOrderPlan(null)}
                className="rounded-lg border border-border px-2.5 py-1 text-xs font-semibold text-ink-muted"
              >
                {ui("common.close")}
              </button>
            </div>

            {(() => {
              const { gst, isYearly } = computePlanOrderPricing(orderPlan, billingCycle);
              const orderAmount = gst.finalPrice;
              const validityDays = isYearly
                ? Math.max(365, Number(orderPlan.validityDays || 365))
                : Number(orderPlan.validityDays || 30);
              const needsPayment = orderAmount > 0;
              const providerReady = Boolean(data?.paymentProvider?.configured);
              const currencySym = orderPlan.currency && orderPlan.currency !== "INR" ? `${orderPlan.currency} ` : "₹";

              return (
                <div className="mt-4 space-y-4 text-xs">
                  <div className="space-y-2 rounded-xl border border-border bg-surface-muted/40 p-4 tabular-nums">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-ink">
                        {formatPlanName(orderPlan.code, orderPlan.name)}
                      </span>
                      <span className="text-base font-extrabold text-brand-700">
                        {currencySym}{formatDecimal(orderAmount)}
                      </span>
                    </div>
                    <p className="text-ink-muted">
                      {ui("operations.billingCycle")}: {isYearly ? "YEARLY" : billingCycle} • Validity: {validityDays} {ui("operations.days")}
                    </p>
                    <p className="font-semibold text-ink">{orderPlan.limits}</p>

                    {gst.isTaxApplicable ? (
                      <div className="mt-2 space-y-1 border-t border-border pt-2 text-ink-muted">
                        <div className="flex justify-between">
                          <span>Taxable Base Price</span>
                          <span>{currencySym}{formatDecimal(gst.basePrice)}</span>
                        </div>
                        {gst.supplyType === "INTER_STATE" ? (
                          <div className="flex justify-between">
                            <span>IGST ({gst.igstRate}%)</span>
                            <span>{currencySym}{formatDecimal(gst.igstAmount)}</span>
                          </div>
                        ) : (
                          <>
                            <div className="flex justify-between">
                              <span>CGST ({gst.cgstRate}%)</span>
                              <span>{currencySym}{formatDecimal(gst.cgstAmount)}</span>
                            </div>
                            <div className="flex justify-between">
                              <span>SGST ({gst.sgstRate}%)</span>
                              <span>{currencySym}{formatDecimal(gst.sgstAmount)}</span>
                            </div>
                          </>
                        )}
                        <div className="flex justify-between border-t border-border pt-1.5 font-bold text-ink">
                          <span>Final Payable (Incl. {gst.gstRate}% GST)</span>
                          <span>{currencySym}{formatDecimal(gst.finalPrice)}</span>
                        </div>
                        <p className="text-[10px] text-ink-subtle">
                          {gst.supplyType === "INTER_STATE" ? "Inter-State Supply" : "Intra-State Supply"}
                          {gst.placeOfSupply ? ` · Place of Supply: ${gst.placeOfSupply}` : ""}
                          {gstInfo?.sacCode ? ` · SAC: ${gstInfo.sacCode}` : ""}
                        </p>
                      </div>
                    ) : null}
                  </div>

                  {orderPlan.features?.length ? (
                    <div>
                      <p className="font-bold text-ink-muted">Included Features</p>
                      <ul className="mt-1.5 space-y-1 text-ink">
                        {orderPlan.features.map((f) => (
                          <li key={f}>&bull; {f}</li>
                        ))}
                      </ul>
                    </div>
                  ) : null}

                  {needsPayment && !providerReady ? (
                    <div className="rounded-xl border border-border-strong bg-warning-50 p-3 text-warning">
                      <p className="font-bold">Online Checkout Unavailable</p>
                      <p className="mt-0.5">
                        Online payment checkout is currently unavailable until a payment gateway is integrated. Paid plans cannot be self-activated online; contact the Super Admin to assign or renew a plan.
                      </p>
                    </div>
                  ) : null}

                  <div className="flex justify-end gap-2 border-t border-border pt-4">
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => setOrderPlan(null)}
                      className="rounded-xl border border-border px-4 py-2 font-semibold text-ink-muted"
                    >
                      {ui("common.cancel")}
                    </button>
                    <button
                      type="button"
                      disabled={submitting || (needsPayment && !providerReady)}
                      onClick={() => handleConfirmOrder(orderPlan)}
                      className="rounded-xl bg-brand-600 px-4 py-2 font-bold text-white hover:bg-brand-700 disabled:opacity-50"
                    >
                      {submitting
                        ? ui("common.processing")
                        : needsPayment
                        ? `Pay ₹${orderAmount.toFixed(2)} & Activate`
                        : "Activate Plan"}
                    </button>
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      ) : null}

      {/* Dev Mock Payment Simulator Modal */}
      {mockSession ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Simulated Payment Checkout"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-2xl border border-border-strong/60 bg-surface p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-border pb-3">
              <div>
                <Badge tone="warning">TEST / SIMULATED CHECKOUT</Badge>
                <h3 className="mt-2 text-lg font-extrabold text-ink">
                  Development Payment Simulator
                </h3>
                <p className="mt-0.5 text-xs text-ink-muted">
                  No real money is charged. Choose an outcome to test server-side activation.
                </p>
              </div>
            </div>

            <div className="mt-4 space-y-2 rounded-xl border border-border bg-surface-muted/50 p-4 text-xs">
              <div className="flex justify-between">
                <span className="text-ink-muted">{ui("operations.plan")}</span>
                <span className="font-bold text-ink">
                  {formatPlanName(mockSession.planCode, mockSession.planName)} ({mockSession.billingCycle})
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-muted">{ui("operations.amount")}</span>
                <span className="font-extrabold text-brand-700">
                  ₹{formatDecimal(Number(mockSession.amount || 0))}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-muted">Mock Order ID</span>
                <span className="font-mono text-[11px] text-ink">{mockSession.orderId}</span>
              </div>
            </div>

            <div className="mt-5 space-y-2.5">
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleMockOutcome("SUCCESS")}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-xs font-bold text-white hover:bg-primary disabled:opacity-50"
              >
                {submitting ? <Spinner size="xs" /> : null}
                Simulate Payment Success
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleMockOutcome("FAILED")}
                className="w-full rounded-xl border border-danger-200 bg-danger-50 px-4 py-2.5 text-xs font-bold text-danger hover:bg-danger-50 disabled:opacity-50"
              >
                Simulate Payment Failed
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleMockOutcome("CANCELLED")}
                className="w-full rounded-xl border border-border px-4 py-2 text-xs font-semibold text-ink-muted hover:bg-surface-subtle disabled:opacity-50"
              >
                Cancel Payment
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* A4 Printable / Downloadable Subscription Invoice */}
      <SubscriptionInvoiceView
        invoiceDoc={invoiceDoc}
        pdfHref={
          invoiceDoc
            ? `/api/v1/subscription/invoices/${invoiceDoc.transactionId}?format=pdf`
            : null
        }
        onClose={() => setInvoiceDoc(null)}
      />
    </div>
  );
}
