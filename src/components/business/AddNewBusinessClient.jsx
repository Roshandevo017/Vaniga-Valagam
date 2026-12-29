"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/providers/AuthProvider";
import { useFlash } from "@/components/providers/FlashNotificationProvider";
import { Button } from "@/components/ui/Button";

function createIdempotencyKey() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `biz-${crypto.randomUUID()}`;
  }
  return `biz-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

export function AddNewBusinessClient({
  ownerEmail = "",
  ownerPhone = "",
  businessTypes = [],
  planOptions = [],
}) {
  const router = useRouter();
  const { refreshSession } = useAuth();
  const flash = useFlash();
  const idempotencyKeyRef = useRef(createIdempotencyKey());

  const [form, setForm] = useState({
    businessName: "",
    businessType: businessTypes[0] || "General Retail",
    description: "",
    businessEmail: ownerEmail,
    businessPhone: ownerPhone,
    taxIdentifier: "",
    currency: "INR",
    branchName: "Main Branch",
    branchCode: "MAIN-01",
    addressLine1: "",
    city: "",
    state: "",
    postalCode: "",
    country: "IN",
    timezone: "Asia/Kolkata",
    planCode: "FREE",
    billingCycle: "MONTHLY",
    switchAfterCreate: false,
  });
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  function updateField(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (submitting) return;
    setErrorMessage("");
    setSubmitting(true);

    try {
      const res = await fetch("/api/v1/business/create", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Idempotency-Key": idempotencyKeyRef.current,
        },
        body: JSON.stringify({
          ...form,
          businessPhone: form.businessPhone.trim() || undefined,
          description: form.description.trim() || undefined,
          taxIdentifier: form.taxIdentifier.trim() || undefined,
          idempotencyKey: idempotencyKeyRef.current,
        }),
      });

      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        const msg =
          json?.error?.message || "Unable to create the new business.";
        setErrorMessage(msg);
        flash.error(msg, { title: "Creation Failed" });
        return;
      }

      flash.success(
        json.data.duplicate
          ? "This business application was already submitted and is awaiting review."
          : `"${json.data.business.name}" has been submitted for Super Admin approval. Your existing business remains active.`,
        { title: "Application Submitted" }
      );

      await refreshSession();
      router.push(json.data.redirectTo || "/dashboard");
      router.refresh();
    } catch {
      setErrorMessage("Network error while creating your business. Please retry.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">
            Add New Business
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Create an independent business under your existing owner account. No
            new login or password is required.
          </p>
        </div>
        <Link
          href="/dashboard"
          className="inline-flex min-h-10 items-center rounded-control border border-border bg-surface px-3.5 text-sm font-medium text-ink hover:bg-surface-subtle"
        >
          Back to Dashboard
        </Link>
      </div>

      {errorMessage ? (
        <div
          role="alert"
          className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm font-medium text-danger"
        >
          {errorMessage}
        </div>
      ) : null}

      <form
        onSubmit={handleSubmit}
        className="space-y-6 rounded-card border border-border bg-surface p-6 shadow-xs"
      >
        {/* Business Details */}
        <section className="space-y-4">
          <h2 className="text-base font-semibold text-ink">
            Business Details
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label
                htmlFor="biz-name"
                className="block text-sm font-medium text-ink"
              >
                Business Name *
              </label>
              <input
                id="biz-name"
                type="text"
                required
                value={form.businessName}
                onChange={(e) => updateField("businessName", e.target.value)}
                placeholder="e.g. Arun Mobiles"
                className="mt-1.5 min-h-11 w-full rounded-control border border-border bg-surface px-3.5 text-sm text-ink"
              />
            </div>

            <div>
              <label
                htmlFor="biz-type"
                className="block text-sm font-medium text-ink"
              >
                Business Category *
              </label>
              <select
                id="biz-type"
                value={form.businessType}
                onChange={(e) => updateField("businessType", e.target.value)}
                className="mt-1.5 min-h-11 w-full rounded-control border border-border bg-surface px-3.5 text-sm text-ink"
              >
                {businessTypes.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="biz-gst"
                className="block text-sm font-medium text-ink"
              >
                GST / Tax ID (optional)
              </label>
              <input
                id="biz-gst"
                type="text"
                value={form.taxIdentifier}
                onChange={(e) => updateField("taxIdentifier", e.target.value)}
                className="mt-1.5 min-h-11 w-full rounded-control border border-border bg-surface px-3.5 text-sm text-ink"
              />
            </div>

            <div>
              <label
                htmlFor="biz-email"
                className="block text-sm font-medium text-ink"
              >
                Business Email *
              </label>
              <input
                id="biz-email"
                type="email"
                required
                value={form.businessEmail}
                onChange={(e) => updateField("businessEmail", e.target.value)}
                className="mt-1.5 min-h-11 w-full rounded-control border border-border bg-surface px-3.5 text-sm text-ink"
              />
            </div>

            <div>
              <label
                htmlFor="biz-phone"
                className="block text-sm font-medium text-ink"
              >
                Business Phone (E.164, optional)
              </label>
              <input
                id="biz-phone"
                type="tel"
                value={form.businessPhone}
                onChange={(e) => updateField("businessPhone", e.target.value)}
                placeholder="+919840012345"
                className="mt-1.5 min-h-11 w-full rounded-control border border-border bg-surface px-3.5 text-sm text-ink"
              />
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="biz-desc"
                className="block text-sm font-medium text-ink"
              >
                Description (optional)
              </label>
              <textarea
                id="biz-desc"
                rows={2}
                maxLength={500}
                value={form.description}
                onChange={(e) => updateField("description", e.target.value)}
                className="mt-1.5 w-full rounded-control border border-border bg-surface px-3.5 py-2.5 text-sm text-ink"
              />
            </div>
          </div>
        </section>

        {/* Initial Branch */}
        <section className="space-y-4 border-t border-border pt-6">
          <h2 className="text-base font-semibold text-ink">
            Initial Branch & Address
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="branch-name"
                className="block text-sm font-medium text-ink"
              >
                Branch Name *
              </label>
              <input
                id="branch-name"
                type="text"
                required
                value={form.branchName}
                onChange={(e) => updateField("branchName", e.target.value)}
                className="mt-1.5 min-h-11 w-full rounded-control border border-border bg-surface px-3.5 text-sm text-ink"
              />
            </div>
            <div>
              <label
                htmlFor="branch-code"
                className="block text-sm font-medium text-ink"
              >
                Branch Code *
              </label>
              <input
                id="branch-code"
                type="text"
                required
                value={form.branchCode}
                onChange={(e) =>
                  updateField("branchCode", e.target.value.toUpperCase())
                }
                placeholder="MAIN-01"
                className="mt-1.5 min-h-11 w-full rounded-control border border-border bg-surface px-3.5 font-mono text-sm text-ink"
              />
            </div>
            <div className="sm:col-span-2">
              <label
                htmlFor="branch-addr"
                className="block text-sm font-medium text-ink"
              >
                Street Address *
              </label>
              <input
                id="branch-addr"
                type="text"
                required
                value={form.addressLine1}
                onChange={(e) => updateField("addressLine1", e.target.value)}
                className="mt-1.5 min-h-11 w-full rounded-control border border-border bg-surface px-3.5 text-sm text-ink"
              />
            </div>
            <div>
              <label
                htmlFor="branch-city"
                className="block text-sm font-medium text-ink"
              >
                City *
              </label>
              <input
                id="branch-city"
                type="text"
                required
                value={form.city}
                onChange={(e) => updateField("city", e.target.value)}
                className="mt-1.5 min-h-11 w-full rounded-control border border-border bg-surface px-3.5 text-sm text-ink"
              />
            </div>
            <div>
              <label
                htmlFor="branch-state"
                className="block text-sm font-medium text-ink"
              >
                State *
              </label>
              <input
                id="branch-state"
                type="text"
                required
                value={form.state}
                onChange={(e) => updateField("state", e.target.value)}
                className="mt-1.5 min-h-11 w-full rounded-control border border-border bg-surface px-3.5 text-sm text-ink"
              />
            </div>
            <div>
              <label
                htmlFor="branch-pin"
                className="block text-sm font-medium text-ink"
              >
                Postal Code *
              </label>
              <input
                id="branch-pin"
                type="text"
                required
                value={form.postalCode}
                onChange={(e) => updateField("postalCode", e.target.value)}
                className="mt-1.5 min-h-11 w-full rounded-control border border-border bg-surface px-3.5 text-sm text-ink"
              />
            </div>
            <div>
              <label
                htmlFor="biz-currency"
                className="block text-sm font-medium text-ink"
              >
                Currency
              </label>
              <input
                id="biz-currency"
                type="text"
                maxLength={3}
                value={form.currency}
                onChange={(e) =>
                  updateField("currency", e.target.value.toUpperCase())
                }
                className="mt-1.5 min-h-11 w-full rounded-control border border-border bg-surface px-3.5 font-mono text-sm text-ink"
              />
            </div>
          </div>
        </section>

        {/* Subscription Plan */}
        <section className="space-y-4 border-t border-border pt-6">
          <h2 className="text-base font-semibold text-ink">
            Subscription Plan
          </h2>
          <p className="text-xs text-ink-muted">
            Each business has its own independent subscription. Paid plans start
            with a <strong>7-day free trial</strong>; billing can be completed
            anytime under Subscription settings.
          </p>
          <div className="grid gap-3 sm:grid-cols-3">
            {planOptions.map((plan) => {
              const selected = form.planCode === plan.code;
              return (
                <button
                  key={plan.code}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => updateField("planCode", plan.code)}
                  className={`rounded-xl border p-4 text-left transition-all ${
                    selected
                      ? "border-primary bg-brand-50 shadow-xs ring-1 ring-primary/20"
                      : "border-border bg-surface hover:border-border-strong hover:bg-surface-subtle"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-bold text-ink">{plan.label}</p>
                    {plan.badge ? (
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          plan.code === "FREE"
                            ? "bg-surface-muted text-ink-muted"
                            : "bg-success-50 text-success"
                        }`}
                      >
                        {plan.badge}
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-1.5 text-xs text-ink-muted">{plan.summary}</p>
                </button>
              );
            })}
          </div>
          <div className="rounded-xl border border-border bg-surface-subtle p-3.5 text-xs text-ink-muted">
            New business applications are placed in <strong>Pending Approval</strong> status for Super Admin review. Your currently active business remains fully operational while this application is reviewed.
          </div>
        </section>

        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-border pt-5">
          <Link
            href="/dashboard"
            className="inline-flex min-h-11 items-center rounded-control border border-border bg-surface px-4 text-sm font-medium text-ink hover:bg-surface-subtle"
          >
            Cancel
          </Link>
          <Button
            type="submit"
            variant="primary"
            size="lg"
            loading={submitting}
            loadingText="Creating business..."
          >
            Create Business
          </Button>
        </div>
      </form>
    </div>
  );
}
