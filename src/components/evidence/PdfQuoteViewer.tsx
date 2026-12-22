"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, Loader2, X } from "lucide-react";
import api from "../../lib/api";

/** Docling bounding box in PDF points. */
export type PdfBox = { l: number; t: number; r: number; b: number; coord_origin?: string };

type Rect = { left: number; top: number; width: number; height: number };
type Found = "box" | "text" | "page" | null;

// PDF.js is ~1 MB: load it only when someone opens the viewer.
let pdfjsPromise: Promise<any> | null = null;
function loadPdfjs() {
  if (!pdfjsPromise) {
    pdfjsPromise = import("pdfjs-dist").then((pdfjs) => {
      // Served from /public (copied on `npm install`): bundling the pre-minified worker breaks Next 14's minifier.
      pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
      return pdfjs;
    });
  }
  return pdfjsPromise;
}

// One download per document per page view session.
const pdfCache = new Map<string, Promise<ArrayBuffer>>();
function fetchPdf(documentId: string) {
  if (!pdfCache.has(documentId)) {
    const p = api.get(`/documents/${documentId}/file`, { responseType: "arraybuffer" }).then((r) => r.data as ArrayBuffer);
    p.catch(() => pdfCache.delete(documentId));
    pdfCache.set(documentId, p);
  }
  return pdfCache.get(documentId)!;
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** Find the longest run of the quote's words on the page. Returns [start, end) in the normalized page text. */
function findQuote(pageNorm: string, quote: string): [number, number] | null {
  const words = norm(quote).split(" ").filter(Boolean).slice(0, 60);
  if (!words.length) return null;
  const whole = words.join(" ");
  const at = pageNorm.indexOf(whole);
  if (at >= 0) return [at, at + whole.length];
  for (let n = Math.min(words.length, 24); n >= 4; n--) {
    for (let i = 0; i + n <= words.length; i++) {
      const phrase = words.slice(i, i + n).join(" ");
      const idx = pageNorm.indexOf(phrase);
      if (idx >= 0) return [idx, idx + phrase.length];
    }
  }
  return null;
}

async function textRects(pdfjs: any, page: any, viewport: any, quote: string): Promise<Rect[]> {
  const content = await page.getTextContent();
  // Build the normalized page string, remembering which item each character came from.
  let text = "";
  const owner: number[] = [];
  content.items.forEach((item: any, i: number) => {
    const piece = norm(item.str || "");
    if (!piece) return;
    if (text) { text += " "; owner.push(-1); }
    for (const ch of piece) { text += ch; owner.push(i); }
  });
  const hit = findQuote(text, quote);
  if (!hit) return [];
  const items = new Set<number>();
  for (let k = hit[0]; k < hit[1]; k++) if (owner[k] >= 0) items.add(owner[k]);
  const rects: Rect[] = [];
  items.forEach((i) => {
    const item = content.items[i];
    const tx = pdfjs.Util.transform(viewport.transform, item.transform);
    const h = Math.hypot(tx[2], tx[3]) || 10;
    rects.push({ left: tx[4], top: tx[5] - h, width: Math.max(item.width * viewport.scale, 4), height: h * 1.15 });
  });
  return rects;
}

function boxRect(box: PdfBox, viewport: any, pageHeight: number): Rect {
  const s = viewport.scale;
  const topLeft = String(box.coord_origin || "TOPLEFT").toUpperCase() === "TOPLEFT";
  const top = topLeft ? box.t : pageHeight - box.t;
  const bottom = topLeft ? box.b : pageHeight - box.b;
  const pad = 3;
  return { left: box.l * s - pad, top: Math.min(top, bottom) * s - pad, width: (box.r - box.l) * s + pad * 2, height: Math.abs(bottom - top) * s + pad * 2 };
}

/**
 * Side panel that shows the warranty PDF at the clause's page and highlights the
 * quoted words (normal PDFs) or the table row (scanned PDFs, from Docling boxes).
 */
export default function PdfQuoteViewer({ documentId, page, quote, box, title, pdfData, onClose }: {
  pdfData?: ArrayBuffer;
  documentId: string;
  page?: number | null;
  quote?: string | null;
  box?: PdfBox | null;
  title?: string;
  onClose: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const highlightRef = useRef<HTMLDivElement>(null);
  const [doc, setDoc] = useState<any>(null);
  const [pageNo, setPageNo] = useState(Math.max(1, page || 1));
  const [rects, setRects] = useState<Rect[]>([]);
  const [found, setFound] = useState<Found>(null);
  const [error, setError] = useState("");
  const [rendering, setRendering] = useState(true);
  const searched = useRef(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([loadPdfjs(), pdfData ?? fetchPdf(documentId)])
      .then(([pdfjs, data]) => pdfjs.getDocument({ data: data.slice(0) }).promise)
      .then((d) => { if (!cancelled) setDoc(d); })
      .catch((e) => !cancelled && setError(String(e?.response?.data?.message || "Could not open the PDF.")));
    return () => { cancelled = true; };
  }, [documentId, pdfData]);

  const render = useCallback(async (n: number) => {
    if (!doc || !canvasRef.current || !scrollRef.current) return;
    setRendering(true);
    const pdfjs = await loadPdfjs();
    const pg = await doc.getPage(n);
    const base = pg.getViewport({ scale: 1 });
    const width = scrollRef.current.clientWidth - 32;
    const viewport = pg.getViewport({ scale: Math.max(0.5, width / base.width) });
    const canvas = canvasRef.current;
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.floor(viewport.width * ratio);
    canvas.height = Math.floor(viewport.height * ratio);
    canvas.style.width = `${viewport.width}px`;
    canvas.style.height = `${viewport.height}px`;
    await pg.render({ canvasContext: canvas.getContext("2d"), viewport, transform: ratio !== 1 ? [ratio, 0, 0, ratio, 0, 0] : undefined }).promise;

    let next: Rect[] = [];
    let how: Found = "page";
    const onClausePage = n === Math.max(1, page || 1);
    if (box && onClausePage) {
      next = [boxRect(box, viewport, base.height)];
      how = "box";
    } else if (quote) {
      next = await textRects(pdfjs, pg, viewport, quote);
      if (next.length) how = "text";
    }
    setRects(next);
    setRendering(false);
    if (onClausePage || how !== "page") setFound(how);

    // Quote not on the stated page (page numbers can be off by one): look elsewhere once.
    if (how === "page" && quote && !searched.current && onClausePage) {
      searched.current = true;
      // Nearest pages first, so a repeat of the phrase elsewhere (e.g. a contents page) loses.
      const order = Array.from({ length: Math.min(doc.numPages, 40) }, (_, k) => k + 1)
        .filter((i) => i !== n)
        .sort((a, b) => Math.abs(a - n) - Math.abs(b - n));
      for (const i of order) {
        const other = await doc.getPage(i);
        const c = await other.getTextContent();
        const t = norm(c.items.map((it: any) => it.str || "").join(" "));
        if (findQuote(t, quote)) { setPageNo(i); return; }
      }
    }
  }, [doc, page, quote, box]);

  useEffect(() => { render(pageNo); }, [render, pageNo]);
  useEffect(() => {
    if (rects.length && highlightRef.current) highlightRef.current.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [rects]);

  const status =
    found === "box" ? "Highlighted the matching table row" :
    found === "text" ? "Highlighted the quoted words" :
    found === "page" ? "Couldn't find the exact words on this page — showing the cited page" : "";

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="Warranty PDF" onClick={onClose}
      style={{ position: "fixed", inset: 0, zIndex: 80, background: "rgba(5,12,25,.72)", display: "flex", justifyContent: "flex-end" }}>
      <div onClick={(e) => e.stopPropagation()}
        style={{ width: "min(760px, 100vw)", height: "100%", background: "var(--bg-surface)", borderLeft: "1px solid var(--border)",
          display: "flex", flexDirection: "column", boxShadow: "var(--shadow-lg)", animation: "slideIn .18s ease-out" }}>
        <header style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 8, padding: "12px 16px", borderBottom: "1px solid var(--border)" }}>
          <div style={{ flex: "1 1 175px", minWidth: 0 }}>
            <div style={{ fontWeight: 650, fontSize: 14, color: "var(--text-primary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {title || "Warranty document"}
            </div>
            <div style={{ fontSize: 12, color: "var(--text-muted)" }} aria-live="polite">{rendering ? "Loading page…" : status}</div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginLeft: "auto" }}>
            <button type="button" className="icon-button" aria-label="Previous page" disabled={!doc || pageNo <= 1} onClick={() => setPageNo((p) => p - 1)}><ChevronLeft size={18} /></button>
            <span style={{ fontSize: 12, color: "var(--text-secondary)", fontFamily: "IBM Plex Mono, monospace", minWidth: 64, textAlign: "center" }}>
              {doc ? `${pageNo} / ${doc.numPages}` : "–"}
            </span>
            <button type="button" className="icon-button" aria-label="Next page" disabled={!doc || pageNo >= doc.numPages} onClick={() => setPageNo((p) => p + 1)}><ChevronRight size={18} /></button>
            <button type="button" className="icon-button" aria-label="Close PDF" onClick={onClose}><X size={18} /></button>
          </div>
        </header>
        {quote && (
          <blockquote style={{ margin: 0, maxHeight: "23dvh", overflowY: "auto", padding: "12px 18px", fontSize: 13, lineHeight: 1.5, color: "var(--text-secondary)",
            borderBottom: "1px solid var(--border)", borderLeft: "3px solid var(--accent)", background: "var(--bg-raised)" }}>
            “{quote}”
          </blockquote>
        )}
        <div ref={scrollRef} style={{ flex: 1, overflow: "auto", padding: 16, position: "relative" }}>
          {error ? <p role="alert" className="notice">{error}</p> : (
            <div style={{ position: "relative", width: "fit-content", margin: "0 auto", background: "#fff", borderRadius: 4 }}>
              <canvas ref={canvasRef} style={{ display: "block", borderRadius: 4 }} />
              {rects.map((r, i) => (
                <div key={i} ref={i === 0 ? highlightRef : undefined} aria-hidden
                  style={{ position: "absolute", left: r.left, top: r.top, width: r.width, height: r.height, borderRadius: 3,
                    background: "rgba(255, 196, 0, .32)", outline: found === "box" ? "2px solid rgba(255, 170, 0, .95)" : "none",
                    mixBlendMode: "multiply", pointerEvents: "none" }} />
              ))}
              {(rendering || !doc) && (
                <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", minHeight: 240 }}>
                  <Loader2 className="animate-spin" size={22} style={{ color: "var(--text-muted)" }} />
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
