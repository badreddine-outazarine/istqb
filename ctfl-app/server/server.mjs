// Study server: serves the built app (dist/) AND the Kokoro neural voice to every device on your network.
// The voice model is downloaded once, here, and generates speech for all devices.
//   node server/server.mjs            (PORT=8080 HOST=0.0.0.0 by default)
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const DIST = path.join(root, "dist");
const CACHE = path.join(here, "cache");           // generated sentences (so repeats are instant for everyone)
const MODELS = path.join(here, "models");         // the downloaded voice model (kept here, downloaded once)
const PORT = Number(process.env.PORT || 8080);
const HOST = process.env.HOST || "0.0.0.0";
const MODEL_ID = "onnx-community/Kokoro-82M-v1.0-ONNX";
const MAX_CHARS = 1500;
const MAX_CACHE_BYTES = 1.5e9;
fs.mkdirSync(CACHE, { recursive: true });
fs.mkdirSync(MODELS, { recursive: true });

// ---------------------------------------------------------------- the voice
let tts = null, voices = [], loadError = "", loadNote = "Starting…";
(async () => {
  try {
    const { env } = await import("@huggingface/transformers");
    env.cacheDir = MODELS;
    const { KokoroTTS } = await import("kokoro-js");
    const files = {};
    let lastPct = -1;
    tts = await KokoroTTS.from_pretrained(MODEL_ID, {
      dtype: "q8",
      device: "cpu",
      progress_callback: (p) => {
        if (p?.status === "progress" && p.file) {
          files[p.file] = { loaded: p.loaded ?? 0, total: p.total ?? 0 };
          const all = Object.values(files);
          const tot = all.reduce((a, b) => a + b.total, 0), got = all.reduce((a, b) => a + b.loaded, 0);
          const pct = tot ? Math.floor((got / tot) * 100) : 0;
          loadNote = `Downloading the voice… ${pct}%`;
          if (pct !== lastPct && pct % 10 === 0) { lastPct = pct; console.log(`  voice download ${pct}% (${Math.round(got / 1e6)} of ${Math.round(tot / 1e6)} MB)`); }
        }
      },
    });
    voices = Object.entries(tts.voices)
      .filter(([id]) => /^[ab][fm]_/.test(id))
      .map(([id, v]) => ({ id, label: `${v.name} (${v.language}, ${String(v.gender).toLowerCase()})` }));
    loadNote = "Ready";
    console.log(`\n✔ Neural voice ready (${voices.length} English voices). Everyone on the network can use it now.\n`);
  } catch (e) {
    loadError = String(e?.message ?? e);
    console.error("\n✖ Could not load the neural voice:", loadError, "\n  The app still works; devices will use their own browser voice.\n");
  }
})();

// one sentence at a time (the model is CPU-heavy); everyone else waits in line
let chain = Promise.resolve();
const queue = (fn) => { const r = chain.then(fn, fn); chain = r.catch(() => {}); return r; };
let waiting = 0;

async function synth(text, voice) {
  const key = crypto.createHash("sha1").update(voice + "\n" + text).digest("hex");
  const file = path.join(CACHE, key + ".wav");
  if (fs.existsSync(file)) { fs.utimesSync(file, new Date(), new Date()); return { buf: fs.readFileSync(file), cached: true }; }
  waiting++;
  try {
    return await queue(async () => {
      if (fs.existsSync(file)) return { buf: fs.readFileSync(file), cached: true };      // someone else just made it
      const audio = await tts.generate(text, { voice, speed: 1 });
      const buf = Buffer.from(audio.toWav());
      fs.writeFileSync(file, buf);
      return { buf, cached: false };
    });
  } finally { waiting--; }
}

function pruneCache() {
  try {
    const list = fs.readdirSync(CACHE).map((f) => { const s = fs.statSync(path.join(CACHE, f)); return { f, t: s.atimeMs, n: s.size }; }).sort((a, b) => a.t - b.t);
    let total = list.reduce((a, b) => a + b.n, 0);
    for (const x of list) { if (total <= MAX_CACHE_BYTES) break; fs.unlinkSync(path.join(CACHE, x.f)); total -= x.n; }
  } catch { /* ignore */ }
}
pruneCache();

