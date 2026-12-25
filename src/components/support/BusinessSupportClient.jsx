"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { useSyncedFlash } from "@/components/providers/FlashNotificationProvider";
import { useTranslation } from "@/components/providers/LanguageProvider";
import { InlineLoadingBar, Spinner, TableSkeleton } from "@/components/ui/LoadingState";
import { fetchJsonWithTimeout, isAbortError, useLatestRequest } from "@/lib/utils/asyncRequest";
import {
  HELP_CENTER_ARTICLES,
  HELP_CENTER_CATEGORIES,
} from "@/components/support/helpCenterData";

const CATEGORY_OPTIONS = [
  { value: "TECHNICAL_ISSUE", label: "Technical Issue" },
  { value: "BILLING", label: "Billing" },
  { value: "SUBSCRIPTION", label: "Subscription" },
  { value: "GST", label: "GST" },
  { value: "POS", label: "POS" },
  { value: "INVENTORY", label: "Inventory" },
  { value: "ACCOUNT_ACCESS", label: "Account Access" },
  { value: "FEATURE_REQUEST", label: "Feature Request" },
  { value: "OTHER", label: "Other" },
];

const PRIORITY_OPTIONS = [
  { value: "LOW", label: "Low" },
  { value: "MEDIUM", label: "Medium" },
  { value: "HIGH", label: "High" },
  { value: "CRITICAL", label: "Critical" },
];

const RELATED_MODULE_OPTIONS = [
  { value: "", label: "Select Related Module (Optional)" },
  { value: "DASHBOARD", label: "Business Dashboard" },
  { value: "POS", label: "POS & Billing" },
  { value: "GST", label: "GST & Compliance" },
  { value: "INVENTORY", label: "Inventory" },
  { value: "PRODUCTS", label: "Products" },
  { value: "PURCHASES", label: "Purchases & Suppliers" },
  { value: "CUSTOMERS", label: "Customer CRM" },
  { value: "EXPENSES", label: "Expenses" },
  { value: "REPORTS", label: "Reports & Analytics" },
  { value: "BRANCHES", label: "Branch Management" },
  { value: "EMPLOYEES", label: "Employee Management" },
  { value: "SUBSCRIPTION", label: "Subscription & Billing" },
  { value: "ACCOUNT", label: "Account & Access" },
  { value: "OTHER", label: "Other" },
];

const STATUS_TABS = [
  { value: "ALL", label: "All" },
  { value: "OPEN", label: "Open" },
  { value: "IN_PROGRESS", label: "In Progress" },
  { value: "WAITING_FOR_USER", label: "Waiting for User" },
  { value: "RESOLVED", label: "Resolved" },
  { value: "CLOSED", label: "Closed" },
];

function getStatusTone(status) {
  switch (String(status || "").toUpperCase()) {
    case "OPEN":
      return "brand";
    case "IN_PROGRESS":
      return "warning";
    case "WAITING_FOR_USER":
      return "warning";
    case "RESOLVED":
      return "success";
    case "CLOSED":
      return "neutral";
    default:
      return "neutral";
  }
}

function getPriorityTone(priority) {
  switch (String(priority || "").toUpperCase()) {
    case "CRITICAL":
    case "URGENT":
      return "danger";
    case "HIGH":
      return "warning";
    case "MEDIUM":
      return "brand";
    default:
      return "neutral";
  }
}

