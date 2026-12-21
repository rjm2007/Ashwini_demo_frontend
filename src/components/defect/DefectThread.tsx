"use client";

import React, { useEffect, useRef, useState } from "react";
import { Send, Loader2 } from "lucide-react";
import AnswerMarkdown from "@/components/chat/AnswerMarkdown";
import ClauseResultsCard from "@/components/chat/ClauseResultsCard";
import { sendDefectMessage } from "@/lib/api";
import type { Defect, DefectMessage } from "@/lib/types";

/**
 * The defect conversation, rendered as the page rather than inside a floating
 * bubble.
 *
 * The previous /defects/[id] screen was an empty panel reading "Defect Analysis
 * Complete — click the floating button in the bottom right", which hid the only
 * content the route has behind a 56px circle. The thread IS the page.
 */
export default function DefectThread({
  defect,
  onMessageSent,
}: {
  defect: Defect;
  onMessageSent: () => void;
}) {
  const [messages, setMessages] = useState<DefectMessage[]>(defect.messages || []);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  // Scroll the conversation pane only. `scrollIntoView` walks up and scrolls
  // every scrollable ancestor, which dragged the page header and the decision
  // rail off-screen as soon as the thread loaded.
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [messages.length, sending]);

  const send = async () => {
    const content = draft.trim();
    if (!content || sending) return;
    setError("");
    setSending(true);
    const pending: DefectMessage = { id: "tmp-" + Date.now(), role: "user", content };
    setMessages(prev => [...prev, pending]);
    try {
      const res = await sendDefectMessage(defect.id, content);
      setMessages((prev) => [...prev, res.data]);
      setDraft("");
      onMessageSent();
    } catch (err: any) {
      setMessages(prev => prev.filter(message => message !== pending));
      setError(String(err.response?.data?.message || "Could not send. Check your connection and try again."));
    } finally {
      setSending(false);
    }
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      void send();
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", minHeight: 0, overflow: "hidden" }}>
      {/* Conversation */}
      <div
        role="log" aria-label="Coverage messages"
        ref={scrollRef}
        style={{
          flex: 1,
          minHeight: 0,
          overflowY: "auto",
          padding: "18px clamp(14px, 1.4vw, 22px)",
          display: "flex",
          flexDirection: "column",
          gap: 18,
        }}
      >
        {messages.length === 0 && !sending && (
          <div
            style={{
              margin: "auto",
              textAlign: "center",
              maxWidth: "42ch",
              color: "var(--text-muted)",
            }}
          >
            <div style={{ fontSize: 15, fontWeight: 650, color: "var(--text-primary)", marginBottom: 6 }}>
              No discussion yet
            </div>
            <div style={{ fontSize: 13, lineHeight: 1.6 }}>
              Ask which clause applies or how a limit affects this defect.
            </div>
          </div>
        )}

        {messages.map((msg, i) => {
          const isUser = msg.role === "user";
          const structured = (msg.evidenceJson || {}) as Record<string, unknown>;
          const isMultiDecision = structured.responseType === "multi_decision";

          return (
            <div
              key={msg.id || i}
              style={{ display: "flex", gap: 12, justifyContent: isUser ? "flex-end" : "flex-start" }}
            >
              <div
                style={{
                  maxWidth: isUser ? "78%" : "100%", minWidth: 0, overflowWrap: "anywhere",
                  background: isUser ? "var(--bg-hover)" : "transparent",
                  borderRadius: "12px 12px 4px 12px",
                  padding: isUser ? "10px 14px" : 0,
                  fontSize: 13.5,
                  lineHeight: 1.6,
                  color: isUser ? "var(--text-primary)" : "var(--text-secondary)",
                }}
              >
                {isUser ? (
                  msg.content
                ) : isMultiDecision ? (
                  <ClauseResultsCard data={{ ...(structured as object), document_id: defect.documentId } as never} />
                ) : (
                  <AnswerMarkdown text={msg.content} />
                )}
              </div>
            </div>
          );
        })}

        {sending && (
          <p role="status" className="flex items-center gap-2 text-sm text-[var(--text-muted)]">
            <Loader2 size={15} className="animate-spin" /> Checking the warranty…
          </p>
        )}

      </div>

      {error && <div role="alert" className="notice">{error}</div>}
      {/* Composer */}
      <div
        style={{
          flexShrink: 0,
          borderTop: "1px solid var(--border)",
          background: "var(--bg-surface)",
          padding: "14px",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "flex-end",
            gap: 10,
            background: "var(--bg-sunk)",
            border: "1px solid var(--border-strong)",
            borderRadius: 12,
            padding: "9px 11px",
          }}
        >
          <textarea
            aria-label="Ask about this decision"
            value={sending ? "" : draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={onKeyDown}
            rows={1}
            readOnly={sending}
            placeholder="Ask about this decision…"
            style={{
              flex: 1,
              minWidth: 0, resize: "none",
              border: "none",
              outline: "none",
              background: "transparent",
              color: "var(--text-primary)",
              fontSize: 13.5,
              lineHeight: 1.5,
              fontFamily: "inherit",
              maxHeight: 120,
              padding: "4px 2px",
            }}
          />
          <button
            type="button"
            onClick={() => void send()}
            disabled={sending || !draft.trim()}
            aria-label="Send message"
            style={{
              width: 32,
              height: 32,
              flexShrink: 0,
              borderRadius: 9,
              border: "none",
              background: "var(--accent)",
              color: "var(--accent-fg)",
              display: "grid",
              placeItems: "center",
              cursor: sending || !draft.trim() ? "not-allowed" : "pointer",
              opacity: sending || !draft.trim() ? 0.5 : 1,
            }}
          >
            {sending ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />}
          </button>
        </div>
        <p className="mt-2 hidden text-xs text-[var(--text-muted)] sm:block">Enter to send · Shift + Enter for a new line</p>
      </div>
    </div>
  );
}
