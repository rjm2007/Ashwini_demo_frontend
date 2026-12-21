"use client";

import { useEffect, useRef } from "react";

export default function SchemaJsonPanel({
  schema,
  onClose,
}: {
  schema: unknown;
  onClose: () => void;
}) {
  const panel = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    panel.current?.showModal();
  }, []);

  return (
    <dialog
      ref={panel}
      aria-labelledby="schema-title"
      onClose={onClose}
      onClick={event => { if (event.target === panel.current) panel.current.close(); }}
      className="!m-0 !ml-auto h-dvh w-[min(560px,100%)] max-h-none max-w-full !rounded-none"
    >
      <div className="min-h-full px-5 pb-5">
        <header className="sticky top-0 mb-4 flex items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--bg-surface)] py-3">
          <h2 id="schema-title" className="font-semibold">Raw schema JSON</h2>
          <button type="button" className="px-3 py-2 text-[var(--accent)]" onClick={() => panel.current?.close()}>
            Close
          </button>
        </header>
        <pre className="mono whitespace-pre-wrap text-xs [overflow-wrap:anywhere]">{JSON.stringify(schema, null, 2)}</pre>
      </div>
    </dialog>
  );
}
