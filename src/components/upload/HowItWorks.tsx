import { useDocument } from "@/hooks/useDocument";
import { usePipelineEvents } from "@/hooks/usePipelineEvents";
import Timeline from "../pipeline/Timeline";

function LiveUpload({ id }: { id: string }) {
  const { doc, error } = useDocument(id);
  const { events, error: eventError } = usePipelineEvents(id, doc?.processingStatus || "", doc?.currentRepository === "certified", doc?.currentRepository);
  return <>
    {(error || eventError) && <div className="notice" role="alert">{error || eventError}</div>}
    {!doc && !error && <p role="status">Loading progress…</p>}
    {doc && <Timeline doc={doc} events={events} />}
  </>;
}

export default function HowItWorks({ id }: { id?: string }) {
  if (!id) {
    return (
      <details className="upload-steps">
        <summary>How your warranty is processed</summary>
        <Timeline />
        <p>A reviewer checks the file before certification. Drivers can use it once indexing is complete.</p>
      </details>
    );
  }
  return (
    <section className="card p-5">
      <h2 className="font-semibold">Processing progress</h2>
      <LiveUpload id={id} />
    </section>
  );
}
