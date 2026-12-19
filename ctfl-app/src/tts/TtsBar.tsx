import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { browserSupported, gpuAvailable, jump, pause, resume, setEngine, setRate, setVoice, stop, useTts, type EngineId } from "./controller";

/** Fixed player bar. Appears as soon as something is being read (or loading). */
export default function TtsBar() {
  const t = useTts();
  const loc = useLocation();
  useEffect(() => { stop(); }, [loc.pathname]);       // leaving a page stops the reading
  useEffect(() => () => stop(), []);

  const active = t.status !== "idle" || !!t.error;
  if (!active) return null;
  const busy = t.status === "loading";

  return (
    <div className="ttsbar" role="region" aria-label="Read aloud">
      <div className="ttsrow">
        <button className="btn small" onClick={() => jump(-1)} disabled={busy || t.idx <= 0} aria-label="Previous paragraph">⏮</button>
        {t.status === "paused" ? (
          <button className="btn small main" onClick={resume} aria-label="Resume">▶</button>
        ) : (
          <button className="btn small main" onClick={pause} disabled={t.status !== "playing"} aria-label="Pause">⏸</button>
        )}
        <button className="btn small" onClick={() => jump(1)} disabled={busy || t.idx >= t.total - 1} aria-label="Next paragraph">⏭</button>
        <button className="btn small" onClick={() => stop()} aria-label="Stop">⏹</button>

        <span className="ttsinfo">
          {busy ? t.loadNote || "Loading…" : t.total ? `Paragraph ${t.idx + 1} of ${t.total}` : ""}
        </span>

        <label className="ttsfield">Speed
          <select value={String(t.rate)} onChange={(e) => setRate(Number(e.target.value))}>
            {[0.75, 0.9, 1, 1.15, 1.3, 1.5, 1.75, 2].map((r) => <option key={r} value={r}>{r}×</option>)}
          </select>
        </label>
        <label className="ttsfield">Voice engine
          <select value={t.engine} onChange={(e) => void setEngine(e.target.value as EngineId)}>
            {t.serverAvailable && <option value="server">Home server voice — nothing to download{t.serverReady ? "" : " (still loading…)"}</option>}
            {browserSupported && <option value="browser">Browser voice (instant)</option>}
            <option value="kokoro">Neural voice — Kokoro (better quality, ~90 MB download once)</option>
            {gpuAvailable && <option value="kokoro-gpu">Neural voice — Kokoro on GPU (faster, ~330 MB download once)</option>}
          </select>
        </label>
        {t.voices.length > 0 && (
          <label className="ttsfield">Voice
            <select value={t.voice} onChange={(e) => setVoice(e.target.value)}>
              {t.voices.map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}
            </select>
          </label>
        )}
      </div>
      {busy && <div className="bar"><span style={{ width: t.loadPct + "%" }} /></div>}
      {t.error && <p className="ttserr">{t.error}</p>}
    </div>
  );
}
