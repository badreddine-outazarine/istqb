import { useSyncExternalStore } from "react";
import { forSpeech, splitSentences } from "./split";

export type EngineId = "browser" | "kokoro" | "kokoro-gpu" | "server";
export interface Item { text: string; el?: HTMLElement | null }
export interface TtsState {
  status: "idle" | "loading" | "playing" | "paused";
  idx: number; total: number;
  engine: EngineId; voice: string; rate: number;
  loadPct: number; loadNote: string; error: string; kokoroReady: boolean;
  serverAvailable: boolean; serverReady: boolean; serverNote: string;
  voices: { id: string; label: string }[];
}

const KEY = "ctfl-tts-v1";
const KOKORO_MODEL = "onnx-community/Kokoro-82M-v1.0-ONNX";

function loadPrefs(): Pick<TtsState, "engine" | "voice" | "rate"> {
  try { return { engine: "browser", voice: "", rate: 1, ...JSON.parse(localStorage.getItem(KEY) || "{}") }; }
  catch { return { engine: "browser", voice: "", rate: 1 }; }
}
const hadPrefs = (() => { try { return !!localStorage.getItem(KEY); } catch { return true; } })();
const prefs = loadPrefs();

let state: TtsState = {
  status: "idle", idx: 0, total: 0, ...prefs, loadPct: 0, loadNote: "", error: "", kokoroReady: false, voices: [],
  serverAvailable: false, serverReady: false, serverNote: "",
};
const subs = new Set<() => void>();
const set = (p: Partial<TtsState>) => {
  state = { ...state, ...p };
  try { localStorage.setItem(KEY, JSON.stringify({ engine: state.engine, voice: state.voice, rate: state.rate })); } catch { /* ignore */ }
  subs.forEach((f) => f());
};
export const useTts = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => state);

// ------------------------------------------------------------------ browser (Web Speech API) voices
export const browserSupported = typeof window !== "undefined" && "speechSynthesis" in window;
function refreshBrowserVoices() {
  if (!browserSupported || state.engine !== "browser") return;
  const vs = speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith("en"));
  const voices = vs.map((v) => ({ id: v.voiceURI, label: `${v.name} (${v.lang})` }));
  const voice = voices.some((v) => v.id === state.voice) ? state.voice : (vs.find((v) => v.default)?.voiceURI ?? voices[0]?.id ?? "");
  set({ voices, voice });
}
if (browserSupported) {
  speechSynthesis.addEventListener?.("voiceschanged", refreshBrowserVoices);
  setTimeout(refreshBrowserVoices, 0);
}

// ------------------------------------------------------------------ Kokoro (neural voice, downloaded once, runs in a worker)
let worker: Worker | null = null;
let loadedVariant: EngineId | null = null;
let loading: Promise<void> | null = null;
let nextId = 1;
const pending = new Map<number, { ok: (v: { audio: Float32Array; sr: number }) => void; fail: (e: Error) => void }>();
let audioCtx: AudioContext | null = null;
export const gpuAvailable = typeof navigator !== "undefined" && "gpu" in navigator;

function startWorker() {
  worker = new Worker(new URL("./kokoroWorker.ts", import.meta.url), { type: "module" });
  worker.onmessage = (e: MessageEvent) => {
    const m = e.data;
    if (m.type === "audio") { pending.get(m.id)?.ok({ audio: m.audio, sr: m.sr }); pending.delete(m.id); }
    else if (m.type === "error") {
      const p = pending.get(m.id);
      if (p) { p.fail(new Error(m.message)); pending.delete(m.id); }
    }
  };
  return worker;
}

