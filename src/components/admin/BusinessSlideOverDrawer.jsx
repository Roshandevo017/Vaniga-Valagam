"use client";

import { useCallback, useEffect, useState } from "react";
import { formatPlanName } from "@/lib/subscription/formatPlanName";
import { useSyncedFlash } from "@/components/providers/FlashNotificationProvider";
import { InlineLoadingBar, Skeleton } from "@/components/ui/LoadingState";
import { ScrollableBody, useBodyScrollLock } from "@/components/ui/OverlayShell";
import { fetchJsonWithTimeout, isAbortError, useLatestRequest } from "@/lib/utils/asyncRequest";

function getInitials(name) {
  const words = String(name || "B").trim().split(/\s+/).filter(Boolean);
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0] || ""}${words[1][0] || ""}`.toUpperCase();
}

export function BusinessSlideOverDrawer({
  businessId,
  onClose,
  onOpenManagePlanTrial,
  onRequestStatusChange,
  onSwitchToBusiness,
}) {
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [switching, setSwitching] = useState(false);
  useSyncedFlash(error);
  useBodyScrollLock(Boolean(businessId));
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

  useEffect(() => {
    if (!businessId) return;
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [businessId, onClose]);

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
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="Business Details Drawer">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-ink/40 backdrop-blur-xs transition-opacity"
        onClick={onClose}
      />

      {/* Slide-over panel */}
      <aside className="relative z-10 flex h-full w-full max-w-2xl flex-col border-l border-border bg-surface shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <div className="flex items-center gap-3 min-w-0">
            {biz?.logoUrl ? (
              <img src={biz.logoUrl} alt={biz.name} className="h-10 w-10 rounded-xl object-cover" />
            ) : (
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-xs font-bold text-white">
                {getInitials(biz?.name || "B")}
              </span>
            )}
            <div className="min-w-0">
              <h2 className="truncate text-lg font-bold text-ink">
                {biz?.name || "Business Details"}
              </h2>
              <p className="text-xs text-ink-subtle">
                {biz ? `Status: ${biz.status}` : "Loading..."}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="rounded-xl border border-border px-3 py-1.5 text-xs font-semibold text-ink hover:bg-surface-subtle"
          >
            Close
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
                  {switching ? "Switching..." : "Switch to Business"}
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
                    className="rounded-xl border border-amber-200 bg-surface px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-50"
                  >
                    Suspend
                  </button>
                ) : null}
                {biz.status !== "BLOCKED" ? (
                  <button
                    type="button"
                    onClick={() => onRequestStatusChange("BLOCKED", biz)}
                    className="rounded-xl border border-rose-200 bg-surface px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                  >
                    Block
                  </button>
                ) : null}
              </div>

              {/* A. Business Profile */}
              <section className="rounded-2xl border border-border p-4">
                <h3 className="text-sm font-bold text-ink">A. Business Profile</h3>
                <dl className="mt-3 grid gap-3 text-xs sm:grid-cols-2">
                  <div>
                    <dt className="text-ink-subtle">Owner Name</dt>
                    <dd className="font-semibold text-ink">{biz.ownerName || "-"}</dd>
                  </div>
                  <div>
                    <dt className="text-ink-subtle">Email &amp; Phone</dt>
                    <dd className="font-semibold text-ink">{biz.email} &bull; {biz.phone || "-"}</dd>
                  </div>
                  <div>
                    <dt className="text-ink-subtle">Address</dt>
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
                    <dd className="text-ink">{new Date(biz.createdAt).toLocaleString()}</dd>
                  </div>
                  <div>
                    <dt className="text-ink-subtle">Status</dt>
                    <dd className="font-bold text-ink">{biz.status}</dd>
                  </div>
                </dl>
              </section>

              {/* C. Current Plan & Usage */}
              <section className="rounded-2xl border border-border p-4">
                <h3 className="text-sm font-bold text-ink">C. Current Plan &amp; Usage</h3>
                <dl className="mt-3 grid gap-3 text-xs sm:grid-cols-2">
                  <div>
                    <dt className="text-ink-subtle">Subscription Plan</dt>
                    <dd className="font-bold text-brand-700">
                      {sub ? `${formatPlanName(sub.planCode)} (${sub.status})` : "No Subscription"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-ink-subtle">Start &amp; Expiry</dt>
                    <dd className="text-ink">
                      {sub
                        ? `${new Date(sub.startsAt || sub.createdAt).toLocaleDateString()} → ${
                            sub.endsAt ? new Date(sub.endsAt).toLocaleDateString() : "N/A"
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
                      Customers
                    </dd>
                  </div>
                  {sub?.status === "TRIAL" ? (
                    <div className="sm:col-span-2">
                      <dt className="text-ink-subtle">Trial Expiry Date</dt>
                      <dd className="font-semibold text-amber-800">
                        {sub.trialEndsAt || sub.endsAt
                          ? new Date(sub.trialEndsAt || sub.endsAt).toLocaleDateString()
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
                        <span className={`rounded-full px-2 py-0.5 font-semibold ${br.isActive ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>
                          {br.isActive ? "Active" : "Inactive"}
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
                  <div className="mt-3 overflow-x-auto">
                    <table className="min-w-full divide-y divide-border text-left text-xs">
                      <thead className="bg-surface-subtle font-semibold uppercase text-ink-subtle">
                        <tr>
                          <th className="px-3 py-2">Date</th>
                          <th className="px-3 py-2">Amount</th>
                          <th className="px-3 py-2">Method</th>
                          <th className="px-3 py-2">Ref ID</th>
                          <th className="px-3 py-2">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border/60">
                        {payments.map((p) => (
                          <tr key={p.id}>
                            <td className="px-3 py-2">{new Date(p.createdAt).toLocaleDateString()}</td>
                            <td className="px-3 py-2 font-semibold">₹{Number(p.amount || 0).toFixed(2)}</td>
                            <td className="px-3 py-2">{p.provider}</td>
                            <td className="px-3 py-2 font-mono">{p.providerPaymentId || p.providerOrderId || "-"}</td>
                            <td className="px-3 py-2 font-semibold">{p.status}</td>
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
      </aside>
    </div>
  );
}
