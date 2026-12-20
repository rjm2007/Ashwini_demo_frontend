"use client";

import { useEffect, useState } from "react";
import { getChatSession, sendChatMessage } from "../lib/api";

export function useChat(sessionId: string, documentId: string) {
  const [messages, setMessages] = useState<any[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    // This function loads messages whenever session id changes.
    if (!documentId || !sessionId || sessionId === "new") {
      return;
    }
    let active = true;
    setLoadingHistory(true);
    getChatSession(sessionId)
      .then((response) => { if (active) setMessages(response.data.messages || []); })
      .catch(err => { if (active) setError(String(err.response?.data?.message || "Could not load this chat.")); })
      .finally(() => { if (active) setLoadingHistory(false); });
    return () => { active = false; };
  }, [sessionId, documentId]);

  const sendMessage = async (content: string) => {
    // This function sends question and appends assistant response.
    setSending(true);
    setError("");
    try {
      const response = await sendChatMessage(sessionId, content, documentId);
      setMessages((prev) => [...prev, { role: "user", content }, response.data.assistantMessage ?? response.data]);
      return true;
    } catch (err: any) {
      setError(String(err.response?.data?.message || "Could not send your question."));
      return false;
    } finally {
      setSending(false);
    }
  };

  return { error, messages, sendMessage, loadingHistory, sending };
}
