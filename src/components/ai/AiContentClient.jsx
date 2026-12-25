"use client";

import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { ErrorState } from "@/components/ui/EmptyState";
import { CardSkeleton, TableSkeleton } from "@/components/ui/LoadingState";
import { useFlash } from "@/components/providers/FlashNotificationProvider";
import { CheckCircle2, Globe, RefreshCw, Sparkles, XCircle } from "lucide-react";

export function AiContentClient() {
  const flash = useFlash();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(false);

  const [form, setForm] = useState({
    contentType: "PRODUCT",
    productId: "",
    targetLanguage: "ta",
    customPrompt: "",
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/v1/ai/content", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json?.success) throw new Error(json?.error?.message || "Failed to load AI Content Studio.");
      setData(json.data);
      if (json.data.products?.[0]?.id) {
        const defaultProductId = json.data.products[0].id;
        setForm((p) => (p.productId ? p : { ...p, productId: defaultProductId }));
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function act(payload, msg) {
    setBusy(true);
    try {
      const res = await fetch("/api/v1/ai/content", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) throw new Error(json?.error?.message || "Operation failed.");
      flash.success(msg);
      await load();
    } catch (err) {
      flash.error(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (loading && !data) {
    return (
      <div className="space-y-4">
        <CardSkeleton count={2} />
        <TableSkeleton rows={4} columns={4} />
      </div>
    );
  }
  if (error && !data) return <ErrorState title="AI Content Studio Unavailable" message={error} onRetry={load} />;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-surface px-4 py-3 text-xs">
        <div className="flex items-center gap-2">
          <Badge tone={data?.aiProviderStatus?.configured ? "success" : "warning"}>
            {data?.aiProviderStatus?.configured ? `Live LLM: ${data.aiProviderStatus.provider}` : "Structured Template Mode (No LLM Key)"}
          </Badge>
          <span className="text-ink-muted">Drafts are <strong>never auto-published</strong> — review and approve before publishing.</span>
        </div>
        <button type="button" onClick={load} className="inline-flex items-center gap-1 rounded-xl border border-border px-3 py-1.5 font-semibold hover:bg-surface-subtle"><RefreshCw className="size-3.5" /> Refresh</button>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          act({ action: "GENERATE", ...form }, "Draft generated for review (not published yet).");
        }}
        className="rounded-2xl border border-border bg-surface p-5 shadow-card space-y-3 text-xs"
      >
        <div className="font-semibold text-sm text-ink flex items-center gap-2"><Sparkles className="size-4 text-brand-600" /> Generate Multi-Language Content Draft</div>
        <div className="grid gap-3 sm:grid-cols-3">
          <select value={form.contentType} onChange={(e) => setForm((p) => ({ ...p, contentType: e.target.value }))} className="rounded-xl border border-border bg-porcelain px-3 py-2">
            <option value="PRODUCT">Product Content &amp; SEO</option>
            <option value="STOREFRONT_BANNER">Storefront Banner Copy</option>
            <option value="CATEGORY_DESCRIPTION">Category Description</option>
            <option value="PROMO_COPY">Promotional Marketing Copy</option>
          </select>
          <select value={form.targetLanguage} onChange={(e) => setForm((p) => ({ ...p, targetLanguage: e.target.value }))} className="rounded-xl border border-border bg-porcelain px-3 py-2">
            {(data?.supportedLanguages || []).map((l) => (
              <option key={l.code} value={l.code}>{l.name} ({l.nativeName})</option>
            ))}
          </select>
          {form.contentType === "PRODUCT" ? (
            <select value={form.productId} onChange={(e) => setForm((p) => ({ ...p, productId: e.target.value }))} className="rounded-xl border border-border bg-porcelain px-3 py-2">
              {(data?.products || []).map((p) => <option key={p.id} value={p.id}>{p.name} ({p.sku})</option>)}
            </select>
          ) : (
            <input placeholder="Banner / promo theme..." value={form.customPrompt} onChange={(e) => setForm((p) => ({ ...p, customPrompt: e.target.value }))} className="rounded-xl border border-border bg-porcelain px-3 py-2" />
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="submit" disabled={busy} className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 font-semibold text-white">
            <Globe className="size-3.5" /> {busy ? "Generating..." : "Generate Draft"}
          </button>
          {(data?.products || []).length > 0 && (
            <button
              type="button"
              disabled={busy}
              onClick={() => act({ action: "BULK_GENERATE", targetLanguage: form.targetLanguage, productIds: data.products.slice(0, 5).map((p) => p.id) }, "Bulk drafts generated for top 5 products.")}
              className="rounded-xl border border-border px-4 py-2 font-semibold hover:bg-surface-subtle"
            >
              Bulk Generate (Top 5)
            </button>
          )}
        </div>
      </form>

      <div className="space-y-3">
        {(data?.drafts || []).length === 0 ? (
          <div className="rounded-2xl border border-border bg-surface p-8 text-center text-xs text-ink-muted">No AI content drafts generated yet.</div>
        ) : (
          (data?.drafts || []).map((d) => (
            <div key={d.id} className="rounded-2xl border border-border bg-surface p-4 shadow-card space-y-2 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <strong className="text-sm text-ink">{d.content?.title || d.productName}</strong>
                  <Badge tone="info">{d.languageName || d.targetLanguage}</Badge>
                  <Badge tone={d.status === "APPROVED" ? "success" : d.status === "REJECTED" ? "danger" : "warning"}>{d.status}</Badge>
                  <span className="text-ink-muted">v{d.version || 1} • {d.mode}</span>
                </div>
                <div className="flex gap-1.5">
                  {d.status === "DRAFT" && (
                    <>
                      <button type="button" onClick={() => act({ action: "APPROVE", draftId: d.id }, "Content approved for storefront use.")} className="inline-flex items-center gap-1 rounded-lg bg-success px-2.5 py-1 font-semibold text-white">
                        <CheckCircle2 className="size-3" /> Approve
                      </button>
                      <button type="button" onClick={() => act({ action: "REJECT", draftId: d.id }, "Draft rejected.")} className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1 text-danger">
                        <XCircle className="size-3" /> Reject
                      </button>
                    </>
                  )}
                </div>
              </div>
              <p className="text-ink-muted whitespace-pre-line">{d.content?.description}</p>
              <div className="text-[11px] text-ink-muted">
                <strong>SEO Title:</strong> {d.content?.seoTitle} • <strong>Keywords:</strong> {(d.content?.keywords || []).join(", ")}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
