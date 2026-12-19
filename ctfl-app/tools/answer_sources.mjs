// For every sample-exam question, finds the syllabus sentence(s) that best support its answer:
// the paragraph or bullet whose words overlap most with the correct option + its explanation
// (rare words count more; searched in the question's learning-objective section, its own subsection preferred).
// Writes src/data/answersources.json: { "A:1": { section, page, text, score } }
// Run alone: node tools/answer_sources.mjs   (also run by `npm run data`)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { pageTexts } from "./answer_pages.mjs";

const STOP = new Set(("a an the and or but of to in on for with by from at as is are was were be been being this that these those it its " +
  "which who whom what when where why how not no can could should would will may might must do does did have has had than then so such " +
  "there their they them he she his her we our you your i into about also all any each other some more most only very one two three " +
  "correct incorrect option options statement statements following true false because thus therefore see answer question").split(" "));
const stem = (w) => w.replace(/(ies)$/, "y").replace(/(ing|ed|es|s)$/, "").replace(/(.)\1$/, "$1");
const words = (s) => (s.toLowerCase().match(/[a-z0-9]+(?:-[a-z0-9]+)*/g) ?? []).filter((w) => w.length > 2 && !STOP.has(w)).map(stem);

const alnum = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

/** pages: alnum text of every syllabus PDF page (pageTexts). A bullet's page is where its list starts,
 *  so the page is corrected to where the text really is. */
export function buildSources(syllabus, exams, pages) {
  // units = paragraphs and single bullets, with their (sub)section and page
  const units = [];
  for (const c of syllabus.chapters) for (const s of c.sections) for (const sub of [s, ...s.subs]) for (const b of sub.blocks) {
    const texts = b.t === "p" ? [b.x] : b.items;
    for (const x of texts) units.push({ section: sub.id, sec2: s.id, ch: c.n, page: b.pg, text: x, w: new Set(words(x)) });
  }
  const df = new Map();
  units.forEach((u) => u.w.forEach((w) => df.set(w, (df.get(w) ?? 0) + 1)));
  const idf = (w) => Math.log(units.length / (df.get(w) ?? 0.5));

  const out = {};
  for (const e of exams) for (const q of e.questions) {
    const isAns = (x) => (x.label === "" ? !/^thus:?$/i.test(x.text.trim()) : q.answer.some((a) => x.label === a + ")"));
    const expl = q.explanation.filter(isAns).map((x) => x.text.replace(/^Is (not )?correct\.?/i, "")).join(" ");
    const opts = q.options.filter((o) => q.answer.includes(o.key)).map((o) => o.text).join(" ");
    const stemText = q.stem.map((b) => (b.t === "p" ? b.x : b.items.join(" "))).join(" ");
    // query words with weights: explanation and correct option count most
    const qw = new Map();
    const add = (s, wt) => new Set(words(s)).forEach((w) => qw.set(w, Math.max(qw.get(w) ?? 0, wt)));
    add(stemText, 0.5); add(opts, 1); add(expl, 1.2);
    const loSec = q.lo.split(".").slice(0, 2).join(".");
    let best = null;
    for (const u of units) {
      if (u.sec2 !== loSec) continue;                      // the learning objective's own section
      let sc = 0;
      qw.forEach((wt, w) => { if (u.w.has(w) && df.has(w)) sc += wt * idf(w); });
      sc /= Math.sqrt(Math.max(8, u.w.size));            // don't just reward long paragraphs
      if (u.section === q.lo) sc *= 1.5;
      if (!best || sc > best.sc) best = { sc, u, i: units.indexOf(u) };
    }
    if (!best) continue;
    // a heading-like line ("Behavior-Driven Development (BDD):") says little: add the text that follows it
    let text = best.u.text;
    const next = units[best.i + 1];
    if (text.split(/\s+/).length < 10 && next && next.section === best.u.section && next.page === best.u.page) text += " " + next.text;
    let page = best.u.page;
    const n = alnum(text);
    const at = [page, page + 1, page + 2, page - 1].find((p) => pages[p - 1]?.includes(n) || pages[p - 1]?.includes(n.slice(0, 60)));
    if (at) page = at; else console.log(`  answer source ${e.id}:${q.id}: text not found on syllabus page ${page}`);
    out[`${e.id}:${q.id}`] = { section: best.u.section, page, text, score: +best.sc.toFixed(2) };
  }
  return out;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
  const d = path.join(root, "src", "data");
  const syl = JSON.parse(fs.readFileSync(path.join(d, "syllabus.json"), "utf8"));
  const { exams } = JSON.parse(fs.readFileSync(path.join(d, "exams.json"), "utf8"));
  const res = buildSources(syl, exams, await pageTexts(path.join(root, "public", "pdfs", "ISTQB_CTFL_Syllabus_v4.0.1.pdf")));
  fs.writeFileSync(path.join(d, "answersources.json"), JSON.stringify(res, null, 1));
  console.log("answer sources:", Object.keys(res).length);
}
