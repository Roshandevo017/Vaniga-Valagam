"use client";

import { ModalDialog } from "@/components/ui/ModalDialog";
import { useTranslation } from "@/components/providers/LanguageProvider";
import { useState } from "react";
import { formatPlanName } from "@/lib/subscription/formatPlanName";
import { useFlash } from "@/components/providers/FlashNotificationProvider";

export function ManagePlanTrialModal({
  business,
  availablePlans = [],
  onClose,
  onSuccess,
}) {
  const { currentLanguage: uiLanguage, t: ui } = useTranslation();
  const flash = useFlash();
  const [selectedPlanCode, setSelectedPlanCode] = useState(
    business?.currentPlan && business.currentPlan !== "NONE"
      ? business.currentPlan
      : availablePlans[0]?.code || "BASIC"
  );
  const [confirmPlanChange, setConfirmPlanChange] = useState(false);

  const [extendDays, setExtendDays] = useState(7);
  const [confirmTrialExtend, setConfirmTrialExtend] = useState(false);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  

  if (!business) return null;

  const selectedPlan =
    availablePlans.find((p) => p.code === selectedPlanCode) || availablePlans[0];
  const isTrialEligible =
    business.subscriptionStatus === "TRIAL" && Boolean(business.subscriptionId);

  const currentExpiryIso = business.trialEndsAt || business.subscriptionExpiry;
  const baseTime =
    currentExpiryIso && new Date(currentExpiryIso).getTime() > Date.now()
      ? new Date(currentExpiryIso).getTime()
      : Date.now();
  const previewExpiry = new Date(
    baseTime + extendDays * 24 * 60 * 60 * 1000
  );

  async function handleChangePlan() {
    if (!selectedPlan) return;
    setSaving(true);
    setError("");
    setFeedback("");
    try {
      const res = await fetch("/api/v1/admin/subscriptions", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "ASSIGN_PLAN",
          businessId: business.id,
          planCode: selectedPlan.code,
          status: "ACTIVE",
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || "Failed to update subscription plan.");
      }
      setConfirmPlanChange(false);
      const okMsg = `Updated "${business.name}" to ${formatPlanName(selectedPlan.code, selectedPlan.name)}.`;
      setFeedback(okMsg);
      flash.success(okMsg, { title: "Plan Updated" });
      await onSuccess?.();
    } catch (err) {
      const errMsg = err.message || "Failed to update subscription plan.";
      setError(errMsg);
      flash.error(errMsg, { title: "Plan Update Failed" });
    } finally {
      setSaving(false);
    }
  }

  async function handleExtendTrial() {
    if (!isTrialEligible) return;
    setSaving(true);
    setError("");
    setFeedback("");
    try {
      const res = await fetch("/api/v1/admin/subscriptions", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "EXTEND_TRIAL",
          subscriptionId: business.subscriptionId,
          extendDays,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || "Failed to extend trial.");
      }
      setConfirmTrialExtend(false);
      const okMsg = `Extended trial by ${extendDays} days for "${business.name}".`;
      setFeedback(okMsg);
      flash.success(okMsg, { title: "Trial Extended" });
      await onSuccess?.();
    } catch (err) {
      const errMsg = err.message || "Failed to extend trial.";
      setError(errMsg);
      flash.error(errMsg, { title: "Trial Extension Failed" });
    } finally {
      setSaving(false);
    }
  }

  return (
    <ModalDialog label={ui("operations.subscriptionPlan") + " · " + business.name} onDismiss={onClose} className="vv-dialog max-w-2xl rounded-card border border-border p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3 border-b border-border pb-3">
          <div>
            <h3 className="text-lg font-bold text-ink">
              Manage Plan &amp; Trial &mdash; {business.name}
            </h3>
            <p className="text-xs text-ink-muted">
              {ui("subscriptions.currentPlan")}: <strong>{formatPlanName(business.currentPlan)}</strong> (
              {business.subscriptionStatus})
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg px-2 py-1 text-sm text-ink-subtle hover:bg-surface-subtle"
          >
            &times;
          </button>
        </div>

        <div className="mt-5 grid gap-5 lg:grid-cols-2">
          {/* Section A: Change Subscription Plan */}
          <div className="space-y-3 rounded-2xl border border-border p-4">
            <h4 className="text-sm font-bold text-ink">A. Change Subscription Plan</h4>
            <div>
              <label className="block min-w-0">
                <span className="block text-xs font-semibold text-ink-muted">
                  Select Plan
                </span>
                <select
                  value={selectedPlanCode}
                  onChange={(e) => {
                    setSelectedPlanCode(e.target.value);
                    setConfirmPlanChange(false);
                  }}
                  className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs font-semibold text-ink"
                >
                  {availablePlans.map((pl) => (
                    <option key={pl.code} value={pl.code}>
                      {formatPlanName(pl.code, pl.name)} &mdash; ₹{pl.price} / {pl.validityDays}d
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {selectedPlan ? (
              <div className="space-y-1.5 rounded-xl bg-surface-muted p-3 text-xs">
                <div className="flex justify-between">
                  <span className="text-ink-subtle">Price / Validity</span>
                  <span className="font-bold text-ink">
                    ₹{selectedPlan.price} / {selectedPlan.validityDays} {ui("operations.days")}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-ink-subtle">Branch Limit</span>
                  <span className="font-semibold text-ink">
                    {selectedPlan.maxBranches >= 999999 ? "Unlimited" : selectedPlan.maxBranches}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-ink-subtle">Customer Limit</span>
                  <span className="font-semibold text-ink">
                    {selectedPlan.maxCustomers >= 999999 ? "Unlimited" : selectedPlan.maxCustomers.toLocaleString()}
                  </span>
                </div>
                {selectedPlan.features?.length > 0 ? (
                  <ul className="mt-2 space-y-0.5 border-t border-border pt-2 text-[11px] text-ink-muted">
                    {selectedPlan.features.slice(0, 4).map((f) => (
                      <li key={f}>&bull; {f}</li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ) : null}

            {!confirmPlanChange ? (
              <button
                type="button"
                disabled={saving || !selectedPlan}
                onClick={() => setConfirmPlanChange(true)}
                className="w-full rounded-xl bg-brand-600 px-3 py-2 text-xs font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
              >
                {ui("operations.changePlan")}
              </button>
            ) : (
              <div className="space-y-2 rounded-xl border border-brand-200 bg-brand-50/50 p-3">
                <p className="text-[11px] font-semibold text-ink">
                  Confirm switching to {formatPlanName(selectedPlan?.code, selectedPlan?.name)}? Previous history will be preserved.
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleChangePlan}
                    className="flex-1 rounded-lg bg-brand-600 py-1.5 text-xs font-semibold text-white"
                  >
                    {saving ? "Applying..." : ui("common.confirm")}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmPlanChange(false)}
                    className="flex-1 rounded-lg border border-border bg-surface py-1.5 text-xs font-semibold"
                  >
                    {ui("common.cancel")}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Section B: Extend Trial */}
          <div className="space-y-3 rounded-2xl border border-border p-4">
            <h4 className="text-sm font-bold text-ink">B. Extend Trial</h4>
            <div className="rounded-xl bg-surface-muted p-3 text-xs">
              <div className="text-ink-subtle">Current Trial Expiration</div>
              <div className="mt-0.5 font-bold text-ink">
                {currentExpiryIso
                  ? new Date(currentExpiryIso).toLocaleDateString()
                  : "Not set"}
              </div>
              {isTrialEligible ? (
                <div className="mt-2 text-ink-subtle">
                  Preview New Expiry:{" "}
                  <strong className="text-brand-700">
                    {previewExpiry.toLocaleDateString()}
                  </strong>
                </div>
              ) : (
                <div className="mt-2 text-[11px] text-warning">
                  Trial extension is only available for businesses currently on a TRIAL subscription.
                </div>
              )}
            </div>

            <div className="grid gap-2 sm:grid-cols-3">
              {[7, 14, 30].map((days) => (
                <button
                  key={days}
                  type="button"
                  disabled={!isTrialEligible}
                  onClick={() => {
                    setExtendDays(days);
                    setConfirmTrialExtend(false);
                  }}
                  className={`rounded-xl border px-2 py-2 text-xs font-semibold transition ${
                    extendDays === days && isTrialEligible
                      ? "border-brand-600 bg-brand-50 text-brand-700"
                      : "border-border bg-surface text-ink-muted hover:bg-surface-subtle"
                  } disabled:opacity-40`}
                >
                  +{days} {ui("operations.days")}
                </button>
              ))}
            </div>

            {!confirmTrialExtend ? (
              <button
                type="button"
                disabled={saving || !isTrialEligible}
                onClick={() => setConfirmTrialExtend(true)}
                className="w-full rounded-xl bg-ink px-3 py-2 text-xs font-semibold text-white hover:bg-ink/90 disabled:opacity-40"
              >
                Extend Trial by {extendDays} {ui("operations.days")}
              </button>
            ) : (
              <div className="space-y-2 rounded-xl border border-border-strong bg-warning-50 p-3">
                <p className="text-[11px] font-semibold text-warning">
                  Confirm extending trial by {extendDays} days to{" "}
                  {previewExpiry.toLocaleDateString()}?
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleExtendTrial}
                    className="flex-1 rounded-lg bg-amber-900 py-1.5 text-xs font-semibold text-white"
                  >
                    {saving ? "Extending..." : ui("common.confirm")}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmTrialExtend(false)}
                    className="flex-1 rounded-lg border border-border bg-surface py-1.5 text-xs font-semibold"
                  >
                    {ui("common.cancel")}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </ModalDialog>
  );
}
