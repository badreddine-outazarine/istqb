// Extracts all terms from Data/istqbGlossary.pdf into src/data/glossary.json
// Usage: node tools/extract_glossary.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { pdfItemsOf } from "./pdf_items_lib.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const pdfPath = path.resolve(root, "..", "Data", "istqbGlossary.pdf");
const outPath = path.join(root, "src", "data", "glossary.json");

const META_LABELS = new Map([
  ["Abbreviation:", "abbr"],
  ["Term type:", "type"],
  ["Reference:", "ref"],
  ["Synonyms:", "synonyms"],
  ["See also:", "seeAlso"],
]);

function groupLines(items) {
  // Sort by y ascending, then x ascending
  const sorted = [...items].sort((a, b) => a.y - b.y || a.x - b.x);
  const lines = [];
  for (const it of sorted) {
    const s = it.s.trim();
    if (!s) continue;
    const last = lines[lines.length - 1];
    if (last && Math.abs(last.y - it.y) <= 2.5) {
      last.items.push(it);
    } else {
      lines.push({ y: it.y, items: [it] });
    }
  }
  return lines;
}

function joinLine(items) {
  const sorted = [...items].sort((a, b) => a.x - b.x);
  let text = "";
  let prevEnd = -1;
  for (const it of sorted) {
    const t = it.s.trim();
    if (!t) continue;
    if (text && prevEnd >= 0) {
      // Add space unless punctuation attaches directly
      text += " ";
    }
    text += t;
    prevEnd = it.x + it.w;
  }
  return text.replace(/\s+/g, " ").trim();
}

export async function extractGlossary(pdf = pdfPath) {
  const pages = await pdfItemsOf(pdf);
  const entries = [];
  let cur = null;
  let curField = null; // "def" | "abbr" | "type" | "ref" | "synonyms" | "seeAlso"

  const pushCur = () => {
    if (!cur) return;
    cur.def = cur.defParts.join(" ").replace(/\s+/g, " ").trim();
    delete cur.defParts;
    for (const k of ["abbr", "synonyms", "seeAlso"]) {
      if (cur[k]) {
        cur[k] = cur[k]
          .join(" ")
          .split(",")
          .map((x) => x.trim())
          .filter(Boolean);
      }
    }
    if (cur.ref) cur.ref = cur.ref.join(" ").replace(/\s+/g, " ").trim();
    if (cur.type) cur.type = cur.type.join(" ").replace(/\s+/g, " ").trim();
    entries.push(cur);
    cur = null;
    curField = null;
  };

  for (let pIdx = 0; pIdx < pages.length; pIdx++) {
    const pageNum = pIdx + 1;
    if (pageNum === 1) continue; // cover page
    const lines = groupLines(pages[pIdx].items);

    for (const line of lines) {
      // Skip page headers/footers
      if (line.y > 775) continue;
      const fullText = joinLine(line.items);
      if (pageNum === 2 && fullText === "All terms" && line.y < 75) continue;
      if (/^Search results\s+Page:\s+\d+\s+of\s+\d+$/i.test(fullText)) continue;

      // Check if this line starts a new term (has "Version N" on the right, x >= 450)
      const versionItem = line.items.find((it) => it.x >= 450 && /^Version\s+\d+$/i.test(it.s.trim()));
      if (versionItem) {
        const termItems = line.items.filter((it) => it !== versionItem);
        const termName = joinLine(termItems);
        if (termName) {
          pushCur();
          cur = {
            term: termName,
            version: versionItem.s.trim(),
            page: pageNum,
            defParts: [],
          };
          curField = "def";
          continue;
        }
      }

      if (!cur) continue;

      // Check if this line starts a metadata field
      const firstItem = [...line.items].sort((a, b) => a.x - b.x)[0];
      const firstStr = firstItem?.s.trim() ?? "";
      const metaKey = META_LABELS.get(firstStr);
      if (metaKey && firstItem.x < 45) {
        curField = metaKey;
        const rest = joinLine(line.items.filter((it) => it !== firstItem));
        if (!cur[metaKey]) cur[metaKey] = [];
        if (rest) cur[metaKey].push(rest);
        continue;
      }

      // Continuation of current field
      if (curField === "def") {
        cur.defParts.push(fullText);
      } else if (curField && cur[curField]) {
        cur[curField].push(fullText);
      }
    }
  }
  pushCur();
  return entries;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  const entries = await extractGlossary();
  fs.writeFileSync(outPath, JSON.stringify(entries, null, 1));
  console.log(`Extracted ${entries.length} glossary terms -> ${path.relative(root, outPath)}`);
}
