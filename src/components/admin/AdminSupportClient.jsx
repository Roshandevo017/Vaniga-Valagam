"use client";

import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { useTranslation } from "@/components/providers/LanguageProvider";
import { useFlash, useSyncedFlash } from "@/components/providers/FlashNotificationProvider";
import { Skeleton } from "@/components/ui/LoadingState";
import { ScrollableBody, useBodyScrollLock } from "@/components/ui/OverlayShell";
import { fetchJsonWithTimeout, isAbortError, useLatestRequest } from "@/lib/utils/asyncRequest";

const TICKET_STATUS_TONE = {
  OPEN: "danger",
  IN_PROGRESS: "brand",
  WAITING_FOR_USER: "warning",
  RESOLVED: "success",
  CLOSED: "neutral",
};

const PRIORITY_TONE = {
  CRITICAL: "danger",
  URGENT: "danger",
  HIGH: "warning",
  MEDIUM: "brand",
  LOW: "neutral",
};

const ANN_STATUS_TONE = {
  PUBLISHED: "success",
  SCHEDULED: "brand",
  DRAFT: "neutral",
  EXPIRED: "warning",
  INACTIVE: "danger",
};

const ANN_BANNER_STYLE = {
  INFO: "border-sky-200 bg-sky-50 text-sky-900",
  SUCCESS: "border-emerald-200 bg-emerald-50 text-emerald-900",
  WARNING: "border-amber-300 bg-amber-50 text-amber-900",
  CRITICAL: "border-red-300 bg-red-50 text-red-900",
};

