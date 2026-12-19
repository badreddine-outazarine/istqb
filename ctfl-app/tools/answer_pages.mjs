// Sets each exam question's answerPage to the page of the answers PDF where its explanation starts.
// (The table parser can be misled by answer-key rows of the "additional questions".)
// Run alone: node tools/answer_pages.mjs   (fixes src/data/exams.json in place, using public/pdfs)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";

const alnum = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

export async function pageTexts(file) {
  const doc = await pdfjs.getDocument({ data: new Uint8Array(fs.readFileSync(file)), useSystemFonts: true, verbosity: 0 }).promise;
  const out = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const tc = await (await doc.getPage(p)).getTextContent();
    out.push(alnum(tc.items.map((i) => i.str ?? "").join("")));
  }
  return out;
}

/** Returns a list of changes made. */
export function fixAnswerPages(exam, pages) {
  const changes = [];
  let from = 0;
  for (const q of exam.questions) {
    const full = alnum(q.explanation.map((x) => x.label + " " + x.text).join(" "));
    if (!full) continue;
    const want = Math.min(full.length, 60);
    let page = 0;
    for (let p = from; p < pages.length && !page; p++) {
      // whole explanation on this page, or its beginning at the end of this page
      if (pages[p].includes(full)) page = p + 1;
      else for (let n = full.length - 1; n >= want; n--) {
        const i = pages[p].indexOf(full.slice(0, n));
        if (i >= 0 && i + n > pages[p].length - 400) { page = p + 1; break; }
      }
    }
    if (!page) { changes.push(`${exam.id} #${q.id}: explanation not found in PDF (kept page ${q.answerPage})`); continue; }
    if (page !== q.answerPage) changes.push(`${exam.id} #${q.id}: answer page ${q.answerPage} -> ${page}`);
    q.answerPage = page;
    from = page - 1;
  }
  return changes;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
  const jf = path.join(root, "src", "data", "exams.json");
  const data = JSON.parse(fs.readFileSync(jf, "utf8"));
  for (const e of data.exams) {
    const changes = fixAnswerPages(e, await pageTexts(path.join(root, "public", "pdfs", e.answersFile)));
    changes.forEach((c) => console.log(c));
  }
  fs.writeFileSync(jf, JSON.stringify(data, null, 1));
}
