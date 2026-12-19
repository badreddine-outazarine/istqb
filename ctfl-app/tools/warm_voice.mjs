// Pre-generate the voice for syllabus sections on the running study server, so reading them later is instant
// for everyone. Usage (server must be running and its voice ready):
//   npm run warm                 -> every section (takes hours; run it overnight)
//   npm run warm -- 1.3 4.2      -> only these sections
//   npm run warm -- ch1          -> a whole chapter
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { forSpeech, splitSentences } from "../src/tts/split.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const syl = JSON.parse(fs.readFileSync(path.join(here, "../src/data/syllabus.json"), "utf8"));
const base = process.env.SERVER || "http://localhost:8080";
const want = process.argv.slice(2);
const status = await (await fetch(base + "/api/tts/status")).json();
if (!status.ready) { console.error("The server's voice is not ready yet:", status.note); process.exit(1); }

const texts = [];
const addBlocks = (bl) => bl.forEach((b) => (b.t === "p" ? [b.x] : b.items).forEach((x) => texts.push(x)));
for (const c of syl.chapters)
  for (const s of c.sections) {
    if (want.length && !want.some((w) => w === s.id || w === "ch" + c.n || s.id.startsWith(w + "."))) continue;
    addBlocks(s.blocks);
    s.subs.forEach((u) => addBlocks(u.blocks));
  }
const chunks = [...new Set(texts.flatMap((t) => splitSentences(forSpeech(t), 200)))];
console.log(`${chunks.length} sentences to prepare${want.length ? " for " + want.join(", ") : ""}…`);
let done = 0, fresh = 0;
const t0 = Date.now();
for (const text of chunks) {
  const r = await fetch(base + "/api/tts", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text, voice: "af_heart" }) });
  if (!r.ok) { console.error("failed:", r.status, await r.text()); process.exit(1); }
  await r.arrayBuffer();
  if (r.headers.get("x-cache") === "miss") fresh++;
  if (++done % 25 === 0 || done === chunks.length) {
    const rate = (Date.now() - t0) / 1000 / Math.max(1, fresh);
    console.log(`  ${done}/${chunks.length}  (${fresh} generated, ~${Math.round(rate * (chunks.length - done))} s left)`);
  }
}
console.log("Done. These sections now play instantly on every device (voice: Heart).");
