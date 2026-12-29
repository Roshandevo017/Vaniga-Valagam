"use client";

import { Suspense, useEffect, useState } from "react";
import { useTranslation } from "@/components/providers/LanguageProvider";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AuthShell, PasswordToggle } from "@/components/auth/AuthShell";
import { EmailVerificationPendingPanel } from "@/components/auth/SocialAndVerification";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { useSyncedFlash } from "@/components/providers/FlashNotificationProvider";
import { PhoneInput } from "@/components/common/PhoneInput";

const BUSINESS_TYPES = [
  { value: "Beauty & Cosmetics", label: "landing.registration.beauty" },
  { value: "Beauty Parlours", label: "landing.registration.beautyParlours" },
  { value: "Grocery Store", label: "landing.registration.grocery" },
  { value: "Supermarket", label: "landing.registration.supermarket" },
  { value: "Clothing & Fashion", label: "landing.registration.clothing" },
  { value: "Electronics Shop", label: "landing.registration.electronics" },
  { value: "Mobile Shop", label: "landing.registration.mobile" },
  { value: "Pharmacy", label: "landing.registration.pharmacy" },
  { value: "Footwear", label: "landing.registration.footwear" },
  { value: "Jewellery", label: "landing.registration.jewellery" },
  { value: "Furniture & Home Appliances", label: "landing.registration.furniture" },
  { value: "Hardware & Electricals", label: "landing.registration.hardware" },
  { value: "General Retail Store", label: "landing.registration.retail" },
  { value: "Multi-Branch Business", label: "landing.registration.multi" },
];