function formatLabel(value) {
  return String(value || "")
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function BusinessSupportClient() {
  const { currentLanguage: uiLanguage, t: ui } = useTranslation();
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState("overview"); // "overview" | "create" | "help"

  const [tickets, setTickets] = useState([]);
  const [summary, setSummary] = useState({
    total: 0,
    open: 0,
    inProgress: 0,
    waitingForUser: 0,
    resolved: 0,
    closed: 0,
  });
  const [recentTickets, setRecentTickets] = useState([]);
  const [canManage, setCanManage] = useState(false);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [priorityFilter, setPriorityFilter] = useState("ALL");
  const [page, setPage] = useState(1);
  const [pageSize] = useState(10);
  const [total, setTotal] = useState(0);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  useSyncedFlash(error, feedback);

  // Create Ticket Form State
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("TECHNICAL_ISSUE");
  const [priority, setPriority] = useState("MEDIUM");
  const [relatedModule, setRelatedModule] = useState("");
  const [attachmentUrl, setAttachmentUrl] = useState("");
  const [attachmentName, setAttachmentName] = useState("");
  const [uploadingAttachment, setUploadingAttachment] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createIdempotencyKey, setCreateIdempotencyKey] = useState(() =>
    typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `tkt-${Date.now()}`
  );

  // Help Center State
  const [helpQuery, setHelpQuery] = useState("");
  const [helpCategory, setHelpCategory] = useState("ALL");
  const [expandedArticleId, setExpandedArticleId] = useState(
    HELP_CENTER_ARTICLES[0]?.id || ""
  );
  const { beginRequest, isCurrent } = useLatestRequest();

  const loadTickets = useCallback(
    async (opts = {}) => {
      const { requestId, signal } = beginRequest();
      setLoading(true);
      setError("");
      try {
        const params = new URLSearchParams();
        const q = opts.search !== undefined ? opts.search : search;
        const st = opts.status !== undefined ? opts.status : statusFilter;
        const cat = opts.category !== undefined ? opts.category : categoryFilter;
        const pr = opts.priority !== undefined ? opts.priority : priorityFilter;
        const pg = opts.page !== undefined ? opts.page : page;

        if (q.trim()) params.set("search", q.trim());
        if (st !== "ALL") params.set("status", st);
        if (cat !== "ALL") params.set("category", cat);
        if (pr !== "ALL") params.set("priority", pr);
        params.set("page", String(pg));
        params.set("pageSize", String(pageSize));

        const { res, json } = await fetchJsonWithTimeout(
          `/api/v1/support/tickets?${params.toString()}`,
          { signal }
        );
        if (!isCurrent(requestId)) return;
        if (!res.ok || !json?.success) {
          setError(json?.error?.message || "Unable to load support tickets.");
          return;
        }
        setTickets(json.data.tickets || []);
        setTotal(json.data.total ?? 0);
        setSummary(
          json.data.summary || {
            total: 0,
            open: 0,
            inProgress: 0,
            waitingForUser: 0,
            resolved: 0,
            closed: 0,
          }
        );
        setRecentTickets(json.data.recentTickets || []);
        setCanManage(Boolean(json.data.canManage));
      } catch (err) {
        if (isAbortError(err) || !isCurrent(requestId)) return;
        setError(err.message || "Network error while loading support tickets.");
      } finally {
        if (isCurrent(requestId)) {
          setLoading(false);
        }
      }
    },
    [search, statusFilter, categoryFilter, priorityFilter, page, pageSize, beginRequest, isCurrent]
  );

  const hasMountedRef = useRef(false);
  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      loadTickets();
      return;
    }
    const timer = setTimeout(() => {
      loadTickets();
    }, 180);
    return () => clearTimeout(timer);
  }, [loadTickets]);

  async function handleAttachmentUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError("");
    setUploadingAttachment(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/v1/support/attachments", {
        method: "POST",
        body: formData,
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        setError(json?.error?.message || "Unable to upload attachment.");
        return;
      }
      setAttachmentUrl(json.data.attachmentUrl);
      setAttachmentName(json.data.fileName || file.name);
      setFeedback("Attachment uploaded.");
    } catch {
      setError("Network error while uploading attachment.");
    } finally {
      setUploadingAttachment(false);
      e.target.value = "";
    }
  }

  async function handleCreateTicket(e) {
    e.preventDefault();
    if (creating) return;
    setError("");
    setFeedback("");

    if (subject.trim().length < 3) {
      setError("Subject must be at least 3 characters.");
      return;
    }
    if (description.trim().length < 10) {
      setError("Description must be at least 10 characters.");
      return;
    }

    setCreating(true);
    try {
      const res = await fetch("/api/v1/support/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject: subject.trim(),
          description: description.trim(),
          category,
          priority,
          relatedModule: relatedModule || null,
          attachmentUrl: attachmentUrl || null,
          idempotencyKey: createIdempotencyKey,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        setError(json?.error?.message || "Unable to create support ticket.");
        return;
      }

      setFeedback(
        `Ticket ${json.data.ticketNumber} created successfully.`
      );
      setSubject("");
      setDescription("");
      setCategory("TECHNICAL_ISSUE");
      setPriority("MEDIUM");
      setRelatedModule("");
      setAttachmentUrl("");
      setAttachmentName("");
      setCreateIdempotencyKey(
        typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `tkt-${Date.now()}`
      );
      setActiveTab("overview");
      setPage(1);
      await loadTickets({ page: 1 });
    } catch {
      setError("Network error while creating support ticket.");
    } finally {
      setCreating(false);
    }
  }

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const filteredArticles = useMemo(() => {
    const q = helpQuery.trim().toLowerCase();
    return HELP_CENTER_ARTICLES.filter((art) => {
      if (helpCategory !== "ALL" && art.category !== helpCategory) return false;
      if (!q) return true;
      return (
        art.title.toLowerCase().includes(q) ||
        art.summary.toLowerCase().includes(q) ||
        art.steps.some((s) => s.toLowerCase().includes(q))
      );
    });
  }, [helpQuery, helpCategory]);

  return (
    <div className="space-y-6">
      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap gap-1.5 rounded-2xl border border-border bg-surface p-1.5 shadow-xs">
          <button aria-pressed={activeTab === "overview"}
            type="button"
            onClick={() => setActiveTab("overview")}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition-colors ${
              activeTab === "overview"
                ? "bg-brand-600 text-white"
                : "text-ink-muted hover:bg-surface-muted hover:text-ink"
            }`}
          >
            {t("businessSupport.overviewTab", "Dashboard & Tickets")}
          </button>
          {canManage ? (
            <button aria-pressed={activeTab === "create"}
              type="button"
              onClick={() => setActiveTab("create")}
              className={`rounded-xl px-4 py-2 text-xs font-bold transition-colors ${
                activeTab === "create"
                  ? "bg-brand-600 text-white"
                  : "text-ink-muted hover:bg-surface-muted hover:text-ink"
              }`}
            >
              + {t("businessSupport.createTab", "Create Ticket")}
            </button>
          ) : null}
          <button aria-pressed={activeTab === "help"}
            type="button"
            onClick={() => setActiveTab("help")}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition-colors ${
              activeTab === "help"
                ? "bg-brand-600 text-white"
                : "text-ink-muted hover:bg-surface-muted hover:text-ink"
            }`}
          >
            {t("businessSupport.helpCenterTab", "Help Center")}
          </button>
        </div>

        {canManage && activeTab !== "create" ? (
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={() => setActiveTab("create")}
          >
            + {t("businessSupport.createTab", "Create Ticket")}
          </Button>
        ) : null}
      </div>

      {activeTab === "overview" ? (
        <div className="space-y-6">
          {/* Metrics Cards */}
          <div className="vv-metrics">
            <div className="rounded-2xl border border-border bg-surface p-4 shadow-xs">
              <p className="text-xs font-semibold text-ink-subtle uppercase">
                {t("businessSupport.totalTickets", "Total Tickets")}
              </p>
              <p className="mt-2 text-2xl font-extrabold text-ink">{summary.total}</p>
            </div>
            <div className="rounded-2xl border border-border bg-surface p-4 shadow-xs">
              <p className="text-xs font-semibold text-ink-subtle uppercase">
                {t("businessSupport.openTickets", "Open")}
              </p>
              <p className="mt-2 text-2xl font-extrabold text-brand-700">{summary.open}</p>
            </div>
            <div className="rounded-2xl border border-border bg-surface p-4 shadow-xs">
              <p className="text-xs font-semibold text-ink-subtle uppercase">
                {t("businessSupport.inProgressTickets", "In Progress")}
              </p>
              <p className="mt-2 text-2xl font-extrabold text-warning-600">
                {summary.inProgress}
              </p>
            </div>
            <div className="rounded-2xl border border-border bg-surface p-4 shadow-xs">
              <p className="text-xs font-semibold text-ink-subtle uppercase">
                {t("businessSupport.waitingTickets", "Waiting for User")}
              </p>
              <p className="mt-2 text-2xl font-extrabold text-warning-700">
                {summary.waitingForUser}
              </p>
            </div>
            <div className="rounded-2xl border border-border bg-surface p-4 shadow-xs">
              <p className="text-xs font-semibold text-ink-subtle uppercase">
                {t("businessSupport.resolvedTickets", "Resolved")}
              </p>
              <p className="mt-2 text-2xl font-extrabold text-success-600">
                {summary.resolved}
              </p>
            </div>
          </div>

          {/* Recently Updated Tickets */}
          {recentTickets.length > 0 ? (
            <section className="rounded-2xl border border-border bg-surface p-5 shadow-xs">
              <h2 className="text-sm font-bold text-ink">
                {t("businessSupport.recentUpdated", "Recently Updated Tickets")}
              </h2>
              <div className="mt-3 grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                {recentTickets.slice(0, 3).map((rt) => (
                  <Link
                    key={rt.id}
                    href={`/dashboard/support/${rt.id}`}
                    className="flex flex-col justify-between rounded-xl border border-border bg-surface-muted/40 p-3.5 transition-colors hover:border-brand-300 hover:bg-surface-subtle"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-brand-700">
                        {rt.ticketNumber}
                      </span>
                      <Badge tone={getStatusTone(rt.status)}>
                        {formatLabel(rt.status)}
                      </Badge>
                    </div>
                    <p className="mt-2 line-clamp-1 text-sm font-semibold text-ink">
                      {rt.subject}
                    </p>
                    <p className="mt-1 text-[11px] text-ink-subtle">
                      {ui("tables.updatedAt")} {new Date(rt.updatedAt || rt.lastMessageAt).toLocaleString(uiLanguage.locale)}
                    </p>
                  </Link>
                ))}
              </div>
            </section>
          ) : null}

          {/* My Support Tickets Table + Filters */}
          <section className="rounded-2xl border border-border bg-surface shadow-xs">
            <div className="border-b border-border p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-base font-bold text-ink">
                  {t("businessSupport.myTickets", "My Support Tickets")} ({total})
                </h2>
                <div className="flex flex-wrap gap-1.5">
                  {STATUS_TABS.map((tab) => (
                    <button
                      key={tab.value}
                      type="button"
                      onClick={() => {
                        setStatusFilter(tab.value);
                        setPage(1);
                      }}
                      className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                        statusFilter === tab.value
                          ? "bg-brand-600 text-white"
                          : "border border-border bg-surface text-ink-muted hover:bg-surface-muted"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                <input aria-label={t(
                    "businessSupport.searchPlaceholder",
                    "Search by ticket #, subject, category..."
                  )}
                  type="search"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder={t(
                    "businessSupport.searchPlaceholder",
                    "Search by ticket #, subject, category..."
                  )}
                  className="rounded-xl border border-border bg-surface px-3.5 py-2 text-sm text-ink"
                />
                <select aria-label={ui("operations.allCategories")}
                  value={categoryFilter}
                  onChange={(e) => {
                    setCategoryFilter(e.target.value);
                    setPage(1);
                  }}
                  className="rounded-xl border border-border bg-surface px-3.5 py-2 text-sm text-ink"
                >
                  <option value="ALL">{ui("operations.allCategories")}</option>
                  {CATEGORY_OPTIONS.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
                <select aria-label={ui("operations.allPriorities")}
                  value={priorityFilter}
                  onChange={(e) => {
                    setPriorityFilter(e.target.value);
                    setPage(1);
                  }}
                  className="rounded-xl border border-border bg-surface px-3.5 py-2 text-sm text-ink"
                >
                  <option value="ALL">{ui("operations.allPriorities")}</option>
                  {PRIORITY_OPTIONS.map((p) => (
                    <option key={p.value} value={p.value}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {loading && tickets.length === 0 ? (
              <div className="p-4">
                <TableSkeleton rows={4} columns={5} />
              </div>
            ) : (
              <>
                {loading ? (
                  <div className="flex justify-end px-4 pt-3">
                    <InlineLoadingBar />
                  </div>
                ) : null}
                {tickets.length === 0 ? (
              <div className="p-10 text-center">
                <p className="text-sm font-semibold text-ink-muted">
                  {t(
                    "businessSupport.noTickets",
                    "No support tickets found matching your filters."
                  )}
                </p>
                {canManage ? (
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    className="mt-4"
                    onClick={() => setActiveTab("create")}
                  >
                    + {t("businessSupport.createTab", "Create Ticket")}
                  </Button>
                ) : null}
              </div>
            ) : (
              <div tabIndex={0} className="overflow-x-auto">
                <table className="min-w-full divide-y divide-border text-left text-sm">
                  <thead className="bg-surface-muted/50 text-xs font-semibold uppercase text-ink-muted">
                    <tr>
                      <th scope="col" className="px-5 py-3">{ui("operations.ticketID")}</th>
                      <th scope="col" className="px-5 py-3">{ui("support.subject")}</th>
                      <th scope="col" className="px-5 py-3">{ui("operations.category")}</th>
                      <th scope="col" className="px-5 py-3">{ui("operations.priority")}</th>
                      <th scope="col" className="px-5 py-3">{ui("operations.status")}</th>
                      <th scope="col" className="px-5 py-3">{ui("tables.createdAt")}</th>
                      <th scope="col" className="px-5 py-3">{ui("tables.updatedAt")}</th>
                      <th scope="col" className="px-5 py-3 text-right">{ui("operations.action")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {tickets.map((tk) => (
                      <tr key={tk.id} className="hover:bg-surface-muted/30">
                        <td className="px-5 py-3.5 font-mono text-xs font-bold text-brand-700">
                          {tk.ticketNumber}
                        </td>
                        <td className="max-w-xs px-5 py-3.5">
                          <div className="truncate font-semibold text-ink">
                            {tk.subject}
                          </div>
                          <div className="text-xs text-ink-subtle">
                            By {tk.submittedByName}
                          </div>
                        </td>
                        <td className="px-5 py-3.5 text-xs text-ink-muted">
                          {formatLabel(tk.category)}
                        </td>
                        <td className="px-5 py-3.5">
                          <Badge tone={getPriorityTone(tk.priority)}>
                            {formatLabel(tk.priority)}
                          </Badge>
                        </td>
                        <td className="px-5 py-3.5">
                          <Badge tone={getStatusTone(tk.status)}>
                            {formatLabel(tk.status)}
                          </Badge>
                        </td>
                        <td className="px-5 py-3.5 text-xs text-ink-muted">
                          {new Date(tk.createdAt).toLocaleDateString(uiLanguage.locale)}
                        </td>
                        <td className="px-5 py-3.5 text-xs text-ink-muted">
                          {new Date(tk.updatedAt || tk.lastMessageAt).toLocaleDateString(uiLanguage.locale)}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <Link
                            href={`/dashboard/support/${tk.id}`}
                            className="inline-flex items-center rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-brand-700 hover:bg-brand-50"
                          >
                            {t("businessSupport.viewDetails", "View Details")}
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
              </>
            )}

            {/* Pagination */}
            {totalPages > 1 ? (
              <div className="flex items-center justify-between border-t border-border px-5 py-3 text-xs text-ink-muted">
                <span>
                  {ui("common.pageOf", { page: page, total: totalPages })} ({total} {ui("operations.total")})
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="rounded-lg border border-border px-3 py-1 font-semibold hover:bg-surface-muted disabled:opacity-40"
                  >
                    {ui("common.previous")}
                  </button>
                  <button
                    type="button"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="rounded-lg border border-border px-3 py-1 font-semibold hover:bg-surface-muted disabled:opacity-40"
                  >
                    {ui("common.next")}
                  </button>
                </div>
              </div>
            ) : null}
          </section>
        </div>
      ) : null}

      {/* Create Ticket Tab */}
      {activeTab === "create" ? (
        <section className="rounded-2xl border border-border bg-surface p-6 shadow-xs">
          <div className="border-b border-border pb-4">
            <h2 className="text-lg font-bold text-ink">
              {t("businessSupport.createTicket", "Submit Support Ticket")}
            </h2>
            <p className="mt-1 text-xs text-ink-muted">
              Your ticket ID is generated automatically and sent directly to Vaniga Valagam platform support.
            </p>
          </div>

          <form onSubmit={handleCreateTicket} className="mt-5 space-y-4">
            <div>
              <label className="block min-w-0">
                <span className="block text-xs font-bold text-ink uppercase">
                  {ui("support.subject")} *
                </span>
                <input
                  type="text"
                  required
                  maxLength={200}
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Brief summary of the issue or request"
                  className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-ink"
                />
              </label>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="block min-w-0">
                  <span className="block text-xs font-bold text-ink uppercase">
                    {ui("operations.category")} *
                  </span>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-ink"
                  >
                    {CATEGORY_OPTIONS.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <div>
                <label className="block min-w-0">
                  <span className="block text-xs font-bold text-ink uppercase">
                    {ui("operations.priority")} *
                  </span>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-ink"
                  >
                    {PRIORITY_OPTIONS.map((p) => (
                      <option key={p.value} value={p.value}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <div>
                <label className="block min-w-0">
                  <span className="block text-xs font-bold text-ink uppercase">
                    Related Module
                  </span>
                  <select
                    value={relatedModule}
                    onChange={(e) => setRelatedModule(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-ink"
                  >
                    {RELATED_MODULE_OPTIONS.map((m) => (
                      <option key={m.value || "none"} value={m.value}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </div>

            <div>
              <label className="block min-w-0">
                <span className="block text-xs font-bold text-ink uppercase">
                  {ui("operations.description")} *
                </span>
                <textarea
                  rows={5}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Include steps to reproduce, invoice/branch details, or error messages..."
                  className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-ink"
                />
              </label>
            </div>

            <div>
              <label className="block text-xs font-bold text-ink uppercase">
                Screenshot / File Attachment (PNG, JPG, WEBP, GIF, PDF, TXT &middot; Max 2 MB)
              </label>
              <div className="mt-1.5 flex flex-wrap items-center gap-3">
                <input
                  type="file"
                  accept=".png,.jpg,.jpeg,.webp,.gif,.pdf,.txt"
                  disabled={uploadingAttachment}
                  onChange={handleAttachmentUpload}
                  className="text-xs text-ink-muted file:mr-3 file:rounded-lg file:border file:border-border file:bg-surface-muted file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-ink"
                />
                {uploadingAttachment ? (
                  <span className="inline-flex items-center gap-1.5 text-xs text-ink-muted">
                    <Spinner size="xs" />
                    {t("common.uploading", "Uploading...")}
                  </span>
                ) : attachmentUrl ? (
                  <div className="flex items-center gap-2 rounded-lg border border-border bg-surface-muted px-3 py-1 text-xs">
                    <a
                      href={attachmentUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="font-semibold text-brand-700 hover:underline"
                    >
                      {attachmentName || "Uploaded Attachment"}
                    </a>
                    <button
                      type="button"
                      onClick={async () => {
                        const targetUrl = attachmentUrl;
                        setAttachmentUrl("");
                        setAttachmentName("");
                        if (targetUrl) {
                          await fetch(targetUrl, { method: "DELETE" }).catch(() => null);
                        }
                      }}
                      className="text-danger-600 hover:underline"
                    >
                      {ui("operations.remove")}
                    </button>
                  </div>
                ) : null}
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 border-t border-border pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={async () => {
                  const targetUrl = attachmentUrl;
                  setAttachmentUrl("");
                  setAttachmentName("");
                  setActiveTab("overview");
                  if (targetUrl) {
                    await fetch(targetUrl, { method: "DELETE" }).catch(() => null);
                  }
                }}
              >
                {ui("common.cancel")}
              </Button>
              <Button
                type="submit"
                variant="primary"
                loading={creating}
                loadingText={t("common.submitting", "Submitting...")}
                disabled={uploadingAttachment}
              >
                {t("businessSupport.createTicket", "Submit Support Ticket")}
              </Button>
            </div>
          </form>
        </section>
      ) : null}

      {/* Help Center Tab */}
      {activeTab === "help" ? (
        <section className="space-y-4">
          <div className="rounded-2xl border border-border bg-surface p-5 shadow-xs">
            <h2 className="text-base font-bold text-ink">
              Vaniga Valagam Help Center &amp; Documentation
            </h2>
            <p className="mt-1 text-xs text-ink-muted">
              Browse getting-started guides, module documentation, FAQs, and troubleshooting articles.
            </p>
            <div className="mt-4 flex flex-col gap-3 sm:flex-row">
              <input aria-label={t(
                  "businessSupport.helpSearchPlaceholder",
                  "Search FAQs, guides, GST, POS, Inventory..."
                )}
                type="search"
                value={helpQuery}
                onChange={(e) => setHelpQuery(e.target.value)}
                placeholder={t(
                  "businessSupport.helpSearchPlaceholder",
                  "Search FAQs, guides, GST, POS, Inventory..."
                )}
                className="flex-1 rounded-xl border border-border bg-surface px-3.5 py-2 text-sm text-ink"
              />
              <select
                value={helpCategory}
                onChange={(e) => setHelpCategory(e.target.value)}
                className="rounded-xl border border-border bg-surface px-3.5 py-2 text-sm text-ink"
              >
                {HELP_CENTER_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat === "ALL" ? "All Topics" : formatLabel(cat)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {filteredArticles.length === 0 ? (
            <div className="rounded-2xl border border-border bg-surface p-8 text-center text-sm text-ink-muted">
              No help articles matched your search. Try another keyword or submit a support ticket.
            </div>
          ) : (
            <div className="space-y-3">
              {filteredArticles.map((art) => {
                const isOpen = expandedArticleId === art.id;
                return (
                  <div
                    key={art.id}
                    className="rounded-2xl border border-border bg-surface p-5 shadow-xs"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedArticleId(isOpen ? "" : art.id)
                      }
                      className="flex w-full items-start justify-between gap-4 text-left"
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge tone="brand">{formatLabel(art.type)}</Badge>
                          <Badge tone="neutral">{formatLabel(art.category)}</Badge>
                        </div>
                        <h3 className="mt-2 text-sm font-bold text-ink">
                          {art.title}
                        </h3>
                        <p className="mt-1 text-xs text-ink-muted">
                          {art.summary}
                        </p>
                      </div>
                      <span className="text-xs font-bold text-brand-700">
                        {isOpen ? "Hide" : ui("operations.read")}
                      </span>
                    </button>

                    {isOpen ? (
                      <ol className="mt-4 list-decimal space-y-2 border-t border-border pt-4 pl-5 text-xs text-ink-muted">
                        {art.steps.map((step, i) => (
                          <li key={i}>{step}</li>
                        ))}
                      </ol>
                    ) : null}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      ) : null}
    </div>
  );
}
