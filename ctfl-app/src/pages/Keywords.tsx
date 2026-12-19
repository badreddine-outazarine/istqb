import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { terms, chapters, glossary, glossaryFor, termFromMatch } from "../data";
import { toggle, useStore } from "../store";
import { Bar } from "../components/Progress";
import { chVar, GLOSSARY_FILE, pdfHref } from "../util";
import { PdfBtn } from "../components/Rich";
import type { Term } from "../types";

const cv = (c: string) => ({ "--c": c }) as React.CSSProperties;

function Quotes({ t }: { t: Term }) {
  const gl = glossaryFor(t.term);
  return (
    <>
      {gl && (
        <div className="glbox" data-testid={`kw-glossary-${t.term}`}>
          <div className="gllbl">Official ISTQB Glossary</div>
          <p className="gldef">{gl.def}</p>
          <div className="pg">
            Glossary {gl.version} · Page {gl.page} · <a href={pdfHref(gl.page, GLOSSARY_FILE)} target="_blank" rel="noreferrer">open in PDF</a>{" "}
            <PdfBtn file={GLOSSARY_FILE} page={gl.page} text={gl.def} />
          </div>
        </div>
      )}
      {t.quotes.map((q, i) => {
        const parts = q.text.split(" • ");
        return (
          <blockquote key={i}>
            <p>{parts[0]}</p>
            {parts.length > 1 && <ul>{parts.slice(1).map((p, j) => <li key={j}>{p}</li>)}</ul>}
            <div className="pg">Page {q.page} · <a href={pdfHref(parseInt(q.page))} target="_blank" rel="noreferrer">open in PDF</a> <PdfBtn page={parseInt(q.page)} text={q.text} /></div>
          </blockquote>
        );
      })}
    </>
  );
}

const Badges = ({ t }: { t: Term }) => (
  <>
    {t.chapters.map((c) => <span key={c} className="badge" style={cv(chVar(c))}>Ch {c}</span>)}
    {!t.direct && <span className="nodef">No direct definition</span>}
  </>
);

