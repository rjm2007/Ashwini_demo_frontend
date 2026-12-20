import { Check, Clock3, X, Loader2 } from "lucide-react";
import type { DocumentItem, PipelineEvent } from "@/lib/types";
import { buildStages } from "./stageModel";
import "./timeline.css";

const steps = ["Parse", "Classify", "Human review", "Extract", "Index"];
const progress: Record<string, number> = {
  uploaded: 0, parsing: 0, structuring: 1, classifying: 1, awaiting_certification: 2,
  ready_for_review: 2, schema_extraction: 3, embedding: 4, processing_complete: 5,
};
const stageIndex: Record<string, number> = { received: 0, parsing: 0, structure: 1, sections: 1, schema: 3, embeddings: 4, indexing: 4 };

export default function Timeline({ doc, events = [] }: { doc?: DocumentItem; events?: PipelineEvent[] }) {
  const status = doc?.processingStatus || "";
  const rejected = doc?.currentRepository === "rejected";
  const certified = doc?.currentRepository === "certified";
  const failed = status === "failed";
  const stages = buildStages(events, status);
  const failedStage = stages.find(s => s.id !== "complete" && s.status === "failed");
  const active = stages.filter(s => s.subSteps.length && s.status === "running")
    .map(s => stageIndex[s.id]).filter(i => i < 2 || certified);
  // Review is a repository decision. Event progress alone never approves a document.
  const position = rejected ? 2 : failed ? (failedStage ? stageIndex[failedStage.id] : -1)
    : certified ? Math.max(3, progress[status] ?? 3, ...active)
    : Math.min(2, Math.max(progress[status] ?? -1, ...active));
  return <div className="process">
    <ol aria-label="Warranty processing" aria-live="polite">
      {steps.map((step, i) => {
        const current = position === i;
        const bad = current && (failed || rejected);
        const done = i < position;
        const state = done ? "Done" : bad ? (rejected ? "Rejected" : "Failed") : current ? (i === 2 ? "Pending" : "Running") : "Waiting";
        const Icon = done ? Check : bad ? X : i === 2 ? Clock3 : Loader2;
        return <li key={step} data-state={state} aria-current={current ? "step" : undefined}>
          <span key={state}>{done || current ? <Icon size={17} className={state === "Running" ? "animate-spin" : ""} /> : i + 1}</span>
          <b>{step}</b>{doc && <small>{state}</small>}
        </li>;
      })}
    </ol>
    {failed && position < 0 && <div className="notice" role="alert">Processing failed. Open the document for details.</div>}
  </div>;
}