// ---------------------------------------------------------------- http
const MIME = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png",
  ".ico": "image/x-icon", ".pdf": "application/pdf", ".wasm": "application/wasm", ".map": "application/json",
};
const json = (res, code, obj) => { res.writeHead(code, { "content-type": "application/json", "cache-control": "no-store" }); res.end(JSON.stringify(obj)); };

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://x");
    if (url.pathname === "/api/tts/status") {
      return json(res, 200, { ready: !!tts, note: loadError ? "error: " + loadError : loadNote, voices, waiting, model: "Kokoro-82M (q8, CPU)" });
    }
    if (url.pathname === "/api/tts" && req.method === "POST") {
      if (!tts) return json(res, 503, { error: loadError || "The voice is still loading on the server." });
      let body = "";
      for await (const c of req) { body += c; if (body.length > 20000) return json(res, 413, { error: "too large" }); }
      const { text, voice } = JSON.parse(body || "{}");
      const t = String(text ?? "").replace(/\s+/g, " ").trim();
      if (!t) return json(res, 400, { error: "no text" });
      if (t.length > MAX_CHARS) return json(res, 413, { error: `text longer than ${MAX_CHARS} characters` });
      const v = voices.some((x) => x.id === voice) ? voice : "af_heart";
      const { buf, cached } = await synth(t, v);
      res.writeHead(200, { "content-type": "audio/wav", "content-length": buf.length, "x-cache": cached ? "hit" : "miss", "cache-control": "no-store" });
      return res.end(buf);
    }
    if (req.method !== "GET" && req.method !== "HEAD") { res.writeHead(405); return res.end(); }
    // static files from dist/
    let p = decodeURIComponent(url.pathname);
    if (p.endsWith("/")) p += "index.html";
    const file = path.normalize(path.join(DIST, p));
    if (!file.startsWith(DIST)) { res.writeHead(403); return res.end(); }
    if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404, { "content-type": "text/plain" }); return res.end("Not found"); }
    const st = fs.statSync(file);
    const type = MIME[path.extname(file).toLowerCase()] || "application/octet-stream";
    const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || "");
    if (range && type === "application/pdf") {                      // PDFs: allow partial loading
      const start = range[1] ? Number(range[1]) : 0, end = range[2] ? Math.min(Number(range[2]), st.size - 1) : st.size - 1;
      res.writeHead(206, { "content-type": type, "accept-ranges": "bytes", "content-range": `bytes ${start}-${end}/${st.size}`, "content-length": end - start + 1 });
      return fs.createReadStream(file, { start, end }).pipe(res);
    }
    res.writeHead(200, { "content-type": type, "content-length": st.size, "accept-ranges": type === "application/pdf" ? "bytes" : "none",
      "cache-control": file.includes(path.sep + "assets" + path.sep) ? "public, max-age=31536000, immutable" : "no-cache" });
    if (req.method === "HEAD") return res.end();
    fs.createReadStream(file).pipe(res);
  } catch (e) {
    console.error("request error:", e);
    if (!res.headersSent) json(res, 500, { error: String(e?.message ?? e) }); else res.end();
  }
});

server.listen(PORT, HOST, () => {
  if (!fs.existsSync(path.join(DIST, "index.html"))) console.log("⚠ dist/ is missing — run `npm run build` first (start-server.bat does it for you).");
  console.log("Study server running. Open one of these on any device on your Wi-Fi:\n");
  console.log(`  This computer:  http://localhost:${PORT}/`);
  for (const [name, list] of Object.entries(os.networkInterfaces()))
    for (const a of list ?? []) if (a.family === "IPv4" && !a.internal) console.log(`  ${name.padEnd(22)} http://${a.address}:${PORT}/`);
  console.log("\n(Loading the neural voice in the background…)");
});