function RegisterForm() {
  const { t } = useTranslation();
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialPlanParam = (searchParams.get("plan") || "").toUpperCase();
  const initialCycleParam = (searchParams.get("cycle") || "MONTHLY").toUpperCase();
  const initialCycle = ["MONTHLY", "ANNUAL", "YEARLY", "TRIAL"].includes(initialCycleParam)
    ? (initialCycleParam === "YEARLY" ? "ANNUAL" : initialCycleParam)
    : "MONTHLY";

  const [catalog, setCatalog] = useState({ plans: [], trialPlans: [], paidMonthlyPlans: [], paidYearlyPlans: [], gstInfo: {} });
  const [plansLoading, setPlansLoading] = useState(true);
  const [step, setStep] = useState(1);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [confirmation, setConfirmation] = useState(null);
  const [verifyBusy, setVerifyBusy] = useState(false);
  const [verifyStatusMessage, setVerifyStatusMessage] = useState("");
  const [verifyErrorMessage, setVerifyErrorMessage] = useState("");
  useSyncedFlash(errorMessage, confirmation ? t("landing.intro.ready") : "");

  const handleVerificationAction = async (action) => {
    const email = confirmation?.user?.email || form.ownerEmail;
    if (!email) return;
    setVerifyBusy(true);
    setVerifyStatusMessage("");
    setVerifyErrorMessage("");
    try {
      const response = await fetch("/api/v1/auth/verification", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          email,
          password: form.password,
        }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.success) {
        setVerifyErrorMessage(result?.error?.message || "Verification check failed.");
        return;
      }
      if (result.data?.redirectTo) {
        router.push(result.data.redirectTo || "/dashboard");
        router.refresh();
        return;
      }
      setVerifyStatusMessage(result.data?.message || "Verification status updated.");
    } catch {
      setVerifyErrorMessage(t("landing.feedback.network"));
    } finally {
      setVerifyBusy(false);
    }
  };

  const [form, setForm] = useState({
    ownerFullName: "",
    ownerEmail: "",
    ownerPhone: "",
    password: "",
    confirmPassword: "",
    businessName: "",
    businessType: "General Retail Store",
    businessEmail: "",
    currency: "INR",
    taxIdentifier: "",
    branchName: "Main Branch",
    branchCode: "MAIN-01",
    addressLine1: "",
    city: "",
    state: "",
    postalCode: "",
    country: "IN",
    timezone: "Asia/Kolkata",
    planCode: initialPlanParam,
    billingCycle: initialCycle,
    acceptedTerms: false,
  });

  useEffect(() => {
    let active = true;
    fetch("/api/v1/public/plans", { cache: "no-store" })
      .then((res) => res.json())
      .then((json) => {
        if (!active || !json?.success || !json?.data) return;
        setCatalog(json.data);
        const all = Array.isArray(json.data.plans) ? json.data.plans : [];
        if (all.length > 0) {
          setForm((prev) => {
            const matched = all.find((p) => p.code === prev.planCode);
            const chosen = matched || all.find((p) => p.category === "TRIAL") || all[0];
            return {
              ...prev,
              planCode: chosen.code,
              billingCycle: chosen.category === "TRIAL" ? "TRIAL" : (prev.billingCycle === "TRIAL" ? "MONTHLY" : prev.billingCycle),
            };
          });
        }
      })
      .catch(() => null)
      .finally(() => {
        if (active) setPlansLoading(false);
      });
    return () => { active = false; };
  }, []);

  const updateField = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const isValidStandardEmail = (value) => {
    const email = String(value || "").trim().toLowerCase();
    if (!email || email.length > 255 || email.includes("..")) return false;
    return /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(email);
  };

  const handleNextStep = () => {
    setErrorMessage("");
    if (step === 1) {
      if (!form.ownerFullName.trim() || !form.ownerEmail.trim() || !form.password) {
        setErrorMessage(t("landing.feedback.required"));
        return;
      }
      if (!isValidStandardEmail(form.ownerEmail)) {
        setErrorMessage(t("validation.invalidEmail"));
        return;
      }
      if (form.password !== form.confirmPassword) {
        setErrorMessage(t("landing.access.mismatch"));
        return;
      }
      if (
        form.password.length < 8 ||
        !/[A-Za-z]/.test(form.password) ||
        !/\d/.test(form.password)
      ) {
        setErrorMessage(
          t("landing.access.rule")
        );
        return;
      }
      if (!form.businessEmail) {
        updateField("businessEmail", form.ownerEmail);
      }
      setStep(2);
      return;
    }

    if (step === 2) {
      if (
        !form.businessName.trim() ||
        !form.branchName.trim() ||
        !form.branchCode.trim() ||
        !form.addressLine1.trim() ||
        !form.city.trim() ||
        !form.state.trim() ||
        !form.postalCode.trim()
      ) {
        setErrorMessage(t("landing.feedback.required"));
        return;
      }
      if (form.businessEmail.trim() && !isValidStandardEmail(form.businessEmail)) {
        setErrorMessage(t("validation.invalidEmail"));
        return;
      }
      setStep(3);
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setErrorMessage("");

    if (!form.acceptedTerms) {
      setErrorMessage(t("landing.feedback.accept"));
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        ownerFullName: form.ownerFullName,
        ownerEmail: form.ownerEmail,
        ...(form.ownerPhone.trim() ? { ownerPhone: form.ownerPhone.trim() } : {}),
        password: form.password,
        businessName: form.businessName,
        businessType: form.businessType,
        businessEmail: form.businessEmail || form.ownerEmail,
        ...(form.ownerPhone.trim() ? { businessPhone: form.ownerPhone.trim() } : {}),
        currency: form.currency,
        ...(form.taxIdentifier.trim()
          ? { taxIdentifier: form.taxIdentifier.trim() }
          : {}),
        branchName: form.branchName,
        branchCode: form.branchCode,
        addressLine1: form.addressLine1,
        city: form.city,
        state: form.state,
        postalCode: form.postalCode,
        country: form.country,
        timezone: form.timezone,
        planCode: form.planCode,
        billingCycle: form.billingCycle,
        acceptedTerms: form.acceptedTerms,
      };

      const response = await fetch("/api/v1/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const result = await response.json();
      if (!response.ok || !result.success) {
        setErrorMessage(
          result?.error?.message || "Unable to complete registration."
        );
        return;
      }

      setConfirmation(result.data);
    } catch {
      setErrorMessage(t("landing.feedback.network"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      wide
      error={errorMessage}
      title={confirmation ? t("landing.intro.ready") : t("authentication.registerTitle")}
      subtitle={confirmation ? confirmation.business?.name : t("authentication.registerSubtitle")}
    >
      {confirmation ? (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Badge tone="success">Registration Confirmed</Badge>
            <Badge tone="brand">Business Owner Role Assigned</Badge>
          </div>

          <div className="grid gap-4 rounded-2xl border border-border bg-surface-muted p-5 sm:grid-cols-2">
            <div>
              <p className="text-xs font-semibold text-ink-subtle uppercase">
                Business
              </p>
              <p className="mt-1 text-sm font-bold text-ink">
                {confirmation.business?.name}
              </p>
              <p className="mt-0.5 font-mono text-[11px] text-ink-subtle">
                ID: {confirmation.business?.id}
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold text-ink-subtle uppercase">
                Primary Branch
              </p>
              <p className="mt-1 text-sm font-bold text-ink">
                {confirmation.activeBranch?.code} &middot;{" "}
                {confirmation.activeBranch?.name}
              </p>
              <p className="mt-0.5 font-mono text-[11px] text-ink-subtle">
                ID: {confirmation.activeBranch?.id}
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold text-ink-subtle uppercase">
                Selected Plan
              </p>
              <p className="mt-1 text-sm font-bold text-ink">
                {confirmation.subscription?.planCode} (
                {confirmation.subscription?.billingCycle})
              </p>
              <p className="mt-0.5 text-xs text-ink-muted">
                Status: {confirmation.subscription?.status}
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold text-ink-subtle uppercase">
                Verification
              </p>
              <p className="mt-1 text-sm font-semibold text-ink">
                {confirmation.user?.email}
              </p>
              <p className="mt-0.5 text-xs text-ink-muted">
                {confirmation.requiresEmailVerification
                  ? "Email verification required before accessing dashboard"
                  : confirmation.verificationEmailQueued
                    ? "Verification email link generated"
                    : "Authenticated via Firebase Auth"}
              </p>
            </div>
          </div>

          {confirmation.requiresEmailVerification ? (
            <EmailVerificationPendingPanel
              email={confirmation.user?.email || form.ownerEmail}
              title="Check your inbox to verify your email"
              subtitle="Click the verification link sent to your email address, then click Refresh Verification Status to enter your Business Dashboard."
              busy={verifyBusy}
              statusMessage={verifyStatusMessage}
              errorMessage={verifyErrorMessage}
              onResend={() => handleVerificationAction("resend")}
              onRefresh={() => handleVerificationAction("refresh")}
              onBack={() => {
                router.push("/login");
              }}
              backLabel="Go to Sign In"
            />
          ) : (
            <Button
              type="button"
              variant="primary"
              size="lg"
              className="w-full"
              onClick={() => {
                router.push(confirmation.redirectTo || "/dashboard");
                router.refresh();
              }}
            >
              Continue to Business Dashboard &rarr;
            </Button>
          )}
        </div>
      ) : (
        <>
          {/* Step Indicator */}
          <div className="mb-6 grid grid-cols-3 gap-2 border-b border-border pb-5">
            {[
              { num: 1, label: t("landing.access.account") },
              { num: 2, label: t("landing.access.branch") },
              { num: 3, label: t("landing.access.plan") },
            ].map((s) => (
              <div
                key={s.num}
                aria-current={step === s.num ? "step" : undefined}
                className={`min-w-0 rounded-control px-1 py-2 text-center text-sm font-medium sm:px-3 transition-colors ${
                  step === s.num
                    ? "bg-primary text-on-primary"
                    : step > s.num
                    ? "bg-success-50 text-success-600"
                    : "bg-surface-muted text-ink-subtle"
                }`}
              >
                <span className="font-mono mr-1">0{s.num}</span> {s.label}
              </div>
            ))}
          </div>

          <form onSubmit={handleSubmit} noValidate>
            {step === 1 ? (
              <div className="space-y-4">
                <div>
                  <label htmlFor="reg-ownerFullName" className="block text-sm font-medium text-ink">{t("landing.access.owner")} *</label>
                  <input
                    type="text"
                    required
                    autoComplete="name"
                    id="reg-ownerFullName"
                    value={form.ownerFullName}
                    onChange={(e) => updateField("ownerFullName", e.target.value)}
                    className="mt-1.5 w-full px-3.5 py-2.5 text-sm"
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="reg-ownerEmail" className="block text-sm font-medium text-ink">{t("landing.access.ownerEmail")} *</label>
                    <input
                      type="email"
                      required
                      autoComplete="email"
                      id="reg-ownerEmail"
                      value={form.ownerEmail}
                      onChange={(e) => updateField("ownerEmail", e.target.value)}
                      className="mt-1.5 w-full px-3.5 py-2.5 text-sm"
                    />
                  </div>
                  <div>
                    <PhoneInput
                      value={form.ownerPhone}
                      onChange={(val) => updateField("ownerPhone", val || "")}
                      label={t("common.contactPhone")}
                      defaultCountryCode="IN"
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="reg-password" className="block text-sm font-medium text-ink">{t("authentication.password")} *</label>
                    <div className="relative mt-1.5">
                      <input
                        type={showPassword ? "text" : "password"}
                        required
                        data-toggle="" autoComplete="new-password"
                        id="reg-password" aria-describedby="password-rule"
                        value={form.password}
                        onChange={(e) => updateField("password", e.target.value)}
                        className="w-full px-3.5 py-2.5 pr-12 text-sm"
                      />
                      <PasswordToggle visible={showPassword} onToggle={() => setShowPassword(value => !value)} />
                    </div>
                    <p id="password-rule" className="mt-2 text-xs text-ink-muted">{t("landing.access.rule")}</p>
                  </div>
                  <div>
                    <label htmlFor="reg-confirmPassword" className="block text-sm font-medium text-ink">{t("landing.access.confirm")} *</label>
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      autoComplete="new-password"
                      id="reg-confirmPassword"
                      value={form.confirmPassword}
                      onChange={(e) =>
                        updateField("confirmPassword", e.target.value)
                      }
                      className="mt-1.5 w-full px-3.5 py-2.5 text-sm"
                    />
                  </div>
                </div>

                <Button
                  type="button"
                  variant="primary"
                  size="lg"
                  className="mt-2 w-full"
                  onClick={handleNextStep}
                >
                  {t("common.next")} &rarr;
                </Button>
              </div>
            ) : null}

            {step === 2 ? (
              <div className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="reg-businessName" className="block text-sm font-medium text-ink">{t("landing.access.business")} *</label>
                    <input
                      type="text"
                      required
                      id="reg-businessName"
                      value={form.businessName}
                      onChange={(e) => updateField("businessName", e.target.value)}
                      className="mt-1.5 w-full px-3.5 py-2.5 text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="reg-businessType" className="block text-sm font-medium text-ink">{t("landing.access.type")} *</label>
                    <select
                      id="reg-businessType"
                      value={form.businessType}
                      onChange={(e) => updateField("businessType", e.target.value)}
                      className="mt-1.5 w-full px-3.5 py-2.5 text-sm"
                    >
                      {BUSINESS_TYPES.map(({ value, label }) => (
                        <option key={value} value={value}>
                          {t(label, value)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="reg-branchName" className="block text-sm font-medium text-ink">{t("branches.branchName")} *</label>
                    <input
                      type="text"
                      required
                      id="reg-branchName"
                      value={form.branchName}
                      onChange={(e) => updateField("branchName", e.target.value)}
                      className="mt-1.5 w-full px-3.5 py-2.5 text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="reg-branchCode" className="block text-sm font-medium text-ink">{t("landing.access.code")} *</label>
                    <input
                      type="text"
                      required
                      id="reg-branchCode"
                      value={form.branchCode}
                      onChange={(e) =>
                        updateField("branchCode", e.target.value.toUpperCase())
                      }
                      className="mt-1.5 w-full px-3.5 py-2.5 text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="reg-businessEmail" className="block text-sm font-medium text-ink">{t("landing.public.email")}</label>
                  <input
                    type="email"
                    id="reg-businessEmail"
                    value={form.businessEmail}
                    onChange={(e) => updateField("businessEmail", e.target.value)}
                    className="mt-1.5 w-full px-3.5 py-2.5 text-sm"
                  />
                </div>

                <div>
                  <label htmlFor="reg-addressLine1" className="block text-sm font-medium text-ink">{t("landing.access.address")} *</label>
                  <input
                    type="text"
                    required
                    id="reg-addressLine1"
                    value={form.addressLine1}
                    onChange={(e) => updateField("addressLine1", e.target.value)}
                    className="mt-1.5 w-full px-3.5 py-2.5 text-sm"
                  />
                </div>

                <div className="grid gap-4 md:grid-cols-3">
                  <div>
                    <label htmlFor="reg-city" className="block text-sm font-medium text-ink">{t("landing.access.city")} *</label>
                    <input
                      type="text"
                      required
                      id="reg-city"
                      value={form.city}
                      onChange={(e) => updateField("city", e.target.value)}
                      className="mt-1.5 w-full px-3.5 py-2.5 text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="reg-state" className="block text-sm font-medium text-ink">{t("landing.access.state")} *</label>
                    <input
                      type="text"
                      required
                      id="reg-state"
                      value={form.state}
                      onChange={(e) => updateField("state", e.target.value)}
                      className="mt-1.5 w-full px-3.5 py-2.5 text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="reg-postalCode" className="block text-sm font-medium text-ink">{t("landing.access.postal")} *</label>
                    <input
                      type="text"
                      required
                      id="reg-postalCode"
                      value={form.postalCode}
                      onChange={(e) => updateField("postalCode", e.target.value)}
                      className="mt-1.5 w-full px-3.5 py-2.5 text-sm"
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-3 pt-2 sm:flex-row">
                  <Button
                    type="button"
                    variant="outline"
                    size="lg"
                    onClick={() => setStep(1)}
                  >
                    &larr; {t("common.back")}
                  </Button>
                  <Button
                    type="button"
                    variant="primary"
                    size="lg"
                    className="flex-1"
                    onClick={handleNextStep}
                  >
                    {t("common.next")} &rarr;
                  </Button>
                </div>
              </div>
            ) : null}

            {step === 3 ? (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-bold text-ink uppercase">
                    {t("landing.access.plan")}
                  </p>
                  <div className="inline-flex max-w-full rounded-full border border-border bg-surface-muted p-0.5 text-xs font-semibold">
                    {["MONTHLY", "ANNUAL"].map((cycle) => (
                      <button
                        key={cycle}
                        aria-pressed={form.billingCycle === cycle}
                        type="button"
                        onClick={() => updateField("billingCycle", cycle)}
                        className={`cursor-pointer min-h-11 rounded-full px-3 py-1 transition-colors ${
                          form.billingCycle === cycle
                            ? "bg-ink text-surface"
                            : "text-ink-muted"
                        }`}
                      >
                        {t(cycle === "MONTHLY" ? "landing.feedback.monthly" : "landing.feedback.yearly")}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-4">
                  {plansLoading ? (
                    <div className="rounded-control border border-border bg-surface-muted p-4 text-xs text-ink-muted">
                      Loading available plans...
                    </div>
                  ) : catalog.plans.length === 0 ? (
                    <div className="rounded-control border border-border bg-surface-muted p-4 text-xs text-ink-muted">
                      No plans are currently published. Please contact support.
                    </div>
                  ) : (
                    <>
                      {catalog.trialPlans.length > 0 ? (
                        <div className="space-y-2">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-ink-subtle">
                            Trial Plans
                          </p>
                          <div className="grid gap-2.5">
                            {catalog.trialPlans.map((plan) => {
                              const selected = form.planCode === plan.code;
                              const days = plan.trialConfig?.durationDays ?? plan.validityDays ?? 14;
                              return (
                                <button
                                  key={plan.code}
                                  aria-pressed={selected}
                                  type="button"
                                  onClick={() => {
                                    updateField("planCode", plan.code);
                                    updateField("billingCycle", "TRIAL");
                                  }}
                                  className={`min-w-0 cursor-pointer rounded-control border p-4 text-left transition-colors ${
                                    selected
                                      ? "border-accent bg-brand-50"
                                      : "border-border bg-surface hover:border-border-strong"
                                  }`}
                                >
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <span className="text-sm font-bold text-ink">{plan.name}</span>
                                    <Badge tone="success">{days} Day Trial</Badge>
                                  </div>
                                  {plan.headline && plan.headline !== plan.name ? (
                                    <p className="mt-1 text-xs font-semibold text-primary">{plan.headline}</p>
                                  ) : null}
                                  <p className="mt-1 text-xs text-ink-muted">
                                    {plan.tagline || plan.limits}
                                  </p>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ) : null}

                      {(catalog.paidMonthlyPlans.length > 0 || catalog.paidYearlyPlans.length > 0) ? (
                        <div className="space-y-2">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-ink-subtle">
                            Paid Plans ({form.billingCycle === "ANNUAL" ? "Yearly" : "Monthly"})
                          </p>
                          <div className="grid gap-2.5">
                            {(form.billingCycle === "ANNUAL"
                              ? (catalog.paidYearlyPlans.length > 0 ? catalog.paidYearlyPlans : catalog.paidMonthlyPlans)
                              : (catalog.paidMonthlyPlans.length > 0 ? catalog.paidMonthlyPlans : catalog.paidYearlyPlans)
                            ).map((plan) => {
                              const selected = form.planCode === plan.code;
                              const price = form.billingCycle === "ANNUAL" && Number(plan.annualPrice || 0) > 0
                                ? Number(plan.annualPrice)
                                : Number(plan.monthlyPrice ?? plan.price ?? 0);
                              const gstNote = price > 0 && plan.gstRate > 0
                                ? (plan.gstInclusive ? `Incl. ${plan.gstRate}% GST` : `+ ${plan.gstRate}% GST`)
                                : "";
                              return (
                                <button
                                  key={plan.code}
                                  aria-pressed={selected}
                                  type="button"
                                  onClick={() => {
                                    updateField("planCode", plan.code);
                                    if (form.billingCycle === "TRIAL") updateField("billingCycle", "MONTHLY");
                                  }}
                                  className={`min-w-0 cursor-pointer rounded-control border p-4 text-left transition-colors ${
                                    selected
                                      ? "border-accent bg-brand-50"
                                      : "border-border bg-surface hover:border-border-strong"
                                  }`}
                                >
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <span className="text-sm font-bold text-ink">{plan.name}</span>
                                    <span className="text-xs font-bold text-primary">
                                      ₹{price.toLocaleString("en-IN")} / {form.billingCycle === "ANNUAL" ? "yr" : "mo"}{" "}
                                      {gstNote ? <span className="font-normal text-ink-subtle">({gstNote})</span> : null}
                                    </span>
                                  </div>
                                  {plan.headline && plan.headline !== plan.name ? (
                                    <p className="mt-1 text-xs font-semibold text-primary">{plan.headline}</p>
                                  ) : null}
                                  <p className="mt-1 text-xs text-ink-muted">
                                    {plan.tagline || plan.limits}
                                  </p>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ) : null}
                    </>
                  )}
                </div>

                <div className="rounded-control bg-surface-muted p-4 text-sm">
                  <div className="flex flex-wrap gap-x-4 gap-y-2">
                    <Link href="/terms" target="_blank" rel="noopener" className="underline">{t("landing.public.terms")} &#8599;</Link>
                    <Link href="/privacy-policy" target="_blank" rel="noopener" className="underline">{t("landing.public.privacy")} &#8599;</Link>
                  </div>
                  <p className="mt-2 text-ink-muted">{t("landing.public.pending")}</p>
                  <label className="mt-3 flex cursor-pointer items-center gap-3">
                    <input type="checkbox" required checked={form.acceptedTerms}
                      onChange={e => updateField("acceptedTerms", e.target.checked)}
                      className="size-5 shrink-0" />
                    {t("landing.access.agree")}
                  </label>
                </div>

                <div className="flex flex-col gap-3 pt-1 sm:flex-row">
                  <Button
                    type="button"
                    variant="outline"
                    size="lg"
                    onClick={() => setStep(2)}
                  >
                    &larr; {t("common.back")}
                  </Button>
                  <Button
                    type="submit"
                    variant="primary"
                    size="lg"
                    disabled={submitting}
                    className="flex-1"
                  >
                    {submitting ? t("common.submitting") : t("landing.access.complete")}
                  </Button>
                </div>
              </div>
            ) : null}
          </form>
        </>
      )}
      {!confirmation && <p className="mt-6 text-center text-sm text-ink-muted">
        {t("authentication.haveAccount")}{" "}
        <Link href="/login" className="font-semibold text-primary hover:underline">{t("authentication.signIn")}</Link>
      </p>}
    </AuthShell>
  );
}

export default function RegisterPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-surface-muted" />}>
      <RegisterForm />
    </Suspense>
  );
}
