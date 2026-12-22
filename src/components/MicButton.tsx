"use client";

import { useEffect, useRef, useState } from "react";
import { Mic, Square, Loader2 } from "lucide-react";
import api, { apiMessage } from "@/lib/api";

const noSpeech = "We didn't hear anything, please try again";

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
  // Recording and translation can outlive several edits to the form.
  const deliver = useRef(onTranscribed);
  useEffect(() => {
    deliver.current = onTranscribed;
  }, [onTranscribed]);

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
    if (window.isSecureContext === false) {
      setError("Open this page over HTTPS to use the microphone, or type the problem here.");
      return;
    }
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
      // Permission may arrive after the driver cancels or leaves the form.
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
            setError(noSpeech);
            return;
          }
          const type = capture.mimeType || chunks[0].type || "audio/webm";
          const extension = type.includes("mp4") ? "mp4" : type.includes("ogg") ? "ogg" : "webm";
          const data = new FormData();
          data.append("file", new Blob(chunks, { type }), "defect-description." + extension);
          const res = await api.post<{ text: string }>("/defects/voice-translate", data, { signal, timeout: 90_000 });
          if (signal.aborted) return;
          const text = res.data?.text?.trim();
          if (text) deliver.current(text);
          else setError(noSpeech);
        } catch (err) {
          if (!signal.aborted) {
            const message = apiMessage(err);
            setError(/no (speech|audio|voice)|nothing (was )?heard|empty transcript/i.test(message) ? noSpeech : message);
          }
        } finally {
          if (!signal.aborted) reset();
        }
      };
      capture.start();
      setPhase("recording");
    } catch (err) {
      if (stream) release(stream);
      if (signal.aborted) return;
      const reason = err && typeof err === "object" && "name" in err ? err.name : "";
      if (reason === "NotAllowedError" || reason === "SecurityError") {
        setError("Microphone blocked. In your browser’s site settings, set Microphone to Allow. On a phone, also check the browser’s microphone permission in Settings.");
      } else {
        setError("Microphone unavailable. Check that it’s connected and isn’t in use by another app, or type the problem here.");
      }
      reset();
    }
  }

  const recording = phase === "recording";
  const busy = phase === "requesting" || phase === "transcribing";
  return (
    <div className="dictation">
      <span role="status" aria-live="polite" aria-atomic="true">
        {recording ? "Listening…" : phase === "requesting" ? "Waiting for permission…" : busy ? "Turning speech into text…" : null}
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
