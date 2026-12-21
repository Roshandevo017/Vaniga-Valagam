"use client";

import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { ErrorState } from "@/components/ui/EmptyState";
import { CardSkeleton, TableSkeleton } from "@/components/ui/LoadingState";
import { useFlash } from "@/components/providers/FlashNotificationProvider";
import { AlertTriangle, Bot, RefreshCw, Send, Sparkles, TrendingUp } from "lucide-react";

function money(v) {
  return `₹${Number(v || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

const SAMPLE_QUESTIONS = [
  "What are my top-selling products?",
  "Which products have low stock?",
  "Which branch has the highest sales?",
  "What is my monthly sales growth?",
  "Which products should I reorder?",
  "Which products are not selling?",
];

export function AiInsightsClient() {
  const flash = useFlash();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [data, setData] = useState(null);
  const [question, setQuestion] = useState("");
  const [asking, setAsking] = useState(false);
  const [chatHistory, setChatHistory] = useState([]);

  const load = useCallback(async (forceRefresh = false) => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/v1/ai/intelligence${forceRefresh ? "?refresh=1" : ""}`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json?.success) throw new Error(json?.error?.message || "Failed to load AI insights.");
      setData(json.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(false); }, [load]);

  async function askQuestion(qText) {
    const q = String(qText || question).trim();
    if (!q) return;
    setAsking(true);
    setQuestion("");
    try {
      const res = await fetch("/api/v1/ai/intelligence", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: q }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) throw new Error(json?.error?.message || "Failed to answer question.");
      setChatHistory((prev) => [{ ...json.data }, ...prev]);
    } catch (err) {
      flash.error(err.message);
    } finally {
      setAsking(false);
    }
  }

  if (loading && !data) {
    return (
      <div className="space-y-4">
        <CardSkeleton count={4} />
        <TableSkeleton rows={5} columns={4} />
      </div>
    );
  }
  if (error && !data) return <ErrorState title="AI Insights Unavailable" message={error} onRetry={() => load(true)} />;

  const si = data?.salesIntelligence || {};
  const ii = data?.inventoryIntelligence || {};
  const fc = data?.forecast || {};
  const recs = data?.purchaseRecommendations || [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-surface px-4 py-3 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={data?.aiProviderStatus?.configured ? "success" : "warning"}>
            {data?.aiProviderStatus?.configured ? `Live AI: ${data.aiProviderStatus.provider}` : "Data Engine Mode (No LLM Key)"}
          </Badge>
          <span className="text-ink-muted">
            Data freshness: <strong>{new Date(data?.dataFreshnessAt).toLocaleString("en-IN")}</strong> {data?.cached ? "(cached)" : "(live)"}
          </span>
        </div>
        <button type="button" onClick={() => load(true)} className="inline-flex items-center gap-1 rounded-xl border border-border px-3 py-1.5 font-semibold hover:bg-surface-subtle">
          <RefreshCw className="size-3.5" /> Refresh Data
        </button>
      </div>

      {/* KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi label="Sales (Last 30 Days)" value={money(si.salesLast30d)} sub={`Today: ${money(si.salesToday)} • MoM: ${si.monthlyGrowthPercent !== null ? `${si.monthlyGrowthPercent}%` : "N/A"}`} />
        <Kpi label="30-Day Sales Forecast" value={money(fc.forecast30d)} sub={`7d: ${money(fc.forecast7d)} • Confidence: ${fc.confidence}`} tone="success" />
        <Kpi label="Low-Stock / Stock-Out Risks" value={(ii.lowStockAlerts || []).length} sub={`${(ii.deadStock || []).length} dead stock item(s)`} tone="danger" />
        <Kpi label="Reorder Suggestions" value={recs.length} sub="Manual approval required" tone="warning" />
      </div>

      {/* Natural Language AI Assistant */}
      <div className="rounded-2xl border border-brand-200 bg-brand-50/40 p-5 space-y-3">
        <div className="flex items-center gap-2 font-semibold text-ink text-sm">
          <Bot className="size-4 text-brand-600" /> Ask Your Business Data
        </div>
        <div className="flex flex-wrap gap-1.5">
          {SAMPLE_QUESTIONS.map((sq) => (
            <button key={sq} type="button" onClick={() => askQuestion(sq)} className="rounded-full border border-border bg-surface px-3 py-1 text-[11px] font-medium hover:border-brand-600 hover:text-brand-700">
              {sq}
            </button>
          ))}
        </div>
        <form onSubmit={(e) => { e.preventDefault(); askQuestion(question); }} className="flex gap-2">
          <input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask about top products, low stock, branch sales, growth, reorders..."
            className="flex-1 rounded-xl border border-border bg-surface px-3 py-2 text-xs"
          />
          <button type="submit" disabled={asking} className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white disabled:opacity-60">
            <Send className="size-3.5" /> {asking ? "Thinking..." : "Ask"}
          </button>
        </form>
        {chatHistory.length > 0 && (
          <div className="space-y-2 pt-2">
            {chatHistory.map((item, idx) => (
              <div key={idx} className="rounded-xl border border-border bg-surface p-3 text-xs space-y-1">
                <div className="flex justify-between gap-2 text-ink-muted">
                  <strong className="text-ink">Q: {item.question}</strong>
                  <Badge tone={item.providerStatus === "LIVE_LLM" ? "success" : "neutral"}>{item.mode}</Badge>
                </div>
                <pre className="whitespace-pre-wrap font-sans text-ink">{item.answer}</pre>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Purchase Recommendations */}
      <div className="overflow-x-auto rounded-2xl border border-border bg-surface shadow-card">
        <div className="px-4 py-3 border-b border-border flex items-center justify-between text-xs">
          <span className="font-semibold text-ink flex items-center gap-1.5"><Sparkles className="size-3.5 text-brand-600" /> Smart Purchase Recommendations</span>
          <span className="text-ink-muted flex items-center gap-1"><AlertTriangle className="size-3.5 text-warning" /> Suggestions only — POs are never auto-created.</span>
        </div>
        <table className="w-full text-left text-xs">
          <thead className="border-b border-border bg-surface-subtle text-ink-muted">
            <tr>
              <th className="px-4 py-2.5">Product</th>
              <th className="px-4 py-2.5">Available / Reserved</th>
              <th className="px-4 py-2.5">On Open PO</th>
              <th className="px-4 py-2.5">Daily Velocity</th>
              <th className="px-4 py-2.5">Suggested Reorder Qty</th>
              <th className="px-4 py-2.5">Est. Cost</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {recs.length === 0 ? (
              <tr><td colSpan={6} className="px-4 py-6 text-center text-ink-muted">All products currently have sufficient stock coverage.</td></tr>
            ) : (
              recs.map((r) => (
                <tr key={r.productId}>
                  <td className="px-4 py-2.5 font-semibold">{r.name}</td>
                  <td className="px-4 py-2.5">{r.available} / {r.reserved}</td>
                  <td className="px-4 py-2.5">{r.qtyOnOrder}</td>
                  <td className="px-4 py-2.5">{r.avgDailyDemand}/day</td>
                  <td className="px-4 py-2.5 font-bold text-brand-700">{r.suggestedReorderQty}</td>
                  <td className="px-4 py-2.5">{money(r.estimatedCost)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Top Selling & Branch Comparison */}
      <div className="grid gap-4 md:grid-cols-2 text-xs">
        <div className="rounded-2xl border border-border bg-surface p-4 shadow-card space-y-2">
          <h3 className="font-semibold text-ink flex items-center gap-1.5"><TrendingUp className="size-4 text-success" /> Best-Selling Products</h3>
          {(si.topSelling || []).length === 0 ? <p className="text-ink-muted">No sales yet.</p> : (
            <ul className="divide-y divide-border">
              {(si.topSelling || []).map((p) => (
                <li key={p.productId} className="py-2 flex justify-between">
                  <span>{p.name} ({p.qtySold} qty)</span>
                  <strong>{money(p.revenue)}</strong>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="rounded-2xl border border-border bg-surface p-4 shadow-card space-y-2">
          <h3 className="font-semibold text-ink">Branch Sales Comparison</h3>
          {(si.branchComparison || []).length === 0 ? <p className="text-ink-muted">No branch sales yet.</p> : (
            <ul className="divide-y divide-border">
              {(si.branchComparison || []).map((b) => (
                <li key={b.branchId} className="py-2 flex justify-between">
                  <span>{b.branchName} ({b.orders} orders)</span>
                  <strong>{money(b.revenue)}</strong>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

function Kpi({ label, value, sub, tone = "neutral" }) {
  const cls = tone === "danger" ? "text-danger" : tone === "warning" ? "text-warning" : tone === "success" ? "text-success" : "text-ink";
  return (
    <div className="rounded-2xl border border-border bg-surface p-4 shadow-card">
      <div className="text-[11px] font-medium uppercase tracking-wide text-ink-muted">{label}</div>
      <div className={`mt-1 font-display text-xl font-bold ${cls}`}>{value}</div>
      {sub && <div className="mt-0.5 text-[11px] text-ink-muted">{sub}</div>}
    </div>
  );
}
