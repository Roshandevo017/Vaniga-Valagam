"use client";

import { useState } from "react";
import { Loader2, MessageSquarePlus, Trash2, X } from "lucide-react";

/**
 * Displays the authenticated user's own saved conversations with inline delete confirmation.
 */
export function ChatHistoryPanel({
  conversations = [],
  activeConversationId = null,
  loading = false,
  onSelect,
  onNewChat,
  onDelete,
  onClose,
  isTamil = false,
}) {
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  async function confirmDelete(id) {
    setDeletingId(id);
    try {
      await onDelete?.(id);
      setConfirmDeleteId(null);
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-surface">
      <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
        <span className="text-xs font-semibold text-ink">
          {isTamil ? "உரையாடல் வரலாறு" : "Conversation History"}
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onNewChat}
            className="inline-flex items-center gap-1 rounded-lg bg-primary/10 px-2.5 py-1 text-[11px] font-semibold text-primary hover:bg-primary/20"
          >
            <MessageSquarePlus className="size-3.5" aria-hidden="true" />
            {isTamil ? "புதியது" : "New"}
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label={isTamil ? "வரலாற்றை மூடு" : "Close history"}
            className="grid size-7 place-items-center rounded-lg text-ink-muted hover:bg-surface-subtle hover:text-ink"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {loading && (
          <div className="flex items-center justify-center gap-2 py-8 text-xs text-ink-muted">
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            {isTamil ? "ஏற்றப்படுகிறது..." : "Loading conversations..."}
          </div>
        )}

        {!loading && conversations.length === 0 && (
          <div className="rounded-xl border border-dashed border-border p-6 text-center text-xs text-ink-muted">
            {isTamil
              ? "சேமிக்கப்பட்ட உரையாடல்கள் இல்லை."
              : "No saved conversations yet."}
          </div>
        )}

        {!loading &&
          conversations.map((conv) => {
            const isActive = conv.id === activeConversationId;
            const confirming = confirmDeleteId === conv.id;
            return (
              <div
                key={conv.id}
                className={`rounded-xl border p-2.5 text-xs transition-colors ${
                  isActive
                    ? "border-primary bg-primary/5"
                    : "border-border bg-porcelain/50 hover:border-primary/50"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onSelect?.(conv.id)}
                    className="flex-1 text-left"
                  >
                    <div className="line-clamp-2 font-medium text-ink">{conv.title}</div>
                    {conv.updatedAt && (
                      <div className="mt-0.5 text-[10px] text-ink-muted">
                        {new Date(conv.updatedAt).toLocaleDateString()}
                      </div>
                    )}
                  </button>
                  {!confirming && (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(conv.id)}
                      aria-label={isTamil ? "உரையாடலை நீக்கு" : "Delete conversation"}
                      className="grid size-7 shrink-0 place-items-center rounded-lg text-ink-muted hover:bg-danger/10 hover:text-danger"
                    >
                      <Trash2 className="size-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>

                {confirming && (
                  <div className="mt-2 flex items-center justify-end gap-1.5 border-t border-border/60 pt-2">
                    <span className="mr-auto text-[10px] text-danger font-medium">
                      {isTamil ? "நீக்கவா?" : "Delete?"}
                    </span>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      disabled={deletingId === conv.id}
                      className="rounded-md border border-border px-2 py-0.5 text-[10px] font-medium text-ink hover:bg-surface-subtle"
                    >
                      {isTamil ? "ரத்து" : "Cancel"}
                    </button>
                    <button
                      type="button"
                      onClick={() => confirmDelete(conv.id)}
                      disabled={deletingId === conv.id}
                      className="inline-flex items-center gap-1 rounded-md bg-danger px-2 py-0.5 text-[10px] font-semibold text-white disabled:opacity-60"
                    >
                      {deletingId === conv.id && <Loader2 className="size-2.5 animate-spin" />}
                      {isTamil ? "நீக்கு" : "Confirm"}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
      </div>
    </div>
  );
}