export function loadKokoro(variant: EngineId) {
  if (loadedVariant === variant) return Promise.resolve();
  if (loading) return loading;
  set({ status: "loading", loadPct: 0, loadNote: "Starting the voice engine…", error: "" });
  loading = new Promise<void>((resolve, reject) => {
    worker?.terminate();
    const w = startWorker();
    const files: Record<string, { loaded: number; total: number }> = {};
    const prev = w.onmessage!;
    w.onmessage = (e: MessageEvent) => {
      const m = e.data;
      if (m.type === "progress") {
        const p = m.p;
        if (p?.status === "progress" && p.file) {
          files[p.file] = { loaded: p.loaded ?? 0, total: p.total ?? 0 };
          const all = Object.values(files);
          const tot = all.reduce((x, y) => x + y.total, 0);
          const got = all.reduce((x, y) => x + y.loaded, 0);
          set({ loadPct: tot ? Math.round((got / tot) * 100) : 0, loadNote: `Downloading the voice (${Math.round(got / 1e6)} of ${Math.round(tot / 1e6)} MB)…` });
        }
      } else if (m.type === "ready") {
        w.onmessage = prev;
        loadedVariant = variant;
        const entries = Object.entries(m.voices as Record<string, { name?: string; language?: string; gender?: string }>);
        const voices = entries
          .filter(([id]) => /^[ab][fm]_/.test(id))                         // American / British English
          .map(([id, v]) => ({ id, label: `${v.name ?? id.slice(3)} (${v.language ?? (id[0] === "a" ? "en-US" : "en-GB")}${v.gender ? ", " + v.gender.toLowerCase() : ""})` }));
        const voice = voices.some((v) => v.id === state.voice) ? state.voice : (voices.find((v) => v.id === "af_heart")?.id ?? voices[0]?.id ?? "af_heart");
        set({ kokoroReady: true, voices, voice, status: "idle", loadPct: 100, loadNote: "" });
        resolve();
      } else if (m.type === "error") {
        reject(new Error(m.message));
      }
    };
    w.onerror = (ev) => reject(new Error(ev.message || "worker failed"));
    w.postMessage({ type: "load", model: KOKORO_MODEL, dtype: variant === "kokoro-gpu" ? "fp32" : "q8", device: variant === "kokoro-gpu" ? "webgpu" : "wasm" });
  }).catch((e) => {
    worker?.terminate(); worker = null; loadedVariant = null;
    set({ status: "idle", error: "Could not load the neural voice: " + (e instanceof Error ? e.message : String(e)) + ". An internet connection is needed the first time. You can use the browser voice instead." });
    throw e;
  }).finally(() => { loading = null; });
  return loading;
}

export async function setEngine(engine: EngineId) {
  const resumeAt = state.status === "playing" || state.status === "paused" ? { list: items, idx: state.idx } : null;
  stop();
  set({ engine, error: "", voices: [], voice: engine === "browser" ? "" : state.voice });
  let failMsg = "";
  if (engine === "browser") refreshBrowserVoices();
  else if (engine === "server") {
    set({ status: "loading", loadNote: "Connecting to the home server…" });
    const ok = await checkServer();
    set({ status: "idle", loadNote: "" });
    if (!ok) { failMsg = "The home server voice is not available (is the study server running, and is the voice finished loading?). Using the browser voice."; set({ engine: "browser" }); refreshBrowserVoices(); }
  } else {
    try { await loadKokoro(engine); } catch { failMsg = state.error; set({ engine: "browser" }); refreshBrowserVoices(); }
  }
  if (resumeAt) play(resumeAt.list, resumeAt.idx);     // carry on from the same paragraph with the new voice
  if (failMsg) set({ error: failMsg });                // keep the reason visible after falling back
}
// ------------------------------------------------------------------ home server (this app served by `npm run serve`)
const API = (typeof import.meta !== "undefined" ? import.meta.env.BASE_URL : "./") + "api/tts";
let serverVoices: { id: string; label: string }[] = [];
let recheck: ReturnType<typeof setTimeout> | null = null;
export async function checkServer(): Promise<boolean> {
  try {
    const r = await fetch(API + "/status", { cache: "no-store" });
    if (!r.ok || !(r.headers.get("content-type") ?? "").includes("json")) throw new Error("no server");
    const j = await r.json();
    serverVoices = j.voices ?? [];
    set({ serverAvailable: true, serverReady: !!j.ready, serverNote: j.note ?? "" });
    if (state.engine === "server" && j.ready) {
      const voice = serverVoices.some((v) => v.id === state.voice) ? state.voice : (serverVoices.find((v) => v.id === "af_heart")?.id ?? serverVoices[0]?.id ?? "");
      set({ voices: serverVoices, voice });
    }
    if (!j.ready && !recheck) recheck = setTimeout(() => { recheck = null; void checkServer(); }, 8000);   // keep asking until the voice has loaded
    return !!j.ready;
  } catch {
    set({ serverAvailable: false, serverReady: false });
    return false;
  }
}
async function genServer(text: string): Promise<AudioBuffer> {
  const r = await fetch(API, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text, voice: state.voice || "af_heart" }) });
  if (!r.ok) {
    let msg = r.statusText;
    try { msg = (await r.json()).error ?? msg; } catch { /* not json */ }
    throw new Error("Server voice: " + msg);
  }
  const ctx = (audioCtx ??= new AudioContext());
  return ctx.decodeAudioData(await r.arrayBuffer());
}
// on page load: is there a voice server? if this is the very first visit and there is, use it
void checkServer().then((ready) => {
  if (ready && !hadPrefs && state.engine === "browser") void setEngine("server");
});

