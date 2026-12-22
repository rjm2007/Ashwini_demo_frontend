"use client";
import { useId, useEffect, useState, useRef, type ReactNode } from "react";
import { FileText, X, Minus, Plus, Download, LockKeyhole } from "lucide-react";
import { docTitle, type Warranty } from "@/lib/warranty";
import api, { apiMessage } from "@/lib/api";
import { isAxiosError } from "axios";
import type { PDFDocumentProxy } from "pdfjs-dist";

type PdfDoc = Pick<Warranty, "documentId" | "warrantyKind" | "make" | "model" | "year" | "years"> & {
  originalFilename?: string;
};

export async function openPdf(bytes: ArrayBuffer, skip?: () => boolean) {
  const pdf = await import("pdfjs-dist");
  if (skip?.()) return null;
  pdf.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
  return pdf.getDocument({ data: bytes, useSystemFonts: true, isEvalSupported: false });
}
function normalize(value: string) {
  return value
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, "");
}

export function Sheet({
  doc,
  quote,
  zoom = 1,
  page = 1,
  onData,
}: {
  doc: PdfDoc;
  quote?: string;
  zoom?: number;
  page?: number;
  onData?: (file: ArrayBuffer) => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [file, load] = useState<PDFDocumentProxy>(null);
  const [number, move] = useState(page || 1);
  const [citedPage, cite] = useState<number | null>(page);
  const [state, set] = useState<"loading" | "ready" | "missing">("loading");
  const [error, fail] = useState("");
  useEffect(() => {
    let disposed = false,
      task: Awaited<ReturnType<typeof openPdf>>;
    const controller = new AbortController();
    load(null);
    fail("");
    set("loading");
    async function fetchFile() {
      const { data } = await api.get<ArrayBuffer>("/documents/" + encodeURIComponent(doc.documentId) + "/file", {
        responseType: "arraybuffer",
        signal: controller.signal,
        fresh: true,
      });
      if (disposed) return;
      onData?.(data);
      task = await openPdf(data.slice(0), () => disposed);
      if (!task) return;
      const pdf = await task.promise;
      if (!disposed) {
        let target = page;
        // An older stored exclusion can have exact words but no reliable page.
        // Search only on open and only when the server did not supply a page.
        if (!target && quote) {
          const needle = normalize(quote);
          for (let i = 1; needle && !disposed && i <= pdf.numPages; i++) {
            const text = await (await pdf.getPage(i)).getTextContent();
            const words = text.items.map((item) => ("str" in item ? item.str : "")).join("");
            if (normalize(words).includes(needle)) {
              target = i;
              break;
            }
          }
        }
        if (disposed) return;
        cite(target);
        move(Math.max(1, Math.min(pdf.numPages, target || 1)));
        load(pdf);
      }
    }
    fetchFile().catch((e) => {
      if (disposed) return;
      let message = "";
      if (isAxiosError(e) && e.response?.data instanceof ArrayBuffer) {
        try {
          message = JSON.parse(new TextDecoder().decode(e.response.data)).message;
        } catch {}
      }
      fail(message || (isAxiosError(e) ? apiMessage(e) : "We couldn't open this PDF."));
    });
    return () => {
      disposed = true;
      controller.abort();
      void task?.destroy();
    };
  }, [doc.documentId, page, quote, onData]);
  useEffect(() => {
    if (!file) return;
    let disposed = false,
      cancel: () => void;
    set("loading");
    fail("");
    async function render() {
      const sheet = await file.getPage(number);
      if (disposed) return;
      const viewport = sheet.getViewport({ scale: 2.5 });
      const canvas = ref.current;
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      const ctx = canvas.getContext("2d");
      const job = sheet.render({ canvasContext: ctx, viewport });
      cancel = () => job.cancel();
      await job.promise;
      if (disposed) return;
      let found = !quote || number !== citedPage;
      if (!found) {
        const text = await sheet.getTextContent();
        if (disposed) return;
        const parts = text.items.filter((item) => "str" in item);
        const target = normalize(quote);
        const strings = parts.map((item) => normalize(item.str));
        const start = target ? strings.join("").indexOf(target) : -1;
        if (start >= 0) {
          found = true;
          ctx.globalCompositeOperation = "multiply";
          ctx.fillStyle = "#ffeb75";
          let offset = 0;
          parts.forEach((line, index) => {
            const end = offset + strings[index].length;
            if (end > start && offset < start + target.length && strings[index].length) {
              const [x, y] = viewport.convertToViewportPoint(line.transform[4], line.transform[5]);
              const h = line.height * viewport.scale;
              ctx.fillRect(x - 2, y - h, line.width * viewport.scale + 4, h * 1.35);
            }
            offset = end;
          });
        }
      }
      if (!disposed) set(found ? "ready" : "missing");
    }
    render().catch(() => {
      if (!disposed) fail("We couldn't display this page.");
    });
    return () => {
      disposed = true;
      cancel?.();
    };
  }, [file, number, quote, citedPage]);
  return (
    <>
      {file?.numPages > 1 && (
        <div className="wa-actions">
          <button type="button" className="wa-btn" disabled={number <= 1} onClick={() => move(number - 1)}>
            Previous
          </button>
          <span>
            Page {number} of {file.numPages}
          </span>
          <button
            type="button"
            className="wa-btn"
            disabled={number >= file.numPages}
            onClick={() => move(number + 1)}
          >
            Next
          </button>
        </div>
      )}
      {error ? (
        <p role="alert">{error}</p>
      ) : state === "loading" ? (
        <p role="status">Opening PDF…</p>
      ) : quote && !citedPage ? (
        <p className="wa-caption">Couldn't find the quoted words in this PDF.</p>
      ) : quote && number === citedPage ? (
        <p className="wa-caption">
          {state === "ready"
            ? "Quote highlighted on page " + number
            : "Couldn't find the exact words on this page — showing the cited page"}
        </p>
      ) : null}
      <canvas
        aria-label={docTitle(doc) + " · page " + number}
        ref={ref}
        style={{
          width: 100 * zoom + "%",
          maxWidth: "none",
          display: state === "loading" || error ? "none" : "block",
        }}
      />
    </>
  );
}
function download(doc: PdfDoc, file: ArrayBuffer) {
  const url = URL.createObjectURL(new Blob([file], { type: "application/pdf" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = doc.originalFilename || docTitle(doc) + ".pdf";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
export function ViewPdf({
  doc,
  quote,
  page = 1,
  children = "View PDF",
  className = "wa-btn",
}: {
  doc: PdfDoc;
  page?: number;
  quote?: string;
  children?: ReactNode;
  className?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null),
    trigger = useRef<HTMLButtonElement>(null),
    close = useRef<HTMLButtonElement>(null),
    title = useId();
  const [file, save] = useState<ArrayBuffer>(null);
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
            save(null);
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
              {doc.warrantyKind === "extended" && <LockKeyhole size={14} />}
            </strong>
            <button disabled={zoom <= 1} aria-label="Zoom out" onClick={() => scale(zoom - 0.25)}>
              <Minus size={18} />
            </button>
            <button disabled={zoom >= 4} aria-label="Zoom in" onClick={() => scale(zoom + 0.25)}>
              <Plus size={18} />
            </button>
            <button disabled={!file} onClick={() => download(doc, file)} aria-label="Download">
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
            <Sheet doc={doc} page={page} onData={save} quote={quote} zoom={zoom} />
          </div>
        </dialog>
      )}
    </>
  );
}
