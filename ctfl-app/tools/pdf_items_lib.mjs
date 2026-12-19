// Positioned text of every page of a PDF: [{ p, w, h, items: [{ s, x, y (from the top), w, h }] }]
import fs from "node:fs";
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";

export async function pdfItemsOf(file) {
  const doc = await pdfjs.getDocument({ data: new Uint8Array(fs.readFileSync(file)), useSystemFonts: true, verbosity: 0 }).promise;
  const pages = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const vp = page.getViewport({ scale: 1 });
    const tc = await page.getTextContent();
    const items = tc.items
      .filter((i) => i.str !== undefined && i.str.trim() !== "")
      .map((i) => ({ s: i.str, x: +i.transform[4].toFixed(1), y: +(vp.height - i.transform[5]).toFixed(1), w: +i.width.toFixed(1), h: +(i.height || 0).toFixed(1) }));
    pages.push({ p, w: vp.width, h: vp.height, items });
  }
  return pages;
}
