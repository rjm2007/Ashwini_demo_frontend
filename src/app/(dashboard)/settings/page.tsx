"use client";

import { useEffect, useState } from "react";
import { Sparkles, Save, Loader2, CheckCircle2 } from "lucide-react";
import { listVapiAgents, getVapiAgentPrompt, updateVapiAgentPrompt } from "@/lib/api";

import BandHeader from "@/components/layout/BandHeader";

const COLORS = {
  bgPage: "var(--bg-page)",
  bgCard: "var(--bg-surface)",
  border: "var(--border)",
  textPrimary: "var(--text-primary)",
  textSecondary: "var(--text-secondary)",
  accent: "var(--accent-hover)",
  accentSoft: "var(--accent-soft)",
  failed: "var(--state-failed)",
  failedSoft: "var(--error-bg)",
  done: "var(--state-done)",
};

interface VapiAgentOption {
  key: string;
  name: string;
  assistantId: string;
}

export default function SettingsPage() {
  const [loadingAgents, setLoadingAgents] = useState(true);
  const [agents, setAgents] = useState<VapiAgentOption[]>([]);
  const [selectedKey, setSelectedKey] = useState("");
  const [prompt, setPrompt] = useState("");
  const [loadingPrompt, setLoadingPrompt] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    listVapiAgents()
      .then((res) => {
        const list: VapiAgentOption[] = res.data || [];
        setAgents(list);
        if (list.length > 0) setSelectedKey(list[0].key);
      })
      .catch(err => setError(String(err.response?.data?.message || "Could not load the list of agents.")))
      .finally(() => setLoadingAgents(false));
  }, []);

  useEffect(() => {
    if (!selectedKey) return;
    setError("");
    setSaved(false);
    let active = true;
    setLoadingPrompt(true);
    setPrompt("");
    getVapiAgentPrompt(selectedKey)
      .then(res => { if (active) setPrompt(res.data?.prompt || ""); })
      .catch(err => { if (active) setError(String(err.response?.data?.message || "Could not load this prompt.")); })
      .finally(() => { if (active) setLoadingPrompt(false); });
    return () => { active = false; };
  }, [selectedKey]);

  const onSave = async () => {
    setSaving(true);
    setSaved(false);
    setError("");
    try {
      await updateVapiAgentPrompt(selectedKey, prompt);
      setSaved(true);
    } catch (err: any) {
      setError(err?.response?.data?.message || "Could not save this prompt to Vapi.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ minHeight: "100%", background: COLORS.bgPage }}>
      <BandHeader
        title="Settings"
        subtitle="Voice agents and the prompts they follow. Changes apply to the next call."
      />
      <div style={{ padding: "24px var(--gutter)", display: "flex", justifyContent: "center" }}>
      <div style={{ width: "100%", maxWidth: 900 }}>
        <div
          style={{
            background: COLORS.bgCard,
            borderRadius: 20,
            border: `1px solid ${COLORS.border}`,
            boxShadow: "0 1px 2px rgba(13,16,23,0.04), 0 8px 24px rgba(13,16,23,0.06)",
            padding: "clamp(16px, 3vw, 28px)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 8 }}>
            <div
              style={{
                width: 36, height: 36, borderRadius: 10, background: COLORS.accentSoft,
                display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
              }}
            >
              <Sparkles size={18} color={COLORS.accent} />
            </div>
            <h1 style={{ fontSize: 17, fontWeight: 700, color: COLORS.textPrimary, margin: 0 }}>
              Voice Agent Settings
            </h1>
          </div>

          <p style={{ fontSize: 13, color: COLORS.textSecondary, lineHeight: 1.5, margin: "8px 0 28px" }}>
            Edit a voice agent's system prompt here. Saving pushes the change live to Vapi —
            the agent will use the new prompt on its very next call.
          </p>

          <label style={{ display: "block", fontSize: 12, fontWeight: 600, color: COLORS.textSecondary, marginBottom: 6 }}>
            Agent
          </label>
          <select aria-label="Agent"
            value={selectedKey}
            onChange={(e) => setSelectedKey(e.target.value)}
            style={{
              width: "100%", padding: "9px 12px", fontSize: 13, borderRadius: 10,
              border: "1px solid var(--border-field)", color: COLORS.textPrimary, background: COLORS.bgCard,
              marginBottom: 20,
            }}
          >
            {agents.length === 0 && <option value="">{loadingAgents ? "Loading agents…" : "No agents configured"}</option>}
            {agents.map((a) => (
              <option key={a.key} value={a.key}>
                {a.name}
              </option>
            ))}
          </select>

          <label style={{ display: "block", fontSize: 12, fontWeight: 600, color: COLORS.textSecondary, marginBottom: 6 }}>
            System prompt
          </label>
          <div style={{ position: "relative" }}>
            <textarea aria-label="System prompt"
              value={prompt}
              onChange={(e) => {
                setPrompt(e.target.value);
                setSaved(false);
              }}
              disabled={loadingPrompt || !selectedKey}
              rows={12}
              style={{
                width: "100%", padding: 14, fontSize: 13, lineHeight: 1.6, fontFamily: "inherit",
                borderRadius: 12, border: "1px solid var(--border-field)", color: COLORS.textPrimary,
                background: loadingPrompt ? "var(--bg-raised)" : COLORS.bgCard, resize: "vertical", boxSizing: "border-box",
              }}
            />
            {loadingPrompt && (
              <div
                style={{
                  position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center",
                  background: "var(--bg-sunk)", borderRadius: 12,
                }}
              >
                <Loader2 size={22} color={COLORS.accent} className="animate-spin" />
              </div>
            )}
          </div>

          <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 12, marginTop: 16 }}>
            {saved && (
              <span style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 12, color: COLORS.done }}>
                <CheckCircle2 size={14} /> Saved to Vapi
              </span>
            )}
            <button
              type="button"
              onClick={onSave}
              disabled={saving || loadingPrompt || !selectedKey || !prompt.trim()}
              style={{
                display: "flex", alignItems: "center", gap: 6, padding: "9px 18px", fontSize: 13, fontWeight: 600,
                color: "var(--accent-fg)", background: COLORS.accent, border: "none", borderRadius: 10,
                cursor: saving || loadingPrompt ? "not-allowed" : "pointer",
                opacity: saving || loadingPrompt || !selectedKey || !prompt.trim() ? 0.6 : 1,
              }}
            >
              {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
              {saving ? "Saving…" : "Save to Vapi"}
            </button>
          </div>

          {error && (
            <div role="alert"
              style={{
                marginTop: 16, padding: "10px 14px", borderRadius: 10,
                background: COLORS.failedSoft, color: COLORS.failed, fontSize: 12.5,
              }}
            >
              {error}
            </div>
          )}
        </div>
      </div>
    </div>
    </div>
  );
}
