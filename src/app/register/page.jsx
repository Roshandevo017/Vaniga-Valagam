"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ErrorIndicatorLine } from "@/components/ui/ErrorIndicatorLine";
import { useSyncedFlash } from "@/components/providers/FlashNotificationProvider";

const BUSINESS_TYPES = [
  "Grocery Store",
  "Supermarket",
  "Clothing & Fashion",
  "Electronics Shop",
  "Mobile Shop",
  "Pharmacy",
  "General Retail Store",
  "Multi-Branch Business",
];

const PLANS = [
  {
    code: "FREE",
    name: "Free (Starter)",
    quota: "1 Branch · Up to 2 Users",
    note: "Placeholder tier for single-store onboarding",
  },
  {
    code: "BASIC",
    name: "Basic (Growth)",
    quota: "Up to 3 Branches · Up to 10 Users",
    note: "Placeholder tier with full CRM & multi-branch stock",
  },
  {
    code: "PREMIUM",
    name: "Premium (Scale)",
    quota: "Expanded Branches & Team Seats",
    note: "Placeholder tier with transfers & consolidated analytics",
  },
];

function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialPlanParam = (searchParams.get("plan") || "FREE").toUpperCase();
  const initialPlan = ["FREE", "BASIC", "PREMIUM"].includes(initialPlanParam)
    ? initialPlanParam
    : "FREE";

  const [step, setStep] = useState(1);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [confirmation, setConfirmation] = useState(null);
  useSyncedFlash(errorMessage, confirmation ? "Business workspace registered successfully." : "");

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
    planCode: initialPlan,
    billingCycle: "MONTHLY",
    acceptedTerms: false,
  });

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
        setErrorMessage("Please complete your name, email, and password.");
        return;
      }
      if (!isValidStandardEmail(form.ownerEmail)) {
        setErrorMessage("Please enter a valid email address (e.g. Gmail, Outlook, Yahoo, or custom domain).");
        return;
      }
      if (form.password !== form.confirmPassword) {
        setErrorMessage("Passwords do not match.");
        return;
      }
      if (
        form.password.length < 8 ||
        !/[A-Za-z]/.test(form.password) ||
        !/\d/.test(form.password)
      ) {
        setErrorMessage(
          "Password must be at least 8 characters with letters and numbers."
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
        setErrorMessage("Please complete all required business and branch address fields.");
        return;
      }
      if (form.businessEmail.trim() && !isValidStandardEmail(form.businessEmail)) {
        setErrorMessage("Please enter a valid business email address.");
        return;
      }
      setStep(3);
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setErrorMessage("");

    if (!form.acceptedTerms) {
      setErrorMessage("Please accept the Terms of Service and Privacy Policy.");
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
      setErrorMessage("Network error during registration. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-brand-50/70 via-surface to-aqua-50/60 px-4 py-10 sm:px-6 sm:py-14">
      <ErrorIndicatorLine className="fixed top-0 bottom-auto z-50" />
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
        className="mx-auto w-full max-w-2xl"
      >
        {/* Header */}
        <div className="mb-8 text-center">
          <Link href="/" className="inline-flex items-center gap-2.5">
            <span className="bg-canva-gradient flex h-10 w-10 items-center justify-center rounded-xl text-white shadow-sm">
              <svg
                className="h-5 w-5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={2.2}
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M3 9.5L12 4l9 5.5M5 10.5V19a1 1 0 001 1h12a1 1 0 001-1v-8.5M9.5 20v-5.5a1 1 0 011-1h3a1 1 0 011 1V20"
                />
              </svg>
            </span>
            <span className="text-lg font-extrabold tracking-tight text-ink">
              Vaniga Valagam
            </span>
          </Link>

          <h1 className="mt-5 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            {confirmation
              ? "Your business workspace is ready"
              : "Create your business account"}
          </h1>
          <p className="mt-2 text-sm text-ink-muted">
            {confirmation
              ? "Onboarding completed. Your Business Owner profile and primary branch are active."
              : "Set up your Business Owner account, primary branch, and SaaS plan in three quick steps."}
          </p>
        </div>

        {/* Main Card */}
        <div className="rounded-[var(--radius-xl)] border border-border bg-surface p-6 shadow-[var(--shadow-elevated)] sm:p-8">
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
                    {confirmation.verificationEmailQueued
                      ? "Verification email link generated"
                      : "Authenticated via Firebase Auth"}
                  </p>
                </div>
              </div>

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
            </div>
          ) : (
            <>
              {/* Step Indicator */}
              <div className="mb-6 grid grid-cols-3 gap-2 border-b border-border pb-5">
                {[
                  { num: 1, label: "Owner Account" },
                  { num: 2, label: "Business & Branch" },
                  { num: 3, label: "Plan & Confirm" },
                ].map((s) => (
                  <div
                    key={s.num}
                    className={`rounded-xl px-3 py-2 text-center text-xs font-bold transition-colors ${
                      step === s.num
                        ? "bg-brand-50 text-brand-700 border border-brand-200"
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
                      <label className="block text-xs font-bold text-ink uppercase">
                        Owner Full Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={form.ownerFullName}
                        onChange={(e) => updateField("ownerFullName", e.target.value)}
                        placeholder="e.g. Arun Kumar"
                        className="mt-1.5 w-full rounded-xl border border-border-strong px-3.5 py-2.5 text-sm text-ink focus:border-brand-600 focus:outline-2 focus:outline-brand-600/25"
                      />
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label className="block text-xs font-bold text-ink uppercase">
                          Owner Email *
                        </label>
                        <input
                          type="email"
                          required
                          value={form.ownerEmail}
                          onChange={(e) => updateField("ownerEmail", e.target.value)}
                          placeholder="name@gmail.com or name@company.com"
                          className="mt-1.5 w-full rounded-xl border border-border-strong px-3.5 py-2.5 text-sm text-ink focus:border-brand-600 focus:outline-2 focus:outline-brand-600/25"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-ink uppercase">
                          Phone (Optional, E.164)
                        </label>
                        <input
                          type="tel"
                          value={form.ownerPhone}
                          onChange={(e) => updateField("ownerPhone", e.target.value)}
                          placeholder="+919840012345"
                          className="mt-1.5 w-full rounded-xl border border-border-strong px-3.5 py-2.5 text-sm text-ink focus:border-brand-600 focus:outline-2 focus:outline-brand-600/25"
                        />
                      </div>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label className="block text-xs font-bold text-ink uppercase">
                          Password *
                        </label>
                        <div className="relative mt-1.5">
                          <input
                            type={showPassword ? "text" : "password"}
                            required
                            value={form.password}
                            onChange={(e) => updateField("password", e.target.value)}
                            placeholder="8+ chars, letters & numbers"
                            className="w-full rounded-xl border border-border-strong py-2.5 pr-16 pl-3.5 text-sm text-ink focus:border-brand-600 focus:outline-2 focus:outline-brand-600/25"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword((p) => !p)}
                            className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer rounded-lg px-2 py-1 text-xs font-semibold text-ink-muted hover:bg-surface-subtle"
                          >
                            {showPassword ? "Hide" : "Show"}
                          </button>
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-ink uppercase">
                          Confirm Password *
                        </label>
                        <input
                          type={showPassword ? "text" : "password"}
                          required
                          value={form.confirmPassword}
                          onChange={(e) =>
                            updateField("confirmPassword", e.target.value)
                          }
                          placeholder="Re-enter password"
                          className="mt-1.5 w-full rounded-xl border border-border-strong px-3.5 py-2.5 text-sm text-ink focus:border-brand-600 focus:outline-2 focus:outline-brand-600/25"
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
                      Continue to Business &amp; Branch &rarr;
                    </Button>
                  </div>
                ) : null}

                {step === 2 ? (
                  <div className="space-y-4">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label className="block text-xs font-bold text-ink uppercase">
                          Business Name *
                        </label>
                        <input
                          type="text"
                          required
                          value={form.businessName}
                          onChange={(e) => updateField("businessName", e.target.value)}
                          placeholder="e.g. Kaveri Retail Mart"
                          className="mt-1.5 w-full rounded-xl border border-border-strong px-3.5 py-2.5 text-sm text-ink focus:border-brand-600 focus:outline-2 focus:outline-brand-600/25"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-ink uppercase">
                          Business Type *
                        </label>
                        <select
                          value={form.businessType}
                          onChange={(e) => updateField("businessType", e.target.value)}
                          className="mt-1.5 w-full rounded-xl border border-border-strong bg-surface px-3.5 py-2.5 text-sm text-ink focus:border-brand-600 focus:outline-2 focus:outline-brand-600/25"
                        >
                          {BUSINESS_TYPES.map((t) => (
                            <option key={t} value={t}>
                              {t}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label className="block text-xs font-bold text-ink uppercase">
                          Primary Branch Name *
                        </label>
                        <input
                          type="text"
                          required
                          value={form.branchName}
                          onChange={(e) => updateField("branchName", e.target.value)}
                          placeholder="Main Branch"
                          className="mt-1.5 w-full rounded-xl border border-border-strong px-3.5 py-2.5 text-sm text-ink focus:border-brand-600 focus:outline-2 focus:outline-brand-600/25"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-ink uppercase">
                          Branch Code *
                        </label>
                        <input
                          type="text"
                          required
                          value={form.branchCode}
                          onChange={(e) =>
                            updateField("branchCode", e.target.value.toUpperCase())
                          }
                          placeholder="MAIN-01"
                          className="mt-1.5 w-full rounded-xl border border-border-strong px-3.5 py-2.5 font-mono text-sm text-ink focus:border-brand-600 focus:outline-2 focus:outline-brand-600/25"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-ink uppercase">
                        Business Contact Email (Any valid email)
                      </label>
                      <input
                        type="email"
                        value={form.businessEmail}
                        onChange={(e) => updateField("businessEmail", e.target.value)}
                        placeholder="business@gmail.com or contact@company.com"
                        className="mt-1.5 w-full rounded-xl border border-border-strong px-3.5 py-2.5 text-sm text-ink focus:border-brand-600 focus:outline-2 focus:outline-brand-600/25"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-ink uppercase">
                        Branch Street Address *
                      </label>
                      <input
                        type="text"
                        required
                        value={form.addressLine1}
                        onChange={(e) => updateField("addressLine1", e.target.value)}
                        placeholder="42 Anna Salai"
                        className="mt-1.5 w-full rounded-xl border border-border-strong px-3.5 py-2.5 text-sm text-ink focus:border-brand-600 focus:outline-2 focus:outline-brand-600/25"
                      />
                    </div>

                    <div className="grid gap-4 sm:grid-cols-3">
                      <div>
                        <label className="block text-xs font-bold text-ink uppercase">
                          City *
                        </label>
                        <input
                          type="text"
                          required
                          value={form.city}
                          onChange={(e) => updateField("city", e.target.value)}
                          placeholder="Chennai"
                          className="mt-1.5 w-full rounded-xl border border-border-strong px-3.5 py-2.5 text-sm text-ink focus:border-brand-600 focus:outline-2 focus:outline-brand-600/25"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-ink uppercase">
                          State *
                        </label>
                        <input
                          type="text"
                          required
                          value={form.state}
                          onChange={(e) => updateField("state", e.target.value)}
                          placeholder="Tamil Nadu"
                          className="mt-1.5 w-full rounded-xl border border-border-strong px-3.5 py-2.5 text-sm text-ink focus:border-brand-600 focus:outline-2 focus:outline-brand-600/25"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-ink uppercase">
                          Postal Code *
                        </label>
                        <input
                          type="text"
                          required
                          value={form.postalCode}
                          onChange={(e) => updateField("postalCode", e.target.value)}
                          placeholder="600002"
                          className="mt-1.5 w-full rounded-xl border border-border-strong px-3.5 py-2.5 text-sm text-ink focus:border-brand-600 focus:outline-2 focus:outline-brand-600/25"
                        />
                      </div>
                    </div>

                    <div className="flex gap-3 pt-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="lg"
                        onClick={() => setStep(1)}
                      >
                        &larr; Back
                      </Button>
                      <Button
                        type="button"
                        variant="primary"
                        size="lg"
                        className="flex-1"
                        onClick={handleNextStep}
                      >
                        Continue to Plan &rarr;
                      </Button>
                    </div>
                  </div>
                ) : null}

                {step === 3 ? (
                  <div className="space-y-5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold text-ink uppercase">
                        Select Subscription Plan (Placeholder)
                      </p>
                      <div className="inline-flex rounded-full border border-border bg-surface-muted p-0.5 text-xs font-semibold">
                        {["MONTHLY", "ANNUAL"].map((cycle) => (
                          <button
                            key={cycle}
                            type="button"
                            onClick={() => updateField("billingCycle", cycle)}
                            className={`cursor-pointer rounded-full px-3 py-1 transition-colors ${
                              form.billingCycle === cycle
                                ? "bg-ink text-white"
                                : "text-ink-muted"
                            }`}
                          >
                            {cycle === "MONTHLY" ? "Monthly" : "Annual"}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid gap-3">
                      {PLANS.map((plan) => {
                        const selected = form.planCode === plan.code;
                        return (
                          <button
                            key={plan.code}
                            type="button"
                            onClick={() => updateField("planCode", plan.code)}
                            className={`cursor-pointer rounded-2xl border p-4 text-left transition-all ${
                              selected
                                ? "border-brand-600 bg-brand-50/60 shadow-xs"
                                : "border-border bg-surface hover:border-border-strong"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-sm font-bold text-ink">
                                {plan.name}
                              </span>
                              <span className="text-xs font-semibold text-brand-700">
                                {plan.quota}
                              </span>
                            </div>
                            <p className="mt-1 text-xs text-ink-muted">{plan.note}</p>
                          </button>
                        );
                      })}
                    </div>

                    <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-surface-muted p-3.5 text-xs text-ink-muted">
                      <input
                        type="checkbox"
                        checked={form.acceptedTerms}
                        onChange={(e) =>
                          updateField("acceptedTerms", e.target.checked)
                        }
                        className="mt-0.5 h-4 w-4 rounded border-border-strong text-brand-600 focus:ring-brand-600"
                      />
                      <span>
                        I accept the{" "}
                        <Link href="/#legal" className="font-semibold text-brand-700 underline">
                          Terms of Service
                        </Link>{" "}
                        and{" "}
                        <Link href="/#legal" className="font-semibold text-brand-700 underline">
                          Privacy Policy
                        </Link>{" "}
                        for my Vaniga Valagam business workspace.
                      </span>
                    </label>

                    <div className="flex gap-3 pt-1">
                      <Button
                        type="button"
                        variant="outline"
                        size="lg"
                        onClick={() => setStep(2)}
                      >
                        &larr; Back
                      </Button>
                      <Button
                        type="submit"
                        variant="primary"
                        size="lg"
                        className={`flex-1 ${
                          submitting ? "opacity-75 pointer-events-none" : ""
                        }`}
                      >
                        {submitting ? "Creating Workspace..." : "Complete Registration"}
                      </Button>
                    </div>
                  </div>
                ) : null}
              </form>
            </>
          )}
        </div>

        <p className="mt-6 text-center text-xs text-ink-muted">
          Already have a workspace?{" "}
          <Link href="/login" className="font-semibold text-brand-700 hover:underline">
            Sign in here
          </Link>
        </p>
      </motion.div>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-surface-muted" />}>
      <RegisterForm />
    </Suspense>
  );
}
