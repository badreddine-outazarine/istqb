import { useEffect, useState } from "react";

export interface AiSettings {
  provider: "openai-compatible" | "claude" | "gemini";
  baseUrl: string;
  model: string;
  apiKey: string;
  context: boolean;          // attach the syllabus text of the current chapter to each question
}

const KEY = "ctfl-ai-settings-v1";
const defaults: AiSettings = {
  provider: "openai-compatible",
  baseUrl: "https://api.openai.com/v1",
  model: "",
  apiKey: "",
  context: true,
};

function load(): AiSettings {
  try { return { ...defaults, ...(JSON.parse(localStorage.getItem(KEY) || "{}") || {}) }; } catch { return { ...defaults }; }
}

export default function Ai() {
  const [s, setS] = useState<AiSettings>(load);
  const [saved, setSaved] = useState(false);

  // Save on every change; the AI engine will read these settings when it is connected.
  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage blocked */ }
    setSaved(true);
    const t = setTimeout(() => setSaved(false), 2000);
    return () => clearTimeout(t);
  }, [s]);

  const upd = <K extends keyof AiSettings>(k: K, v: AiSettings[K]) => setS({ ...s, [k]: v });
  const placeholder = s.provider === "claude" ? "claude-sonnet-4" : s.provider === "gemini" ? "gemini-2.0-flash" : "gpt-4o-mini";

  return (
    <div className="page">
      <h1>AI</h1>
      <p className="lead">
        An AI study assistant is on its way. This page is the groundwork: your provider settings are saved here,
        in this browser only — no AI calls are made yet. When the engine is connected it will answer questions about
        the CTFL v4.0.1 syllabus and generate practice questions, using exactly these settings.
      </p>

      <div className="list">
        <article className="card">
          <div className="top"><h2 className="term">Planned</h2></div>
          <ul>
            <li><b>Study chat</b> — ask anything about the syllabus; answers grounded in the CTFL v4.0.1 text, with links to the section.</li>
            <li><b>Quiz generation</b> — AI-written practice questions for any chapter and K-level.</li>
            <li><b>Explain this</b> — on exam answers, keywords and learning objectives.</li>
          </ul>
        </article>

        <article className="card">
          <div className="top"><h2 className="term">Provider settings</h2><span className="muted small">{saved ? "Saved in this browser" : "Not used yet"}</span></div>
          <p className="muted">The AI engine is not connected yet; nothing is sent anywhere. These settings will be read by the chat when it arrives.</p>
          <p>
            <label className="muted small" htmlFor="ai-provider">Provider</label><br />
            <select id="ai-provider" value={s.provider} onChange={(e) => upd("provider", e.target.value as AiSettings["provider"])}>
              <option value="openai-compatible">OpenAI-compatible (OpenAI, Groq, OpenRouter, Ollama…)</option>
              <option value="claude">Anthropic Claude</option>
              <option value="gemini">Google Gemini</option>
            </select>
          </p>
          {s.provider === "openai-compatible" && (
            <p>
              <label className="muted small" htmlFor="ai-baseurl">Base URL</label><br />
              <input id="ai-baseurl" type="url" placeholder="https://api.openai.com/v1" value={s.baseUrl} onChange={(e) => upd("baseUrl", e.target.value)} />
            </p>
          )}
          <p>
            <label className="muted small" htmlFor="ai-model">Model</label><br />
            <input id="ai-model" type="text" placeholder={placeholder} value={s.model} onChange={(e) => upd("model", e.target.value)} />
          </p>
          <p>
            <label className="muted small" htmlFor="ai-key">API key</label><br />
            <input id="ai-key" type="password" placeholder="stored in this browser only" value={s.apiKey} onChange={(e) => upd("apiKey", e.target.value)} />
          </p>
          <p className="muted small">The key stays in this browser and is not part of the exported progress file.</p>
          <p>
            <label>
              <input type="checkbox" checked={s.context} onChange={(e) => upd("context", e.target.checked)} />{" "}
              <b>Syllabus context</b> — attach the text of the chapter you are studying to each question, so answers follow CTFL v4.0.1.
            </label>
          </p>
          <p><button className="btn small" onClick={() => setS({ ...defaults })}>Reset settings</button></p>
        </article>
      </div>

      <section className="panel">
        <div className="top"><h2 className="term">Chat</h2><span className="muted small">Not connected</span></div>
        <p className="muted">
          The conversation pane will appear here once the AI engine is wired up. It will use the provider settings
          above, with syllabus context {s.context ? "on" : "off"}.
        </p>
      </section>
    </div>
  );
}
