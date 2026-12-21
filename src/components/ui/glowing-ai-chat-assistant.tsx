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
  const dialog = useRef<HTMLDialogElement>(null);
  const [message, setMessage] = useState("");
  // Evidence opens in a portal on document.body. A modal dialog would make the PDF inert.
  useEffect(() => {
    function dismiss(e: KeyboardEvent) {
      if (e.key === "Escape" && dialog.current?.open && !document.querySelector('[aria-label="Warranty PDF"]')) {
        dialog.current.close();
      }
    }
    window.addEventListener("keydown", dismiss);
    return () => window.removeEventListener("keydown", dismiss);
  }, []);
  async function send() {
    if (disabled || !message.trim()) return;
    if (await onSendMessage(message)) setMessage("");
  }
  return <>
    <button ref={triggerRef} className="action analyst-trigger" aria-label="Ask about this warranty" aria-haspopup="dialog"
      onClick={() => { onOpen(); dialog.current?.show(); dialog.current?.querySelector("textarea")?.focus(); }}>
      <MessageSquare size={20} />Ask Fixyee
    </button>
    <dialog ref={dialog} className="analyst" aria-label={headerLabel}
      onClose={() => triggerRef?.current?.focus({ preventScroll: true })}
      onClick={e => { if (e.target === dialog.current) dialog.current.close(); }}>
      <div className="analyst-panel">
        <header>
          <MessageSquare className="text-[var(--accent)] shrink-0" />
          <div className="min-w-0 flex-1"><h2 className="font-semibold">{headerLabel}</h2>
            <p className="text-xs truncate text-[var(--text-muted)]">{modelBadge}</p>
          </div>
          <button className="icon-button" aria-label="Close warranty chat" onClick={() => dialog.current?.close()}><X size={19} /></button>
        </header>
        {messages}
        <footer>
          <textarea className="max-sm:text-base" aria-label="Ask a warranty question" rows={2} readOnly={disabled} value={message}
            placeholder="Ask about coverage or limits…" onChange={e => setMessage(e.target.value)}
            onKeyDown={e => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                send();
              }
            }} />
          <button className="action" aria-label="Send question" onClick={send} disabled={disabled || !message.trim()}><Send size={17} /></button>
        </footer>
      </div>
    </dialog>
  </>;
}
