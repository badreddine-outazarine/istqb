import syllabusJson from "./syllabus.json";
import planJson from "./plan.json";
import keywordsJson from "./keywords.json";
import glossaryJson from "./glossary.json";
import examsJson from "./exams.json";
import examInfoJson from "./examinfo.json";
import answerSourcesJson from "./answersources.json";
import unofficialJson from "./unofficial.json";
import type { Syllabus, Plan, Term, GlossaryEntry, Section, Sub, LO, Chapter, Exam, ExamInfo, ExamQuestion } from "../types";

export const syllabus = syllabusJson as unknown as Syllabus;
export const plan = planJson as unknown as Plan;
export const terms = keywordsJson as unknown as Term[];
export const glossary = glossaryJson as unknown as GlossaryEntry[];

export const chapters: Chapter[] = syllabus.chapters;
export const allSections: Section[] = chapters.flatMap((c) => c.sections);
export const sectionById = new Map<string, Section>(allSections.map((s) => [s.id, s]));
export const allLOs: (LO & { section: string; chapter: number })[] = chapters.flatMap((c) =>
  c.los.map((l) => ({ ...l, section: l.id.split(".").slice(0, 2).join("."), chapter: c.n }))
);
export const loById = new Map(allLOs.map((l) => [l.id, l]));

/** The (sub)section a learning objective is about: its own subsection if there is one, else the section. */
export function subOf(id: string): Sub | undefined {
  const sec = sectionById.get(id.split(".").slice(0, 2).join("."));
  return sec?.subs.find((u) => u.id === id) ?? sec;
}

// ---- keyword & glossary highlighting ----
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const names = [...new Set(terms.map((t) => t.term))].sort((a, b) => b.length - a.length);
export const kwRegex = new RegExp("\\b(" + names.map(escapeRe).join("|") + ")(s|es)?\\b", "gi");
export const termByName = new Map(terms.map((t) => [t.term.toLowerCase(), t]));
export function termFromMatch(m: string): Term | undefined {
  const l = m.toLowerCase();
  return termByName.get(l) ?? termByName.get(l.replace(/(es|s)$/, ""));
}

export const glossaryByTerm = new Map<string, GlossaryEntry>();
for (const g of glossary) {
  glossaryByTerm.set(g.term.toLowerCase(), g);
}
for (const g of glossary) {
  for (const s of g.synonyms ?? []) {
    const k = s.toLowerCase();
    if (!glossaryByTerm.has(k)) glossaryByTerm.set(k, g);
  }
  for (const a of g.abbr ?? []) {
    const k = a.toLowerCase();
    if (!glossaryByTerm.has(k)) glossaryByTerm.set(k, g);
  }
}
export function glossaryFor(name: string): GlossaryEntry | undefined {
  const l = name.toLowerCase().trim();
  return glossaryByTerm.get(l) ?? glossaryByTerm.get(l.replace(/(es|s)$/, ""));
}

const SKIP_GLOSSARY_HIGHLIGHT = new Set(["test", "tester", "failed", "passed", "data", "level", "tour"]);
const allRichNames = [
  ...new Set([
    ...terms.map((t) => t.term),
    ...glossary.map((g) => g.term).filter((t) => !SKIP_GLOSSARY_HIGHLIGHT.has(t.toLowerCase())),
  ]),
].sort((a, b) => b.length - a.length);
export const richRegex = new RegExp("\\b(" + allRichNames.map(escapeRe).join("|") + ")(s|es)?\\b", "gi");
export function richFromMatch(m: string): { term?: Term; glossary?: GlossaryEntry } | undefined {
  const t = termFromMatch(m);
  if (t) return { term: t, glossary: glossaryFor(t.term) };
  const g = glossaryFor(m);
  return g ? { glossary: g } : undefined;
}

// ---- flat reading order ----
export interface ReadItem { id: string; label: string; kind: "chapter" | "section" | "appendix" }
export const readOrder: ReadItem[] = [
  ...chapters.flatMap((c) => [
    { id: "ch" + c.n, label: `Chapter ${c.n}: ${c.title}`, kind: "chapter" as const },
    ...c.sections.map((s) => ({ id: s.id, label: `${s.id} ${s.title}`, kind: "section" as const })),
  ]),
  ...syllabus.appendices.map((a) => ({ id: a.id, label: a.title, kind: "appendix" as const })),
];

