import { useEffect, useRef, useState } from "react";
import { getDoc, pdfjs } from "./pdfDoc";
import { pdfUrl } from "../util";

const alnum = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

interface Rect { left: number; top: number; width: number; height: number }

/** Longest piece of `needle` (whole, else a prefix, else a suffix) found in `hay`. */
function locate(hay: string, needle: string): { start: number; end: number; consumed: "all" | "prefix" | "suffix"; len: number } | null {
  if (!needle) return null;
  let i = hay.indexOf(needle);
  if (i >= 0) return { start: i, end: i + needle.length, consumed: "all", len: needle.length };
  const MIN = 25;
  for (let n = needle.length - 1; n >= MIN; n--) {           // prefix of needle (paragraph continues on next page)
    i = hay.indexOf(needle.slice(0, n));
    if (i >= 0 && i + n > hay.length - 400) return { start: i, end: i + n, consumed: "prefix", len: n };
  }
  for (let n = needle.length - 1; n >= MIN; n--) {           // suffix of needle (paragraph started on previous page)
    i = hay.indexOf(needle.slice(needle.length - n));
    if (i >= 0 && i < 400) return { start: i, end: i + n, consumed: "suffix", len: n };
  }
  return null;
}

/** Several short pieces, searched in order from `from` (e.g. the start of one question's explanation). */
function locateAll(hay: string, needles: string[], from: number) {
  const hits: { start: number; end: number }[] = [];
  const missing: string[] = [];
  let at = from;
  for (const n of needles) {
    const i = n ? hay.indexOf(n, at) : -1;
    if (i < 0) { missing.push(n); continue; }
    hits.push({ start: i, end: i + n.length });
    at = i + n.length;
  }
  return { hits, missing };
}

async function pageRects(page: pdfjs.PDFPageProxy, scale: number, needle: string, parts?: string[], scope?: string) {
  const viewport = page.getViewport({ scale });
  const content = await page.getTextContent();
  const map: { item: number; ch: number }[] = [];
  let hay = "";
  content.items.forEach((it, ii) => {
    if (!("str" in it)) return;
    for (let c = 0; c < it.str.length; c++) {
      const a = alnum(it.str[c]);
      if (a) { hay += a; map.push({ item: ii, ch: c }); }
    }
  });
  let hit: ReturnType<typeof locate> = null;
  let spans: { start: number; end: number }[] = [];
  let missing: string[] = [];
  if (parts) {
    const sc = scope ? locate(hay, scope) : null;
    ({ hits: spans, missing } = locateAll(hay, parts, sc ? sc.start : 0));
    if (sc && missing.length === parts.length) ({ hits: spans, missing } = locateAll(hay, parts, 0));
  } else {
    hit = locate(hay, needle);
    if (hit) spans = [hit];
  }
  const rects: Rect[] = [];
  for (const span of spans) {
    const per = new Map<number, [number, number]>();
    for (let k = span.start; k < span.end; k++) {
      const { item, ch } = map[k];
      const r = per.get(item);
      per.set(item, r ? [r[0], ch + 1] : [ch, ch + 1]);
    }
    per.forEach(([c0, c1], ii) => {
      const it = content.items[ii] as { str: string; transform: number[]; width: number; height: number };
      const tx = pdfjs.Util.transform(viewport.transform, it.transform);
      const len = it.str.length || 1;
      const w = it.width * scale;
      const h = Math.hypot(tx[2], tx[3]);
      rects.push({ left: tx[4] + (w * c0) / len, top: tx[5] - h * 0.9, width: (w * (c1 - c0)) / len, height: h * 1.2 });
    });
  }
  return { viewport, hit, rects, missing, partsFound: spans.length };
}

