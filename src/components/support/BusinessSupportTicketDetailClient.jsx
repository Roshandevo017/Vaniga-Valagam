"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { useSyncedFlash } from "@/components/providers/FlashNotificationProvider";
import { useTranslation } from "@/components/providers/LanguageProvider";
import { Skeleton, Spinner } from "@/components/ui/LoadingState";
import { fetchJsonWithTimeout, isAbortError, useLatestRequest } from "@/lib/utils/asyncRequest";

function getStatusTone(status) {
  switch (String(status || "").toUpperCase()) {
    case "OPEN":
      return "brand";
    case "IN_PROGRESS":
    case "WAITING_FOR_USER":
      return "warning";
    case "RESOLVED":
      return "success";
    case "CLOSED":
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

export function BusinessSupportTicketDetailClient({ ticketId }) {
  const { currentLanguage: uiLanguage, t: ui } = useTranslation();
  const { t } = useTranslation();
  const [ticket, setTicket] = useState(null);
  const [messages, setMessages] = useState([]);
  const [canManage, setCanManage] = useState(false);

  const [loading, setLoading] = useState(true);
  const [replyMessage, setReplyMessage] = useState("");
  const [attachmentUrl, setAttachmentUrl] = useState("");
  const [attachmentName, setAttachmentName] = useState("");
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [replyIdempotencyKey, setReplyIdempotencyKey] = useState(() =>
    typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `rep-${Date.now()}`
  );

  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  useSyncedFlash(error, feedback);
  const { beginRequest, isCurrent } = useLatestRequest();

  const loadDetail = useCallback(async () => {
    const { requestId, signal } = beginRequest();
    setLoading(true);
    setError("");
    try {
      const { res, json } = await fetchJsonWithTimeout(
        `/api/v1/support/tickets/${ticketId}`,
        { signal }
      );
      if (!isCurrent(requestId)) return;
      if (!res.ok || !json?.success) {
        setError(json?.error?.message || "Support ticket not found.");
        setTicket(null);
        return;
      }
      setTicket(json.data.ticket);
      setMessages(json.data.messages || []);
      setCanManage(Boolean(json.data.canManage));
    } catch (err) {
      if (isAbortError(err) || !isCurrent(requestId)) return;
      setError(err.message || "Network error while loading support ticket.");
    } finally {
      if (isCurrent(requestId)) {
        setLoading(false);
      }
    }
  }, [ticketId, beginRequest, isCurrent]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  async function handleAttachmentUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError("");
    setUploading(true);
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
      setUploading(false);
      e.target.value = "";
    }
  }

  async function handleSendReply(e) {
    e.preventDefault();
    if (submitting || !replyMessage.trim()) return;
    setError("");
    setFeedback("");
    setSubmitting(true);
    try {
      const res = await fetch(`/api/v1/support/tickets/${ticketId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: replyMessage.trim(),
          attachmentUrl: attachmentUrl || null,
          idempotencyKey: replyIdempotencyKey,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        setError(json?.error?.message || "Unable to send reply.");
        return;
      }
      setTicket(json.data.ticket);
      setMessages(json.data.messages || []);
      setReplyMessage("");
      setAttachmentUrl("");
      setAttachmentName("");
      setReplyIdempotencyKey(
        typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `rep-${Date.now()}`
      );
      setFeedback("Reply sent to platform support.");
    } catch {
      setError("Network error while sending reply.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleStatusUpdate(nextStatus) {
    if (updatingStatus) return;
    setError("");
    setFeedback("");
    setUpdatingStatus(true);
    try {
      const res = await fetch(`/api/v1/support/tickets/${ticketId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: nextStatus,
          expectedUpdatedAt: ticket?.updatedAt || null,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        setError(json?.error?.message || "Unable to update ticket status.");
        if (res.status === 409) {
          await loadDetail();
        }
        return;
      }
      setTicket(json.data.ticket);
      setMessages(json.data.messages || []);
      setFeedback(
        nextStatus === "CLOSED"
          ? "Ticket closed."
          : "Ticket reopened and moved back to Open."
      );
    } catch {
      setError("Network error while updating ticket status.");
    } finally {
      setUpdatingStatus(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-4 rounded-2xl border border-border bg-surface p-6 shadow-xs">
        <Skeleton className="h-6 w-56" />
        <Skeleton className="h-24 w-full rounded-xl" />
        <Skeleton className="h-32 w-full rounded-xl" />
      </div>
    );
  }

  if (!ticket) {
    return (
      <div className="rounded-2xl border border-border bg-surface p-8 text-center shadow-xs">
        <p className="text-sm font-semibold text-ink-muted">
          Support ticket not found or you do not have access.
        </p>
        <Link
          href="/dashboard/support"
          className="mt-4 inline-flex rounded-xl border border-border px-4 py-2 text-xs font-bold text-brand-700 hover:bg-brand-50"
        >
          {t("businessSupport.backToTickets", "Back to Support Tickets")}
        </Link>
      </div>
    );
  }

  const normalizedStatus = String(ticket.status || "OPEN").toUpperCase();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/dashboard/support"
          className="inline-flex items-center rounded-xl border border-border bg-surface px-3.5 py-2 text-xs font-bold text-ink-muted hover:bg-surface-muted hover:text-ink"
        >
          &larr; {t("businessSupport.backToTickets", "Back to Support Tickets")}
        </Link>

        {canManage ? (
          <div className="flex flex-wrap items-center gap-2">
            {normalizedStatus === "RESOLVED" ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={updatingStatus}
                onClick={() => handleStatusUpdate("OPEN")}
              >
                {updatingStatus
                  ? "Updating..."
                  : t("businessSupport.reopenTicket", "Reopen Ticket")}
              </Button>
            ) : null}
            {normalizedStatus !== "CLOSED" ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={updatingStatus}
                onClick={() => handleStatusUpdate("CLOSED")}
              >
                {updatingStatus
                  ? "Closing..."
                  : t("businessSupport.closeTicket", "Close Ticket")}
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>

      {/* Ticket Summary Card */}
      <section className="rounded-2xl border border-border bg-surface p-6 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-bold text-brand-700">
                {ticket.ticketNumber}
              </span>
              <Badge tone={getStatusTone(normalizedStatus)}>
                {formatLabel(normalizedStatus)}
              </Badge>
              <Badge tone={getPriorityTone(ticket.priority)}>
                {formatLabel(ticket.priority)}
              </Badge>
              <Badge tone="neutral">{formatLabel(ticket.category)}</Badge>
            </div>
            <h2 className="mt-2 text-lg font-bold text-ink">{ticket.subject}</h2>
          </div>

          <div className="text-right text-xs text-ink-muted">
            <div>{ui("tables.createdAt")}: {new Date(ticket.createdAt).toLocaleString(uiLanguage.locale)}</div>
            <div className="mt-0.5">
              {ui("tables.updatedAt")}: {new Date(ticket.updatedAt || ticket.lastMessageAt).toLocaleString(uiLanguage.locale)}
            </div>
          </div>
        </div>

        <div className="mt-4 whitespace-pre-wrap rounded-xl border border-border bg-surface-muted/40 p-4 text-sm text-ink">
          {ticket.description}
        </div>

        {ticket.attachmentUrl ? (
          <div className="mt-3 text-xs">
            <span className="font-semibold text-ink-muted">Attachment: </span>
            <a
              href={ticket.attachmentUrl}
              target="_blank"
              rel="noreferrer"
              className="font-semibold text-brand-700 hover:underline"
            >
              View Ticket Attachment
            </a>
          </div>
        ) : null}
      </section>

      {/* Conversation Thread */}
      <section className="rounded-2xl border border-border bg-surface p-6 shadow-xs">
        <h3 className="text-sm font-bold text-ink">
          Conversation History ({messages.length})
        </h3>

        <div className="mt-4 space-y-3">
          {messages.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border bg-surface-muted/30 p-6 text-center text-xs text-ink-subtle">
              No replies yet. Add a message below if you have additional details.
            </p>
          ) : (
            messages.map((msg) => {
              const isAdmin = String(msg.senderRole).toUpperCase() === "SUPER_ADMIN";
              return (
                <div
                  key={msg.id}
                  className={`rounded-xl border p-4 ${
                    isAdmin
                      ? "border-brand-200 bg-brand-50/40"
                      : "border-border bg-surface-muted/40"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-ink">
                        {msg.sender?.fullName || (isAdmin ? "Platform Support" : "Business User")}
                      </span>
                      <Badge tone={isAdmin ? "brand" : "neutral"}>
                        {isAdmin ? "Platform Support" : ui("operations.business")}
                      </Badge>
                    </div>
                    <span className="text-ink-subtle">
                      {new Date(msg.createdAt).toLocaleString(uiLanguage.locale)}
                    </span>
                  </div>
                  <p className="mt-2 whitespace-pre-wrap text-sm text-ink">
                    {msg.message}
                  </p>
                  {msg.attachmentUrl ? (
                    <div className="mt-2 text-xs">
                      <a
                        href={msg.attachmentUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="font-semibold text-brand-700 hover:underline"
                      >
                        View Attachment
                      </a>
                    </div>
                  ) : null}
                </div>
              );
            })
          )}
        </div>

        {/* Reply Form */}
        {canManage ? (
          normalizedStatus === "CLOSED" ? (
            <div className="mt-5 rounded-xl border border-border bg-surface-muted/40 p-4 text-xs text-ink-muted">
              This ticket is closed. If you need further assistance, please create a new support ticket.
            </div>
          ) : (
            <form
              onSubmit={handleSendReply}
              className="mt-5 space-y-3 border-t border-border pt-4"
            >
              <textarea aria-label={t(
                  "businessSupport.replyPlaceholder",
                  "Write a reply to platform support..."
                )}
                rows={3}
                required
                value={replyMessage}
                onChange={(e) => setReplyMessage(e.target.value)}
                placeholder={t(
                  "businessSupport.replyPlaceholder",
                  "Write a reply to platform support..."
                )}
                className="w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-ink"
              />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="file"
                    accept=".png,.jpg,.jpeg,.webp,.gif,.pdf,.txt"
                    disabled={uploading}
                    onChange={handleAttachmentUpload}
                    className="text-xs text-ink-muted file:mr-2 file:rounded-lg file:border file:border-border file:bg-surface-muted file:px-2.5 file:py-1 file:text-xs file:font-semibold file:text-ink"
                  />
                  {uploading ? (
                    <span className="inline-flex items-center gap-1.5 text-xs text-ink-muted">
                      <Spinner size="xs" />
                      {t("common.uploading", "Uploading...")}
                    </span>
                  ) : attachmentUrl ? (
                    <span className="text-xs font-semibold text-brand-700">
                      Attached: {attachmentName || "File"}
                    </span>
                  ) : null}
                </div>
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  loading={submitting}
                  loadingText={t("common.submitting", "Sending...")}
                  disabled={uploading || !replyMessage.trim()}
                >
                  {t("businessSupport.sendReply", "Send Reply")}
                </Button>
              </div>
            </form>
          )
        ) : null}
      </section>
    </div>
  );
}
