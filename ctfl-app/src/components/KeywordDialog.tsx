import { useEffect } from "react";
import { Link } from "react-router-dom";
import type { GlossaryEntry, Term } from "../types";
import { glossaryFor, termFromMatch } from "../data";
import { toggle, useStore } from "../store";
import { GLOSSARY_FILE, pdfHref } from "../util";
import { PdfBtn } from "./Rich";
import { play } from "../tts/controller";

export function KeywordDialog({
  term: item,
  onSelect,
  onClose,
}: {
  term: Term | GlossaryEntry;
  onSelect?: (next: Term | GlossaryEntry) => void;
  onClose: () => void;
}) {
  const st = useStore();
  useEffect(() => {
    const h = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", h);
    return () => document.removeEventListener("keydown", h);
  }, [onClose]);

  const term: Term | undefined = "quotes" in item ? item : termFromMatch(item.term);
  const gl: GlossaryEntry | undefined = "def" in item ? item : glossaryFor(item.term);
  const title = term?.term ?? gl?.term ?? "";
  const known = term ? !!st.kw[term.term] : false;

  const speechItems = [
    { text: title },
    ...(gl ? [{ text: gl.def }] : []),
    ...(term ? term.quotes.map((q) => ({ text: q.text.replace(/ • /g, ". ") })) : []),
  ];

  const jumpTo = (name: string) => {
    if (!onSelect) return;
    const t = termFromMatch(name);
    if (t) { onSelect(t); return; }
    const g = glossaryFor(name);
    if (g) onSelect(g);
  };

  return (
    <>
      <div className="scrim open" onClick={onClose} />
      <aside className="dialog" role="dialog" aria-modal="true" aria-label={title} data-testid="keyword-dialog">
        <div className="dhead">
          <div>
            <div className="kicker">
              {term ? `Keyword · ${term.chapters.map((c) => "Ch " + c).join(", ")}` : `ISTQB Glossary${gl?.type ? ` · ${gl.type}` : ""}`}
            </div>
            <h2 data-testid="keyword-dialog-title">{title}</h2>
          </div>
          <button className="xbtn" onClick={onClose} aria-label="Close" data-testid="keyword-dialog-close">×</button>
        </div>
        <div className="dbody">
          {gl && (
            <section className="glbox" data-testid="glossary-definition-box">
              <div className="gllbl">Official ISTQB Glossary Definition</div>
              <p className="gldef" data-testid="glossary-definition-text">{gl.def}</p>
              {(gl.abbr?.length || gl.synonyms?.length || gl.ref || gl.seeAlso?.length) && (
                <div className="glmeta">
                  {gl.abbr && gl.abbr.length > 0 && <div><b>Abbreviation:</b> {gl.abbr.join(", ")}</div>}
                  {gl.synonyms && gl.synonyms.length > 0 && <div><b>Synonyms:</b> {gl.synonyms.join(", ")}</div>}
                  {gl.ref && <div><b>Reference:</b> {gl.ref}</div>}
                  {gl.seeAlso && gl.seeAlso.length > 0 && (
                    <div className="glseealso">
                      <b>See also:</b>{" "}
                      {gl.seeAlso.map((s) => {
                        const target = termFromMatch(s) ?? glossaryFor(s);
                        return target && onSelect ? (
                          <button key={s} type="button" className="chip small" data-testid={`seealso-${s}`} onClick={() => jumpTo(s)}>{s}</button>
                        ) : (
                          <span key={s} className="muted">{s}</span>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
              <div className="pg">
                Glossary {gl.version} · Page {gl.page} ·{" "}
                <a href={pdfHref(gl.page, GLOSSARY_FILE)} target="_blank" rel="noreferrer">open in PDF</a>{" "}
                <PdfBtn file={GLOSSARY_FILE} page={gl.page} text={gl.def} />
              </div>
            </section>
          )}

          {term && (
            <>
              <div className="gllbl" style={{ marginTop: gl ? 16 : 0 }}>In the CTFL Syllabus</div>
              {!term.direct && <p className="nodef">No direct definition in the syllabus — closest sentences:</p>}
              {term.quotes.map((q, i) => (
                <blockquote key={i}>
                  {q.text.split(" • ").map((part, j) => j === 0 ? <p key={j}>{part}</p> : <ul key={j}><li>{part}</li></ul>)}
                  <div className="pg">Page {q.page} · <a href={pdfHref(parseInt(q.page))} target="_blank" rel="noreferrer">open in PDF</a> <PdfBtn page={parseInt(q.page)} text={q.text} /></div>
                </blockquote>
              ))}
            </>
          )}
        </div>
        <div className="dfoot">
          <button className="btn" data-testid="keyword-dialog-read" onClick={() => play(speechItems)}>🔊 Read</button>
          {term && (
            <button className={"btn" + (known ? " on" : "")} data-testid="keyword-dialog-known" onClick={() => toggle("kw", term.term)}>
              {known ? "✓ I know it" : "I know it"}
            </button>
          )}
          <Link className="btn" to="/keywords" onClick={onClose} data-testid="keyword-dialog-all">All keywords &amp; glossary</Link>
        </div>
      </aside>
    </>
  );
}
