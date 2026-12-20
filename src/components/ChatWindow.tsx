"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUp, ShieldCheck } from "lucide-react";
import { useChat } from "../hooks/useChat";
import MessageBubble from "./MessageBubble";

const SUGGESTIONS = [
  "Is the turbocharger covered on a 2023 Freightliner Cascadia?",
  "What are the powertrain warranty limits?",
  "Which components are excluded from coverage?"
];

function formatTime(value?: string): string | undefined {
  if (!value) return undefined;
  try {
    return new Date(value).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
  } catch {
    return undefined;
  }
}

export default function ChatWindow({ sessionId, documentId }: { sessionId: string; documentId: string }) {
  const { error, messages, sendMessage, loadingHistory, sending } = useChat(sessionId, documentId);
  const [input, setInput] = useState("");
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const onSend = async (override?: string) => {
    const value = (override ?? input).trim();
    if (!value || sending || loadingHistory || !sessionId || sessionId === "new") return;
    if (!await sendMessage(value)) {
      if (override && !input) setInput(override);
      return;
    }
    setInput("");
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }
  };

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, sending]);

  const handleInput = (event: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInput(event.target.value);
    const target = event.target;
    target.style.height = "auto";
    target.style.height = `${Math.min(target.scrollHeight, 112)}px`;
  };

  const empty = !error && !loadingHistory && messages.length === 0 && !sending;
  const canSend = input.trim().length > 0 && !sending && !loadingHistory;

  return (
    <div style={{ height: "100%", display: "flex", flexDirection: "column" }}>
      <div
        ref={scrollRef}
        style={{
          flex: 1,
          overflowY: "auto",
          padding: 16,
          backgroundColor: "var(--bg-page)"
        }}
      >
        {loadingHistory ? (
          <p style={{ fontSize: 14, color: "var(--text-muted)" }}>Loading conversation...</p>
        ) : null}

        {empty ? (
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              minHeight: "100%",
              textAlign: "center",
              padding: "40px 16px"
            }}
          >
            <div
              style={{
                width: 56,
                height: 56,
                backgroundColor: "var(--accent)",
                borderRadius: 14,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                marginBottom: 16
              }}
            >
              <ShieldCheck size={28} color="var(--accent-fg)" />
            </div>
            <p style={{ fontSize: 18, fontWeight: 700, color: "var(--text-primary)" }}>Warranty AI</p>
            <p style={{ fontSize: 14, color: "var(--text-muted)", marginTop: 8, marginBottom: 20 }}>
              Ask about warranty coverage for any certified vehicle
            </p>
            <div style={{ display: "flex", flexDirection: "column", gap: 8, maxWidth: 480, width: "100%" }}>
              {SUGGESTIONS.map((text) => (
                <button
                  key={text}
                  type="button"
                  onClick={() => onSend(text)}
                  style={{
                    border: "1px solid var(--border)",
                    backgroundColor: "var(--bg-surface)",
                    color: "var(--text-primary)",
                    padding: "8px 14px",
                    borderRadius: 99,
                    fontSize: 13,
                    cursor: "pointer",
                    textAlign: "left"
                  }}
                >
                  {text}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {messages.map((message: any, index: number) => (
          <MessageBubble
            key={index}
            role={message.role}
            content={message.content}
            timestamp={formatTime(message.createdAt)}
            confidenceScore={
              message.role === "assistant" ? Number(message.confidenceScore || 0) : undefined
            }
            evidenceJson={message.role === "assistant" ? message.evidenceJson : undefined}
          />
        ))}

        {sending ? (
          <div className="animate-slide-in" style={{ display: "flex", gap: 10, marginTop: 8 }}>
            <div
              style={{
                width: 28,
                height: 28,
                backgroundColor: "var(--bg-page)",
                borderRadius: "50%",
                display: "flex",
                alignItems: "center",
                justifyContent: "center"
              }}
            >
              <ShieldCheck size={14} color="var(--accent)" />
            </div>
            <div
              style={{
                backgroundColor: "var(--bg-surface)",
                border: "1px solid var(--border)",
                borderRadius: 18,
                padding: "12px 16px",
                fontSize: 13,
                color: "var(--text-muted)"
              }}
            >
              Assistant is thinking...
            </div>
          </div>
        ) : null}
      </div>

      {error && <p className="notice" role="alert">{error}</p>}
      <div
        style={{
          backgroundColor: "var(--bg-surface)",
          borderTop: "1px solid var(--border)",
          padding: "12px 16px",
          display: "flex",
          alignItems: "flex-end",
          gap: 10
        }}
      >
        <textarea
          aria-label="Warranty question" ref={textareaRef}
          value={input} readOnly={sending}
          onChange={handleInput}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault();
              onSend();
            }
          }}
          rows={1}
          placeholder="Ask about warranty coverage..."
          style={{
            flex: 1,
            border: "1px solid var(--border)",
            borderRadius: 12,
            padding: "10px 14px",
            fontSize: 14,
            resize: "none",
            outline: "none",
            fontFamily: "inherit", background: "var(--bg-sunk)", minWidth: 0,
            maxHeight: 112
          }}
          onFocus={(e) => {
            e.target.style.borderColor = "var(--accent)";
            e.target.style.boxShadow = "0 0 0 3px var(--accent-soft)";
          }}
          onBlur={(e) => {
            e.target.style.borderColor = "var(--border)";
            e.target.style.boxShadow = "none";
          }}
        />
        <button
          type="button"
          onClick={() => onSend()}
          aria-label="Send question" disabled={!canSend}
          style={{
            width: 40,
            height: 40,
            borderRadius: "50%",
            border: "none",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0,
            cursor: canSend ? "pointer" : "not-allowed",
            backgroundColor: canSend ? "var(--accent)" : "var(--bg-raised)"
          }}
        >
          <ArrowUp size={18} color={canSend ? "var(--accent-fg)" : "var(--text-muted)"} />
        </button>
      </div>
    </div>
  );
}
