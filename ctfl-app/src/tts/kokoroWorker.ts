/// <reference lib="webworker" />
// Runs the Kokoro neural voice off the main thread so the page stays responsive while it generates speech.
import { KokoroTTS } from "kokoro-js";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let tts: any = null;

self.onmessage = async (e: MessageEvent) => {
  const m = e.data;
  try {
    if (m.type === "load") {
      tts = await KokoroTTS.from_pretrained(m.model, {
        dtype: m.dtype,
        device: m.device,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        progress_callback: (p: any) => self.postMessage({ type: "progress", p }),
      });
      self.postMessage({ type: "ready", voices: JSON.parse(JSON.stringify(tts.voices)) });
    } else if (m.type === "gen") {
      const out = await tts.generate(m.text, { voice: m.voice, speed: 1 });
      const audio: Float32Array = out.audio;
      self.postMessage({ type: "audio", id: m.id, audio, sr: out.sampling_rate }, [audio.buffer]);
    }
  } catch (err) {
    self.postMessage({ type: "error", id: m.id, message: err instanceof Error ? err.message : String(err) });
  }
};
