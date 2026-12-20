"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { FloatingAiAssistant } from "@/components/ui/glowing-ai-chat-assistant";
import { createChatSession, getChatSession, sendChatMessage } from "@/lib/api";
import { getStoredSession, storeSession, clearSession } from "@/lib/chatSession";
import AnswerMarkdown from "@/components/chat/AnswerMarkdown";
import ClauseResultsCard from "@/components/chat/ClauseResultsCard";
import DecisionCard from "@/components/chat/DecisionCard";
import SourcesPanel from "@/components/chat/SourcesPanel";
import { Bot } from "lucide-react";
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
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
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
          if (err.response?.status !== 404) throw err;
        }
      }
      if (cancelled) return;
      const res = await createChatSession(filename);
      const newId = res.data?.id ?? res.data?.sessionId;
      if (!cancelled && newId) {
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
    if (newId) {
      storeSession(docId, newId);
      setSessionId(newId);
    }
  };

  const onSend = async (text: string) => {
    if (!sessionId || !text.trim() || sending) return false;
    setChatError("");
    const ctx = buildContext();
    setContext(ctx);
    const userMsg: ChatMessageItem = { id: `tmp-${Date.now()}`, role: "user", content: text.trim() } as ChatMessageItem;
    setMessages((prev) => [...prev, userMsg]);
    setSending(true);
    try {
      const res = await sendChatMessage(sessionId, text.trim(), docId, ctx);
      const assistantMsg: ChatMessageItem = res.data?.assistantMessage ?? res.data;
      const meta = (assistantMsg as any)?.metadataFiltersAppliedJson || {};
      if (meta.context && typeof meta.context === "object") {
        setContext(meta.context as QueryContext);
      }
      setMessages((prev) => [...prev, assistantMsg]);
      return true;
    } catch (err: any) {
      setMessages(prev => prev.filter(message => message !== userMsg));
      setChatError(String(err.response?.data?.message || "Could not send your question. Try again."));
      return false;
    } finally {
      setSending(false);

    }
  };

  return (
    <FloatingAiAssistant
      triggerRef={triggerRef}
      headerLabel="AI Warranty Analyst"
      modelBadge={filename || "Document"}
      onOpen={() => setOpened(true)}
      onSendMessage={onSend}
      disabled={!sessionId || sending}
      messages={
        <div ref={scrollRef} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={{ display: "flex", justifyContent: "flex-end" }}>
            <button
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
              Reset Chat
            </button>
          </div>

          {!chatError && !sessionId && <p role="status">Loading chat…</p>}
          {sessionId && messages.length === 0 && (
            <p style={{ fontSize: 12, color: "var(--text-secondary)" }}>
              Ask anything about this warranty document — coverages, limits, exclusions, components.
            </p>
          )}

          {messages.map((msg, i) => {
            const isUser = msg.role === "user";
            const structured = (msg.evidenceJson || {}) as Record<string, unknown>;
            const responseType = (structured.responseType as string) || "answer";
            const evidence = Array.isArray(msg.evidenceJson) ? msg.evidenceJson : Array.isArray(structured.evidence) ? structured.evidence : [];

            return (
              <div key={msg.id || i} style={{ display: "flex", justifyContent: isUser ? "flex-end" : "flex-start" }}>
                <div
                  style={{
                    maxWidth: "90%",
                    background: isUser ? "var(--accent)" : "var(--bg-surface)",
                    border: isUser ? "none" : "1px solid var(--border)",
                    borderRadius: isUser ? "12px 12px 4px 12px" : "12px 12px 12px 4px",
                    padding: isUser ? "10px 14px" : 16,
                    fontSize: 13.5,
                    lineHeight: 1.6,
                    // See DefectFloatingChat: the colour must follow the bubble.
                    color: isUser ? "var(--accent-fg)" : "var(--text-secondary)",
                  }}
                >
                  {isUser ? (
                    <div>{msg.content}</div>
                  ) : responseType === "multi_decision" ? (
                    <ClauseResultsCard data={{ ...structured, document_id: docId } as never} />
                  ) : (
                    <div>
                      <AnswerMarkdown text={msg.content} evidence={evidence as any[]} />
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

          {chatError && <div className="notice" role="alert">{chatError}</div>}
          {sending && (
            <div style={{ display: "flex", alignItems: "center", gap: 8, alignSelf: "flex-start" }}>
              <Bot size={16} color="var(--accent)" />
              <div style={{ background: "var(--bg-panel)", padding: "8px 12px", borderRadius: 12 }}>
                <TypingDots />
              </div>
            </div>
          )}
        </div>
      }
    />
  );
}
