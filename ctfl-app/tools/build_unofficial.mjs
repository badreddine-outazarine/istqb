// Unofficial question sets (free "NEW QUESTION n" dumps found online, in ../Data).
// 1. tools/extract_unofficial.py reads the question text, options and the dump's own answer from each PDF.
// 2. tools/unofficial_review.json says, for every question, what the CTFL v4.0.1 syllabus answer is, the learning
//    objective, a passage that must appear verbatim in the syllabus, and repairs for options the PDF broke apart.
// 3. This file merges both, VERIFIES them (every question reviewed, every quote found in the syllabus, every answer
//    letter exists, LO exists) and writes src/data/unofficial.json in the same shape as the official sample exams.
// Run alone: node tools/build_unofficial.mjs   (also run by `npm run data`)
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { pageTexts } from "./answer_pages.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const ROMAN = ["i", "ii", "iii", "iv", "v", "vi", "vii", "viii"];
const norm = (s) => s.replace(/[\s ]+/g, " ").replace(/[“”]/g, '"').replace(/[‘’`´]/g, "'").replace(/[–—]/g, "-").trim().toLowerCase();
const alnum = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

/** Stem text → blocks: numbered statements "(i) … (ii) …", "a) … b) …" and "_ bullets" become a list. */
function stemBlocks(text) {
  // numbered pseudo code: "1 Begin 2 Read Time 3 If ..." / "1. Begin 2. Input X, Y ..."
  const code = text.match(/^(.*?:)\s*(1\.?\s+Begin\b.*?\bEnd)\s+((?:If|What|Which)\b.*)$/);
  if (code) {
    // split only at the next line number in sequence ("If Time < 12 Then" must stay one line)
    const lines = [];
    let rest = code[2], n = 2;
    for (;;) {
      const m = rest.match(new RegExp(`\\s+(?=${n}\\.?\\s+[A-Z])`));
      if (!m) { lines.push(rest.trim()); break; }
      lines.push(rest.slice(0, m.index).trim()); rest = rest.slice(m.index + m[0].length); n++;
    }
    if (lines.length >= 4) return [{ t: "p", x: code[1] }, { t: "code", lines }, { t: "p", x: code[3] }];
  }
  const tries = [
    /\s*(?=\((?:i|ii|iii|iv|v|vi)\)\s?)/g,          // (i) (ii)
    /\s+(?=(?:i|ii|iii|iv|v|vi)\)\s)/g,              // i) ii)
    /\s+(?=[a-e]\)\s?[A-Z])/g,                       // a) b)
    /\s+(?=_ )/g,                                    // _ bullets
  ];
  for (const re of tries) {
    const parts = text.split(re);
    if (parts.length >= 3) {
      const [head, ...items] = parts;
      // the question often follows the last statement: "… (vi) Sufficient details … decisions" has none, but "_ Any further … 40%. Which of these …" does
      const last = items[items.length - 1];
      const m = last.match(/^(.*?[.?:])\s+((?:Which|What|How|Select|If|Applying)\b.*)$/);
      const tail = m ? m[2] : null;
      if (m) items[items.length - 1] = m[1];
      const blocks = [];
      if (head.trim()) blocks.push({ t: "p", x: head.trim() });
      blocks.push({ t: "ul", items: items.map((x) => x.replace(/^_\s*/, "").trim()) });
      if (tail) blocks.push({ t: "p", x: tail });
      return blocks;
    }
  }
  return [{ t: "p", x: text }];
}

/** Repairs the dump PDF made necessary: options cut at "e.g."/"i.e." (merge), statements printed as options (split). */
function applyFix(q, fix) {
  let options = q.options.map((o) => ({ ...o }));
  let dump = [...q.dumpAnswer.map((a) => a.toLowerCase())];
  let stem = q.stem;
  const items = [];
  if (fix?.merge) {
    for (const k of fix.merge) {
      const i = options.findIndex((o) => o.key === k);
      if (i < 1) throw new Error(`fix.merge: no option ${k} after another`);
      const prev = options[i - 1];
      prev.text = prev.text.replace(/\b(e|i)\.$/, (m, c) => (c === "e" ? "e.g.," : "i.e.,")) + " " + options[i].text;
      options.splice(i, 1);
    }
    const map = {};                                  // the dump's letters follow the original (broken) lettering
    q.options.forEach((o) => { map[o.key] = o.key; });
    let n = 0;
    for (const o of q.options) {
      const kept = options.find((x) => x.key === o.key);
      if (kept) n = options.indexOf(kept);
      map[o.key] = "abcdefghijkl"[n];
    }
    dump = dump.map((a) => map[a] ?? a);
    options = options.map((o, i) => ({ ...o, key: "abcdefghijkl"[i] }));
  }
  if (fix?.split) {
    const st = options.slice(0, fix.split);
    let rest = options.slice(fix.split);
    // the statements lost their numbers: "...feels.i" / "Prepare and acquire Test Dataii"; the question text may be glued to the last one
    st.forEach((o, i) => {
      let t = o.text.replace(/(?<=[a-z.])(?:iii|ii|iv|vi|v|i)$/, "").trim();
      const glued = t.match(/^(.*?[a-z.)])((?:Which|What)\b.*)$/);
      if (glued && i === st.length - 1) { t = glued[1].trim(); stem += " " + glued[2]; }
      items.push(`${fix.style === "roman" ? ROMAN[i] : "abcdefgh"[i]}) ${t}`);
    });
    rest = rest.map((o, i) => ({ ...o, key: "abcdefghijkl"[i] }));
    options = rest;                                  // the dump's letters already count the real options only
  }
  const blocks = stemBlocks(stem);
  if (items.length) {
    // statements go before the question sentence
    const qi = blocks.findIndex((b) => b.t === "p" && /\b(Which|What)\b.*\?|\bWhich\b/.test(b.x));
    const ul = { t: "ul", items };
    if (blocks.length === 1 && blocks[0].t === "p") {
      const m = blocks[0].x.match(/^(.*?)((?:Which|What)\b[^]*)$/);
      if (m && m[1].trim() && /\bWhich\b/.test(m[2]) && !/following|below|above/.test(m[1])) return { blocks: [{ t: "p", x: m[1].trim() }, ul, { t: "p", x: m[2].trim() }], options, dump };
      return { blocks: [...blocks, ul], options, dump };
    }
    blocks.splice(qi >= 0 ? qi + 1 : blocks.length, 0, ul);
  }
  return { blocks, options, dump };
}

/** Where the question's picture is: from below "NEW QUESTION n" to above its option A (may run onto the next page). */
function pictureRegions(items, q) {
  const pages = new Map(items.map((p) => [p.p, p]));
  const pg = pages.get(q.page);
  const head = pg.items.find((i) => i.s.trim() === `NEW QUESTION ${q.num}`);
  if (!head) throw new Error(`picture: header of question ${q.num} not found on page ${q.page}`);
  const optOn = (p, minY) => p?.items.filter((i) => /^A\.\s/.test(i.s) && i.y > minY && i.x < 60).sort((a, b) => a.y - b.y)[0];
  const optA = optOn(pg, head.y);
  if (optA) return [{ page: q.page, y0: +(head.y + 6).toFixed(1), y1: +(optA.y - 12).toFixed(1) }];
  const next = pages.get(q.page + 1);
  const optB = optOn(next, 0);
  const regs = [
    { page: q.page, y0: +(head.y + 6).toFixed(1), y1: +(pg.h - 30).toFixed(1) },
    { page: q.page + 1, y0: 55, y1: +((optB ? optB.y : next.h - 30) - 12).toFixed(1) },
  ];
  return regs.filter((r) => r.y1 - r.y0 > 40);      // a sliver at the top of the next page is only the header
}

export async function buildUnofficial({ dataDir, outDir, syllabus, sylPdf, pdfItems }) {
  const review = JSON.parse(fs.readFileSync(path.join(here, "unofficial_review.json"), "utf8"));
  const problems = [];
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ctfl-unoff-"));
  const ids = Object.keys(review.sets);
  const files = ids.map((id) => path.join(dataDir, review.sets[id].file));
  for (const f of files) if (!fs.existsSync(f)) throw new Error("unofficial PDF missing: " + f);
  const r = spawnSync("python", ["-I", path.join(here, "extract_unofficial.py"), path.join(tmp, "raw.json"), ...files], { encoding: "utf8" });
  if (r.status !== 0) throw new Error("extract_unofficial failed:\n" + r.stderr);
  const raw = JSON.parse(fs.readFileSync(path.join(tmp, "raw.json"), "utf8")).sets;

  // syllabus units (paragraphs / single bullets) to find the quotes in
  const units = [];
  for (const c of syllabus.chapters) for (const s of c.sections) for (const sub of [s, ...s.subs]) for (const b of sub.blocks)
    for (const x of b.t === "p" ? [b.x] : b.items) units.push({ section: sub.id, page: b.pg, text: x, n: norm(x) });
  const los = new Map(syllabus.chapters.flatMap((c) => c.los.map((l) => [l.id, l])));
  const sylPages = await pageTexts(sylPdf);

  const exams = [], sources = {};
  for (const [si, id] of ids.entries()) {
    const set = review.sets[id];
    const items = pdfItems ? await pdfItems(files[si]) : null;
    const questions = [];
    for (const q of raw[si].questions) {
      const key = `${id}:${q.n}`;
      const rv = review.q[key];
      if (!rv) { problems.push(`${key}: not reviewed`); continue; }
      const { blocks, options, dump } = applyFix(q, rv.fix);
      const keys = new Set(options.map((o) => o.key));
      const answer = rv.a ? [...rv.a] : [];
      if (rv.s !== "out" && !answer.length) problems.push(`${key}: scope ${rv.s} but no answer`);
      for (const a of answer) if (!keys.has(a)) problems.push(`${key}: answer ${a} not among options ${[...keys].join("")}`);
      const lo = rv.lo ? los.get(rv.lo) : null;
      if (rv.lo && !lo) problems.push(`${key}: LO ${rv.lo} not in syllabus`);
      if (rv.s !== "out" && !rv.lo) problems.push(`${key}: no learning objective`);
      if (rv.src) {
        const u = units.find((x) => x.n.includes(norm(rv.src)));
        if (!u) problems.push(`${key}: quote not found verbatim in the syllabus: "${rv.src}"`);
        else {
          let page = u.page;
          const n = alnum(rv.src);
          const at = [page, page + 1, page - 1, page + 2].find((p) => sylPages[p - 1]?.includes(n));
          if (at) page = at; else problems.push(`${key}: quote not on syllabus page ${page}`);
          sources[`${id}:${q.n}`] = { section: u.section, page, text: u.text, quote: rv.src, score: 1 };
        }
      }
      const multi = answer.length > 1 || (dump.length > 1 && !answer.length);
      const want = (answer.length || dump.length);
      questions.push({
        id: String(q.n), num: q.num, page: q.page, points: 1,
        select: want > 1 ? `Select ${["", "ONE", "TWO", "THREE", "FOUR"][want] ?? want} options.` : "Select ONE option.",
        stem: blocks, visual: !!rv.img, regions: rv.img && items ? pictureRegions(items, q) : [],
        options, answer, lo: rv.lo ?? "", k: lo?.k ?? "", explanation: [{ label: "", text: rv.why }],
        answerPage: q.answerPage ?? q.page,
        unofficial: { scope: rv.s, dumpAnswer: dump, dumpExplanation: q.dumpExplanation || "", repaired: !!rv.fix, agrees: !!answer.length && answer.join() === [...dump].sort().join() },
      });
      void multi;
    }
    for (const k of Object.keys(review.q)) if (k.startsWith(id + ":") && !questions.some((q) => `${id}:${q.id}` === k)) problems.push(`${k}: reviewed but not in the PDF`);
    exams.push({ id, title: set.title, version: "", publisher: set.publisher, main: questions.length, questionsFile: set.file, answersFile: set.file, unofficial: true, questions });
  }
  // the same question in several sets
  const sig = (q) => norm(q.stem.map((b) => (b.t === "p" ? b.x : (b.items ?? b.lines).join(" "))).join(" ") + q.options.map((o) => o.text).join(" ")).replace(/[^a-z0-9]/g, "").slice(0, 300);
  const bySig = new Map();
  for (const e of exams) for (const q of e.questions) { const s = sig(q); bySig.set(s, [...(bySig.get(s) ?? []), `${e.id}:${q.id}`]); }
  for (const e of exams) for (const q of e.questions) q.unofficial.dups = bySig.get(sig(q)).filter((u) => u !== `${e.id}:${q.id}`);

  fs.writeFileSync(path.join(outDir, "unofficial.json"), JSON.stringify({ exams, sources }, null, 1));
  fs.rmSync(tmp, { recursive: true, force: true });
  const all = exams.flatMap((e) => e.questions);
  const count = (f) => all.filter(f).length;
  console.log(`Unofficial: ${all.length} questions in ${exams.length} sets — v4 ${count((q) => q.unofficial.scope === "v4")}, old syllabus ${count((q) => q.unofficial.scope === "old")}, outside CTFL ${count((q) => q.unofficial.scope === "out")}; dump answer wrong in ${count((q) => q.answer.length && !q.unofficial.agrees)}; repeated questions ${count((q) => q.unofficial.dups.length)}`);
  return problems;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = path.resolve(here, "..");
  const out = path.join(root, "src", "data");
  const { pdfItemsOf } = await import("./pdf_items_lib.mjs");
  const problems = await buildUnofficial({
    dataDir: path.resolve(root, "..", "Data"), outDir: out,
    syllabus: JSON.parse(fs.readFileSync(path.join(out, "syllabus.json"), "utf8")),
    sylPdf: path.resolve(root, "..", "ISTQB_CTFL_Syllabus_v4.0.1.pdf"), pdfItems: pdfItemsOf,
  });
  if (problems.length) { console.log("UNOFFICIAL PROBLEMS:\n" + problems.join("\n")); process.exitCode = 2; } else console.log("Unofficial checks passed.");
}