// ---- sample exams ----
export const exams = (examsJson as unknown as { exams: Exam[] }).exams;
export const examInfo = examInfoJson as unknown as ExamInfo;
export const uid = (examId: string, q: { id: string }) => `${examId}:${q.id}`;
export interface PoolQ { uid: string; exam: Exam; q: ExamQuestion; chapter: number; extra: boolean }
export const pool: PoolQ[] = exams.flatMap((e) =>
  e.questions.map((q) => ({ uid: uid(e.id, q), exam: e, q, chapter: Number(q.lo[0]), extra: q.id.startsWith("A") }))
);
/** Unofficial question sets (free dumps from the internet), every answer checked against the syllabus
 *  (tools/unofficial_review.json, built by tools/build_unofficial.mjs). Kept apart from `pool`. */
const unofficialData = unofficialJson as unknown as { exams: Exam[]; sources: Record<string, AnswerSource> };
export const unofficialExams = unofficialData.exams;
export const poolU: PoolQ[] = unofficialExams.flatMap((e) =>
  e.questions.map((q) => ({ uid: uid(e.id, q), exam: e, q, chapter: Number(q.lo[0]) || 0, extra: false }))
);
/** Questions that can be practised: they have a syllabus answer. */
export const answerable = (p: PoolQ) => p.q.answer.length > 0;
export const poolByUid = new Map([...pool, ...poolU].map((p) => [p.uid, p]));
export const stemText = (q: ExamQuestion) =>
  q.stem.map((b) => (b.t === "p" ? b.x : b.t === "ul" ? b.items.join(" ") : b.lines.join(" "))).join(" ");
/** The syllabus paragraph or bullet closest to each question's answer (found automatically by word overlap
 *  within the question's learning-objective section, see tools/answer_sources.mjs). */
export interface AnswerSource { section: string; page: number; text: string; score: number; quote?: string }
export const answerSources: Record<string, AnswerSource> = { ...(answerSourcesJson as unknown as Record<string, AnswerSource>), ...unofficialData.sources };
export const isCorrect = (q: ExamQuestion, sel: string[] | undefined) =>
  !!sel && sel.length === q.answer.length && q.answer.every((a) => sel.includes(a));

/** Explanation lines that give the answer: the reasoning (unlabeled lines) and the lines of the correct option(s). */
export const isAnswerLine = (q: ExamQuestion, e: { label: string; text: string }) =>
  e.label === "" ? !/^thus:?$/i.test(e.text.trim()) : q.answer.some((a) => e.label === a + ")");
/** What to highlight in the answers PDF: the answer lines, searched from the start of this question's explanation. */
export const answerMark = (q: ExamQuestion) => ({
  // reasoning is split into sentences / list items: the PDF lays lists out in columns, so the whole paragraph is not one run of text
  parts: q.explanation.filter((e) => isAnswerLine(q, e)).flatMap((e) =>
    e.label ? [e.label + " " + e.text] : e.text.split(/(?<=[.:;])\s+|\s+(?=(?:\d+|[A-H])\.\s)/).filter((x) => x.trim())),
  scope: q.explanation.map((e) => `${e.label} ${e.text}`).join(" "),
});

// ---- which plan day teaches which section (study days only, not the review/practice days) ----
export const sectionDays = new Map<string, number[]>();
plan.days.filter((d) => !d.review).forEach((d) =>
  (d.los ?? []).forEach((id) => {
    const sec = loById.get(id)?.section;
    if (!sec) return;
    const cur = sectionDays.get(sec) ?? [];
    if (!cur.includes(d.n)) sectionDays.set(sec, [...cur, d.n]);
  })
);
export const chapterDays = (n: number) => {
  const ds = [...new Set(chapters.find((c) => c.n === n)!.sections.flatMap((s) => sectionDays.get(s.id) ?? []))].sort((a, b) => a - b);
  return ds.length ? (ds.length > 1 ? `Days ${ds[0]}–${ds[ds.length - 1]}` : `Day ${ds[0]}`) : "";
};
