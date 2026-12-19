import { saveDraft } from "./store";
import type { Draft } from "./types";

export function shuffle<T>(a: T[]): T[] {
  const r = [...a];
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [r[i], r[j]] = [r[j], r[i]];
  }
  return r;
}

export function startRun(spec: { mode: "exam" | "practice"; label: string; qids: string[]; limitSec: number | null }) {
  const d: Draft = { ...spec, answers: {}, flags: {}, checked: {}, idx: 0, elapsed: 0 };
  saveDraft(d);
}

export const fmtTime = (s: number) => {
  const m = Math.floor(Math.max(0, s) / 60);
  return `${String(m).padStart(2, "0")}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, "0")}`;
};