interface PageResult { hit: ReturnType<typeof locate>; missing: string[]; partsFound: number }
function PageView({ file, num, needle, parts, scope, onResult, scale, scroll }: { file?: string; scroll?: boolean; num: number; needle: string; parts?: string[]; scope?: string; scale: number; onResult?: (r: PageResult) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [box, setBox] = useState<{ w: number; h: number; rects: Rect[] } | null>(null);
  const first = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let cancelled = false;
    let task: pdfjs.RenderTask | null = null;
    (async () => {
      const doc = await getDoc(file);
      const page = await doc.getPage(num);
      const { viewport, hit, rects, missing, partsFound } = await pageRects(page, scale, needle, parts, scope);
      if (cancelled) return;
      const dpr = window.devicePixelRatio || 1;
      const cv = canvas.current!;
      cv.width = viewport.width * dpr; cv.height = viewport.height * dpr;
      cv.style.width = viewport.width + "px"; cv.style.height = viewport.height + "px";
      task = page.render({ canvasContext: cv.getContext("2d")!, viewport, transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : undefined });
      await task.promise.catch(() => {});
      if (cancelled) return;
      setBox({ w: viewport.width, h: viewport.height, rects });
      onResult?.({ hit, missing, partsFound });
    })();
    return () => { cancelled = true; task?.cancel(); };
  }, [file, num, needle, parts?.join("|"), scope, scale]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (scroll && box?.rects.length) first.current?.scrollIntoView({ block: "start" }); }, [box]);
  return (
    <div className="pdfpage" style={box ? { width: box.w, height: box.h } : { minHeight: 300 }}>
      <canvas ref={canvas} />
      {box?.rects.map((r, i) => (
        <div key={i} ref={i === 0 ? first : undefined} className="pdfhl" style={{ left: r.left, top: r.top, width: r.width, height: r.height }} />
      ))}
      {!box && <div className="pdfload">Loading page {num}…</div>}
    </div>
  );
}

/** text: one passage to highlight. parts: several pieces (e.g. the correct answer's lines), searched in order
 *  after `scope` (text that starts the passage they belong to, so a short "Is correct" lands on the right question). */
export interface PdfTarget { page: number; text?: string; file?: string; parts?: string[]; scope?: string }

export default function PdfViewer({ target, onClose }: { target: PdfTarget; onClose: () => void }) {
  const [page, setPage] = useState(target.page);
  const [numPages, setNumPages] = useState(78);
  const [spill, setSpill] = useState<string | null>(null);    // part of the text that continues on the next page
  const [found, setFound] = useState<boolean | null>(null);
  const needle = alnum(target.text ?? "");
  const parts = target.parts?.map(alnum).filter(Boolean);
  const scope = target.scope ? alnum(target.scope) : undefined;
  const [spillParts, setSpillParts] = useState<string[] | null>(null);   // answer pieces that are on the next page
  const [wide, setWide] = useState(() => Math.min(window.innerWidth - 40, 900));
  const scale = Math.max(0.8, wide / 612);

  useEffect(() => { getDoc(target.file).then((d) => setNumPages(d.numPages)); }, []);
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") setPage((p) => Math.min(numPages, p + 1));
      if (e.key === "ArrowLeft") setPage((p) => Math.max(1, p - 1));
    };
    const r = () => setWide(Math.min(window.innerWidth - 40, 900));
    document.addEventListener("keydown", h); window.addEventListener("resize", r);
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", h); window.removeEventListener("resize", r); document.body.style.overflow = ""; };
  }, [onClose, numPages]);

  const onResult = ({ hit: r, missing, partsFound }: PageResult) => {
    if (parts && page === target.page) {
      setFound(partsFound > 0);
      setSpillParts(partsFound > 0 && missing.length ? missing : null);
      return;
    }
    setSpillParts(null);
    setFound(needle ? !!r : null);
    if (r && r.consumed === "prefix") setSpill(needle.slice(r.len)); else setSpill(null);
  };
  const key = page + needle + (parts?.join("|") ?? "");

  return (
    <div className="pdfmodal" role="dialog" aria-modal="true" aria-label="PDF viewer">
      <div className="pdfbar">
        <button className="btn small" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1}>← Page</button>
        <span>Page {page} of {numPages}</span>
        <button className="btn small" onClick={() => setPage((p) => Math.min(numPages, p + 1))} disabled={page >= numPages}>Page →</button>
        {found === false && (needle || parts) && <span className="pdfnote">Highlighted text not found on this page.</span>}
        {found && (spill || spillParts) && <span className="pdfnote">Continues on the next page ↓</span>}
        <a className="btn small" href={`${pdfUrl(target.file)}#page=${page}`} target="_blank" rel="noreferrer">Open PDF</a>
        <button className="btn small main" onClick={onClose}>Close ✕</button>
      </div>
      <div className="pdfscroll">
        <PageView key={key} file={target.file} num={page} needle={needle} parts={page === target.page ? parts : undefined} scope={scope} scale={scale} onResult={onResult} scroll />
        {spill && page < numPages && <PageView key={"n" + key} file={target.file} num={page + 1} needle={spill} scale={scale} />}
        {spillParts && page < numPages && <PageView key={"p" + key} file={target.file} num={page + 1} needle="" parts={spillParts} scale={scale} />}
      </div>
    </div>
  );
}
