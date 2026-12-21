"use client";

import { useEffect, useRef, useState } from "react";
import { Mic, Square, Loader2 } from "lucide-react";
import api from "@/lib/api";

type Phase = "idle" | "requesting" | "recording" | "transcribing";

function release(stream: MediaStream) {
  stream.getTracks().forEach(track => track.stop());
}

export default function MicButton({ onTranscribed, onBusyChange }: {
  onTranscribed: (text: string) => void;
  onBusyChange: (busy: boolean) => void;
}) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState("");
  const active = useRef<AbortController | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);

  function cancel() {
    active.current?.abort();
    active.current = null;
    const current = recorder.current;
    recorder.current = null;
    if (!current) return;
    current.onstop = current.ondataavailable = current.onerror = null;
    if (current.state !== "inactive") current.stop();
    release(current.stream);
  }

  useEffect(() => cancel, []);

  function reset() {
    cancel();
    setPhase("idle");
    onBusyChange(false);
  }

  async function record() {
    if (active.current) return;
    setError("");
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      setError("Voice input is unavailable in this browser. Type the problem instead.");
      return;
    }
    const operation = new AbortController();
    active.current = operation;
    const { signal } = operation;
    setPhase("requesting");
    onBusyChange(true);
    let stream: MediaStream | undefined;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      // Permission may be granted after the user closes the dialog.
      if (signal.aborted) { release(stream); return; }
      const capture = new MediaRecorder(stream);
      recorder.current = capture;
      const chunks: Blob[] = [];
      capture.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
      capture.onerror = () => {
        setError("Recording interrupted. Try again or type the problem.");
        reset();
      };
      capture.onstop = async () => {
        release(capture.stream);
        recorder.current = null;
        if (signal.aborted) return;
        setPhase("transcribing");
        try {
          if (!chunks.length) {
            setError("No audio recorded. Try again.");
            return;
          }
          const type = capture.mimeType || chunks[0].type || "audio/webm";
          const extension = type.includes("mp4") ? "mp4" : type.includes("ogg") ? "ogg" : "webm";
          const data = new FormData();
          data.append("file", new Blob(chunks, { type }), "defect-description." + extension);
          const res = await api.post("/defects/voice-translate", data, { signal, timeout: 90_000 });
          if (signal.aborted) return;
          const text = res.data?.text?.trim();
          if (text) onTranscribed(text);
          else setError("No speech detected. Try again or type the problem.");
        } catch (err: any) {
          if (!signal.aborted) setError(String(err.response?.data?.message || "Could not transcribe the recording."));
        } finally {
          if (!signal.aborted) reset();
        }
      };
      capture.start();
      setPhase("recording");
    } catch {
      if (stream) release(stream);
      if (signal.aborted) return;
      setError("Microphone unavailable. Allow microphone access or type the problem.");
      reset();
    }
  }

  const recording = phase === "recording";
  const busy = phase === "requesting" || phase === "transcribing";
  return (
    <div className="dictation">
      <span role="status">
        {recording ? "Recording…" : phase === "requesting" ? "Waiting for permission…" : busy ? "Transcribing…" : null}
      </span>
      <button type="button" className={recording ? "recording" : undefined}
        aria-label={recording ? "Stop recording" : busy ? "Cancel dictation" : "Record defect description"}
        onClick={() => {
          if (busy) reset();
          else if (!recording) void record();
          else if (recorder.current?.state === "recording") recorder.current.stop();
        }}>
        {busy ? <Loader2 size={15} className="animate-spin" /> : recording ? <Square size={13} /> : <Mic size={16} />}
        {recording ? "Stop" : busy ? "Cancel" : "Dictate"}
      </button>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
