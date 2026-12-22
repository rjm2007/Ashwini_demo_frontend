"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { FloatingAiAssistant } from "@/components/ui/glowing-ai-chat-assistant";
import { apiMessage, createChatSession, getChatSession, sendChatMessage } from "@/lib/api";
import { getStoredSession, storeSession, clearSession } from "@/lib/chatSession";
import AnswerMarkdown from "@/components/chat/AnswerMarkdown";
import ClauseResultsCard from "@/components/chat/ClauseResultsCard";
import DecisionCard from "@/components/chat/DecisionCard";
import SourcesPanel from "@/components/chat/SourcesPanel";
import type { ChatMessageItem, QueryContext, DocumentDetail } from "@/lib/types";

function TypingDots() {
  return (
    <div style={{ display: "flex", gap: 4 }}>
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          style={{
            width: 6,
            height: 6,
            borderRadius: "50%",
            background: "var(--accent)",
            opacity: 0.6,
            animation: `pulse 1s ${i * 0.15}s infinite ease-in-out`,
          }}
        />
      ))}
      <style jsx>{`
        @keyframes pulse {
          0%, 80%, 100% { opacity: 0.3; transform: scale(0.8); }
          40% { opacity: 1; transform: scale(1); }
        }
      `}</style>
    </div>
  );
}

interface DocumentFloatingChatProps {
  triggerRef?: React.RefObject<HTMLButtonElement>;
  docId: string;
  filename: string;
  document?: DocumentDetail;
}