export const setVoice = (voice: string) => set({ voice });
export const setRate = (rate: number) => {
  set({ rate });
  if (audioSrc) audioSrc.playbackRate.value = rate;   // takes effect immediately for the neural voice
};

// ------------------------------------------------------------------ playback
let token = 0;                       // bumps on every stop/restart so older loops quit
let items: Item[] = [];
let audioSrc: AudioBufferSourceNode | null = null;
let utterEnd: (() => void) | null = null;

function clearMark() { document.querySelectorAll(".speaking").forEach((e) => e.classList.remove("speaking")); }
function mark(el?: HTMLElement | null) {
  clearMark();
  if (el) { el.classList.add("speaking"); el.scrollIntoView({ block: "center", behavior: "smooth" }); }
}

function speakBrowser(text: string, my: number): Promise<void> {
  return new Promise((resolve) => {
    const u = new SpeechSynthesisUtterance(text);
    const v = speechSynthesis.getVoices().find((x) => x.voiceURI === state.voice);
    if (v) { u.voice = v; u.lang = v.lang; } else u.lang = "en-US";
    u.rate = state.rate;
    const done = () => { utterEnd = null; resolve(); };
    utterEnd = done;
    u.onend = done; u.onerror = done;
    if (my !== token) return done();
    speechSynthesis.speak(u);
  });
}

async function genKokoro(text: string): Promise<AudioBuffer> {
  const id = nextId++;
  const { audio, sr } = await new Promise<{ audio: Float32Array; sr: number }>((ok, fail) => {
    pending.set(id, { ok, fail });
    worker!.postMessage({ type: "gen", id, text, voice: state.voice || "af_heart" });
  });
  const ctx = (audioCtx ??= new AudioContext());
  const buf = ctx.createBuffer(1, audio.length, sr);
  buf.copyToChannel(audio as Float32Array<ArrayBuffer>, 0);
  return buf;
}
function playBuffer(buf: AudioBuffer, my: number): Promise<void> {
  return new Promise((resolve) => {
    const ctx = audioCtx!;
    const src = ctx.createBufferSource();
    src.buffer = buf; src.playbackRate.value = state.rate;
    src.connect(ctx.destination);
    audioSrc = src;
    const done = () => { if (audioSrc === src) audioSrc = null; utterEnd = null; resolve(); };
    utterEnd = () => { try { src.stop(); } catch { /* already stopped */ } done(); };
    src.onended = done;
    if (my !== token) return done();
    src.start();
  });
}

