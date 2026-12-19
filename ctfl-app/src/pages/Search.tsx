import { useContext, useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { chapters, glossary, syllabus } from "../data";
import { KeywordCtx } from "../components/Rich";

interface Hit { to: string; where: string; page: number; text: string }

function index(): Hit[] {
  const hits: Hit[] = [];
  const add = (to: string, where: string, blocks: { t: string; x?: string; items?: string[]; pg: number }[]) =>
    blocks.forEach((b) => (b.t === "p" ? [b.x!] : b.items!).forEach((text) => hits.push({ to, where, page: b.pg, text })));
  chapters.forEach((c) =>
    c.sections.forEach((s) => {
      add(`/read/${s.id}`, `${s.id} ${s.title}`, s.blocks);
      s.subs.forEach((u) => add(`/read/${s.id}`, `${u.id} ${u.title}`, u.blocks));
    })
  );
  syllabus.appendices.forEach((a) => add(`/read/${a.id}`, a.title, a.blocks));
  return hits;
}
const INDEX = index();

export default function Search() {
  const openTerm = useContext(KeywordCtx);
  const [params, setParams] = useSearchParams();
  const q = params.get("q") ?? "";
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const glHits = useMemo(
    () =>
      words.length
        ? glossary.filter((g) => {
            const hay = `${g.term} ${g.def} ${(g.abbr ?? []).join(" ")} ${(g.synonyms ?? []).join(" ")}`.toLowerCase();
            return words.every((w) => hay.includes(w));
          })
        : [],
    [q] // eslint-disable-line react-hooks/exhaustive-deps
  );
  const hits = useMemo(
    () => (words.length ? INDEX.filter((h) => words.every((w) => h.text.toLowerCase().includes(w))) : []),
    [q] // eslint-disable-line react-hooks/exhaustive-deps
  );
  const mark = (t: string) => {
    if (!words.length) return t;
    const re = new RegExp("(" + words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|") + ")", "gi");
    return t.split(re).map((p, i) => (i % 2 ? <mark key={i}>{p}</mark> : p));
  };
  return (
    <div className="page">
      <h1>Search syllabus &amp; glossary</h1>
      <div className="toolbar">
        <input type="search" autoFocus placeholder="Search syllabus text or glossary terms…" value={q} aria-label="Search the syllabus and glossary"
          onChange={(e) => setParams(e.target.value ? { q: e.target.value } : {}, { replace: true })} />
      </div>
      {q && glHits.length > 0 && (
        <>
          <h2 className="sub">ISTQB Glossary ({glHits.length})</h2>
          <div className="list" data-testid="search-glossary-hits">
            {glHits.slice(0, 12).map((g) => (
              <article key={g.term} className="card hit">
                <div className="top">
                  <button type="button" className="link where" onClick={() => openTerm(g)}>{g.term}</button>
                  <span className="muted">Glossary p. {g.page}</span>
                </div>
                <p>{mark(g.def)}</p>
              </article>
            ))}
          </div>
        </>
      )}
      {q && <p className="muted">{hits.length} syllabus passage{hits.length === 1 ? "" : "s"} found{hits.length > 100 ? " (showing the first 100)" : ""}</p>}
      <div className="list">
        {hits.slice(0, 100).map((h, i) => (
          <article key={i} className="card hit">
            <div className="top"><Link to={h.to} className="where">{h.where}</Link><span className="muted">p. {h.page}</span></div>
            <p>{mark(h.text)}</p>
          </article>
        ))}
      </div>
    </div>
  );
}