function fmtDate(val) {
  if (!val) return "-";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function toLocalInputValue(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function AdminSupportClient() {
  const { t, translateStatus } = useTranslation();
  const flash = useFlash();
  const [activeTab, setActiveTab] = useState("TICKETS");

  // --- Support Tickets State ---
  const [ticketsData, setTicketsData] = useState(null);
  const [ticketsLoading, setTicketsLoading] = useState(true);
  const [ticketsError, setTicketsError] = useState("");
  const [tSearch, setTSearch] = useState("");
  const [tStatus, setTStatus] = useState("ALL");
  const [tCategory, setTCategory] = useState("ALL");
  const [tPriority, setTPriority] = useState("ALL");
  const [tFromDate, setTFromDate] = useState("");
  const [tToDate, setTToDate] = useState("");
  const [tSort, setTSort] = useState("updated_desc");
  const [tPage, setTPage] = useState(1);

  const [selectedTicketDetail, setSelectedTicketDetail] = useState(null);
  const [drawerLoading, setDrawerLoading] = useState(false);
  const [replyText, setReplyText] = useState("");
  const [isInternalNote, setIsInternalNote] = useState(false);
  const [replySubmitting, setReplySubmitting] = useState(false);
  const [drawerMsg, setDrawerMsg] = useState("");

  // --- Announcements State ---
  const [annData, setAnnData] = useState(null);
  const [annLoading, setAnnLoading] = useState(true);
  const [annError, setAnnError] = useState("");
  const [aSearch, setASearch] = useState("");
  const [aStatus, setAStatus] = useState("ALL");
  const [aType, setAType] = useState("ALL");
  const [aPage, setAPage] = useState(1);

  const [annModalOpen, setAnnModalOpen] = useState(false);
  const [editingAnnId, setEditingAnnId] = useState(null);
  const [annForm, setAnnForm] = useState({
    title: "",
    message: "",
    announcementType: "INFO",
    targetAudience: "ALL",
    targetBusinessIds: [],
    targetPlanCode: "",
    isDismissible: true,
    startsAt: "",
    endsAt: "",
  });
  const [annSaving, setAnnSaving] = useState(false);
  const [annFormError, setAnnFormError] = useState("");
  const [confirmDeleteAnn, setConfirmDeleteAnn] = useState(null);
  useSyncedFlash(ticketsError || annError || annFormError, "");
  useBodyScrollLock(Boolean(selectedTicketDetail || annModalOpen || confirmDeleteAnn));
  const { beginRequest: beginTicketsReq, isCurrent: isCurrentTicketsReq } = useLatestRequest();
  const { beginRequest: beginAnnReq, isCurrent: isCurrentAnnReq } = useLatestRequest();

  const loadTickets = useCallback(async () => {
    const { requestId, signal } = beginTicketsReq();
    setTicketsLoading(true);
    setTicketsError("");
    try {
      const params = new URLSearchParams();
      if (tSearch.trim()) params.set("q", tSearch.trim());
      if (tStatus !== "ALL") params.set("status", tStatus);
      if (tCategory !== "ALL") params.set("category", tCategory);
      if (tPriority !== "ALL") params.set("priority", tPriority);
      if (tFromDate) params.set("fromDate", tFromDate);
      if (tToDate) params.set("toDate", tToDate);
      params.set("sort", tSort);
      params.set("page", String(tPage));
      params.set("pageSize", "12");

      const { res, json } = await fetchJsonWithTimeout(
        `/api/v1/admin/support/tickets?${params.toString()}`,
        { signal }
      );
      if (!isCurrentTicketsReq(requestId)) return;
      if (!res.ok || !json?.success) {
        setTicketsError(json?.error?.message || "Failed to load support tickets.");
      } else {
        setTicketsData(json.data);
      }
    } catch (err) {
      if (isAbortError(err) || !isCurrentTicketsReq(requestId)) return;
      setTicketsError(err.message || "Network error loading support tickets.");
    } finally {
      if (isCurrentTicketsReq(requestId)) {
        setTicketsLoading(false);
      }
    }
  }, [tSearch, tStatus, tCategory, tPriority, tFromDate, tToDate, tSort, tPage, beginTicketsReq, isCurrentTicketsReq]);

  const loadAnnouncements = useCallback(async () => {
    const { requestId, signal } = beginAnnReq();
    setAnnLoading(true);
    setAnnError("");
    try {
      const params = new URLSearchParams();
      if (aSearch.trim()) params.set("q", aSearch.trim());
      if (aStatus !== "ALL") params.set("status", aStatus);
      if (aType !== "ALL") params.set("type", aType);
      params.set("page", String(aPage));
      params.set("pageSize", "12");

      const { res, json } = await fetchJsonWithTimeout(
        `/api/v1/admin/announcements?${params.toString()}`,
        { signal }
      );
      if (!isCurrentAnnReq(requestId)) return;
      if (!res.ok || !json?.success) {
        setAnnError(json?.error?.message || "Failed to load announcements.");
      } else {
        setAnnData(json.data);
      }
    } catch (err) {
      if (isAbortError(err) || !isCurrentAnnReq(requestId)) return;
      setAnnError(err.message || "Network error loading announcements.");
    } finally {
      if (isCurrentAnnReq(requestId)) {
        setAnnLoading(false);
      }
    }
  }, [aSearch, aStatus, aType, aPage, beginAnnReq, isCurrentAnnReq]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const tid = new URLSearchParams(window.location.search).get("ticketId");
    if (
      tid &&
      /^(?:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|[0-9a-f]{32})$/i.test(tid)
    ) {
      openTicketDrawer(tid);
    }
  }, []);

  useEffect(() => {
    if (activeTab === "TICKETS") loadTickets();
    else loadAnnouncements();
  }, [activeTab, loadTickets, loadAnnouncements]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") {
        setSelectedTicketDetail(null);
        setAnnModalOpen(false);
        setConfirmDeleteAnn(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  async function openTicketDrawer(ticketId) {
    setDrawerLoading(true);
    setDrawerMsg("");
    try {
      const res = await fetch(`/api/v1/admin/support/tickets/${ticketId}`, { cache: "no-store" });
      const json = await res.json();
      if (res.ok && json.success) {
        setSelectedTicketDetail(json.data);
        setReplyText("");
        setIsInternalNote(false);
      } else {
        setTicketsError(json?.error?.message || "Unable to load ticket detail.");
      }
    } catch {
      setTicketsError("Network error loading ticket detail.");
    } finally {
      setDrawerLoading(false);
    }
  }

  async function handleTicketMetaChange(field, value) {
    if (!selectedTicketDetail?.ticket) return;
    setDrawerMsg("");
    try {
      const res = await fetch(`/api/v1/admin/support/tickets/${selectedTicketDetail.ticket.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          [field]: value,
          expectedUpdatedAt: selectedTicketDetail.ticket.updatedAt,
        }),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        setSelectedTicketDetail(json.data);
        const msg = `Updated ${field} to ${value}.`;
        setDrawerMsg(msg);
        flash.success(msg, { title: "Ticket Updated" });
        loadTickets();
      } else {
        const err = json?.error?.message || "Failed to update ticket.";
        setDrawerMsg(err);
        flash.error(err, { title: "Update Failed" });
        if (res.status === 409) {
          openTicketDrawer(selectedTicketDetail.ticket.id);
          loadTickets();
        }
      }
    } catch {
      const err = "Network error updating ticket.";
      setDrawerMsg(err);
      flash.error(err, { title: "Network Error" });
    }
  }

  async function handleSendReply(e) {
    e.preventDefault();
    if (!selectedTicketDetail?.ticket || !replyText.trim() || replySubmitting) return;
    setReplySubmitting(true);
    setDrawerMsg("");
    try {
      const res = await fetch(`/api/v1/admin/support/tickets/${selectedTicketDetail.ticket.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: replyText.trim(),
          isInternalNote,
          idempotencyKey: `admin-${selectedTicketDetail.ticket.id}-${replyText.trim().length}-${isInternalNote ? "1" : "0"}`,
        }),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        setSelectedTicketDetail(json.data);
        setReplyText("");
        setIsInternalNote(false);
        const msg = isInternalNote ? "Private internal note saved." : "Reply sent and user notified.";
        setDrawerMsg(msg);
        flash.success(msg, { title: isInternalNote ? "Internal Note Saved" : "Reply Sent" });
        loadTickets();
      } else {
        const err = json?.error?.message || "Failed to send reply.";
        setDrawerMsg(err);
        flash.error(err, { title: "Reply Failed" });
      }
    } catch {
      const err = "Network error sending reply.";
      setDrawerMsg(err);
      flash.error(err, { title: "Network Error" });
    } finally {
      setReplySubmitting(false);
    }
  }

  function openCreateAnnModal() {
    setEditingAnnId(null);
    setAnnFormError("");
    setAnnForm({
      title: "",
      message: "",
      announcementType: "INFO",
      targetAudience: "ALL",
      targetBusinessIds: [],
      targetPlanCode: annData?.plans?.[0]?.code || "",
      isDismissible: true,
      startsAt: "",
      endsAt: "",
    });
    setAnnModalOpen(true);
  }

  function openEditAnnModal(ann) {
    setEditingAnnId(ann.id);
    setAnnFormError("");
    setAnnForm({
      title: ann.title || "",
      message: ann.message || "",
      announcementType: ann.announcementType || "INFO",
      targetAudience: ann.targetAudience || "ALL",
      targetBusinessIds: ann.targetBusinessIds || [],
      targetPlanCode: ann.targetPlanCode || annData?.plans?.[0]?.code || "",
      isDismissible: ann.isDismissible !== false,
      startsAt: toLocalInputValue(ann.startsAt),
      endsAt: toLocalInputValue(ann.endsAt),
    });
    setAnnModalOpen(true);
  }

  async function handleSaveAnnouncement(mode) {
    if (annSaving) return;
    setAnnSaving(true);
    setAnnFormError("");
    try {
      const payload = {
        ...annForm,
        startsAt: annForm.startsAt ? new Date(annForm.startsAt).toISOString() : null,
        endsAt: annForm.endsAt ? new Date(annForm.endsAt).toISOString() : null,
        mode,
      };
      const url = editingAnnId ? `/api/v1/admin/announcements/${editingAnnId}` : "/api/v1/admin/announcements";
      const method = editingAnnId ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        const err = json?.error?.message || "Failed to save announcement.";
        setAnnFormError(err);
        flash.error(err, { title: "Announcement Error" });
      } else {
        setAnnModalOpen(false);
        flash.success(
          mode === "PUBLISH_NOW"
            ? "Announcement published to targeted business dashboards."
            : mode === "SCHEDULE"
            ? "Announcement scheduled."
            : "Announcement draft saved.",
          { title: "Announcement Saved" }
        );
        loadAnnouncements();
      }
    } catch {
      setAnnFormError("Network error saving announcement.");
    } finally {
      setAnnSaving(false);
    }
  }

  async function handleAnnouncementAction(annId, action) {
    try {
      const res = await fetch(`/api/v1/admin/announcements/${annId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      if (res.ok) loadAnnouncements();
    } catch {
      setAnnError("Unable to update announcement status.");
    }
  }

  async function handleDeleteAnnouncement() {
    if (!confirmDeleteAnn) return;
    try {
      const res = await fetch(`/api/v1/admin/announcements/${confirmDeleteAnn.id}`, { method: "DELETE" });
      if (res.ok) {
        setConfirmDeleteAnn(null);
        loadAnnouncements();
      }
    } catch {
      setAnnError("Unable to delete announcement.");
    }
  }

  const tickets = ticketsData?.tickets || [];
  const tTotal = ticketsData?.total || 0;
  const tTotalPages = Math.max(1, Math.ceil(tTotal / (ticketsData?.pageSize || 12)));

  const announcements = annData?.announcements || [];
  const aTotal = annData?.total || 0;
  const aTotalPages = Math.max(1, Math.ceil(aTotal / (annData?.pageSize || 12)));

  return (
    <div className="space-y-6">
      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-border pb-3">
        <button
          type="button"
          onClick={() => setActiveTab("TICKETS")}
          className={`rounded-xl px-4 py-2 text-sm font-bold transition ${
            activeTab === "TICKETS"
              ? "bg-brand-600 text-white shadow-xs"
              : "bg-surface text-ink-muted hover:bg-surface-muted"
          }`}
        >
          {t("support.ticketsTab", "Support Tickets")}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("ANNOUNCEMENTS")}
          className={`rounded-xl px-4 py-2 text-sm font-bold transition ${
            activeTab === "ANNOUNCEMENTS"
              ? "bg-brand-600 text-white shadow-xs"
              : "bg-surface text-ink-muted hover:bg-surface-muted"
          }`}
        >
          {t("support.announcementsTab", "Announcements")}
        </button>
      </div>

      {/* TAB 1: SUPPORT TICKETS */}
      {activeTab === "TICKETS" ? (
        <div className="space-y-4">
          <Card className="p-4">
            <div className="flex flex-wrap items-end gap-3">
              <div className="min-w-[200px] flex-1">
                <label className="mb-1 block text-xs font-semibold text-ink-muted">Search</label>
                <input
                  type="text"
                  value={tSearch}
                  onChange={(e) => {
                    setTSearch(e.target.value);
                    setTPage(1);
                  }}
                  placeholder="Ticket ID, business, subject, user..."
                  className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-ink"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-ink-muted">Status</label>
                <select
                  value={tStatus}
                  onChange={(e) => {
                    setTStatus(e.target.value);
                    setTPage(1);
                  }}
                  className="rounded-xl border border-border bg-surface px-3 py-2 text-sm text-ink"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="OPEN">Open</option>
                  <option value="IN_PROGRESS">In Progress</option>
                  <option value="WAITING_FOR_USER">Waiting for User</option>
                  <option value="RESOLVED">Resolved</option>
                  <option value="CLOSED">Closed</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-ink-muted">Priority</label>
                <select
                  value={tPriority}
                  onChange={(e) => {
                    setTPriority(e.target.value);
                    setTPage(1);
                  }}
                  className="rounded-xl border border-border bg-surface px-3 py-2 text-sm text-ink"
                >
                  <option value="ALL">All Priorities</option>
                  <option value="CRITICAL">Critical</option>
                  <option value="URGENT">Urgent</option>
                  <option value="HIGH">High</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="LOW">Low</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-ink-muted">Category</label>
                <select
                  value={tCategory}
                  onChange={(e) => {
                    setTCategory(e.target.value);
                    setTPage(1);
                  }}
                  className="rounded-xl border border-border bg-surface px-3 py-2 text-sm text-ink"
                >
                  <option value="ALL">All Categories</option>
                  {(ticketsData?.categories || []).map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-ink-muted">From</label>
                <input
                  type="date"
                  value={tFromDate}
                  onChange={(e) => {
                    setTFromDate(e.target.value);
                    setTPage(1);
                  }}
                  className="rounded-xl border border-border bg-surface px-3 py-2 text-sm text-ink"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-ink-muted">To</label>
                <input
                  type="date"
                  value={tToDate}
                  onChange={(e) => {
                    setTToDate(e.target.value);
                    setTPage(1);
                  }}
                  className="rounded-xl border border-border bg-surface px-3 py-2 text-sm text-ink"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-ink-muted">Sort</label>
                <select
                  value={tSort}
                  onChange={(e) => setTSort(e.target.value)}
                  className="rounded-xl border border-border bg-surface px-3 py-2 text-sm text-ink"
                >
                  <option value="updated_desc">Last Updated</option>
                  <option value="created_desc">Newest Created</option>
                  <option value="created_asc">Oldest Created</option>
                  <option value="priority_desc">Highest Priority</option>
                </select>
              </div>
            </div>
          </Card>

          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-border text-left text-xs">
                <thead className="bg-surface-muted/70 text-[11px] font-bold uppercase tracking-wider text-ink-subtle">
                  <tr>
                    <th className="px-4 py-3">Ticket ID</th>
                    <th className="px-4 py-3">Business & User</th>
                    <th className="px-4 py-3">Subject & Category</th>
                    <th className="px-4 py-3">Priority</th>
                    <th className="px-4 py-3">Created</th>
                    <th className="px-4 py-3">Last Updated</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border bg-surface">
                  {ticketsLoading && tickets.length === 0 ? (
                    Array.from({ length: 5 }).map((_, idx) => (
                      <tr key={idx}>
                        <td colSpan={8} className="px-4 py-3">
                          <Skeleton className="h-5 w-full" />
                        </td>
                      </tr>
                    ))
                  ) : tickets.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-10 text-center text-sm text-ink-muted">
                        No support tickets found.
                      </td>
                    </tr>
                  ) : (
                    tickets.map((t) => (
                      <tr key={t.id} className="hover:bg-surface-muted/40">
                        <td className="px-4 py-3 font-mono font-semibold text-ink">{t.ticketNumber}</td>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-ink">{t.businessName}</div>
                          <div className="text-[11px] text-ink-muted">{t.submittedByName}</div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-ink">{t.subject}</div>
                          <div className="text-[11px] text-ink-muted">{t.category}</div>
                        </td>
                        <td className="px-4 py-3">
                          <Badge tone={PRIORITY_TONE[t.priority] || "neutral"}>{translateStatus(t.priority)}</Badge>
                        </td>
                        <td className="px-4 py-3 text-ink-muted">{fmtDate(t.createdAt)}</td>
                        <td className="px-4 py-3 text-ink-muted">{fmtDate(t.lastMessageAt)}</td>
                        <td className="px-4 py-3">
                          <Badge tone={TICKET_STATUS_TONE[t.status] || "neutral"}>
                            {translateStatus(t.status)}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={drawerLoading}
                            onClick={() => openTicketDrawer(t.id)}
                          >
                            View & Reply
                          </Button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between border-t border-border px-4 py-3 text-xs text-ink-muted">
              <span>
                Showing {tickets.length} of {tTotal} tickets (Page {tPage} of {tTotalPages})
              </span>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={tPage <= 1}
                  onClick={() => setTPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={tPage >= tTotalPages}
                  onClick={() => setTPage((p) => Math.min(tTotalPages, p + 1))}
                >
                  Next
                </Button>
              </div>
            </div>
          </Card>
        </div>
      ) : (
        /* TAB 2: ANNOUNCEMENTS */
        <div className="space-y-4">
          <Card className="p-4">
            <div className="flex flex-wrap items-end gap-3">
              <div className="min-w-[200px] flex-1">
                <label className="mb-1 block text-xs font-semibold text-ink-muted">Search</label>
                <input
                  type="text"
                  value={aSearch}
                  onChange={(e) => {
                    setASearch(e.target.value);
                    setAPage(1);
                  }}
                  placeholder="Title, message, creator..."
                  className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-ink"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-ink-muted">Status</label>
                <select
                  value={aStatus}
                  onChange={(e) => {
                    setAStatus(e.target.value);
                    setAPage(1);
                  }}
                  className="rounded-xl border border-border bg-surface px-3 py-2 text-sm text-ink"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="PUBLISHED">Published</option>
                  <option value="SCHEDULED">Scheduled</option>
                  <option value="DRAFT">Draft</option>
                  <option value="EXPIRED">Expired</option>
                  <option value="INACTIVE">Inactive</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-ink-muted">Type</label>
                <select
                  value={aType}
                  onChange={(e) => {
                    setAType(e.target.value);
                    setAPage(1);
                  }}
                  className="rounded-xl border border-border bg-surface px-3 py-2 text-sm text-ink"
                >
                  <option value="ALL">All Types</option>
                  <option value="INFO">Info</option>
                  <option value="SUCCESS">Success</option>
                  <option value="WARNING">Warning</option>
                  <option value="CRITICAL">Critical</option>
                </select>
              </div>

              <Button type="button" variant="primary" size="sm" onClick={openCreateAnnModal}>
                + New Announcement
              </Button>
            </div>
          </Card>

          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-border text-left text-xs">
                <thead className="bg-surface-muted/70 text-[11px] font-bold uppercase tracking-wider text-ink-subtle">
                  <tr>
                    <th className="px-4 py-3">Announcement</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3">Target Audience</th>
                    <th className="px-4 py-3">Window</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Created By</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border bg-surface">
                  {annLoading && announcements.length === 0 ? (
                    Array.from({ length: 4 }).map((_, idx) => (
                      <tr key={idx}>
                        <td colSpan={7} className="px-4 py-3">
                          <Skeleton className="h-5 w-full" />
                        </td>
                      </tr>
                    ))
                  ) : announcements.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-10 text-center text-sm text-ink-muted">
                        No announcements found.
                      </td>
                    </tr>
                  ) : (
                    announcements.map((a) => (
                      <tr key={a.id} className="hover:bg-surface-muted/40">
                        <td className="max-w-xs px-4 py-3">
                          <div className="font-semibold text-ink">{a.title}</div>
                          <div className="mt-0.5 line-clamp-2 text-[11px] text-ink-muted">{a.message}</div>
                        </td>
                        <td className="px-4 py-3">
                          <Badge tone={a.announcementType === "CRITICAL" ? "danger" : a.announcementType === "WARNING" ? "warning" : a.announcementType === "SUCCESS" ? "success" : "brand"}>
                            {a.announcementType}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-ink-muted">
                          {a.targetAudience === "ALL"
                            ? "All Businesses"
                            : a.targetAudience === "PLAN"
                            ? `Plan: ${a.targetPlanCode}`
                            : `${a.targetBusinessIds?.length || 0} Selected Businesses`}
                        </td>
                        <td className="px-4 py-3 text-[11px] text-ink-muted">
                          <div>Start: {fmtDate(a.startsAt)}</div>
                          <div>End: {fmtDate(a.endsAt)}</div>
                        </td>
                        <td className="px-4 py-3">
                          <Badge tone={ANN_STATUS_TONE[a.effectiveStatus] || "neutral"}>
                            {a.effectiveStatus}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-ink-muted">{a.createdByName}</td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex flex-wrap justify-end gap-1.5">
                            <Button type="button" variant="outline" size="sm" onClick={() => openEditAnnModal(a)}>
                              Edit
                            </Button>
                            {a.effectiveStatus === "PUBLISHED" || a.effectiveStatus === "SCHEDULED" ? (
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => handleAnnouncementAction(a.id, "DEACTIVATE")}
                              >
                                Deactivate
                              </Button>
                            ) : (
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => handleAnnouncementAction(a.id, "PUBLISH_NOW")}
                              >
                                Publish
                              </Button>
                            )}
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => setConfirmDeleteAnn(a)}
                            >
                              Delete
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between border-t border-border px-4 py-3 text-xs text-ink-muted">
              <span>
                Showing {announcements.length} of {aTotal} announcements (Page {aPage} of {aTotalPages})
              </span>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={aPage <= 1}
                  onClick={() => setAPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={aPage >= aTotalPages}
                  onClick={() => setAPage((p) => Math.min(aTotalPages, p + 1))}
                >
                  Next
                </Button>
              </div>
            </div>
          </Card>
        </div>
      )}

      {/* SLIDE-OVER TICKET DETAIL & REPLY DRAWER */}
      {selectedTicketDetail ? (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-xs"
          onClick={() => setSelectedTicketDetail(null)}
        >
          <div
            className="flex h-full w-full max-w-2xl flex-col bg-surface shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-border p-5">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-brand-700">
                    {selectedTicketDetail.ticket.ticketNumber}
                  </span>
                  <Badge tone={TICKET_STATUS_TONE[selectedTicketDetail.ticket.status] || "neutral"}>
                    {selectedTicketDetail.ticket.status.replace(/_/g, " ")}
                  </Badge>
                  <Badge tone={PRIORITY_TONE[selectedTicketDetail.ticket.priority] || "neutral"}>
                    {selectedTicketDetail.ticket.priority}
                  </Badge>
                </div>
                <h3 className="mt-1.5 text-lg font-extrabold text-ink">
                  {selectedTicketDetail.ticket.subject}
                </h3>
                <p className="mt-0.5 text-xs text-ink-muted">
                  {selectedTicketDetail.ticket.business?.name} •{" "}
                  {selectedTicketDetail.ticket.createdBy?.fullName} (
                  {selectedTicketDetail.ticket.createdBy?.email})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTicketDetail(null)}
                className="rounded-lg border border-border px-2.5 py-1 text-xs font-semibold text-ink-muted hover:bg-surface-muted"
              >
                Close
              </button>
            </div>

            <ScrollableBody
              resetKey={selectedTicketDetail.ticket.id}
              className="space-y-5 p-5"
            >
              {/* Controls */}
              <div className="grid gap-3 rounded-xl border border-border bg-surface-muted/40 p-3.5 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-ink-muted">Status</label>
                  <select
                    value={selectedTicketDetail.ticket.status}
                    onChange={(e) => handleTicketMetaChange("status", e.target.value)}
                    className="w-full rounded-xl border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-ink"
                  >
                    <option value="OPEN">Open</option>
                    <option value="IN_PROGRESS">In Progress</option>
                    <option value="WAITING_FOR_USER">Waiting for User</option>
                    <option value="RESOLVED">Resolved</option>
                    <option value="CLOSED">Closed</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-ink-muted">Priority</label>
                  <select
                    value={selectedTicketDetail.ticket.priority}
                    onChange={(e) => handleTicketMetaChange("priority", e.target.value)}
                    className="w-full rounded-xl border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-ink"
                  >
                    <option value="LOW">Low</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="HIGH">High</option>
                    <option value="CRITICAL">Critical</option>
                    <option value="URGENT">Urgent</option>
                  </select>
                </div>
              </div>

              {/* Description */}
              <div className="rounded-xl border border-border p-4 text-xs">
                <div className="flex items-center justify-between text-ink-subtle">
                  <span className="font-bold uppercase">Initial Description ({selectedTicketDetail.ticket.category})</span>
                  <span>Created {fmtDate(selectedTicketDetail.ticket.createdAt)}</span>
                </div>
                <p className="mt-2 whitespace-pre-wrap text-sm text-ink">
                  {selectedTicketDetail.ticket.description}
                </p>
                {selectedTicketDetail.ticket.attachmentUrl ? (
                  <a
                    href={selectedTicketDetail.ticket.attachmentUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-2 inline-block font-semibold text-brand-700 underline"
                  >
                    View Attachment
                  </a>
                ) : null}
              </div>

              {/* Conversation History */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-ink-subtle">
                  Conversation History ({selectedTicketDetail.messages.length})
                </h4>
                {selectedTicketDetail.messages.length === 0 ? (
                  <p className="text-xs text-ink-muted">No replies yet.</p>
                ) : (
                  selectedTicketDetail.messages.map((m) => (
                    <div
                      key={m.id}
                      className={`rounded-xl border p-3.5 text-xs ${
                        m.isInternalNote
                          ? "border-amber-300 bg-amber-50/70"
                          : m.senderRole === "SUPER_ADMIN"
                          ? "border-brand-200 bg-brand-50/50"
                          : "border-border bg-surface"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-ink">{m.sender?.fullName || m.senderRole}</span>
                          <Badge tone={m.isInternalNote ? "warning" : m.senderRole === "SUPER_ADMIN" ? "brand" : "neutral"}>
                            {m.isInternalNote
                              ? "Internal Admin Note (Private)"
                              : m.senderRole === "SUPER_ADMIN"
                              ? "Super Admin"
                              : "Business User"}
                          </Badge>
                        </div>
                        <span className="text-[11px] text-ink-muted">{fmtDate(m.createdAt)}</span>
                      </div>
                      <p className="mt-2 whitespace-pre-wrap text-sm text-ink">{m.message}</p>
                      {m.attachmentUrl ? (
                        <a
                          href={m.attachmentUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-2 inline-block font-semibold text-brand-700 underline"
                        >
                          View Attachment
                        </a>
                      ) : null}
                    </div>
                  ))
                )}
              </div>
            </ScrollableBody>

            {/* Reply Composer */}
            <form onSubmit={handleSendReply} className="border-t border-border bg-surface-muted/30 p-4">
              <textarea
                rows={3}
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder={isInternalNote ? "Write a private internal note (not visible to business users)..." : "Write a reply to the business user..."}
                className="w-full rounded-xl border border-border bg-surface p-3 text-sm text-ink focus:border-brand-500 focus:outline-none"
              />
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                <label className="flex items-center gap-2 text-xs font-semibold text-ink">
                  <input
                    type="checkbox"
                    checked={isInternalNote}
                    onChange={(e) => setIsInternalNote(e.target.checked)}
                    className="h-4 w-4 rounded border-border"
                  />
                  Internal Admin Note (Private)
                </label>
                <Button type="submit" variant="primary" size="sm" disabled={replySubmitting || !replyText.trim()}>
                  {replySubmitting ? "Sending..." : isInternalNote ? "Save Internal Note" : "Send Reply"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* CREATE / EDIT ANNOUNCEMENT MODAL */}
      {annModalOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => setAnnModalOpen(false)}
        >
          <div
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-border bg-surface p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h3 className="text-lg font-extrabold text-ink">
                {editingAnnId ? "Edit Announcement" : "Create Announcement"}
              </h3>
              <button
                type="button"
                onClick={() => setAnnModalOpen(false)}
                className="rounded-lg border border-border px-2.5 py-1 text-xs font-semibold text-ink-muted"
              >
                Close
              </button>
            </div>

            <div className="mt-4 space-y-4 text-xs">
              <div>
                <label className="mb-1 block font-bold text-ink-muted">Title</label>
                <input
                  type="text"
                  value={annForm.title}
                  onChange={(e) => setAnnForm((f) => ({ ...f, title: e.target.value }))}
                  placeholder="Scheduled maintenance, new GST update, etc."
                  className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-ink"
                />
              </div>

              <div>
                <label className="mb-1 block font-bold text-ink-muted">Message</label>
                <textarea
                  rows={3}
                  value={annForm.message}
                  onChange={(e) => setAnnForm((f) => ({ ...f, message: e.target.value }))}
                  placeholder="Enter the announcement message shown on business dashboards..."
                  className="w-full rounded-xl border border-border bg-surface p-3 text-sm text-ink"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-bold text-ink-muted">Announcement Type</label>
                  <select
                    value={annForm.announcementType}
                    onChange={(e) => setAnnForm((f) => ({ ...f, announcementType: e.target.value }))}
                    className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-ink"
                  >
                    <option value="INFO">Info</option>
                    <option value="SUCCESS">Success</option>
                    <option value="WARNING">Warning</option>
                    <option value="CRITICAL">Critical</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block font-bold text-ink-muted">Target Audience</label>
                  <select
                    value={annForm.targetAudience}
                    onChange={(e) => setAnnForm((f) => ({ ...f, targetAudience: e.target.value }))}
                    className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-ink"
                  >
                    <option value="ALL">All Businesses</option>
                    <option value="SELECTED_BUSINESSES">Selected Businesses</option>
                    <option value="PLAN">Businesses on Selected Plan</option>
                  </select>
                </div>
              </div>

              {annForm.targetAudience === "PLAN" ? (
                <div>
                  <label className="mb-1 block font-bold text-ink-muted">Subscription Plan</label>
                  <select
                    value={annForm.targetPlanCode}
                    onChange={(e) => setAnnForm((f) => ({ ...f, targetPlanCode: e.target.value }))}
                    className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-ink"
                  >
                    {(annData?.plans || []).map((p) => (
                      <option key={p.code} value={p.code}>
                        {p.name} ({p.code})
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}

              {annForm.targetAudience === "SELECTED_BUSINESSES" ? (
                <div>
                  <label className="mb-1 block font-bold text-ink-muted">Select Target Businesses</label>
                  <div className="max-h-36 space-y-1 overflow-y-auto rounded-xl border border-border p-2.5">
                    {(annData?.businesses || []).map((b) => {
                      const checked = annForm.targetBusinessIds.includes(b.id);
                      return (
                        <label key={b.id} className="flex items-center gap-2 text-xs text-ink">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) =>
                              setAnnForm((f) => ({
                                ...f,
                                targetBusinessIds: e.target.checked
                                  ? [...f.targetBusinessIds, b.id]
                                  : f.targetBusinessIds.filter((id) => id !== b.id),
                              }))
                            }
                          />
                          {b.name}
                        </label>
                      );
                    })}
                  </div>
                </div>
              ) : null}

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-bold text-ink-muted">Start Date & Time</label>
                  <input
                    type="datetime-local"
                    value={annForm.startsAt}
                    onChange={(e) => setAnnForm((f) => ({ ...f, startsAt: e.target.value }))}
                    className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-ink"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-ink-muted">End Date & Time (Optional)</label>
                  <input
                    type="datetime-local"
                    value={annForm.endsAt}
                    onChange={(e) => setAnnForm((f) => ({ ...f, endsAt: e.target.value }))}
                    className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-ink"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 font-semibold text-ink">
                <input
                  type="checkbox"
                  checked={annForm.isDismissible}
                  onChange={(e) => setAnnForm((f) => ({ ...f, isDismissible: e.target.checked }))}
                />
                Allow business users to dismiss this banner
              </label>

              {/* Live Banner Preview */}
              <div>
                <p className="mb-1.5 font-bold uppercase tracking-wider text-ink-subtle">Live Banner Preview</p>
                <div
                  className={`rounded-xl border px-4 py-3 ${
                    ANN_BANNER_STYLE[annForm.announcementType] || ANN_BANNER_STYLE.INFO
                  }`}
                >
                  <p className="text-sm font-bold">{annForm.title || "Announcement Title Preview"}</p>
                  <p className="mt-0.5 text-xs opacity-90">
                    {annForm.message || "Your announcement message will appear here for targeted businesses."}
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap justify-end gap-2 border-t border-border pt-4">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={annSaving}
                onClick={() => handleSaveAnnouncement("DRAFT")}
              >
                Save as Draft
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={annSaving}
                onClick={() => handleSaveAnnouncement("SCHEDULE")}
              >
                Schedule
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                disabled={annSaving}
                onClick={() => handleSaveAnnouncement("PUBLISH_NOW")}
              >
                {annSaving ? "Saving..." : "Publish Now"}
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {/* DELETE CONFIRMATION MODAL */}
      {confirmDeleteAnn ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setConfirmDeleteAnn(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-border bg-surface p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-extrabold text-ink">Delete Announcement?</h3>
            <p className="mt-2 text-xs text-ink-muted">
              Are you sure you want to permanently delete &ldquo;{confirmDeleteAnn.title}&rdquo;? This action cannot be undone.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setConfirmDeleteAnn(null)}>
                Cancel
              </Button>
              <Button type="button" variant="primary" size="sm" onClick={handleDeleteAnnouncement}>
                Confirm Delete
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