async function run(start: number, my: number) {
  try {
    if (state.engine === "server") { if (!state.serverReady && !(await checkServer())) throw new Error("The home server voice is not ready yet."); }
    else if (state.engine !== "browser" && loadedVariant !== state.engine) await loadKokoro(state.engine);

    if (state.engine === "browser") {
      for (let i = start; i < items.length; i++) {
        if (my !== token) return;
        set({ status: "playing", idx: i });
        mark(items[i].el);
        for (const c of splitSentences(forSpeech(items[i].text), 260)) { if (my !== token) return; await speakBrowser(c, my); }
      }
    } else {
      // Neural voices: one flat list of sentences across ALL remaining paragraphs, generated a few ahead of
      // what is playing, so there is no pause at the start of each paragraph.
      const gen = state.engine === "server" ? genServer : genKokoro;
      const chunks: { item: number; text: string }[] = [];
      for (let i = start; i < items.length; i++)
        for (const c of splitSentences(forSpeech(items[i].text), 200)) chunks.push({ item: i, text: c });
      const AHEAD = 3;
      const jobs = new Map<number, Promise<AudioBuffer>>();
      const ensure = (k: number) => { for (let j = k; j < Math.min(chunks.length, k + AHEAD); j++) if (!jobs.has(j)) jobs.set(j, gen(chunks[j].text)); };
      let shown = -1;
      for (let k = 0; k < chunks.length; k++) {
        if (my !== token) return;
        ensure(k);
        if (chunks[k].item !== shown) { shown = chunks[k].item; set({ status: "playing", idx: shown }); mark(items[shown].el); }
        const buf = await jobs.get(k)!;
        jobs.delete(k);
        if (my !== token) return;
        ensure(k + 1);
        if (audioCtx!.state === "suspended" && state.status !== "paused") await audioCtx!.resume();
        await playBuffer(buf, my);
      }
    }
    if (my === token) { clearMark(); set({ status: "idle", idx: 0, total: 0 }); }
  } catch (e) {
    if (my === token) { clearMark(); set({ status: "idle", error: "Playback problem: " + (e instanceof Error ? e.message : String(e)) }); }
  }
}

export function play(list: Item[], start = 0) {
  stop(false);
  items = list.filter((i) => i.text.trim());
  if (!items.length) return;
  set({ total: items.length, idx: Math.min(start, items.length - 1), error: "" });
  if (state.engine === "browser" && !browserSupported) { set({ error: "This browser has no built-in speech. Choose the neural voice." }); return; }
  const my = ++token;
  if (audioCtx?.state === "suspended") audioCtx.resume();
  void run(Math.min(start, items.length - 1), my);
}

export function pause() {
  if (state.status !== "playing") return;
  if (state.engine === "browser") speechSynthesis.pause(); else audioCtx?.suspend();
  set({ status: "paused" });
}
export function resume() {
  if (state.status !== "paused") return;
  if (state.engine === "browser") speechSynthesis.resume(); else audioCtx?.resume();
  set({ status: "playing" });
}
export function jump(delta: number) {
  if (!items.length) return;
  const to = Math.min(items.length - 1, Math.max(0, state.idx + delta));
  const list = items;
  play(list, to);
}
export function stop(reset = true) {
  token++;
  if (browserSupported) speechSynthesis.cancel();
  utterEnd?.();
  if (audioCtx?.state === "suspended") audioCtx.resume();
  clearMark();
  if (reset) set({ status: "idle", idx: 0, total: 0 });
}

/** Text of a rendered paragraph / bullet without the little button labels. */
export function textOf(el: HTMLElement): string {
  const c = el.cloneNode(true) as HTMLElement;
  c.querySelectorAll("button.pdfbtn, button.ttsbtn, .pgmark").forEach((b) => b.remove());
  return (c.textContent ?? "").replace(/\s+/g, " ").trim();
}
export function itemsFrom(root: Element | null, selector = "p, li"): Item[] {
  if (!root) return [];
  return [...root.querySelectorAll<HTMLElement>(selector)]
    .filter((el) => !el.closest(".toc, .goalbox label, .actions, .dsrc, .tip, .pdfbar, .listen"))
    .map((el) => ({ text: textOf(el), el }));
}
export const getTtsState = () => state;
