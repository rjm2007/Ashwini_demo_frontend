"use client";

import { useState, useMemo, useSyncExternalStore } from "react";
import type { PipelineEvent } from "../../lib/types";
import type { DocumentMasterSchema } from "../../lib/types";
import { buildStages, getActiveStage } from "./stageModel";
import type { StageId } from "./stageModel";
import PipelineRail from "./PipelineRail";
import dynamic from "next/dynamic";
const preference = "(prefers-reduced-motion: reduce)";
function watchMotion(notify: () => void) {
  const media = window.matchMedia(preference);
  media.addEventListener("change", notify);
  return () => media.removeEventListener("change", notify);
}

const StageCanvas = dynamic(() => import("./StageCanvas"), {
  loading: () => <p className="p-5 animate-breathe">Loading stage…</p>,
});

interface PipelineTabProps {
  events: PipelineEvent[];
  processingStatus: string;
  repository: string;
  masterSchema?: DocumentMasterSchema | null;
  filename?: string;
  docId?: string;
  onViewSummary?: () => void;
  onAskQuestions?: () => void;
}

export default function PipelineTab({
  events,
  processingStatus,
  repository,
  masterSchema,
  filename,
  docId,
  onViewSummary,
  onAskQuestions,
}: PipelineTabProps) {
  const reduced = useSyncExternalStore(watchMotion, () => window.matchMedia(preference).matches, () => true);
  const stages = useMemo(
    () => buildStages(events, processingStatus),
    [events, processingStatus]
  );

  const autoActive = useMemo(() => getActiveStage(stages), [stages]);
  const [manualStage, setManualStage] = useState<StageId | null>(null);

  // If user clicks a stage in the rail, show that visual; otherwise follow auto
  const displayStage = manualStage
    ? stages.find((s) => s.id === manualStage) ?? autoActive
    : autoActive;

  const handleStageClick = (id: StageId) => {
    setManualStage((prev) => (prev === id ? null : id));
  };

  return (
    <div className="flex-col md:flex-row"
      style={{
        display: "flex",
        height: "100%",
        minHeight: 0,
      }}
    >
      {/* Left: Processing Pipeline rail */}
      <PipelineRail
        stages={stages}
        activeStageId={displayStage?.id ?? null}
        onStageClick={handleStageClick}
        processingStatus={processingStatus}
        repository={repository}
      />

      {/* Right: Stage Canvas (animated visuals) */}
      {reduced ? (
        <section className="flex-1 p-6 overflow-auto">
          <h3 className="font-semibold mb-3">{displayStage?.label}</h3>
          <p>{displayStage?.status}</p>
          {displayStage?.subSteps.map(step => <p className="mt-2" key={step.id}>{step.step_label} · {step.status}</p>)}
          {processingStatus === "processing_complete" && onViewSummary && <button className="action mt-4" onClick={onViewSummary}>View coverage</button>}
        </section>
      ) : <StageCanvas
        activeStage={displayStage}
        stages={stages}
        masterSchema={masterSchema}
        filename={filename}
        docId={docId}
        onViewSummary={onViewSummary}
        onAskQuestions={onAskQuestions}
      />}
    </div>
  );
}
