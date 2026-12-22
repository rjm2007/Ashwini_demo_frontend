"use client";
import { useId, useEffect, useState, useRef, type ReactNode } from "react";
import { FileText, X, Minus, Plus, Download, LockKeyhole } from "lucide-react";
import { samplePdf, docTitle, type Warranty } from "@/mocks/regularExtended";

export async function openPdf(bytes: ArrayBuffer, skip?: () => boolean) {
  const pdf = await import("pdfjs-dist");
  if (skip?.()) return null;
  pdf.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
  return pdf.getDocument({ data: bytes, useSystemFonts: true, isEvalSupported: false });
}
export function Sheet({ doc, quote, zoom = 1 }: { doc: Warranty; quote?: string; zoom?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [state, set] = useState<"loading" | "ready" | "missing" | "error">("loading");
  useEffect(() => {
    let disposed = false,
      task: Awaited<ReturnType<typeof openPdf>>;
    async function render() {
      task = await openPdf(samplePdf(doc), () => disposed);
      if (!task) return;
      const pdf = await task.promise,
        page = await pdf.getPage(1);
      if (disposed) return;
      const viewport = page.getViewport({ scale: 2.5 });
      const canvas = ref.current;
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      const ctx = canvas.getContext("2d");
      await page.render({ canvasContext: ctx, viewport }).promise;
      if (disposed) return;
      let found = !quote;
      if (quote) {
        const text = await page.getTextContent();
        for (const line of text.items) {
          if (!("str" in line) || !line.str.includes(quote)) continue;
          const [x, y] = viewport.convertToViewportPoint(line.transform[4], line.transform[5]);
          const h = line.height * viewport.scale;
          ctx.globalCompositeOperation = "multiply";
          ctx.fillStyle = "#ffeb75";
          ctx.fillRect(x - 4, y - h, line.width * viewport.scale + 8, h * 1.35);
          found = true;
        }
      }
      if (!disposed) set(found ? "ready" : "missing");
    }
    render().catch(() => {
      if (!disposed) set("error");
    });
    return () => {
      disposed = true;
      void task?.destroy();
    };
  }, [doc, quote]);
  return (
    <>
      {state === "loading" ? (
        <p role="status">Opening PDF…</p>
      ) : state === "error" ? (
        <p role="alert">We couldn't open this PDF.</p>
      ) : quote ? (
        <p className="wa-caption">
          {state === "ready"
            ? "Quote highlighted on page 1"
            : "Couldn't find the exact words on this page — showing the cited page"}
        </p>
      ) : null}
      <canvas
        aria-label={docTitle(doc) + " · page 1"}
        ref={ref}
        style={{
          width: 100 * zoom + "%",
          maxWidth: "none",
          display: state === "loading" || state === "error" ? "none" : "block",
        }}
      />
    </>
  );
}
function download(doc: Warranty) {
  const url = URL.createObjectURL(new Blob([samplePdf(doc)], { type: "application/pdf" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = docTitle(doc) + ".pdf";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
export function ViewPdf({
  doc,
  quote,
  children = "View PDF",
  className = "wa-btn",
}: {
  doc: Warranty;
  quote?: string;
  children?: ReactNode;
  className?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null),
    trigger = useRef<HTMLButtonElement>(null),
    close = useRef<HTMLButtonElement>(null),
    title = useId();
  const [open, set] = useState(false),
    [zoom, change] = useState(1),
    pinch = useRef(0);
  const scale = (n: number) => change(Math.min(4, Math.max(1, n)));
  useEffect(() => {
    if (open) {
      dialog.current.showModal();
      close.current.focus();
    }
  }, [open]);
  return (
    <>
      <button
        className={className}
        type="button"
        ref={trigger}
        onClick={() => {
          change(1);
          set(true);
        }}
      >
        <FileText size={16} />
        {children}
      </button>
      {open && (
        <dialog
          className="wa-pdf"
          role="dialog"
          aria-modal="true"
          aria-labelledby={title}
          ref={dialog}
          onClose={() => {
            set(false);
            trigger.current?.focus();
          }}
          onKeyDown={(e) => {
            if (e.key !== "Tab") return;
            const buttons = Array.from(dialog.current.querySelectorAll<HTMLButtonElement>("button:enabled"));
            const i = buttons.indexOf(document.activeElement as HTMLButtonElement);
            e.preventDefault();
            buttons[(i + (e.shiftKey ? -1 : 1) + buttons.length) % buttons.length].focus();
          }}
        >
          <div className="wa-pdf-bar">
            <button ref={close} aria-label="Close PDF" onClick={() => dialog.current.close()}>
              <X size={20} />
            </button>
            <strong id={title}>
              <span>{docTitle(doc)}</span>
              {doc.warrantyKind === "extended" && <LockKeyhole size={14} />} · page 1
            </strong>
            <button disabled={zoom <= 1} aria-label="Zoom out" onClick={() => scale(zoom - 0.25)}>
              <Minus size={18} />
            </button>
            <button disabled={zoom >= 4} aria-label="Zoom in" onClick={() => scale(zoom + 0.25)}>
              <Plus size={18} />
            </button>
            <button onClick={() => download(doc)} aria-label="Download">
              <Download size={18} />
              <span>Download</span>
            </button>
          </div>
          <div
            className="wa-pdf-body"
            onTouchStart={(e) => {
              const [a, b] = Array.from(e.touches);
              if (b) pinch.current = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) / zoom;
            }}
            onTouchMove={(e) => {
              const [a, b] = Array.from(e.touches);
              if (b && pinch.current)
                scale(Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) / pinch.current);
            }}
          >
            <Sheet doc={doc} quote={quote} zoom={zoom} />
          </div>
        </dialog>
      )}
    </>
  );
}
