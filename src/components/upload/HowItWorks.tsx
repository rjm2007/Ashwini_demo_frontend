import { useDocument } from "@/hooks/useDocument";
import { usePipelineEvents } from "@/hooks/usePipelineEvents";
import Timeline from "../pipeline/Timeline";

function LiveUpload({ id }: { id: string }) {
  const { doc, error } = useDocument(id);
  const { events, error: eventError } = usePipelineEvents(id, doc?.processingStatus || "", doc?.currentRepository === "certified");
  return <>
    {(error || eventError) && <div className="notice" role="alert">{error || eventError}</div>}
    {!doc && !error && <p role="status">Loading progress…</p>}
    {doc && <Timeline doc={doc} events={events} />}
  </>;
}

export default function HowItWorks({ id }: { id?: string }) {
  return <section className="card p-5">
    <h2 className="font-semibold">{id ? "Processing progress" : "How your warranty is processed"}</h2>
    {id ? <LiveUpload id={id} /> : <Timeline />}
    <p className="text-[var(--text-muted)] text-[13px]">A reviewer accepts or rejects each warranty. Approved files become available for defect checks after indexing.</p>
  </section>;
}
