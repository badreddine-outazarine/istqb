// Builds src/data/*.json from the three source files and VERIFIES them against the PDF text.
// Run: node tools/build_data.mjs   (needs python + poppler's pdftotext on PATH)
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const src = path.resolve(root, "..");
const PDF = path.join(src, "ISTQB_CTFL_Syllabus_v4.0.1.pdf");
const MAP = path.join(src, "ISTQB CTFL v4.0.1 – 14-day study map (1).html");
const KW = path.join(src, "ctfl-keywords.html");
const out = path.join(root, "src", "data");
fs.mkdirSync(out, { recursive: true });

// 1) syllabus from PDF
const r = spawnSync("python", ["-I", path.join(here, "extract_syllabus.py"), PDF, path.join(out, "syllabus.json")], { stdio: "inherit" });
if (r.status !== 0) throw new Error("extraction failed");
const syl = JSON.parse(fs.readFileSync(path.join(out, "syllabus.json"), "utf8"));

const norm = (s) => s.replace(/[\s ]+/g, " ").replace(/[“”]/g, '"').replace(/[‘’]/g, "'").trim();
const flat = (b) => (b.t === "p" ? b.x : b.items.map((i) => "• " + i).join(" "));
const allText = norm(
  [...syl.chapters.flatMap((c) => c.sections.flatMap((s) => [s, ...s.subs])), ...syl.appendices]
    .flatMap((s) => s.blocks.map(flat)).join(" ")
).replace(/ ?• ?/g, " ");
const strip = (s) => norm(s).replace(/ ?• ?/g, " ").replace(/ ?[–—-] ?/g, "-");
const hay = strip(allText);

