// Shared by the app and the server's warm-up tool (plain JS so Node can import it too).
/** Split text into sentence-sized chunks (the TTS engines work best on short pieces). */
export function splitSentences(text, maxLen = 220) {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return [];
  // sentence end = . ! ? : followed by a space and a capital letter / digit / quote; keeps "e.g." and "(Buxton 1970)." intact
  const raw = clean.split(/(?<=[.!?:])\s+(?=[A-Z0-9“"(])/);
  const out = [];
  for (const s of raw) {
    if (s.length <= maxLen) { out.push(s); continue; }
    // very long sentence: break at commas / semicolons / " and "
    let cur = "";
    for (const part of s.split(/(?<=[,;])\s+/)) {
      if ((cur + " " + part).trim().length > maxLen && cur) { out.push(cur.trim()); cur = part; }
      else cur = (cur + " " + part).trim();
    }
    if (cur) out.push(cur.trim());
  }
  return out.filter((x) => /[\p{L}\p{N}]/u.test(x));
}

/** Words the speech engines tend to mispronounce, spelled out so they sound right. */
export function forSpeech(t) {
  return t
    .replace(/\bK(\d)\b/g, "K $1")
    .replace(/\bSDLC\b/g, "S D L C")
    .replace(/\bUAT\b/g, "U A T")
    .replace(/\bCI\/CD\b/g, "C I C D")
    .replace(/\bATDD\b/g, "A T D D")
    .replace(/\bTDD\b/g, "T D D")
    .replace(/\bBDD\b/g, "B D D")
    .replace(/\bBVA\b/g, "B V A")
    .replace(/\bEP\b/g, "E P")
    .replace(/\bQA\b/g, "Q A")
    .replace(/\bQC\b/g, "Q C")
    .replace(/\bUI\b/g, "U I")
    .replace(/\be\.g\.,?/gi, "for example,")
    .replace(/\bi\.e\.,?/gi, "that is,")
    .replace(/\bvs\.?\b/gi, "versus")
    .replace(/\bFL-(\d)\.(\d)\.(\d)\b/g, "F L $1 point $2 point $3")
    .replace(/\s*[–—]\s*/g, ", ")
    .replace(/•/g, "");
}