export default function DocumentFloatingChat({ triggerRef, docId, filename, document }: DocumentFloatingChatProps) {
  const [opened, setOpened] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [sending, setSending] = useState(false);
  const [context, setContext] = useState<QueryContext>({});
  const [chatError, setChatError] = useState("");
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const buildContext = useCallback(
    (extra: Partial<QueryContext> = {}): QueryContext => ({
      ...context,
      ...extra,
      documentId: docId,
    }),
    [context, docId]
  );

  useEffect(() => {
    const pane = scrollRef.current;
    if (!pane) return;
    const questions = pane.querySelectorAll<HTMLElement>('[data-author="user"]');
    const latest = questions[questions.length - 1];
    if (latest) {
      // Long answers should open at their beginning, with the question still visible.
      pane.scrollTop += latest.getBoundingClientRect().top - pane.getBoundingClientRect().top - 12;
    } else pane.scrollTop = 0;
  }, [messages, sending, opened, chatError]);

  useEffect(() => {
    if (!opened) return;
    let cancelled = false;
    (async () => {
      const existing = getStoredSession(docId);
      if (existing) {
        try {
          const res = await getChatSession(existing);
          if (!cancelled) {
            setSessionId(existing);
            setMessages(res.data?.messages ?? []);
            return;
          }
        } catch (err: any) {
          if (![403, 404].includes(err.response?.status)) throw err;
          clearSession(docId);
        }
      }
      if (cancelled) return;
      const res = await createChatSession(filename);
      const newId = res.data?.id ?? res.data?.sessionId;
      if (!newId) throw new Error("Session unavailable");
      if (!cancelled) {
        storeSession(docId, newId);
        setSessionId(newId);
      }
    })().catch(err => { if (!cancelled) setChatError(String(err.response?.data?.message || "Chat unavailable.")); });
    return () => {
      cancelled = true;
    };
  }, [opened, docId, filename]);

  const handleResetChat = async () => {
    setChatError("");
    clearSession(docId);
    setMessages([]);
    setSessionId(null);
    setContext({});
    const res = await createChatSession(filename);
    const newId = res.data?.id ?? res.data?.sessionId;
    if (!newId) throw new Error("Session unavailable");
    storeSession(docId, newId);
    setSessionId(newId);
  };

  const onSend = async (text: string) => {
    if (!sessionId || !text.trim() || sending) return false;
    setChatError("");
    const ctx = buildContext();
    setContext(ctx);
    const userMsg: ChatMessageItem = { id: `tmp-${Date.now()}`, role: "user", content: text.trim() } as ChatMessageItem;
    setMessages((prev) => {
      const last = prev[prev.length - 1];
      return last?.role === "user" && last.content === userMsg.content ? prev : [...prev, userMsg];
    });
    setSending(true);
    try {
      const res = await sendChatMessage(sessionId, text.trim(), docId, ctx);
      const reply = res.data?.assistantMessage ?? res.data;
      const content = reply?.content ?? reply?.evidenceJson?.user_message ?? reply?.answer;
      if (typeof content !== "string" || !content.trim()) {
        if (!reply?.evidenceJson?.clause_results?.length) {
          setChatError(reply?.message || "No answer was returned. Please try again.");
          return false;
        }
      }
      const assistantMsg: ChatMessageItem = { ...reply, role: "assistant", content: typeof content === "string" ? content : "" };
      const meta = assistantMsg.metadataFiltersAppliedJson || {};
      if (meta.context && typeof meta.context === "object") {
        setContext(meta.context as QueryContext);
      }
      setMessages((prev) => [...prev, assistantMsg]);
      return true;
    } catch (err) {
      setChatError(apiMessage(err));
      return false;
    } finally {
      setSending(false);
    }
  };

  return (
    <FloatingAiAssistant
      triggerRef={triggerRef}
      headerLabel="Ask Warranty AI"
      modelBadge={filename || "Document"}
      onOpen={() => setOpened(true)}
      onSendMessage={onSend}
      disabled={!sessionId || sending}
      messages={
        <div role="log" aria-label="Warranty messages" ref={scrollRef} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={{ display: "flex", justifyContent: "flex-end" }}>
            <button type="button"
              disabled={sending || (!sessionId && !chatError)}
              onClick={() => handleResetChat().catch(err => setChatError(String(err.response?.data?.message || "Chat unavailable.")))}
              style={{
                fontSize: 11,
                background: "transparent",
                border: "1px solid var(--border)",
                color: "var(--text-secondary)",
                padding: "2px 8px",
                borderRadius: 4,
                cursor: "pointer",
              }}
            >
              {!sessionId && chatError ? "Retry" : "New conversation"}
            </button>
          </div>

          {!chatError && !sessionId && <p role="status">Loading chat…</p>}
          {sessionId && messages.length === 0 && (
            <p style={{ fontSize: 12, color: "var(--text-secondary)" }}>
              Ask about a part, exclusion or mileage limit in this warranty.
            </p>
          )}

          {messages.map((msg, i) => {
            const isUser = msg.role === "user";
            const structured = (msg.evidenceJson || {}) as Record<string, unknown>;
            const responseType = (structured.responseType as string) || msg.responseType || "answer";
            const evidence = Array.isArray(msg.evidenceJson) ? msg.evidenceJson : Array.isArray(structured.evidence) ? structured.evidence : [];

            return (
              <div key={msg.id || i} data-author={msg.role} style={{ display: "flex", justifyContent: isUser ? "flex-end" : "flex-start" }}>
                <div
                  style={{
                    maxWidth: isUser ? "90%" : "100%", minWidth: 0,
                    background: isUser ? "var(--bg-selected)" : "transparent",
                    border: "none",
                    borderRadius: isUser ? "12px 12px 4px 12px" : "12px 12px 12px 4px",
                    padding: isUser ? "10px 14px" : 0,
                    fontSize: 13.5,
                    lineHeight: 1.6,
                    color: isUser ? "var(--text-primary)" : "var(--text-secondary)",
                  }}
                >
                  {isUser ? (
                    <div>{msg.content}</div>
                  ) : responseType === "multi_decision" || Array.isArray(structured.clause_results) ? (
                    <ClauseResultsCard data={{ ...structured, user_message: structured.user_message || msg.content, document_id: docId } as never} />
                  ) : (
                    <div>
                      <AnswerMarkdown text={msg.content || ""} evidence={evidence as any[]} />
                      {responseType === "decision" && (
                        <DecisionCard
                          coverageDecision={(structured.coverageDecision || structured.decision) as any}
                          explanation={structured.explanation as string}
                        />
                      )}
                      <SourcesPanel sources={evidence as any[]} answerText={msg.content} />
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {chatError && <div className="wa-error" role="alert">{chatError}</div>}
          {sending && (
            <div role="status" className="wa-line">
              <TypingDots /> Checking this warranty…
            </div>
          )}
        </div>
      }
    />
  );
}
