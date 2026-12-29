"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ModalDialog } from "@/components/ui/ModalDialog";
import { Badge } from "@/components/ui/Badge";
import { TableSkeleton } from "@/components/ui/LoadingState";
import {
  CheckSquare,
  Download,
  ExternalLink,
  Printer,
  QrCode,
  RefreshCw,
  Search,
  Settings2,
  Square,
  Trash2,
} from "lucide-react";
import { QrScannerEngine } from "./QrScannerEngine";
import {
  generateQrDataUrl,
  openPrintableQrLabelSheet,
  ProductQrLabelPreview,
} from "./ProductQrLabel";

const DEFAULT_SETTINGS = {
  showSku: false,
  showStock: false,
  showContact: true,
  showLocation: true,
  showPriceOnLabel: true,
  showImageOnLabel: true,
  showDescriptionOnLabel: false,
  brandColor: "#0f766e",
};

export function ProductQrTab() {
  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [business, setBusiness] = useState(null);
  const [summary, setSummary] = useState({ totalProducts: 0, withActiveQr: 0, missingQr: 0 });
  const [permissions, setPermissions] = useState({ canRead: true, canManage: false, canPrint: true });

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [qrStatusFilter, setQrStatusFilter] = useState("all");
  const [layout, setLayout] = useState("medium");
  const [selectedIds, setSelectedIds] = useState([]);

  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  // Preview / Edit modal
  const [activeItem, setActiveItem] = useState(null);
  const [activeQrDataUrl, setActiveQrDataUrl] = useState("");
  const [activeSettings, setActiveSettings] = useState(DEFAULT_SETTINGS);
  const [manualInput, setManualInput] = useState("");
  const [manualMode, setManualMode] = useState("type"); // "type" | "scan"
  const [replaceExisting, setReplaceExisting] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);

  const loadDirectory = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("q", search.trim());
      if (categoryFilter !== "all") params.set("categoryId", categoryFilter);
      if (qrStatusFilter !== "all") params.set("qrStatus", qrStatusFilter);

      const res = await fetch(`/api/v1/products/qr?${params.toString()}`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        setError(json?.error?.message || "Unable to load product QR codes.");
        setItems([]);
        return;
      }
      setItems(json.data.items || []);
      setCategories(json.data.categories || []);
      setBusiness(json.data.business || null);
      if (json.data.summary) setSummary(json.data.summary);
      if (json.data.permissions) setPermissions(json.data.permissions);
    } catch {
      setError("Network error while loading QR directory.");
    } finally {
      setLoading(false);
    }
  }, [search, categoryFilter, qrStatusFilter]);

  useEffect(() => {
    const timer = setTimeout(loadDirectory, 200);
    return () => clearTimeout(timer);
  }, [loadDirectory]);

  useEffect(() => {
    let cancelled = false;
    async function renderPreview() {
      if (!activeItem?.qr?.qrRef) {
        setActiveQrDataUrl("");
        return;
      }
      try {
        const url = `${window.location.origin}/p/${encodeURIComponent(activeItem.qr.qrRef)}`;
        const dataUrl = await generateQrDataUrl(url, { width: 320 });
        if (!cancelled) setActiveQrDataUrl(dataUrl);
      } catch {
        if (!cancelled) setActiveQrDataUrl("");
      }
    }
    renderPreview();
    return () => {
      cancelled = true;
    };
  }, [activeItem]);

  const allSelected = useMemo(
    () => items.length > 0 && items.every((it) => selectedIds.includes(it.product.id)),
    [items, selectedIds]
  );

  function toggleSelectAll() {
    if (allSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(items.map((it) => it.product.id));
    }
  }

  function toggleSelect(id) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  function openModal(item) {
    setError("");
    setFeedback("");
    setActiveItem(item);
    setActiveSettings({
      ...DEFAULT_SETTINGS,
      ...(item.qr?.labelSettings || {}),
    });
    setManualInput("");
    setManualMode("type");
    setReplaceExisting(false);
  }

  async function handleGenerateQr(productId, options = {}) {
    setBusyId(productId);
    setError("");
    setFeedback("");
    try {
      const res = await fetch(`/api/v1/products/${productId}/qr`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          qrRef: options.qrRef || undefined,
          source: options.source || (options.qrRef ? "MANUAL_ASSIGN" : "MANUAL_GENERATE"),
          replace: Boolean(options.replace),
          labelSettings: options.labelSettings || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        setError(json?.error?.message || "Unable to assign QR code.");
        return null;
      }
      setFeedback(
        json.data.replaced
          ? "QR code replaced and audit logged."
          : json.data.alreadyExists
            ? "This product already has an active QR code."
            : "QR code generated successfully."
      );
      await loadDirectory();
      if (activeItem?.product?.id === productId) {
        setActiveItem((prev) => (prev ? { ...prev, qr: json.data.qr } : prev));
        setActiveSettings({
          ...DEFAULT_SETTINGS,
          ...(json.data.qr?.labelSettings || {}),
        });
        setManualInput("");
        setReplaceExisting(false);
      }
      return json.data.qr;
    } catch {
      setError("Network error while generating QR code.");
      return null;
    } finally {
      setBusyId(null);
    }
  }

  async function handleSaveSettings() {
    if (!activeItem?.product?.id || !activeItem?.qr) return;
    setSavingSettings(true);
    setError("");
    setFeedback("");
    try {
      const res = await fetch(`/api/v1/products/${activeItem.product.id}/qr`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ labelSettings: activeSettings }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        setError(json?.error?.message || "Unable to save label settings.");
        return;
      }
      setActiveItem((prev) => (prev ? { ...prev, qr: json.data.qr } : prev));
      setFeedback("Label & public visibility settings saved.");
      await loadDirectory();
    } catch {
      setError("Network error while saving settings.");
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleDeactivateQr(productId) {
    setBusyId(productId);
    setError("");
    setFeedback("");
    try {
      const res = await fetch(`/api/v1/products/${productId}/qr`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: "Deactivated from Product QR Manager" }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        setError(json?.error?.message || "Unable to deactivate QR code.");
        return;
      }
      setFeedback("QR code deactivated. Its identifier cannot be reused.");
      setActiveItem((prev) =>
        prev?.product?.id === productId ? { ...prev, qr: json.data.qr } : prev
      );
      await loadDirectory();
    } catch {
      setError("Network error while deactivating QR code.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleBulkGenerateMissing() {
    const missing = items.filter(
      (it) =>
        selectedIds.includes(it.product.id) && (!it.qr || it.qr.status !== "ACTIVE")
    );
    if (missing.length === 0) {
      setFeedback("All selected products already have active QR codes.");
      return;
    }
    setBulkBusy(true);
    setError("");
    setFeedback("");
    let okCount = 0;
    for (const it of missing) {
      const res = await handleGenerateQr(it.product.id, { source: "MANUAL_GENERATE" });
      if (res) okCount++;
    }
    setBulkBusy(false);
    setFeedback(`Generated QR codes for ${okCount} product(s).`);
  }

  async function handlePrintItems(targetItems, action = "BULK_EXPORT") {
    const printable = targetItems.filter((it) => it.qr?.status === "ACTIVE" && it.qr?.qrRef);
    if (printable.length === 0) {
      setError("No active QR codes available to print.");
      return;
    }
    setError("");
    try {
      await openPrintableQrLabelSheet({
        items: printable,
        business,
        layout,
        origin: window.location.origin,
      });
      fetch("/api/v1/products/qr", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          format: "PDF",
          layout,
          productIds: printable.map((it) => it.product.id),
        }),
      }).catch(() => {});
    } catch (err) {
      setError(err?.message || "Unable to open printable QR label sheet.");
    }
  }

  return (
    <div className="space-y-4">
      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-semibold text-slate-500">Total Products</p>
          <p className="text-2xl font-extrabold text-slate-900 mt-1">{summary.totalProducts}</p>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4">
          <p className="text-xs font-semibold text-emerald-700">Active QR Codes</p>
          <p className="text-2xl font-extrabold text-emerald-800 mt-1">{summary.withActiveQr}</p>
        </div>
        <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-4">
          <p className="text-xs font-semibold text-amber-700">Missing / Inactive QR</p>
          <p className="text-2xl font-extrabold text-amber-800 mt-1">{summary.missingQr}</p>
        </div>
      </div>

      {/* Filters & Bulk Toolbar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by product name or SKU…"
              className="w-full rounded-xl border border-slate-200 pl-9 pr-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
            />
          </div>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white"
          >
            <option value="all">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          <select
            value={qrStatusFilter}
            onChange={(e) => setQrStatusFilter(e.target.value)}
            className="rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white"
          >
            <option value="all">All QR Status</option>
            <option value="active">Active QR</option>
            <option value="missing">Missing QR</option>
            <option value="deactivated">Deactivated</option>
          </select>
          <select
            value={layout}
            onChange={(e) => setLayout(e.target.value)}
            className="rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white"
            title="Label print layout"
          >
            <option value="small">Small Sticker</option>
            <option value="medium">Medium Label</option>
            <option value="large">Large Shelf Label</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <button
              type="button"
              onClick={toggleSelectAll}
              className="inline-flex items-center gap-1.5 font-semibold text-slate-700 hover:text-teal-700"
            >
              {allSelected ? <CheckSquare className="w-4 h-4 text-teal-600" /> : <Square className="w-4 h-4" />}
              Select All ({items.length})
            </button>
            {selectedIds.length > 0 && (
              <span className="text-teal-700 font-semibold">· {selectedIds.length} selected</span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {permissions.canManage && (
              <button
                type="button"
                disabled={selectedIds.length === 0 || bulkBusy}
                onClick={handleBulkGenerateMissing}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                <QrCode className="w-3.5 h-3.5" />
                {bulkBusy ? "Generating…" : "Generate Missing"}
              </button>
            )}
            {permissions.canPrint && (
              <button
                type="button"
                disabled={selectedIds.length === 0}
                onClick={() =>
                  handlePrintItems(
                    items.filter((it) => selectedIds.includes(it.product.id)),
                    "BULK_EXPORT"
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
              >
                <Printer className="w-3.5 h-3.5" />
                Bulk PDF / Print
              </button>
            )}
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700">
          {error}
        </div>
      )}
      {feedback && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-700">
          {feedback}
        </div>
      )}

      {/* Table */}
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        {loading ? (
          <div className="p-4">
            <TableSkeleton rows={5} cols={5} />
          </div>
        ) : items.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No products matched your filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600 uppercase">
                <tr>
                  <th className="w-10 px-3 py-3 text-left" />
                  <th className="px-3 py-3 text-left font-semibold">Product</th>
                  <th className="px-3 py-3 text-left font-semibold">SKU</th>
                  <th className="px-3 py-3 text-left font-semibold">QR Status</th>
                  <th className="px-3 py-3 text-left font-semibold">QR Reference</th>
                  <th className="px-3 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((it) => {
                  const isSelected = selectedIds.includes(it.product.id);
                  const hasActive = it.qr?.status === "ACTIVE";
                  return (
                    <tr key={it.product.id} className="hover:bg-slate-50/70">
                      <td className="px-3 py-3">
                        <button
                          type="button"
                          onClick={() => toggleSelect(it.product.id)}
                          className="text-slate-400 hover:text-teal-600"
                          aria-label={`Select ${it.product.name}`}
                        >
                          {isSelected ? (
                            <CheckSquare className="w-4 h-4 text-teal-600" />
                          ) : (
                            <Square className="w-4 h-4" />
                          )}
                        </button>
                      </td>
                      <td className="px-3 py-3">
                        <p className="font-semibold text-slate-900">{it.product.name}</p>
                        <p className="text-xs text-slate-500">
                          {it.product.category?.name || "Uncategorized"} · ₹{Number(it.product.sellingPrice || 0).toFixed(2)}
                        </p>
                      </td>
                      <td className="px-3 py-3 font-mono text-xs text-slate-600">
                        {it.product.sku}
                      </td>
                      <td className="px-3 py-3">
                        {hasActive ? (
                          <Badge tone="success">Active</Badge>
                        ) : it.qr?.status === "DEACTIVATED" ? (
                          <Badge tone="warning">Deactivated</Badge>
                        ) : (
                          <Badge tone="neutral">Missing</Badge>
                        )}
                      </td>
                      <td className="px-3 py-3 font-mono text-xs text-slate-600">
                        {it.qr?.qrRef ? (
                          <span className="truncate max-w-[160px] inline-block" title={it.qr.qrRef}>
                            {it.qr.qrRef}
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-3 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {!hasActive && permissions.canManage && (
                            <button
                              type="button"
                              disabled={busyId === it.product.id}
                              onClick={() => handleGenerateQr(it.product.id)}
                              className="inline-flex items-center gap-1 rounded-lg bg-teal-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
                            >
                              <QrCode className="w-3.5 h-3.5" />
                              Generate
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openModal(it)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            <Settings2 className="w-3.5 h-3.5" />
                            Manage
                          </button>
                          {hasActive && permissions.canPrint && (
                            <button
                              type="button"
                              onClick={() => handlePrintItems([it], "PRINT")}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                              title="Print / Reprint Label"
                            >
                              <Printer className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Single Product QR Management Modal */}
      {activeItem ? (
      <ModalDialog
        label={`QR Label & Settings — ${activeItem.product.name}`}
        onDismiss={() => setActiveItem(null)}
        className="m-auto w-[calc(100%-2rem)] max-w-4xl max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 text-slate-900 shadow-2xl backdrop:bg-slate-950/45"
      >
        <div className="mb-4 flex items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <h3 className="text-base font-bold text-slate-900 truncate">
            QR Label &amp; Settings — {activeItem.product.name}
          </h3>
          <button
            type="button"
            onClick={() => setActiveItem(null)}
            className="rounded-lg px-2.5 py-1 text-xs font-semibold text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            Close
          </button>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Left: Live Branded Label Preview & Downloads */}
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Live Label Preview
                </span>
                <select
                  value={layout}
                  onChange={(e) => setLayout(e.target.value)}
                  className="rounded-lg border border-slate-200 px-2 py-1 text-xs bg-white"
                >
                  <option value="small">Small Sticker</option>
                  <option value="medium">Medium Label</option>
                  <option value="large">Large Shelf Label</option>
                </select>
              </div>

              <div className="rounded-2xl bg-slate-100 p-4 border border-slate-200">
                <ProductQrLabelPreview
                  product={activeItem.product}
                  business={business}
                  qrDataUrl={activeQrDataUrl}
                  layout={layout}
                  settings={activeSettings}
                />
              </div>

              {activeItem.qr?.status === "ACTIVE" && (
                <div className="flex flex-wrap gap-2">
                  <a
                    href={`/api/v1/products/${activeItem.product.id}/qr/render?format=png&download=1&size=512`}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Download className="w-3.5 h-3.5" /> PNG
                  </a>
                  <a
                    href={`/api/v1/products/${activeItem.product.id}/qr/render?format=svg&download=1&size=512`}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Download className="w-3.5 h-3.5" /> SVG
                  </a>
                  <button
                    type="button"
                    onClick={() => handlePrintItems([{ ...activeItem, qr: { ...activeItem.qr, labelSettings: activeSettings } }], "PRINT")}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3 py-2 text-xs font-semibold text-white hover:bg-teal-700"
                  >
                    <Printer className="w-3.5 h-3.5" /> Print / PDF
                  </button>
                  <a
                    href={`/p/${encodeURIComponent(activeItem.qr.qrRef)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <ExternalLink className="w-3.5 h-3.5" /> Open Public Page
                  </a>
                </div>
              )}
            </div>

            {/* Right: Assignment & Visibility Settings */}
            <div className="space-y-5">
              {permissions.canManage && (
                <section className="space-y-3 rounded-2xl border border-slate-200 p-4 bg-slate-50/50">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                      Assign / Replace QR
                    </h4>
                    <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-[11px]">
                      <button
                        type="button"
                        onClick={() => setManualMode("type")}
                        className={`px-2 py-1 rounded-md font-semibold ${manualMode === "type" ? "bg-slate-900 text-white" : "text-slate-600"}`}
                      >
                        Manual
                      </button>
                      <button
                        type="button"
                        onClick={() => setManualMode("scan")}
                        className={`px-2 py-1 rounded-md font-semibold ${manualMode === "scan" ? "bg-slate-900 text-white" : "text-slate-600"}`}
                      >
                        Scan / Upload
                      </button>
                    </div>
                  </div>

                  {manualMode === "scan" && (
                    <QrScannerEngine
                      active={manualMode === "scan"}
                      compact
                      allowUpload
                      onScan={(val) => {
                        setManualInput(val);
                        setManualMode("type");
                      }}
                      onError={(msg) => setError(msg)}
                    />
                  )}

                  <div className="space-y-2">
                    <input
                      type="text"
                      value={manualInput}
                      onChange={(e) => setManualInput(e.target.value)}
                      placeholder="Leave empty to auto-generate, or enter QR identifier"
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-mono focus:border-teal-500 focus:outline-none"
                    />
                    {activeItem.qr?.status === "ACTIVE" && (
                      <label className="flex items-center gap-2 text-xs text-slate-700">
                        <input
                          type="checkbox"
                          checked={replaceExisting}
                          onChange={(e) => setReplaceExisting(e.target.checked)}
                          className="rounded border-slate-300"
                        />
                        Replace existing active QR (previous QR is retired &amp; audited)
                      </label>
                    )}
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={
                          busyId === activeItem.product.id ||
                          (activeItem.qr?.status === "ACTIVE" && !replaceExisting)
                        }
                        onClick={() =>
                          handleGenerateQr(activeItem.product.id, {
                            qrRef: manualInput.trim() || null,
                            source: manualInput.trim() ? "MANUAL_ASSIGN" : "MANUAL_GENERATE",
                            replace: replaceExisting,
                            labelSettings: activeSettings,
                          })
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        {activeItem.qr?.status === "ACTIVE"
                          ? "Replace QR"
                          : manualInput.trim()
                            ? "Assign QR"
                            : "Generate QR"}
                      </button>

                      {activeItem.qr?.status === "ACTIVE" && (
                        <button
                          type="button"
                          disabled={busyId === activeItem.product.id}
                          onClick={() => handleDeactivateQr(activeItem.product.id)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Deactivate
                        </button>
                      )}
                    </div>
                  </div>
                </section>
              )}

              {activeItem.qr?.status === "ACTIVE" && permissions.canManage && (
                <section className="space-y-3 rounded-2xl border border-slate-200 p-4">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    Label &amp; Public Visibility
                  </h4>
                  <div className="flex items-center gap-3">
                    <label className="text-xs font-medium text-slate-600">Brand Colour</label>
                    <input
                      type="color"
                      value={activeSettings.brandColor || "#0f766e"}
                      onChange={(e) =>
                        setActiveSettings((s) => ({ ...s, brandColor: e.target.value }))
                      }
                      className="h-8 w-12 rounded border border-slate-200 cursor-pointer"
                    />
                    <span className="text-xs font-mono text-slate-500">
                      {activeSettings.brandColor}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-700">
                    {[
                      ["showPriceOnLabel", "Show price on label"],
                      ["showImageOnLabel", "Show image (large label)"],
                      ["showDescriptionOnLabel", "Show short description"],
                      ["showSku", "Show SKU on public page"],
                      ["showStock", "Show availability publicly"],
                      ["showContact", "Show store contact publicly"],
                      ["showLocation", "Show store location publicly"],
                    ].map(([key, label]) => (
                      <label key={key} className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={Boolean(activeSettings[key])}
                          onChange={(e) =>
                            setActiveSettings((s) => ({ ...s, [key]: e.target.checked }))
                          }
                          className="rounded border-slate-300"
                        />
                        {label}
                      </label>
                    ))}
                  </div>
                  <button
                    type="button"
                    disabled={savingSettings}
                    onClick={handleSaveSettings}
                    className="rounded-xl bg-teal-600 px-3 py-2 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
                  >
                    {savingSettings ? "Saving…" : "Save Label & Visibility Settings"}
                  </button>
                </section>
              )}
            </div>
          </div>
      </ModalDialog>
      ) : null}
    </div>
  );
}