export default function Keywords() {
  const st = useStore();
  const [params, setParams] = useSearchParams();
  const [mode, setMode] = useState<"list" | "cards" | "glossary">("list");
  const [show, setShow] = useState<"all" | "learn" | "known">("all");
  const [chap, setChap] = useState(0);
  const [idx, setIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [order, setOrder] = useState(() => terms.map((_, i) => i));
  const q = (params.get("q") ?? "").toLowerCase();

  const visible = useMemo(
    () =>
      order.filter((i) => {
        const t = terms[i];
        if (chap && !t.chapters.includes(chap)) return false;
        if (show === "learn" && st.kw[t.term]) return false;
        if (show === "known" && !st.kw[t.term]) return false;
        if (q && !t.term.includes(q) && !t.quotes.some((x) => x.text.toLowerCase().includes(q))) return false;
        return true;
      }),
    [order, chap, show, q, st.kw]
  );
  const glossaryVisible = useMemo(
    () =>
      glossary.filter((g) => {
        if (!q) return true;
        return (
          g.term.toLowerCase().includes(q) ||
          g.def.toLowerCase().includes(q) ||
          (g.abbr ?? []).some((a) => a.toLowerCase().includes(q)) ||
          (g.synonyms ?? []).some((s) => s.toLowerCase().includes(q))
        );
      }),
    [q]
  );
  const pool = terms.filter((t) => !chap || t.chapters.includes(chap));
  const known = pool.filter((t) => st.kw[t.term]).length;
  const cur = visible.length ? terms[visible[Math.min(idx, visible.length - 1)]] : undefined;

  const reset = () => { setIdx(0); setFlipped(false); };
  const next = () => { setFlipped(false); setIdx((i) => (visible.length ? (i + 1) % visible.length : 0)); };
  const shuffle = () => {
    const a = [...order];
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    setOrder(a); reset();
  };

  return (
    <div className="page">
      <h1>Keywords &amp; ISTQB Glossary</h1>
      <p className="lead">
        All {terms.length} syllabus keywords paired with their official definitions from the{" "}
        <strong>ISTQB Standard Glossary ({glossary.length} terms)</strong> and the exact syllabus sentences.
      </p>

      <div className="toolbar">
        <div className="row">
          <div className="seg" role="group" aria-label="View">
            <button aria-pressed={mode === "list"} data-testid="kw-mode-list" onClick={() => { setMode("list"); reset(); }}>Keywords</button>
            <button aria-pressed={mode === "cards"} data-testid="kw-mode-cards" onClick={() => { setMode("cards"); reset(); }}>Flashcards</button>
            <button aria-pressed={mode === "glossary"} data-testid="kw-mode-glossary" onClick={() => { setMode("glossary"); reset(); }}>Glossary ({glossary.length})</button>
          </div>
          <div className="seg" role="group" aria-label="Show">
            {(["all", "learn", "known"] as const).map((s) => (
              <button key={s} aria-pressed={show === s} onClick={() => { setShow(s); reset(); }}>
                {s === "all" ? "All" : s === "learn" ? "Still learning" : "Known"}
              </button>
            ))}
          </div>
        </div>
        <div className="row" role="group" aria-label="Chapter">
          <button className="chip" aria-pressed={chap === 0} onClick={() => { setChap(0); reset(); }}>All chapters</button>
          {chapters.map((c) => (
            <button key={c.n} className="chip" style={cv(chVar(c.n))} aria-pressed={chap === c.n} onClick={() => { setChap(c.n); reset(); }}>
              {c.n} · {c.title.length > 22 ? c.title.split(" ").slice(0, 2).join(" ") : c.title}
            </button>
          ))}
        </div>
        <div className="row">
          <input type="search" placeholder="Search a word…" aria-label="Search keywords" value={params.get("q") ?? ""}
            onChange={(e) => { setParams(e.target.value ? { q: e.target.value } : {}, { replace: true }); reset(); }} />
        </div>
        <div className="row"><Bar value={known} max={pool.length} /><span className="count">{known} of {pool.length} known</span></div>
      </div>

      {mode !== "glossary" && !visible.length && <p className="empty">No keywords here. Try another chapter, or choose “All”.</p>}
      {mode === "glossary" && !glossaryVisible.length && <p className="empty">No glossary terms match “{q}”.</p>}

      {mode === "glossary" && (
        <div className="list" data-testid="glossary-list">
          {glossaryVisible.map((g) => {
            const kw = termFromMatch(g.term);
            return (
              <article key={g.term} className="card" data-testid={`glossary-card-${g.term}`}>
                <div className="top">
                  <h2 className="term">{g.term}</h2>
                  {kw && kw.chapters.map((c) => <span key={c} className="badge" style={cv(chVar(c))}>Ch {c}</span>)}
                  {g.abbr && g.abbr.length > 0 && <span className="chip small">{g.abbr.join(", ")}</span>}
                </div>
                <p>{g.def}</p>
                {(g.synonyms?.length || g.ref || g.seeAlso?.length) && (
                  <div className="glmeta">
                    {g.synonyms && g.synonyms.length > 0 && <div><b>Synonyms:</b> {g.synonyms.join(", ")}</div>}
                    {g.ref && <div><b>Reference:</b> {g.ref}</div>}
                    {g.seeAlso && g.seeAlso.length > 0 && <div><b>See also:</b> {g.seeAlso.join(", ")}</div>}
                  </div>
                )}
                <div className="pg">
                  Glossary {g.version} · Page {g.page} ·{" "}
                  <a href={pdfHref(g.page, GLOSSARY_FILE)} target="_blank" rel="noreferrer">open in PDF</a>{" "}
                  <PdfBtn file={GLOSSARY_FILE} page={g.page} text={g.def} />
                </div>
              </article>
            );
          })}
        </div>
      )}

      {mode === "list" && (
        <div className="list">
          {visible.map((i) => {
            const t = terms[i];
            const k = !!st.kw[t.term];
            return (
              <article key={t.term} className={"card" + (k ? " known" : "")} style={cv(chVar(t.chapters[0]))}>
                <div className="top">
                  <h2 className="term">{t.term}</h2>
                  <Badges t={t} />
                  <button className="mark" aria-pressed={k} onClick={() => toggle("kw", t.term)}>{k ? "✓ Known" : "I know it"}</button>
                </div>
                <Quotes t={t} />
              </article>
            );
          })}
        </div>
      )}

      {mode === "cards" && cur && (
        <div className="fc">
          <div className="flash" tabIndex={0} role="button" aria-label="Flip card" style={cv(chVar(cur.chapters[0]))}
            onClick={() => setFlipped(!flipped)}
            onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setFlipped(!flipped); } }}>
            {flipped ? (
              <div className="back"><div className="top"><h2 className="term">{cur.term}</h2><Badges t={cur} /></div><Quotes t={cur} /></div>
            ) : (
              <div className="front"><span className="term">{cur.term}</span><div><Badges t={cur} /></div><div className="hint">Say what it means, then tap to check</div></div>
            )}
          </div>
          <div className="fcnav">
            <button className="btn" onClick={() => { setFlipped(false); setIdx((i) => (i - 1 + visible.length) % visible.length); }}>← Back</button>
            <span className="count">{Math.min(idx, visible.length - 1) + 1} / {visible.length}</span>
            <button className="btn" onClick={shuffle}>Shuffle</button>
            <button className="btn no" onClick={() => { toggle("kw", cur.term, false); show === "known" ? setFlipped(false) : next(); }}>Not yet</button>
            <button className="btn yes" onClick={() => { toggle("kw", cur.term, true); show === "learn" ? setFlipped(false) : next(); }}>I know it</button>
          </div>
        </div>
      )}
    </div>
  );
}