// 2) study plan from the HTML (user's own plan)
const mapHtml = fs.readFileSync(MAP, "utf8");
const grab = (html, startRe, endRe) => {
  const a = html.search(startRe);
  const rest = html.slice(a);
  const b = rest.search(endRe);
  return rest.slice(0, b);
};
const daysSrc = grab(mapHtml, /const DAYS=\[/, /\nconst CHT=/);
const chtSrc = grab(mapHtml, /const CHT=/, /\n\nconst KLO/);
const secSrc = grab(mapHtml, /const SEC=\{/, /\nconst ALL_LO/);
const ctx = {};
vm.createContext(ctx);
vm.runInContext(daysSrc + ";" + chtSrc + ";" + secSrc + ";globalThis.R={DAYS,CHT,SEC}", ctx);
const { DAYS, CHT, SEC } = ctx.R;
fs.writeFileSync(path.join(out, "plan.json"), JSON.stringify({ days: DAYS, chapterTitles: CHT }, null, 1));

// 3) keywords from the HTML
const kwHtml = fs.readFileSync(KW, "utf8");
const termsSrc = grab(kwHtml, /const TERMS = \[/, /\n\nconst CHN/);
const kctx = {};
vm.createContext(kctx);
vm.runInContext(termsSrc + ";globalThis.T=TERMS", kctx);
const TERMS = kctx.T.map(([chapters, term, kind, quotes]) => ({
  chapters, term, direct: kind === "d", quotes: quotes.map(([page, text]) => ({ page: String(page), text })),
}));
fs.writeFileSync(path.join(out, "keywords.json"), JSON.stringify(TERMS, null, 1));

// ---------- verification ----------
const problems = [];
// a) every LO in the study map matches the PDF LO list
const pdfLO = Object.fromEntries(syl.chapters.flatMap((c) => c.los.map((l) => [l.id, l])));
for (const [sid, s] of Object.entries(SEC))
  for (const [id, k, text] of s[2]) {
    const p = pdfLO[id];
    if (!p) problems.push(`LO ${id} not in PDF`);
    else if (p.k !== k || norm(p.text) !== norm(text)) problems.push(`LO ${id} differs: map="${k} ${text}" pdf="${p.k} ${p.text}"`);
  }
for (const id of Object.keys(pdfLO)) if (!Object.values(SEC).some((s) => s[2].some((l) => l[0] === id))) problems.push(`LO ${id} in PDF but not in map`);
// b) every day references real LOs
for (const d of DAYS) for (const id of d.los || []) if (!pdfLO[id]) problems.push(`day ${d.n}: unknown LO ${id}`);
// c) keyword list vs PDF chapter keyword lists
const pdfKw = new Set(syl.chapters.flatMap((c) => c.keywords.map((k) => k.toLowerCase())));
const htmlKw = new Set(TERMS.map((t) => t.term.toLowerCase()));
for (const k of pdfKw) if (!htmlKw.has(k)) problems.push(`keyword in PDF missing from keywords page: ${k}`);
for (const k of htmlKw) if (!pdfKw.has(k)) problems.push(`keyword on page not in PDF list: ${k}`);
// d) every keyword quote is verbatim text from the PDF
let badQuotes = 0;
for (const t of TERMS) for (const q of t.quotes) {
  if (!hay.includes(strip(q.text))) { badQuotes++; problems.push(`quote not found verbatim [${t.term} p${q.page}]: ${q.text.slice(0, 80)}`); }
}
console.log(`LOs ${Object.keys(pdfLO).length}, days ${DAYS.length}, keywords ${TERMS.length} (PDF unique ${pdfKw.size}), quotes checked, bad ${badQuotes}`);
if (problems.length) { console.log("PROBLEMS:\n" + problems.join("\n")); process.exitCode = 2; } else console.log("All checks passed.");
fs.writeFileSync(path.join(out, "_verification.txt"), problems.length ? problems.join("\n") : "All checks passed.\n");

// ================= sample exams, exam facts, reference documents =================
import os from "node:os";
import { fixAnswerPages, pageTexts } from "./answer_pages.mjs";
import { buildSources } from "./answer_sources.mjs";
const DATA = path.join(src, "Data");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ctfl-items-"));
const pdfs = fs.readdirSync(DATA).filter((f) => f.toLowerCase().endsWith(".pdf"));
const pdfDir = path.join(root, "public", "pdfs");
fs.mkdirSync(pdfDir, { recursive: true });
for (const f of pdfs) fs.copyFileSync(path.join(DATA, f), path.join(pdfDir, f));
fs.copyFileSync(PDF, path.join(pdfDir, path.basename(PDF)));
const find = (re) => pdfs.find((f) => re.test(f));
const dump = (file, name) => {
  const rr = spawnSync("node", [path.join(here, "pdf_items.mjs"), path.join(DATA, file), path.join(tmp, name + ".json")], { stdio: "ignore" });
  if (rr.status !== 0) throw new Error("pdf_items failed for " + file);
};
for (const X of "ABCD") {
  dump(find(new RegExp(`Sample-Exam-${X}-Questions`)), "Q" + X);
  dump(find(new RegExp(`Sample-Exam-${X}-Answers`)), "A" + X);
}
dump(find(/Exam-Structure-Tables/), "EST");
let r2 = spawnSync("python", ["-I", path.join(here, "extract_exams.py"), tmp, path.join(out, "exams.json")], { stdio: "inherit", encoding: "utf8" });
if (r2.status !== 0) throw new Error("exam extraction failed");
r2 = spawnSync("python", ["-I", path.join(here, "extract_examinfo.py"), path.join(tmp, "EST.json"), path.join(out, "examinfo.json")], { stdio: "ignore" });
if (r2.status !== 0) throw new Error("examinfo extraction failed");

const exams = JSON.parse(fs.readFileSync(path.join(out, "exams.json"), "utf8")).exams;
const info = JSON.parse(fs.readFileSync(path.join(out, "examinfo.json"), "utf8"));
// attach source file names + reference documents
const nPages = (name) => JSON.parse(fs.readFileSync(path.join(tmp, name + ".json"), "utf8")).length;
for (const e of exams) {
  e.questionsFile = find(new RegExp(`Sample-Exam-${e.id}-Questions`));
  e.answersFile = find(new RegExp(`Sample-Exam-${e.id}-Answers`));
  // answer page = where the question's explanation actually starts in the answers PDF
  fixAnswerPages(e, await pageTexts(path.join(DATA, e.answersFile))).forEach((c) => console.log("  " + c));
}
const docDefs = [
  ["rules", /Exam-Structures-and-Rules/, "Exam Structures and Rules", "Rules for every ISTQB exam: question count, points, passing score, timing."],
  ["tables", /Exam-Structure-Tables/, "Exam Structure Tables", "The exam blueprint for every ISTQB certificate. CTFL v4.0 is on pages 4–6."],
  ["release", /Release-Notes/, "CTFL v4.0 Release Notes", "What changed when syllabus v4.0 was released."],
  ["accred", /Accreditation-Guidelines/, "CTFL Accreditation Guidelines v4.0", "Rules training providers must follow to get a course accredited."],
];
info.documents = docDefs.map(([id, re, title, about]) => {
  const file = find(re);
  return { id, file, title, about };
});
fs.writeFileSync(path.join(out, "examinfo.json"), JSON.stringify(info, null, 1));
fs.writeFileSync(path.join(out, "exams.json"), JSON.stringify({ exams }, null, 1));
// closest syllabus passage for each question's answer
fs.writeFileSync(path.join(out, "answersources.json"), JSON.stringify(buildSources(JSON.parse(fs.readFileSync(path.join(out, "syllabus.json"), "utf8")), exams, await pageTexts(PDF)), null, 1));

// ---- verification of the exam data ----
const exProblems = [];
const chOf = (lo) => Number(lo[0]);
for (const e of exams) {
  const main = e.questions.filter((q) => !q.id.startsWith("A"));
  const byCh = {}, byK = {};
  for (const q of e.questions) {
    const L = pdfLO[q.lo];
    if (!L) exProblems.push(`${e.id}#${q.id}: LO ${q.lo} not in syllabus`);
    else if (L.k !== q.k) exProblems.push(`${e.id}#${q.id}: key says ${q.k} but syllabus LO ${q.lo} is ${L.k}`);
    if (!q.options.length || !q.answer.length) exProblems.push(`${e.id}#${q.id}: missing options/answer`);
    if (!q.explanation.length) exProblems.push(`${e.id}#${q.id}: no explanation`);
    if (q.visual && !q.regions.length) exProblems.push(`${e.id}#${q.id}: visual without region`);
  }
  for (const q of main) { byCh[chOf(q.lo)] = (byCh[chOf(q.lo)] || 0) + 1; byK[q.k] = (byK[q.k] || 0) + 1; }
  if (main.length !== info.exam.questions) exProblems.push(`${e.id}: ${main.length} main questions, blueprint says ${info.exam.questions}`);
  for (const c of info.chapters) if ((byCh[c.n] || 0) !== c.questions) exProblems.push(`${e.id}: chapter ${c.n} has ${byCh[c.n] || 0} questions, blueprint says ${c.questions}`);
  for (const k of info.kLevels) if ((byK[k.k] || 0) !== k.questions) exProblems.push(`${e.id}: ${k.k} has ${byK[k.k] || 0} questions, blueprint says ${k.questions}`);
  console.log(`Exam ${e.id}: ${e.questions.length} questions (${main.length} exam + ${e.questions.length - main.length} additional), chapters ${JSON.stringify(byCh)} K ${JSON.stringify(byK)}`);
}
if (exProblems.length) { console.log("EXAM PROBLEMS:\n" + exProblems.join("\n")); process.exitCode = 2; } else console.log("Exam checks passed (LO + K-level match the syllabus; each exam matches the CTFL blueprint by chapter and K-level).");
fs.appendFileSync(path.join(out, "_verification.txt"), exProblems.length ? "\n" + exProblems.join("\n") : "\nExam checks passed.\n");
fs.rmSync(tmp, { recursive: true, force: true });

// ---- unofficial question sets (free dumps in ../Data), each answer checked against the syllabus ----
import { buildUnofficial } from "./build_unofficial.mjs";
import { pdfItemsOf } from "./pdf_items_lib.mjs";
const unProblems = await buildUnofficial({ dataDir: DATA, outDir: out, syllabus: JSON.parse(fs.readFileSync(path.join(out, "syllabus.json"), "utf8")), sylPdf: PDF, pdfItems: pdfItemsOf });
if (unProblems.length) { console.log("UNOFFICIAL PROBLEMS:\n" + unProblems.join("\n")); process.exitCode = 2; } else console.log("Unofficial checks passed (every question reviewed, every syllabus quote found verbatim).");
fs.appendFileSync(path.join(out, "_verification.txt"), unProblems.length ? "\n" + unProblems.join("\n") : "Unofficial checks passed.\n");
