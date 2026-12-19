import { useEffect, useRef, useState } from "react";
import { getDoc, pdfjs } from "./pdfDoc";

export interface Region { page: number; y0: number; y1: number }

/** Renders a horizontal slice of a PDF page (a figure or table inside an exam question). */
function Slice({ file, r, scale }: { file: string; r: Region; scale: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  useEffect(() => {
    let cancelled = false;
    let task: pdfjs.RenderTask | null = null;
    (async () => {
      const doc = await getDoc(file);
      const page = await doc.getPage(r.page);
      const dpr = window.devicePixelRatio || 1;
      const vp = page.getViewport({ scale: scale * dpr });
      const X0 = 40 * scale * dpr;                                   // trim the page margins
      const w = vp.width - 2 * X0;
      const h = Math.max(10, (r.y1 - r.y0) * scale * dpr);
      const cv = ref.current;
      if (!cv || cancelled) return;
      cv.width = w; cv.height = h;
      cv.style.width = w / dpr + "px"; cv.style.height = h / dpr + "px";
      task = page.render({ canvasContext: cv.getContext("2d")!, viewport: vp, transform: [1, 0, 0, 1, -X0, -r.y0 * scale * dpr] });
      await task.promise.catch(() => {});
      if (!cancelled) setSize({ w: w / dpr, h: h / dpr });
    })();
    return () => { cancelled = true; task?.cancel(); };
  }, [file, r.page, r.y0, r.y1, scale]);
  return <canvas ref={ref} className="slice" style={size ? undefined : { minHeight: 80 }} />;
}

export default function PdfCrop({ file, regions }: { file: string; regions: Region[] }) {
  const scale = Math.min(1.6, Math.max(1, (typeof window !== "undefined" ? window.innerWidth - 80 : 800) / 520));
  return (
    <div className="crop" aria-label="Figure or table from the question, shown as in the PDF">
      {regions.map((r, i) => <Slice key={i} file={file} r={r} scale={scale} />)}
    </div>
  );
}
