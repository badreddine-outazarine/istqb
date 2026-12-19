export type Block = { t: "p"; x: string; pg: number } | { t: "ul"; items: string[]; pg: number };
export interface Sub { id: string; title: string; page: number; blocks: Block[] }
export interface Section extends Sub { subs: Sub[] }
export interface LO { id: string; k: "K1" | "K2" | "K3"; text: string }
export interface Chapter { n: number; title: string; minutes: number; page: number; keywords: string[]; los: LO[]; sections: Section[] }
export interface Appendix { id: string; title: string; page: number; blocks: Block[] }
export interface Syllabus { chapters: Chapter[]; appendices: Appendix[] }
export interface Day {
  n: number; en: string; ch: number[]; review?: boolean; topics: string[]; pages: string;
  los?: string[]; tasks?: string[]; chprog?: number[];
}
export interface Plan { days: Day[]; chapterTitles: Record<string, string> }
export interface Term { chapters: number[]; term: string; direct: boolean; quotes: { page: string; text: string }[] }
export interface GlossaryEntry {
  term: string;
  version: string;
  page: number;
  def: string;
  abbr?: string[];
  type?: string;
  ref?: string;
  synonyms?: string[];
  seeAlso?: string[];
}

/** A question's text: paragraphs, lists, and (unofficial sets) numbered pseudo code. */
export type StemBlock = { t: "p"; x: string } | { t: "ul"; items: string[] } | { t: "code"; lines: string[] };
/** Extra facts for questions from the unofficial sets (free dumps found online). */
export interface Unofficial {
  scope: "v4" | "old" | "out";   // answerable from CTFL v4.0.1 / only from an older syllabus / outside CTFL or unusable
  dumpAnswer: string[];          // the answer printed in the PDF (often wrong)
  dumpExplanation: string;
  repaired: boolean;             // options the PDF broke apart were put back together
  agrees: boolean;               // the PDF's answer = the syllabus answer
  dups: string[];                // the same question in the other sets
}
export interface ExamQuestion {
  id: string; page: number; points: number; select: string | null;
  num?: number; unofficial?: Unofficial;
  stem: StemBlock[]; visual: boolean; regions: { page: number; y0: number; y1: number }[];
  options: { key: string; text: string }[];
  answer: string[]; lo: string; k: "K1" | "K2" | "K3"; explanation: { label: string; text: string }[];
  answerPage: number;
}
export interface Exam { id: string; title: string; version: string; main: number; questionsFile: string; answersFile: string; questions: ExamQuestion[]; unofficial?: boolean; publisher?: string }
export interface ExamInfo {
  exam: { questions: number; points: number; pass65: string; passScore: number; minutes: number; minutesPlus25: number; page: number };
  kLevels: { k: string; questions: number; minutesEach: number; minutes: number }[];
  kTotal: { questions: number; minutes: number };
  chapters: { n: number; questions: number; k1: number; k2: number; k3: number; points: number }[];
  total: { minutes: number; questions: number };
  documents: { id: string; file: string; title: string; about: string }[];
}
export interface Attempt {
  id: string; ts: number; mode: "exam" | "practice"; label: string; secs: number;
  qids: string[]; answers: Record<string, string[]>;
}
export interface Draft {
  mode: "exam" | "practice"; label: string; qids: string[]; answers: Record<string, string[]>;
  flags: Record<string, 1>; checked: Record<string, 1>; idx: number; limitSec: number | null; elapsed: number;
}
