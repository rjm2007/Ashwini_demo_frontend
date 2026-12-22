"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { MessageSquare, Send, X } from "lucide-react";

interface FloatingAiAssistantProps {
  triggerRef?: React.RefObject<HTMLButtonElement>;
  messages?: ReactNode;
  onOpen: () => void;
  onSendMessage: (message: string) => Promise<boolean>;
  headerLabel?: string;
  modelBadge?: string;
  disabled?: boolean;
}

export function FloatingAiAssistant({ triggerRef, messages, onOpen, onSendMessage, headerLabel, modelBadge, disabled }: FloatingAiAssistantProps) {
  const button = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  function close() {
    setOpen(false);
    (triggerRef ?? button).current?.focus({ preventScroll: true });
  }
  // Keep the document and evidence viewer interactive while the conversation is docked.
  useEffect(() => {
    if (!open) return;
    input.current?.focus({ preventScroll: true });
    function dismiss(e: KeyboardEvent) {
      if (e.key === "Escape" && !document.querySelector('dialog[open], [aria-label="Warranty PDF"]')) close();
    }
    window.addEventListener("keydown", dismiss);
    return () => window.removeEventListener("keydown", dismiss);
  }, [open]);
  async function send() {
    if (disabled || !message.trim()) return;
    const question = message;
    setMessage("");
    if (!(await onSendMessage(question))) setMessage(question);
  }
  return <>
    <button ref={triggerRef ?? button} type="button" className="action analyst-trigger" aria-label="Ask about this warranty"
      aria-haspopup="dialog" aria-controls="warranty-chat" aria-expanded={open}
      onClick={() => { onOpen(); setOpen(true); input.current?.focus({ preventScroll: true }); }}>
      <MessageSquare size={20} />Ask Warranty AI
    </button>
    <aside id="warranty-chat" role="dialog" hidden={!open} className="analyst" aria-label={headerLabel}>
      <div className="analyst-panel">
        <header>
          <MessageSquare className="text-[var(--accent)] shrink-0" />
          <div className="min-w-0 flex-1"><h2 className="font-semibold">{headerLabel}</h2>
            <p className="text-xs truncate text-[var(--text-muted)]">{modelBadge}</p>
          </div>
          <button type="button" className="icon-button" aria-label="Close warranty chat" onClick={close}><X size={19} /></button>
        </header>
        {messages}
        <footer>
          <textarea ref={input} className="max-sm:text-base" aria-label="Ask a warranty question" rows={2} readOnly={disabled} value={message}
            placeholder="Ask about coverage or limits…" onChange={e => setMessage(e.target.value)}
            onKeyDown={e => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                send();
              }
            }} />
          <button type="button" className="action" aria-label="Send question" onClick={send} disabled={disabled || !message.trim()}><Send size={17} /></button>
        </footer>
      </div>
    </aside>
  </>;
}
