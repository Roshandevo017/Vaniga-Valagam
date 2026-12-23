"use client";

import { ModalDialog } from "@/components/ui/ModalDialog";
import { useTranslation } from "@/components/providers/LanguageProvider";
import { useCallback, useEffect, useState } from "react";
import { formatPlanName } from "@/lib/subscription/formatPlanName";
import { useSyncedFlash } from "@/components/providers/FlashNotificationProvider";
import { InlineLoadingBar, Skeleton } from "@/components/ui/LoadingState";
import { ScrollableBody } from "@/components/ui/OverlayShell";
import { fetchJsonWithTimeout, isAbortError, useLatestRequest } from "@/lib/utils/asyncRequest";

function getInitials(name) {
  const words = String(name || "B").trim().split(/\s+/).filter(Boolean);
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0] || ""}${words[1][0] || ""}`.toUpperCase();
}

function BizLogo({ src, alt, className }) {
  const [error, setError] = useState(false);
  if (error || !src) {
    return (
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-xs font-bold text-white">
        {getInitials(alt || "B")}
      </span>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      width={40}
      height={40}
      loading="lazy"
      decoding="async"
      className={className}
      onError={() => setError(true)}
    />
  );
}

export function BusinessSlideOverDrawer({
  businessId,
  onClose,
  onOpenManagePlanTrial,
  onRequestStatusChange,
  onSwitchToBusiness,
}) {
  const { currentLanguage: uiLanguage, formatDecimal, t: ui, translateStatus: localStatus } = useTranslation();
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [switching, setSwitching] = useState(false);
  useSyncedFlash(error);

  const { beginRequest, isCurrent } = useLatestRequest();

  const loadDetail = useCallback(async () => {
    if (!businessId) return;
    const { requestId, signal } = beginRequest();
    setLoading(true);
    setError("");
    try {
      const { res, json } = await fetchJsonWithTimeout(
        `/api/v1/admin/businesses/${businessId}`,
        { signal }
      );
      if (!isCurrent(requestId)) return;
      if (!res.ok || !json?.success) {
        throw new Error(json?.error?.message || "Failed to load business details.");
      }
      setDetail(json.data);
    } catch (err) {
      if (isAbortError(err) || !isCurrent(requestId)) return;
      setError(err.message || "Failed to load business details.");
    } finally {
      if (isCurrent(requestId)) {
        setLoading(false);
      }
    }
  }, [businessId, beginRequest, isCurrent]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  

  if (!businessId) return null;

  const biz = detail?.business;
  const branches = detail?.branches || [];
  const payments = detail?.payments || [];
  const usage = detail?.usage || {};
  const sub = usage.currentSubscription;

  async function handleSwitch() {
    if (!biz) return;
    setSwitching(true);
    try {
      await onSwitchToBusiness(biz);
    } finally {
      setSwitching(false);
    }
  }

  return (
    <ModalDialog label={biz?.name || ui("operations.business")} onDismiss={onClose} className="vv-drawer">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <div className="flex items-center gap-3 min-w-0">
            <BizLogo src={biz?.logoUrl || null} alt={biz?.name || "Business"} className="h-10 w-10 rounded-xl object-cover" />
            <div className="min-w-0">
              <h2 className="truncate text-lg font-bold text-ink">
                {biz?.name || "Business Details"}
              </h2>
              <p className="text-xs text-ink-subtle">
                {biz ? `${ui("operations.status")}: ${localStatus(biz.status)}` : ui("common.loading")}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={ui("common.close")}
            className="rounded-xl border border-border px-3 py-1.5 text-xs font-semibold text-ink hover:bg-surface-subtle"
          >
            {ui("common.close")}
          </button>
        </div>

        {/* Scrollable Body */}
        <ScrollableBody resetKey={businessId} className="space-y-6 p-6">
          {loading && !detail ? (
            <div className="space-y-4">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-24 w-full rounded-2xl" />
              ))}
            </div>
          ) : error && !detail ? (
            <p className="text-xs text-ink-muted">Unable to load business details.</p>
          ) : biz ? (
            <>
              {loading ? (
                <div className="flex justify-end">
                  <InlineLoadingBar />
                </div>
              ) : null}
              {/* E. Quick Action Buttons */}
              <div className="flex flex-wrap gap-2 rounded-2xl border border-border bg-surface-muted p-3">
                <button
                  type="button"
                  disabled={switching}
                  onClick={handleSwitch}
                  className="rounded-xl bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
                >
                  {switching ? "Switching..." : ui("superAdmin.switchToBusiness")}
                </button>
                <button
                  type="button"
                  onClick={() => onOpenManagePlanTrial(biz, sub)}
                  className="rounded-xl border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-ink hover:bg-surface-subtle"
                >
                  Extend Trial / Plan
                </button>
                {biz.status !== "SUSPENDED" ? (
                  <button
                    type="button"
                    onClick={() => onRequestStatusChange("SUSPENDED", biz)}
                    className="rounded-xl border border-border-strong bg-surface px-3 py-1.5 text-xs font-semibold text-warning hover:bg-warning-50"
                  >
                    {ui("operations.suspend")}
                  </button>
                ) : null}
                {biz.status !== "BLOCKED" ? (
                  <button
                    type="button"
                    onClick={() => onRequestStatusChange("BLOCKED", biz)}
                    className="rounded-xl border border-danger-200 bg-surface px-3 py-1.5 text-xs font-semibold text-danger hover:bg-danger-50"
                  >
                    {ui("operations.block")}
                  </button>
                ) : null}
              </div>

              {/* A. Business Profile */}
              <section className="rounded-2xl border border-border p-4">
                <h3 className="text-sm font-bold text-ink">A. Business Profile</h3>
                <dl className="mt-3 grid gap-3 text-xs sm:grid-cols-2">
                  <div>
                    <dt className="text-ink-subtle">{ui("landing.access.owner")}</dt>
                    <dd className="font-semibold text-ink">{biz.ownerName || "-"}</dd>
                  </div>
                  <div>
                    <dt className="text-ink-subtle">Email &amp; Phone</dt>
                    <dd className="font-semibold text-ink">{biz.email} &bull; {biz.phone || "-"}</dd>
                  </div>
                  <div>
                    <dt className="text-ink-subtle">{ui("operations.address")}</dt>
                    <dd className="text-ink">
                      {[biz.addressLine1, biz.city, biz.state, biz.postalCode].filter(Boolean).join(", ")}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-ink-subtle">GST Number</dt>
                    <dd className="font-mono text-ink">{biz.taxIdentifier || "Not provided"}</dd>
                  </div>
                  <div>
                    <dt className="text-ink-subtle">Registration Date</dt>
                    <dd className="text-ink">{new Date(biz.createdAt).toLocaleString(uiLanguage.locale)}</dd>
                  </div>
                  <div>
                    <dt className="text-ink-subtle">{ui("operations.status")}</dt>
                    <dd className="font-bold text-ink">{localStatus(biz.status)}</dd>
                  </div>
                </dl>
              </section>

              {/* C. Current Plan & Usage */}
              <section className="rounded-2xl border border-border p-4">
                <h3 className="text-sm font-bold text-ink">C. Current Plan &amp; Usage</h3>
                <dl className="mt-3 grid gap-3 text-xs sm:grid-cols-2">
                  <div>
                    <dt className="text-ink-subtle">{ui("operations.subscriptionPlan")}</dt>
                    <dd className="font-bold text-brand-700">
                      {sub ? `${formatPlanName(sub.planCode)} (${sub.status})` : "No Subscription"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-ink-subtle">Start &amp; Expiry</dt>
                    <dd className="text-ink">
                      {sub
                        ? `${new Date(sub.startsAt || sub.createdAt).toLocaleDateString(uiLanguage.locale)} → ${
                            sub.status === "TRIAL" && sub.trialEndsAt
                              ? new Date(sub.trialEndsAt).toLocaleDateString()
                              : sub.endsAt
                                ? new Date(sub.endsAt).toLocaleDateString()
                                : "N/A"
                          }`
                        : "-"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-ink-subtle">Branch Usage</dt>
                    <dd className="font-semibold text-ink">
                      {usage.branchesCount ?? 0} / {usage.maxBranches ?? "Unlimited"} Branches
                    </dd>
                  </div>
                  <div>
                    <dt className="text-ink-subtle">Customer Usage</dt>
                    <dd className="font-semibold text-ink">
                      {(usage.customersCount ?? 0).toLocaleString()} /{" "}
                      {usage.maxCustomers !== null && usage.maxCustomers !== undefined
                        ? usage.maxCustomers.toLocaleString()
                        : "Unlimited"}{" "}
                      {ui("navigation.items.customers")}
                    </dd>
                  </div>
                  {sub?.status === "TRIAL" ? (
                    <div className="sm:col-span-2">
                      <dt className="text-ink-subtle">Trial Expiry Date</dt>
                      <dd className="font-semibold text-warning">
                        {sub.trialEndsAt
                          ? new Date(sub.trialEndsAt).toLocaleDateString()
                          : "Active Trial"}
                      </dd>
                    </div>
                  ) : null}
                </dl>
              </section>

              {/* B. Branches */}
              <section className="rounded-2xl border border-border p-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-ink">B. Branches ({branches.length})</h3>
                  <button
                    type="button"
                    onClick={handleSwitch}
                    className="text-xs font-semibold text-brand-700 hover:underline"
                  >
                    Open Branch Management &rarr;
                  </button>
                </div>
                <div className="mt-3 space-y-2 text-xs">
                  {branches.length === 0 ? (
                    <p className="text-ink-subtle">No branches found.</p>
                  ) : (
                    branches.map((br) => (
                      <div key={br.id} className="flex items-center justify-between rounded-xl bg-surface-muted p-2.5">
                        <div>
                          <div className="font-semibold text-ink">{br.name} ({br.code})</div>
                          <div className="text-ink-subtle">
                            {[br.addressLine1, br.city, br.state].filter(Boolean).join(", ")} &bull;{" "}
                            {br.phone || br.email || "No contact"}
                          </div>
                        </div>
                        <span className={`rounded-full px-2 py-0.5 font-semibold ${br.isActive ? "bg-success-50 text-success" : "bg-surface-subtle text-ink-muted"}`}>
                          {br.isActive ? ui("statuses.ACTIVE") : ui("statuses.INACTIVE")}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </section>

              {/* D. Payment History */}
              <section className="rounded-2xl border border-border p-4">
                <h3 className="text-sm font-bold text-ink">D. Payment History</h3>
                {payments.length === 0 ? (
                  <p className="mt-2 text-xs text-ink-subtle">No payment records for this business.</p>
                ) : (
                  <div tabIndex={0} className="mt-3 overflow-x-auto">
                    <table className="min-w-full divide-y divide-border text-left text-xs">
                      <thead className="bg-surface-subtle font-semibold uppercase text-ink-subtle">
                        <tr>
                          <th scope="col" className="px-3 py-2">{ui("operations.date")}</th>
                          <th scope="col" className="px-3 py-2">{ui("operations.amount")}</th>
                          <th scope="col" className="px-3 py-2">{ui("operations.method")}</th>
                          <th scope="col" className="px-3 py-2">Ref ID</th>
                          <th scope="col" className="px-3 py-2">{ui("operations.status")}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border/60">
                        {payments.map((p) => (
                          <tr key={p.id}>
                            <td className="px-3 py-2">{new Date(p.createdAt).toLocaleDateString(uiLanguage.locale)}</td>
                            <td className="px-3 py-2 font-semibold">₹{formatDecimal(Number(p.amount || 0))}</td>
                            <td className="px-3 py-2">{p.provider}</td>
                            <td className="px-3 py-2 font-mono">{p.providerPaymentId || p.providerOrderId || "-"}</td>
                            <td className="px-3 py-2 font-semibold">{localStatus(p.status)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </>
          ) : null}
        </ScrollableBody>
      </ModalDialog>
  );
}
