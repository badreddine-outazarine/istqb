import { useSyncExternalStore } from "react";
import type { Attempt, Draft } from "./types";

export interface State {
  los: Record<string, 1>;        // learning objectives I know
  days: Record<string, 1>;       // finished study days
  kw: Record<string, 1>;         // keywords I know
  read: Record<string, 1>;       // sections marked as read
  theme: "auto" | "light" | "dark";
  last?: string;                 // last place in the reader
  attempts: Attempt[];           // finished sample-exam / practice runs (newest first)
  draft?: Draft;                 // a run in progress
}
const KEY = "ctfl-app-v1";
const empty = (): State => ({ los: {}, days: {}, kw: {}, read: {}, theme: "auto", attempts: [] });
function load(): State {
  try { return { ...empty(), ...(JSON.parse(localStorage.getItem(KEY) || "{}") || {}) }; } catch { return empty(); }
}
let state: State = load();
const subs = new Set<() => void>();
function commit(next: State) {
  state = next;
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* storage blocked */ }
  subs.forEach((f) => f());
}
export const useStore = () =>
  useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => state);

type Flag = "los" | "days" | "kw" | "read";
export function toggle(kind: Flag, id: string | number, on?: boolean) {
  const k = String(id);
  const cur = { ...state[kind] };
  const want = on ?? !cur[k];
  if (want) cur[k] = 1; else delete cur[k];
  commit({ ...state, [kind]: cur });
}
export const setTheme = (theme: State["theme"]) => commit({ ...state, theme });
export const setLast = (last: string) => { if (state.last !== last) commit({ ...state, last }); };
export const resetAll = () => commit({ ...empty(), theme: state.theme });
export const exportJSON = () => JSON.stringify(state, null, 1);
export function importJSON(text: string) {
  const d = JSON.parse(text);
  if (typeof d !== "object" || !d) throw new Error("bad file");
  commit({ ...empty(), ...d });
}

export const saveDraft = (draft: Draft | undefined) => commit({ ...state, draft });
export function finishAttempt(a: Attempt) {
  commit({ ...state, draft: undefined, attempts: [a, ...state.attempts].slice(0, 60) });
}
export const deleteAttempt = (id: string) => commit({ ...state, attempts: state.attempts.filter((a) => a.id !== id) });
