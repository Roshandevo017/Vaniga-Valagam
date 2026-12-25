"use client";

import { useTranslation } from "@/components/providers/LanguageProvider";
import { ModalDialog } from "@/components/ui/ModalDialog";
import { useCallback, useEffect, useRef, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { useSyncedFlash } from "@/components/providers/FlashNotificationProvider";
import { InlineLoadingBar, TableSkeleton } from "@/components/ui/LoadingState";
import { fetchJsonWithTimeout, isAbortError, useLatestRequest } from "@/lib/utils/asyncRequest";

const INPUT_CLASS =
  "mt-1.5 w-full rounded-[var(--radius-md)] border border-border bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-subtle shadow-xs transition-colors focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20 disabled:cursor-not-allowed disabled:bg-surface-muted/60";

export function InventoryManagementClient() {
  const { currentLanguage: uiLanguage, t: ui, translateStatus: localStatus } = useTranslation();
  const [activeTab, setActiveTab] = useState("overview"); // "overview" | "transfers" | "history"

  const [items, setItems] = useState([]);
  const [branches, setBranches] = useState([]);
  const [products, setProducts] = useState([]);
  const [summary, setSummary] = useState({
    totalSkus: 0,
    totalOnHand: 0,
    totalReserved: 0,
    totalAvailable: 0,
    lowStockCount: 0,
  });
  const [permissions, setPermissions] = useState({
    canRead: true,
    canWrite: false,
    isBusinessWide: true,
  });

  const [transfers, setTransfers] = useState([]);
  const [movements, setMovements] = useState([]);
  const [historyPagination, setHistoryPagination] = useState({
    page: 1,
    totalPages: 1,
    totalCount: 0,
  });

  // Filters
  const [search, setSearch] = useState("");
  const [branchFilter, setBranchFilter] = useState("all");
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [movementTypeFilter, setMovementTypeFilter] = useState("ALL");
  const [historyPage, setHistoryPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  // Adjustment Modal
  const [adjOpen, setAdjOpen] = useState(false);
  const [adjForm, setAdjForm] = useState({
    branchId: "",
    productId: "",
    type: "ADD",
    quantity: 1,
    reorderLevel: "",
    reason: "",
  });

  // Transfer Modal
  const [transferOpen, setTransferOpen] = useState(false);
  const [transferForm, setTransferForm] = useState({
    sourceBranchId: "",
    destinationBranchId: "",
    productId: "",
    quantity: 1,
    notes: "",
    confirmImmediately: false,
  });

  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState("");
  const [rowQuantities, setRowQuantities] = useState({});
  const [rowSubmittingId, setRowSubmittingId] = useState(null);
  useSyncedFlash(error || modalError, feedback);
  const { beginRequest, isCurrent } = useLatestRequest();

  const loadOverview = useCallback(async (qVal, brVal, lowVal) => {
    const { requestId, signal } = beginRequest();
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      if (qVal.trim()) params.set("q", qVal.trim());
      if (brVal && brVal !== "all") params.set("branchId", brVal);
      if (lowVal) params.set("lowStockOnly", "true");

      const { res, json } = await fetchJsonWithTimeout(
        `/api/v1/inventory?${params.toString()}`,
        { signal }
      );
      if (!isCurrent(requestId)) return;
      if (!res.ok || !json?.success) {
        setError(json?.error?.message || "Unable to load inventory.");
        return;
      }
      setItems(json.data.items || []);
      setBranches(json.data.branches || []);
      setProducts(json.data.products || []);
      if (json.data.summary) setSummary(json.data.summary);
      if (json.data.permissions) setPermissions(json.data.permissions);
    } catch (err) {
      if (isAbortError(err) || !isCurrent(requestId)) return;
      setError(err.message || "Network error while loading inventory.");
    } finally {
      if (isCurrent(requestId)) {
        setLoading(false);
      }
    }
  }, [beginRequest, isCurrent]);

  const loadTransfers = useCallback(async () => {
    try {
      const res = await fetch("/api/v1/inventory/transfers", { cache: "no-store" });
      const json = await res.json();
      if (res.ok && json.success) {
        setTransfers(json.data.transfers || []);
      }
    } catch {
      // handled on tab
    }
  }, []);

  const loadHistory = useCallback(async (brVal, typeVal, pageVal) => {
    try {
      const params = new URLSearchParams();
      if (brVal && brVal !== "all") params.set("branchId", brVal);
      if (typeVal && typeVal !== "ALL") params.set("movementType", typeVal);
      params.set("page", String(pageVal));
      params.set("pageSize", "15");
      const res = await fetch(`/api/v1/inventory/history?${params.toString()}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setMovements(json.data.movements || []);
        if (json.data.pagination) setHistoryPagination(json.data.pagination);
      }
    } catch {
      // handled on tab
    }
  }, []);

  const hasMountedRef = useRef(false);
  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      loadOverview(search, branchFilter, lowStockOnly);
      return;
    }
    const timer = setTimeout(() => {
      loadOverview(search, branchFilter, lowStockOnly);
    }, 200);
    return () => clearTimeout(timer);
  }, [search, branchFilter, lowStockOnly, loadOverview]);

  useEffect(() => {
    if (activeTab === "transfers") loadTransfers();
    if (activeTab === "history") loadHistory(branchFilter, movementTypeFilter, historyPage);
  }, [activeTab, branchFilter, movementTypeFilter, historyPage, loadTransfers, loadHistory]);

  function openAdjustmentModal(prefill = {}) {
    setAdjForm({
      branchId: prefill.branchId || branches[0]?.id || "",
      productId: prefill.productId || products[0]?.id || "",
      type: prefill.type || "ADD",
      quantity: "1",
      reorderLevel:
        prefill.reorderLevel !== undefined ? String(prefill.reorderLevel) : "",
      reason: "",
    });
    setModalError("");
    setAdjOpen(true);
  }

  function openTransferModal() {
    setTransferForm({
      sourceBranchId: branches[0]?.id || "",
      destinationBranchId: branches[1]?.id || branches[0]?.id || "",
      productId: products[0]?.id || "",
      quantity: "1",
      notes: "",
      confirmImmediately: false,
    });
    setModalError("");
    setTransferOpen(true);
  }

  async function handleQuickAddStock(item) {
    if (rowSubmittingId === item.id) return;
    setError("");
    setFeedback("");

    const raw = String(rowQuantities[item.id] ?? "").trim();
    const qty = Number(raw);
    if (!raw || !Number.isInteger(qty) || qty <= 0) {
      setError("Quantity must be a positive whole number.");
      return;
    }

    setRowSubmittingId(item.id);
    try {
      const res = await fetch("/api/v1/inventory/adjustments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          branchId: item.branchId,
          productId: item.productId,
          type: "ADD",
          quantity: qty,
          reason: "Quick stock addition",
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json?.error?.message || "Unable to add stock.");
        return;
      }

      setRowQuantities((prev) => {
        const next = { ...prev };
        delete next[item.id];
        return next;
      });
      setFeedback(`Added +${qty} stock for ${item.product?.name || "product"}.`);
      await loadOverview(search, branchFilter, lowStockOnly);
      if (activeTab === "history") loadHistory(branchFilter, movementTypeFilter, historyPage);
    } catch {
      setError("Network error while adding stock.");
    } finally {
      setRowSubmittingId(null);
    }
  }

  async function handleAdjustmentSubmit(e) {
    e.preventDefault();
    if (submitting) return;
    setModalError("");
    setFeedback("");

    let parsedQty;
    if (adjForm.type !== "REORDER_LEVEL") {
      const raw = String(adjForm.quantity ?? "").trim();
      parsedQty = Number(raw);
      if (!raw || !Number.isInteger(parsedQty) || parsedQty <= 0) {
        setModalError("Quantity must be a positive whole number.");
        return;
      }
    }

    setSubmitting(true);

    try {
      const payload = {
        branchId: adjForm.branchId,
        productId: adjForm.productId,
        type: adjForm.type,
        reason: adjForm.reason,
      };
      if (adjForm.type !== "REORDER_LEVEL") {
        payload.quantity = parsedQty;
      }
      if (adjForm.reorderLevel !== "") {
        payload.reorderLevel = Number(adjForm.reorderLevel);
      }

      const res = await fetch("/api/v1/inventory/adjustments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setModalError(json?.error?.message || "Unable to record stock adjustment.");
        return;
      }

      setFeedback("Stock adjustment recorded.");
      setAdjOpen(false);
      await loadOverview(search, branchFilter, lowStockOnly);
      if (activeTab === "history") loadHistory(branchFilter, movementTypeFilter, historyPage);
    } catch {
      setModalError("Network error while recording stock adjustment.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleTransferSubmit(e) {
    e.preventDefault();
    if (submitting) return;
    setModalError("");
    setFeedback("");

    const raw = String(transferForm.quantity ?? "").trim();
    const qty = Number(raw);
    if (!raw || !Number.isInteger(qty) || qty <= 0) {
      setModalError("Transfer quantity must be a positive whole number.");
      return;
    }

    setSubmitting(true);

    try {
      const res = await fetch("/api/v1/inventory/transfers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...transferForm,
          quantity: qty,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setModalError(json?.error?.message || "Unable to create stock transfer.");
        return;
      }

      setFeedback(
        `Stock transfer ${
          json.data.transfer.status === "COMPLETED" ? "completed" : "created (Pending)"
        }.`
      );
      setTransferOpen(false);
      await Promise.all([
        loadOverview(search, branchFilter, lowStockOnly),
        loadTransfers(),
      ]);
    } catch {
      setModalError("Network error while creating stock transfer.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleTransferAction(transferId, action) {
    setError("");
    setFeedback("");
    try {
      const res = await fetch(`/api/v1/inventory/transfers/${transferId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json?.error?.message || "Unable to update stock transfer.");
        return;
      }
      setFeedback(`Transfer ${action === "CONFIRM" ? "confirmed" : "cancelled"}.`);
      await Promise.all([
        loadOverview(search, branchFilter, lowStockOnly),
        loadTransfers(),
      ]);
    } catch {
      setError("Network error while updating stock transfer.");
    }
  }

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="vv-metrics">
        <div className="rounded-[var(--radius-xl)] border border-border bg-surface p-4 shadow-[var(--shadow-card)]">
          <p className="text-xs font-semibold text-ink-muted">{ui("operations.stockOnHand")}</p>
          <p className="mt-1 text-2xl font-bold text-ink">{summary.totalOnHand}</p>
        </div>
        <div className="rounded-[var(--radius-xl)] border border-border bg-surface p-4 shadow-[var(--shadow-card)]">
          <p className="text-xs font-semibold text-ink-muted">{ui("operations.availableUnits")}</p>
          <p className="mt-1 text-2xl font-bold text-success-700">{summary.totalAvailable}</p>
        </div>
        <div className="rounded-[var(--radius-xl)] border border-border bg-surface p-4 shadow-[var(--shadow-card)]">
          <p className="text-xs font-semibold text-ink-muted">{ui("operations.reservedUnits")}</p>
          <p className="mt-1 text-2xl font-bold text-brand-700">{summary.totalReserved}</p>
        </div>
        <div className="rounded-[var(--radius-xl)] border border-border bg-surface p-4 shadow-[var(--shadow-card)]">
          <p className="text-xs font-semibold text-ink-muted">{ui("dashboard.lowStockAlerts")}</p>
          <p className="mt-1 text-2xl font-bold text-danger-700">{summary.lowStockCount}</p>
        </div>
      </div>

      {/* Low-Stock Alert Banner */}
      {summary.lowStockCount > 0 ? (
        <div className="flex flex-col gap-2 rounded-2xl border border-border-strong/40 bg-warning-50 px-4 py-3 text-sm text-warning sm:flex-row sm:items-center sm:justify-between">
          <span>
            <strong>Low Stock Alert:</strong> {summary.lowStockCount} product-branch
            record(s) are at or below their reorder level.
          </span>
          <button
            type="button"
            onClick={() => {
              setActiveTab("overview");
              setLowStockOnly(true);
            }}
            className="text-xs font-bold underline"
          >
            View Low Stock Items
          </button>
        </div>
      ) : null}

      {/* Tabs & Actions */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex flex-wrap rounded-xl border border-border bg-surface p-1">
          {[
            { id: "overview", label: ui("operations.stockOverview") },
            { id: "transfers", label: ui("operations.stockTransfers") },
            { id: "history", label: ui("operations.movementHistory") },
          ].map((t) => (
            <button aria-pressed={activeTab === t.id}
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`rounded-lg px-4 py-2 text-xs font-semibold transition ${
                activeTab === t.id
                  ? "bg-brand-600 text-white"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {permissions.canWrite ? (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={openTransferModal}
              className="whitespace-nowrap rounded-xl border border-border bg-surface px-4 py-2 text-sm font-semibold text-ink hover:bg-surface-muted"
            >
              {ui("operations.transferStock")}
            </button>
            <button
              type="button"
              onClick={() => openAdjustmentModal()}
              className="whitespace-nowrap rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-brand-700"
            >
              + {ui("operations.adjustStock")}
            </button>
          </div>
        ) : null}
      </div>

      {activeTab === "overview" ? (
        <>
          <div className="vv-filters rounded-card border border-border bg-surface p-4 shadow-card">
            <input aria-label="Search product, SKU, barcode, or branch..."
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search product, SKU, barcode, or branch..."
              className="rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-ink focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
            />
            <select aria-label={ui("navigation.workspace.allBranches")}
              value={branchFilter}
              onChange={(e) => setBranchFilter(e.target.value)}
              className="rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-ink focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
            >
              <option value="all">{ui("navigation.workspace.allBranches")}</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.code} · {b.name}
                </option>
              ))}
            </select>
            <label className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-xl border border-border px-3.5 py-2 text-xs font-semibold text-ink">
              <input
                type="checkbox"
                checked={lowStockOnly}
                onChange={(e) => setLowStockOnly(e.target.checked)}
                className="h-4 w-4 rounded border-border"
              />
              {ui("operations.lowStockOnly")}
            </label>
          </div>

          {loading && items.length === 0 ? (
            <TableSkeleton rows={6} columns={6} />
          ) : items.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-surface p-10 text-center">
              <h3 className="text-base font-bold text-ink">No stock records found</h3>
              <p className="mt-1 text-sm text-ink-muted">
                Record a stock adjustment to initialize inventory for a product and branch.
              </p>
            </div>
          ) : (
            <div className="overflow-hidden rounded-[var(--radius-xl)] border border-border bg-surface shadow-[var(--shadow-card)]">
              <div tabIndex={0} className="overflow-x-auto">
                <table className="min-w-full divide-y divide-border text-left text-sm">
                  <thead className="bg-surface-muted/60 text-xs font-semibold uppercase tracking-wide text-ink-muted">
                    <tr>
                      <th scope="col" className="px-5 py-3.5">{ui("operations.product")}</th>
                      <th scope="col" className="px-5 py-3.5">{ui("dashboard.branchFilter")}</th>
                      <th scope="col" className="px-5 py-3.5">{ui("operations.onHand")}</th>
                      <th scope="col" className="px-5 py-3.5">{ui("operations.reserved")}</th>
                      <th scope="col" className="px-5 py-3.5">{ui("operations.available")}</th>
                      <th scope="col" className="px-5 py-3.5">{ui("operations.reorder")}</th>
                      <th scope="col" className="px-5 py-3.5 text-right">{ui("common.actions")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {items.map((item) => (
                      <tr key={item.id} className="hover:bg-surface-muted/30">
                        <td className="px-5 py-4">
                          <div className="font-semibold text-ink">{item.product?.name}</div>
                          <div className="font-mono text-xs text-ink-muted">
                            {item.product?.sku}
                          </div>
                        </td>
                        <td className="px-5 py-4 text-xs text-ink">
                          {item.branch?.code} · {item.branch?.name}
                        </td>
                        <td className="px-5 py-4 font-semibold text-ink">
                          {item.quantityOnHand}
                        </td>
                        <td className="px-5 py-4 text-xs text-ink-muted">
                          {item.reservedQuantity}
                        </td>
                        <td className="px-5 py-4 font-bold text-ink">
                          {item.availableQuantity}
                        </td>
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-ink">{item.reorderLevel}</span>
                            {item.isLowStock ? (
                              <Badge tone="danger">{ui("operations.lowStock")}</Badge>
                            ) : (
                              <Badge tone="success">Healthy</Badge>
                            )}
                          </div>
                        </td>
                        <td className="px-5 py-4 text-right">
                          {permissions.canWrite ? (
                            <div className="inline-flex items-center justify-end gap-1.5">
                              <input
                                type="number"
                                inputMode="numeric"
                                min={1}
                                step={1}
                                aria-label={`Add stock quantity for ${item.product?.name || "product"}`}
                                placeholder={ui("operations.quantity")}
                                value={rowQuantities[item.id] ?? ""}
                                onChange={(e) => {
                                  const raw = e.target.value;
                                  if (raw.startsWith("-")) return;
                                  setRowQuantities((prev) => ({
                                    ...prev,
                                    [item.id]: raw,
                                  }));
                                }}
                                className="min-w-[6.5rem] w-24 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs text-ink focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
                              />
                              <button
                                type="button"
                                disabled={rowSubmittingId === item.id}
                                onClick={() => handleQuickAddStock(item)}
                                className="whitespace-nowrap shrink-0 rounded-lg bg-brand-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
                              >
                                {rowSubmittingId === item.id ? "..." : "+ Add"}
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  openAdjustmentModal({
                                    branchId: item.branchId,
                                    productId: item.productId,
                                    reorderLevel: item.reorderLevel,
                                  })
                                }
                                className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-brand-700 hover:bg-brand-50"
                              >
                                {ui("operations.adjust")}
                              </button>
                            </div>
                          ) : null}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      ) : activeTab === "transfers" ? (
        <div className="overflow-hidden rounded-[var(--radius-xl)] border border-border bg-surface shadow-[var(--shadow-card)]">
          {transfers.length === 0 ? (
            <div className="p-8 text-center text-sm text-ink-muted">
              No stock transfers recorded yet.
            </div>
          ) : (
            <div tabIndex={0} className="overflow-x-auto">
              <table className="min-w-full divide-y divide-border text-left text-sm">
                <thead className="bg-surface-muted/60 text-xs font-semibold uppercase tracking-wide text-ink-muted">
                  <tr>
                    <th scope="col" className="px-5 py-3.5">{ui("operations.product")}</th>
                    <th scope="col" className="px-5 py-3.5">Route</th>
                    <th scope="col" className="px-5 py-3.5">{ui("operations.quantity")}</th>
                    <th scope="col" className="px-5 py-3.5">{ui("operations.status")}</th>
                    <th scope="col" className="px-5 py-3.5 text-right">{ui("common.actions")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {transfers.map((t) => (
                    <tr key={t.id}>
                      <td className="px-5 py-4">
                        <div className="font-semibold text-ink">{t.product?.name}</div>
                        <div className="font-mono text-xs text-ink-muted">{t.product?.sku}</div>
                      </td>
                      <td className="px-5 py-4 text-xs text-ink">
                        {t.sourceBranch?.code} &rarr; {t.destinationBranch?.code}
                        {t.notes ? (
                          <div className="text-ink-muted">{t.notes}</div>
                        ) : null}
                      </td>
                      <td className="px-5 py-4 font-bold text-ink">{t.quantity}</td>
                      <td className="px-5 py-4">
                        <Badge
                          tone={
                            t.status === "COMPLETED"
                              ? "success"
                              : t.status === "CANCELLED"
                                ? "neutral"
                                : "aqua"
                          }
                        >
                          {localStatus(t.status)}
                        </Badge>
                      </td>
                      <td className="px-5 py-4 text-right">
                        {permissions.canWrite && t.status === "PENDING" ? (
                          <div className="inline-flex gap-2">
                            <button
                              type="button"
                              onClick={() => handleTransferAction(t.id, "CONFIRM")}
                              className="rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white"
                            >
                              {ui("common.confirm")}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleTransferAction(t.id, "CANCEL")}
                              className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-ink-muted"
                            >
                              {ui("common.cancel")}
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs text-ink-subtle">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        /* History Tab */
        <div className="space-y-4">
          <div className="flex flex-wrap gap-3 rounded-[var(--radius-xl)] border border-border bg-surface p-4 shadow-[var(--shadow-card)]">
            <select
              value={movementTypeFilter}
              onChange={(e) => {
                setMovementTypeFilter(e.target.value);
                setHistoryPage(1);
              }}
              className="rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-ink focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
            >
              <option value="ALL">All Movement Types</option>
              <option value="ADJUSTMENT_IN">Adjustment In</option>
              <option value="ADJUSTMENT_OUT">Adjustment Out</option>
              <option value="TRANSFER_OUT">Transfer Out</option>
              <option value="TRANSFER_IN">Transfer In</option>
              <option value="REORDER_LEVEL_UPDATE">Reorder Level Update</option>
            </select>
          </div>

          <div className="overflow-hidden rounded-[var(--radius-xl)] border border-border bg-surface shadow-[var(--shadow-card)]">
            {movements.length === 0 ? (
              <div className="p-8 text-center text-sm text-ink-muted">
                No stock movements recorded yet.
              </div>
            ) : (
              <>
                <div tabIndex={0} className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-border text-left text-sm">
                    <thead className="bg-surface-muted/60 text-xs font-semibold uppercase tracking-wide text-ink-muted">
                      <tr>
                        <th scope="col" className="px-5 py-3.5">Timestamp</th>
                        <th scope="col" className="px-5 py-3.5">Product &amp; Branch</th>
                        <th scope="col" className="px-5 py-3.5">{ui("operations.type")}</th>
                        <th scope="col" className="px-5 py-3.5">Change</th>
                        <th scope="col" className="px-5 py-3.5">User &amp; Reason</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {movements.map((m) => (
                        <tr key={m.id}>
                          <td className="px-5 py-3.5 text-xs text-ink-muted">
                            {m.createdAt ? new Date(m.createdAt).toLocaleString(uiLanguage.locale) : "—"}
                          </td>
                          <td className="px-5 py-3.5">
                            <div className="font-semibold text-ink">{m.product?.name}</div>
                            <div className="text-xs text-ink-muted">
                              {m.branch?.code} · {m.branch?.name}
                            </div>
                          </td>
                          <td className="px-5 py-3.5">
                            <Badge tone="brand">{m.movementType}</Badge>
                          </td>
                          <td className="px-5 py-3.5 font-mono text-xs text-ink">
                            {m.quantityBefore} &rarr; {m.quantityAfter} (
                            {m.quantityChange >= 0 ? `+${m.quantityChange}` : m.quantityChange})
                          </td>
                          <td className="px-5 py-3.5 text-xs text-ink-muted">
                            <div className="font-medium text-ink">
                              {m.user?.fullName || "System"}
                            </div>
                            <div>{m.reason || "—"}</div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="flex flex-col gap-3 border-t border-border px-4 py-3 text-xs text-ink-muted sm:flex-row sm:items-center sm:justify-between sm:px-5">
                  <span>
                    {ui("common.pageOf", { page: historyPagination.page, total: historyPagination.totalPages })} (
                    {historyPagination.totalCount} {ui("operations.total")})
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={historyPagination.page <= 1}
                      onClick={() => setHistoryPage((p) => Math.max(1, p - 1))}
                      className="rounded-lg border border-border px-3 py-1.5 font-semibold text-ink disabled:opacity-40"
                    >
                      {ui("common.previous")}
                    </button>
                    <button
                      type="button"
                      disabled={historyPagination.page >= historyPagination.totalPages}
                      onClick={() =>
                        setHistoryPage((p) => Math.min(historyPagination.totalPages, p + 1))
                      }
                      className="rounded-lg border border-border px-3 py-1.5 font-semibold text-ink disabled:opacity-40"
                    >
                      {ui("common.next")}
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Stock Adjustment Modal */}
      {adjOpen ? (
        <ModalDialog labelledBy="InventoryManagementClient-title-1" onDismiss={() => setAdjOpen(false)} className="vv-dialog max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-[var(--radius-xl)] border border-border bg-surface p-5 shadow-[var(--shadow-elevated)] sm:p-6">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <h2 className="text-lg font-bold text-ink" id="InventoryManagementClient-title-1">{ui("operations.recordStockAdjustment")}</h2>
            <button aria-label={ui("common.close")}
              type="button"
              onClick={() => setAdjOpen(false)}
              className="rounded-lg px-2.5 py-1 text-sm font-semibold text-ink-muted"
            >
              ✕
            </button>
          </div>
          <form onSubmit={handleAdjustmentSubmit} className="mt-4 space-y-4">
            <div>
              <label className="block min-w-0">
                <span className="block text-xs font-semibold text-ink">{ui("dashboard.branchFilter")}</span>
                <select
                  required
                  value={adjForm.branchId}
                  onChange={(e) => setAdjForm({ ...adjForm, branchId: e.target.value })}
                  className={INPUT_CLASS}
                >
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.code} · {b.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div>
              <label className="block min-w-0">
                <span className="block text-xs font-semibold text-ink">{ui("operations.product")}</span>
                <select
                  required
                  value={adjForm.productId}
                  onChange={(e) => setAdjForm({ ...adjForm, productId: e.target.value })}
                  className={INPUT_CLASS}
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.sku} · {p.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block min-w-0">
                  <span className="block text-xs font-semibold text-ink">{ui("operations.operation")}</span>
                  <select
                    value={adjForm.type}
                    onChange={(e) => setAdjForm({ ...adjForm, type: e.target.value })}
                    className={INPUT_CLASS}
                  >
                    <option value="ADD">Add Stock (+)</option>
                    <option value="REMOVE">Reduce Stock (-)</option>
                    <option value="REORDER_LEVEL">Set Reorder Level</option>
                  </select>
                </label>
              </div>
              {adjForm.type !== "REORDER_LEVEL" ? (
                <div>
                  <label className="block min-w-0">
                    <span className="block text-xs font-semibold text-ink">{ui("operations.quantity")}</span>
                    <input
                      type="number"
                      inputMode="numeric"
                      min={1}
                      step={1}
                      required
                      value={adjForm.quantity}
                      onChange={(e) => {
                        const raw = e.target.value;
                        if (raw.startsWith("-")) return;
                        setAdjForm((prev) => ({ ...prev, quantity: raw }));
                      }}
                      className={INPUT_CLASS}
                    />
                  </label>
                </div>
              ) : null}
            </div>
            <div>
              <label className="block min-w-0">
                <span className="block text-xs font-semibold text-ink">
                  Reorder Level (optional)
                </span>
                <input
                  type="number"
                  min={0}
                  step={1}
                  value={adjForm.reorderLevel}
                  onChange={(e) =>
                    setAdjForm({ ...adjForm, reorderLevel: e.target.value })
                  }
                  placeholder="Low stock alert threshold"
                  className={INPUT_CLASS}
                />
              </label>
            </div>
            <div>
              <label className="block min-w-0">
                <span className="block text-xs font-semibold text-ink">{ui("operations.reason")}</span>
                <input
                  type="text"
                  required={adjForm.type !== "REORDER_LEVEL"}
                  maxLength={255}
                  value={adjForm.reason}
                  onChange={(e) => setAdjForm({ ...adjForm, reason: e.target.value })}
                  placeholder="e.g., Opening stock, Damaged goods, Supplier delivery"
                  className={INPUT_CLASS}
                />
              </label>
            </div>
            <div className="flex justify-end gap-3 border-t border-border pt-4">
              <button
                type="button"
                onClick={() => setAdjOpen(false)}
                className="rounded-xl border border-border px-4 py-2 text-sm font-semibold text-ink-muted"
              >
                {ui("common.cancel")}
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-xl bg-brand-600 px-5 py-2 text-sm font-semibold text-white"
              >
                {submitting ? ui("common.saving") : "Apply Adjustment"}
              </button>
            </div>
          </form>
        </ModalDialog>
      ) : null}

      {/* Stock Transfer Modal */}
      {transferOpen ? (
        <ModalDialog labelledBy="InventoryManagementClient-title-2" onDismiss={() => setTransferOpen(false)} className="vv-dialog max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-[var(--radius-xl)] border border-border bg-surface p-5 shadow-[var(--shadow-elevated)] sm:p-6">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <h2 className="text-lg font-bold text-ink" id="InventoryManagementClient-title-2">{ui("operations.createStockTransfer")}</h2>
            <button aria-label={ui("common.close")}
              type="button"
              onClick={() => setTransferOpen(false)}
              className="rounded-lg px-2.5 py-1 text-sm font-semibold text-ink-muted"
            >
              ✕
            </button>
          </div>
          <form onSubmit={handleTransferSubmit} className="mt-4 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block min-w-0">
                  <span className="block text-xs font-semibold text-ink">{ui("operations.sourceBranch")}</span>
                  <select
                    required
                    value={transferForm.sourceBranchId}
                    onChange={(e) =>
                      setTransferForm({ ...transferForm, sourceBranchId: e.target.value })
                    }
                    className={INPUT_CLASS}
                  >
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.code} · {b.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <div>
                <label className="block min-w-0">
                  <span className="block text-xs font-semibold text-ink">
                    {ui("operations.destinationBranch")}
                  </span>
                  <select
                    required
                    value={transferForm.destinationBranchId}
                    onChange={(e) =>
                      setTransferForm({
                        ...transferForm,
                        destinationBranchId: e.target.value,
                      })
                    }
                    className={INPUT_CLASS}
                  >
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.code} · {b.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </div>
            <div>
              <label className="block min-w-0">
                <span className="block text-xs font-semibold text-ink">{ui("operations.product")}</span>
                <select
                  required
                  value={transferForm.productId}
                  onChange={(e) =>
                    setTransferForm({ ...transferForm, productId: e.target.value })
                  }
                  className={INPUT_CLASS}
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.sku} · {p.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div>
              <label className="block min-w-0">
                <span className="block text-xs font-semibold text-ink">{ui("operations.quantity")}</span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  step={1}
                  required
                  value={transferForm.quantity}
                  onChange={(e) => {
                    const raw = e.target.value;
                    if (raw.startsWith("-")) return;
                    setTransferForm((prev) => ({
                      ...prev,
                      quantity: raw,
                    }));
                  }}
                  className={INPUT_CLASS}
                />
              </label>
            </div>
            <div>
              <label className="block min-w-0">
                <span className="block text-xs font-semibold text-ink">{ui("operations.notes")}</span>
                <input
                  type="text"
                  maxLength={255}
                  value={transferForm.notes}
                  onChange={(e) =>
                    setTransferForm({ ...transferForm, notes: e.target.value })
                  }
                  placeholder="Optional transfer notes"
                  className={INPUT_CLASS}
                />
              </label>
            </div>
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-ink">
              <input
                type="checkbox"
                checked={Boolean(transferForm.confirmImmediately)}
                onChange={(e) =>
                  setTransferForm({
                    ...transferForm,
                    confirmImmediately: e.target.checked,
                  })
                }
                className="h-4 w-4 rounded border-border"
              />
              Confirm &amp; complete transfer immediately
            </label>
            <div className="flex justify-end gap-3 border-t border-border pt-4">
              <button
                type="button"
                onClick={() => setTransferOpen(false)}
                className="rounded-xl border border-border px-4 py-2 text-sm font-semibold text-ink-muted"
              >
                {ui("common.cancel")}
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-xl bg-brand-600 px-5 py-2 text-sm font-semibold text-white"
              >
                {submitting ? ui("common.submitting") : "Submit Transfer"}
              </button>
            </div>
          </form>
        </ModalDialog>
      ) : null}
    </div>
  );
}
