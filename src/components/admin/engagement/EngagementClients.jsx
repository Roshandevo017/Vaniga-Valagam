"use client";

import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { EmptyState, ErrorState } from "@/components/ui/EmptyState";
import { ModalDialog } from "@/components/ui/ModalDialog";
import { TableSkeleton } from "@/components/ui/LoadingState";
import { useFlash } from "@/components/providers/FlashNotificationProvider";
import { AdminKpiCard, AdminPageFrame, AdminTableShell, formatDateShort, formatDateTimeShort, formatMoney } from "@/components/admin/AdminSharedUi";
import { fetchJsonWithTimeout, isAbortError, useLatestRequest } from "@/lib/utils/asyncRequest";
import { BookOpen, Megaphone, Plus, Power, RefreshCw, Star, Users } from "lucide-react";

export function AdminCustomersClient() {
  const { beginRequest, isCurrent } = useLatestRequest();
  const [data, setData] = useState(null);
  const [search, setSearch] = useState("");
  const [businessId, setBusinessId] = useState("ALL");
  const [branchId, setBranchId] = useState("ALL");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const { requestId, signal } = beginRequest();
    setLoading(true); setError("");
    try {
      const params = new URLSearchParams({ businessId, branchId, page: String(page), pageSize: "20" });
      if (search.trim()) params.set("q", search.trim());
      const { res, json } = await fetchJsonWithTimeout(`/api/v1/admin/customers?${params}`, { signal });
      if (!isCurrent(requestId)) return;
      if (!res.ok || !json?.success) throw new Error(json?.error?.message || "Failed to load customers.");
      setData(json.data);
    } catch (err) { if (isAbortError(err) || !isCurrent(requestId)) return; setError(err.message); } finally { if (isCurrent(requestId)) setLoading(false); }
  }, [beginRequest, isCurrent, search, businessId, branchId, page]);

  useEffect(() => { load(); }, [load]);
  const branchOptions = (data?.branches || []).filter((b) => businessId === "ALL" || b.businessId === businessId);

  return (
    <AdminPageFrame>
      <div className="grid gap-2.5 rounded-card border border-border bg-surface p-4 shadow-card sm:grid-cols-4">
        <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search customer name, phone, business..." className="sm:col-span-2 rounded-control border border-border bg-porcelain px-3 py-2 text-xs" />
        <select aria-label="Business" value={businessId} onChange={(e) => { setBusinessId(e.target.value); setBranchId("ALL"); setPage(1); }} className="rounded-control border border-border bg-porcelain px-3 py-2 text-xs">
          <option value="ALL">All Businesses</option>
          {(data?.businesses || []).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select>
        <div className="flex gap-2">
          <select aria-label="Branch" value={branchId} onChange={(e) => { setBranchId(e.target.value); setPage(1); }} className="min-w-0 flex-1 rounded-control border border-border bg-porcelain px-3 py-2 text-xs">
            <option value="ALL">All Branches</option>
            {branchOptions.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
          <button aria-label="Refresh customers" type="button" onClick={load} className="rounded-control border border-border bg-surface-muted px-2.5"><RefreshCw className="size-3.5" /></button>
        </div>
      </div>

      {loading && !data ? <TableSkeleton rows={6} columns={5} /> : error ? <ErrorState title="Customers Load Failed" message={error} onRetry={load} /> : (data?.customers || []).length === 0 ? (
        <EmptyState icon={Users} title="No customers found" description="Tenant ownership is strictly preserved across all businesses." />
      ) : (
        <AdminTableShell>
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border bg-surface-muted/70 text-[11px] font-semibold uppercase text-ink-muted">
              <tr><th className="px-3 py-3">Customer</th><th className="px-3 py-3">Business / Branch</th><th className="px-3 py-3">Orders / Spent</th><th className="hidden lg:table-cell px-3 py-3">Loyalty</th><th className="px-3 py-3">Status</th></tr>
            </thead>
            <tbody className="divide-y divide-border">
              {data.customers.map((c) => (
                <tr key={c.id}>
                  <td className="px-3 py-2.5 font-semibold">{c.fullName}<div className="text-[11px] font-normal text-ink-muted">{c.phone} {c.email ? `· ${c.email}` : ""}</div></td>
                  <td className="px-3 py-2.5">{c.business?.name || "-"}<div className="text-[11px] text-ink-muted">{c.branchName}</div></td>
                  <td className="px-3 py-2.5 font-mono">{c.totalOrders || 0} / {formatMoney(c.totalSpent)}</td>
                  <td className="hidden lg:table-cell px-3 py-2.5"><Badge tone="brand">{c.loyaltyTier}</Badge> <span className="text-ink-muted">{c.loyaltyPoints || 0} pts</span></td>
                  <td className="px-3 py-2.5"><Badge tone={c.isActive ? "success" : "neutral"}>{c.isActive ? "ACTIVE" : "INACTIVE"}</Badge></td>
                </tr>
              ))}
            </tbody>
          </table>
        </AdminTableShell>
      )}
    </AdminPageFrame>
  );
}

export function AdminReviewsClient() {
  const flash = useFlash();
  const [data, setData] = useState(null);
  const [status, setStatus] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const { res, json } = await fetchJsonWithTimeout(`/api/v1/admin/reviews?status=${status}`);
      if (!res.ok || !json?.success) throw new Error(json?.error?.message);
      setData(json.data);
    } catch (err) { setError(err.message || "Failed to load reviews."); } finally { setLoading(false); }
  }, [status]);

  useEffect(() => { load(); }, [load]);

  const moderate = async (id, nextStatus) => {
    try {
      const { res, json } = await fetchJsonWithTimeout(`/api/v1/admin/reviews/${id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: nextStatus }),
      });
      if (!res.ok || !json?.success) throw new Error(json?.error?.message);
      setData(json.data);
      flash.success(`Review marked ${nextStatus}.`);
    } catch (err) { flash.error(err.message || "Moderation failed."); }
  };

  const c = data?.counts || {};
  return (
    <AdminPageFrame>
      <div className="grid gap-4 sm:grid-cols-4">
        <AdminKpiCard label="Total Reviews" value={c.total || 0} icon={Star} />
        <AdminKpiCard label="Pending Moderation" value={c.pending || 0} tone="warning" />
        <AdminKpiCard label="Approved" value={c.approved || 0} tone="success" />
        <AdminKpiCard label="Rejected" value={c.rejected || 0} tone="danger" />
      </div>
      <div className="flex flex-wrap gap-1.5 rounded-card border border-border bg-surface p-4 shadow-card">
        {["ALL", "PENDING", "APPROVED", "REJECTED"].map((st) => (
          <button key={st} type="button" onClick={() => setStatus(st)} className={`rounded-control px-3 py-1.5 text-xs font-semibold ${status === st ? "bg-primary text-on-primary" : "bg-surface-muted text-ink-muted"}`}>{st}</button>
        ))}
      </div>
      {loading && !data ? <TableSkeleton rows={4} columns={5} /> : error ? <ErrorState title="Reviews Load Failed" message={error} onRetry={load} /> : (data?.reviews || []).length === 0 ? (
        <EmptyState icon={Star} title="No reviews found" description="Customer product reviews appear here for moderation." />
      ) : (
        <AdminTableShell>
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border bg-surface-muted/70 text-[11px] font-semibold uppercase text-ink-muted">
              <tr><th className="px-3 py-3">Business / Product</th><th className="px-3 py-3">Rating</th><th className="px-3 py-3">Content</th><th className="px-3 py-3">Status</th><th className="px-3 py-3 text-right">Moderate</th></tr>
            </thead>
            <tbody className="divide-y divide-border">
              {data.reviews.map((r) => (
                <tr key={r.id}>
                  <td className="px-3 py-2.5 font-semibold">{r.business?.name}<div className="text-[11px] font-normal text-ink-muted">{r.product?.name} · {r.customer?.fullName}</div></td>
                  <td className="px-3 py-2.5 font-bold">{r.rating} / 5</td>
                  <td className="max-w-sm px-3 py-2.5 text-ink-muted">{r.content}<div className="text-[10px]">{formatDateTimeShort(r.createdAt)}</div></td>
                  <td className="px-3 py-2.5"><Badge tone={r.status === "APPROVED" ? "success" : r.status === "REJECTED" ? "danger" : "warning"}>{r.status}</Badge></td>
                  <td className="px-3 py-2.5 text-right space-x-1">
                    {r.status !== "APPROVED" ? <button type="button" onClick={() => moderate(r.id, "APPROVED")} className="rounded-control border border-success/30 px-2.5 py-1 font-semibold text-success">Approve</button> : null}
                    {r.status !== "REJECTED" ? <button type="button" onClick={() => moderate(r.id, "REJECTED")} className="rounded-control border border-danger/30 px-2.5 py-1 font-semibold text-danger">Reject</button> : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </AdminTableShell>
      )}
    </AdminPageFrame>
  );
}

export function AdminKnowledgeBaseClient() {
  const flash = useFlash();
  const [articles, setArticles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState({ title: "", category: "Getting Started", audience: "ALL", summary: "", content: "", status: "DRAFT" });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const { res, json } = await fetchJsonWithTimeout("/api/v1/admin/knowledge-base");
      if (!res.ok || !json?.success) throw new Error(json?.error?.message);
      setArticles(json.data.articles || []);
    } catch (err) { setError(err.message || "Failed to load articles."); } finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const save = async (e) => {
    e.preventDefault(); setSaving(true);
    try {
      const isEdit = Boolean(modal?.id);
      const { res, json } = await fetchJsonWithTimeout(isEdit ? `/api/v1/admin/knowledge-base/${modal.id}` : "/api/v1/admin/knowledge-base", {
        method: isEdit ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form),
      });
      if (!res.ok || !json?.success) throw new Error(json?.error?.message);
      setArticles(json.data.articles || []); setModal(null); flash.success(isEdit ? "Article updated." : "Article created.");
    } catch (err) { flash.error(err.message || "Save failed."); } finally { setSaving(false); }
  };

  return (
    <AdminPageFrame>
      <div className="flex justify-end"><button type="button" onClick={() => { setForm({ title: "", category: "Getting Started", audience: "ALL", summary: "", content: "", status: "DRAFT" }); setModal({}); }} className="inline-flex items-center gap-1 rounded-control bg-primary px-4 py-2 text-xs font-semibold text-on-primary"><Plus className="size-3.5" /> New Help Article</button></div>
      {loading && articles.length === 0 ? <TableSkeleton rows={4} columns={4} /> : error ? <ErrorState title="KB Load Failed" message={error} onRetry={load} /> : articles.length === 0 ? (
        <EmptyState icon={BookOpen} title="No knowledge base articles yet" description="Create help articles for business owners and customers." />
      ) : (
        <AdminTableShell>
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border bg-surface-muted/70 text-[11px] font-semibold uppercase text-ink-muted">
              <tr><th className="px-3 py-3">Title</th><th className="px-3 py-3">Category</th><th className="px-3 py-3">Audience</th><th className="px-3 py-3">Status</th><th className="px-3 py-3 text-right">Edit</th></tr>
            </thead>
            <tbody className="divide-y divide-border">
              {articles.map((a) => (
                <tr key={a.id}>
                  <td className="px-3 py-2.5 font-semibold">{a.title}<div className="text-[11px] font-normal text-ink-muted">{a.summary || a.slug}</div></td>
                  <td className="px-3 py-2.5">{a.category}</td>
                  <td className="px-3 py-2.5"><Badge tone="neutral">{a.audience}</Badge></td>
                  <td className="px-3 py-2.5"><Badge tone={a.status === "PUBLISHED" ? "success" : "warning"}>{a.status}</Badge></td>
                  <td className="px-3 py-2.5 text-right"><button type="button" onClick={() => { setForm({ title: a.title, category: a.category, audience: a.audience, summary: a.summary || "", content: a.content, status: a.status }); setModal({ id: a.id }); }} className="rounded-control border border-border px-2.5 py-1 font-semibold">Edit</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </AdminTableShell>
      )}
      {modal ? (
        <ModalDialog label="Knowledge Base Article" onDismiss={() => setModal(null)} className="m-auto w-full max-w-xl rounded-card border border-border bg-surface p-6 text-ink shadow-xl backdrop:bg-black/50">
          <h2 className="font-display text-base font-bold">{modal.id ? "Edit Article" : "New Article"}</h2>
          <form onSubmit={save} className="mt-3 space-y-3 text-xs">
            <input required value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} placeholder="Article title" className="w-full rounded-control border border-border bg-porcelain px-3 py-2" />
            <div className="grid grid-cols-3 gap-2">
              <input value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))} placeholder="Category" className="rounded-control border border-border bg-porcelain px-3 py-2" />
              <select value={form.audience} onChange={(e) => setForm((f) => ({ ...f, audience: e.target.value }))} className="rounded-control border border-border bg-porcelain px-3 py-2"><option value="ALL">All</option><option value="BUSINESS_OWNER">Business Owners</option><option value="CUSTOMER">Customers</option></select>
              <select value={form.status} onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))} className="rounded-control border border-border bg-porcelain px-3 py-2"><option value="DRAFT">Draft</option><option value="PUBLISHED">Published</option><option value="ARCHIVED">Archived</option></select>
            </div>
            <input value={form.summary} onChange={(e) => setForm((f) => ({ ...f, summary: e.target.value }))} placeholder="Short summary" className="w-full rounded-control border border-border bg-porcelain px-3 py-2" />
            <textarea rows={6} required value={form.content} onChange={(e) => setForm((f) => ({ ...f, content: e.target.value }))} placeholder="Article content (markdown or plain text)" className="w-full rounded-control border border-border bg-porcelain px-3 py-2" />
            <div className="flex justify-end gap-2"><button type="button" onClick={() => setModal(null)} className="rounded-control border border-border px-4 py-2 font-semibold">Cancel</button><button type="submit" disabled={saving} className="rounded-control bg-primary px-4 py-2 font-semibold text-on-primary">{saving ? "Saving..." : "Save"}</button></div>
          </form>
        </ModalDialog>
      ) : null}
    </AdminPageFrame>
  );
}

export function AdminPromotionsClient() {
  const flash = useFlash();
  const [promos, setPromos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", code: "", description: "", targetAudience: "ALL_BUSINESSES", targetPlanCode: "", discountType: "PERCENTAGE", discountValue: "10", startsAt: "", endsAt: "" });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const { res, json } = await fetchJsonWithTimeout("/api/v1/admin/promotions");
      if (!res.ok || !json?.success) throw new Error(json?.error?.message);
      setPromos(json.data.promotions || []);
    } catch (err) { setError(err.message || "Failed to load promotions."); } finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const create = async (e) => {
    e.preventDefault(); setSaving(true);
    try {
      const { res, json } = await fetchJsonWithTimeout("/api/v1/admin/promotions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...form, discountValue: Number(form.discountValue) }) });
      if (!res.ok || !json?.success) throw new Error(json?.error?.message);
      setPromos(json.data.promotions || []); setOpen(false); flash.success("Platform campaign created.");
    } catch (err) { flash.error(err.message || "Failed."); } finally { setSaving(false); }
  };

  const toggle = async (p) => {
    try {
      const { res, json } = await fetchJsonWithTimeout(`/api/v1/admin/promotions/${p.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ isActive: !p.isActive }) });
      if (!res.ok || !json?.success) throw new Error(json?.error?.message);
      setPromos(json.data.promotions || []); flash.success(`Campaign ${!p.isActive ? "activated" : "deactivated"}.`);
    } catch (err) { flash.error(err.message || "Failed."); }
  };

  return (
    <AdminPageFrame>
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-card border border-brand-200 bg-brand-50/70 px-4 py-3 text-xs">
        <span>Platform campaigns are strictly isolated from tenant business-level retail offers.</span>
        <button type="button" onClick={() => setOpen(true)} className="inline-flex items-center gap-1 rounded-control bg-primary px-3 py-1.5 font-semibold text-on-primary"><Plus className="size-3.5" /> New Campaign</button>
      </div>
      {loading && promos.length === 0 ? <TableSkeleton rows={4} columns={5} /> : error ? <ErrorState title="Promotions Load Failed" message={error} onRetry={load} /> : promos.length === 0 ? (
        <EmptyState icon={Megaphone} title="No platform campaigns" description="Create SaaS subscription promotions or onboarding campaigns." />
      ) : (
        <AdminTableShell>
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border bg-surface-muted/70 text-[11px] font-semibold uppercase text-ink-muted">
              <tr><th className="px-3 py-3">Campaign</th><th className="px-3 py-3">Discount</th><th className="px-3 py-3">Audience</th><th className="px-3 py-3">Schedule</th><th className="px-3 py-3">Status</th><th className="px-3 py-3 text-right">Action</th></tr>
            </thead>
            <tbody className="divide-y divide-border">
              {promos.map((p) => (
                <tr key={p.id}>
                  <td className="px-3 py-2.5 font-semibold">{p.name}<div className="font-mono text-[11px] text-primary">{p.code}</div></td>
                  <td className="px-3 py-2.5 font-mono">{p.discountType === "PERCENTAGE" ? `${p.discountValue}%` : formatMoney(p.discountValue)}</td>
                  <td className="px-3 py-2.5">{p.targetAudience}{p.targetPlanCode ? ` (${p.targetPlanCode})` : ""}</td>
                  <td className="px-3 py-2.5 text-ink-muted">{formatDateShort(p.startsAt)} → {formatDateShort(p.endsAt)}</td>
                  <td className="px-3 py-2.5"><Badge tone={p.isActive ? "success" : "neutral"}>{p.isActive ? "ACTIVE" : "INACTIVE"}</Badge></td>
                  <td className="px-3 py-2.5 text-right"><button type="button" onClick={() => toggle(p)} className="inline-flex items-center gap-1 rounded-control border border-border px-2.5 py-1 font-semibold"><Power className="size-3.5" />{p.isActive ? "Pause" : "Activate"}</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </AdminTableShell>
      )}
      {open ? (
        <ModalDialog label="New Platform Campaign" onDismiss={() => setOpen(false)} className="m-auto w-full max-w-md rounded-card border border-border bg-surface p-6 text-ink shadow-xl backdrop:bg-black/50">
          <h2 className="font-display text-base font-bold">New Platform Campaign</h2>
          <form onSubmit={create} className="mt-3 space-y-3 text-xs">
            <input required value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} placeholder="Campaign name" className="w-full rounded-control border border-border bg-porcelain px-3 py-2" />
            <input required value={form.code} onChange={(e) => setForm((f) => ({ ...f, code: e.target.value.toUpperCase() }))} placeholder="Promo code (e.g. LAUNCH20)" className="w-full rounded-control border border-border bg-porcelain px-3 py-2 font-mono" />
            <div className="grid grid-cols-2 gap-2">
              <select value={form.discountType} onChange={(e) => setForm((f) => ({ ...f, discountType: e.target.value }))} className="rounded-control border border-border bg-porcelain px-3 py-2"><option value="PERCENTAGE">Percentage %</option><option value="FIXED">Fixed Amount</option></select>
              <input type="number" step="0.01" min="0.01" required value={form.discountValue} onChange={(e) => setForm((f) => ({ ...f, discountValue: e.target.value }))} className="rounded-control border border-border bg-porcelain px-3 py-2" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input type="date" value={form.startsAt} onChange={(e) => setForm((f) => ({ ...f, startsAt: e.target.value }))} className="rounded-control border border-border bg-porcelain px-3 py-2" />
              <input type="date" value={form.endsAt} onChange={(e) => setForm((f) => ({ ...f, endsAt: e.target.value }))} className="rounded-control border border-border bg-porcelain px-3 py-2" />
            </div>
            <div className="flex justify-end gap-2"><button type="button" onClick={() => setOpen(false)} className="rounded-control border border-border px-4 py-2 font-semibold">Cancel</button><button type="submit" disabled={saving} className="rounded-control bg-primary px-4 py-2 font-semibold text-on-primary">{saving ? "Creating..." : "Create"}</button></div>
          </form>
        </ModalDialog>
      ) : null}
    </AdminPageFrame>
  );
}
