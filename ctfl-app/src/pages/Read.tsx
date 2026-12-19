import { useContext, useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { chapters, readOrder, sectionById, syllabus, allLOs, plan, sectionDays, chapterDays, termFromMatch, glossaryFor } from "../data";
import { BlocksView, KeywordCtx } from "../components/Rich";
import { KBadge } from "../components/Progress";
import { toggle, useStore, setLast } from "../store";
import { chVar, pdfHref } from "../util";
import { itemsFrom, play, useTts } from "../tts/controller";
import type { Section, Sub } from "../types";

const cv = (c: string) => ({ "--c": c }) as React.CSSProperties;

function GoalBox({ id }: { id: string }) {
  const openTerm = useContext(KeywordCtx);
  const st = useStore();
  const l = allLOs.find((x) => x.id === id)!;
  return (
    <div className="goalbox" id={"lo-" + id}>
      <div className="lbl">Learning objective · FL-{l.id} · <KBadge k={l.k} /></div>
      <p>{l.text}</p>
      <label>
        <input type="checkbox" checked={!!st.los[id]} onChange={() => toggle("los", id)} /> I can do this without looking
      </label>
    </div>
  );
}

function SubView({ u, goals }: { u: Sub; goals: string[] }) {
  return (
    <section id={"s-" + u.id} className="subsec">
      <h3>{u.id} {u.title} <span className="pgref">(p. {u.page})</span></h3>
      {goals.map((g) => <GoalBox key={g} id={g} />)}
      <BlocksView blocks={u.blocks} />
    </section>
  );
}

function SectionView({ sec }: { sec: Section }) {
  // Show each goal at its matching subsection; goals without one go at the top of the section.
  const own = allLOs.filter((l) => l.section === sec.id);
  const atTop = own.filter((l) => !sec.subs.some((u) => u.id === l.id)).map((l) => l.id);
  return (
    <>
      <p className="tip">
        This is the exact text of the syllabus. <span className="kw plain">Underlined words</span> are exam keywords or{" "}
        <span className="kw gl plain">ISTQB Glossary terms</span> — click any to see its official glossary definition and syllabus context.
      </p>
      {atTop.map((x) => <GoalBox key={x} id={x} />)}
      <BlocksView blocks={sec.blocks} />
      {sec.subs.map((u) => (
        <SubView key={u.id} u={u} goals={own.filter((l) => l.id === u.id).map((l) => l.id)} />
      ))}
    </>
  );
}

export default function Read() {
  const { id = "ch1" } = useParams();
  const [q] = useSearchParams();
  const nav = useNavigate();
  const openTerm = useContext(KeywordCtx);
  const st = useStore();
  const [menu, setMenu] = useState(false);
  const tts = useTts();
  const today = (plan.days.find((d) => !st.days[d.n]) ?? plan.days[0]).n;   // first unfinished day

  const idx = Math.max(0, readOrder.findIndex((r) => r.id === id));
  const item = readOrder[idx];
  const sec = sectionById.get(id);
  const chapter =
    item.kind === "chapter"
      ? chapters.find((c) => "ch" + c.n === id)
      : sec
      ? chapters.find((c) => c.n === Number(id[0]))
      : undefined;
  const appendix = syllabus.appendices.find((a) => a.id === id);
  const color = chapter ? chVar(chapter.n) : "var(--cr)";
  const lo = q.get("lo");

  useEffect(() => { setLast(id); }, [id]);
  useEffect(() => {
    setMenu(false);
    const target = lo ? document.getElementById("lo-" + lo) : null;
    if (target) target.scrollIntoView({ block: "center" });
    else window.scrollTo({ top: 0 });
  }, [id, lo]);

  const go = (d: number) => {
    const n = readOrder[idx + d];
    if (n) nav("/read/" + n.id);
  };
  const prev = readOrder[idx - 1];
  const next = readOrder[idx + 1];

  return (
    <div className="readwrap" style={cv(color)}>
      <button className="btn tocbtn" onClick={() => setMenu(!menu)} aria-expanded={menu}>☰ Contents</button>
      <nav className={"toc" + (menu ? " open" : "")} aria-label="Syllabus contents">
        <div className="tocnow">Today: <Link to="/">Day {today}</Link> · {plan.days.find((d) => d.n === today)!.en}</div>
        {chapters.map((c) => (
          <div key={c.n} className="tocch" style={cv(chVar(c.n))}>
            <Link to={`/read/ch${c.n}`} className={id === "ch" + c.n ? "cur" : ""}>
              {c.n}. {c.title}
              {chapterDays(c.n) && <span className="tocdays">{chapterDays(c.n)}</span>}
            </Link>
            {c.sections.map((s) => {
              const days = sectionDays.get(s.id) ?? [];
              const los = allLOs.filter((l) => l.section === s.id);
              const known = los.filter((l) => st.los[l.id]).length;
              const isToday = days.includes(today);
              const allDone = days.length > 0 && days.every((d) => st.days[d]);
              return (
                <Link key={s.id} to={`/read/${s.id}`} className={"tocsec" + (id === s.id ? " cur" : "") + (isToday ? " today" : "")}>
                  <span className={"dot" + (st.read[s.id] || (los.length > 0 && known === los.length) ? " on" : "")} aria-hidden />
                  <span className="tsl">{s.id} {s.title}</span>
                  <span className="tmeta">
                    {days.length > 0 && <span className={"dchip" + (isToday ? " now" : "") + (allDone ? " done" : "")} title={`Plan day ${days.join(", ")}`}>{allDone ? "✓ " : ""}D{days.join("/")}</span>}
                    {los.length > 0 && <span className="gcount" title="goals you know">{known}/{los.length}</span>}
                  </span>
                </Link>
              );
            })}
          </div>
        ))}
        <div className="tocch">
          {syllabus.appendices.map((a) => (
            <Link key={a.id} to={`/read/${a.id}`} className={id === a.id ? "cur" : ""}>
              {a.title.replace(" – ", ": ")}
            </Link>
          ))}
        </div>
      </nav>

      <article className="reader">
        {chapter && item.kind === "chapter" && (
          <>
            <div className="kicker">Chapter {chapter.n} · {chapter.minutes} minutes · page {chapter.page}</div>
            <h1>{chapter.n}. {chapter.title}</h1>
            <h3>Keywords</h3>
            <p className="kwlist">
              {chapter.keywords.map((k) => {
                const target = termFromMatch(k) ?? glossaryFor(k);
                return target ? (
                  <button key={k} type="button" className="chip" data-testid={`chapter-kw-${k}`} onClick={() => openTerm(target)}>{k}</button>
                ) : (
                  <Link key={k} className="chip" to={`/keywords?q=${encodeURIComponent(k)}`}>{k}</Link>
                );
              })}
            </p>
            <h3>Learning objectives for this chapter</h3>
            <ul className="los">
              {chapter.los.map((l) => (
                <li key={l.id} className={st.los[l.id] ? "isdone" : ""}>
                  <input type="checkbox" checked={!!st.los[l.id]} onChange={() => toggle("los", l.id)} aria-label={`I know: ${l.text}`} />
                  <Link className="lo" to={`/read/${allLOs.find((x) => x.id === l.id)!.section}?lo=${l.id}`}>
                    <KBadge k={l.k} /><span className="code">FL-{l.id}</span> <span className="txt">{l.text}</span>
                    <span className="go">›</span>
                  </Link>
                </li>
              ))}
            </ul>
            <h3>Sections</h3>
            <ul className="sectionlist">
              {chapter.sections.map((s) => (
                <li key={s.id}><Link to={`/read/${s.id}`}>{s.id} {s.title}</Link> <span className="muted">p. {s.page}</span></li>
              ))}
            </ul>
          </>
        )}

        {sec && chapter && item.kind === "section" && (
          <>
            <div className="kicker">Chapter {chapter.n} · {chapter.title} · page {sec.page}</div>
            <h1>{sec.id} {sec.title}</h1>
            <p className="listen">
              <button className="btn small main" onClick={() => play(itemsFrom(document.querySelector(".reader")))}>
                🔊 Listen to this section
              </button>
              <span className="muted small">{tts.status === "idle" ? " or tap 🔊 next to any paragraph to start from there" : ""}</span>
            </p>
            <SectionView sec={sec} />
          </>
        )}

        {appendix && (
          <>
            <div className="kicker">Appendix · page {appendix.page}</div>
            <h1>{appendix.title}</h1>
            <BlocksView blocks={appendix.blocks} mark={false} />
          </>
        )}

        <p className="dsrc">
          Source: ISTQB® CTFL Syllabus v4.0.1 (2024), © International Software Testing Qualifications Board.
          {sec && <> <a href={pdfHref(sec.page)} target="_blank" rel="noreferrer">Open page {sec.page} in the PDF</a>.</>}
        </p>

        <div className="actions">
          <button className="btn" disabled={!prev} onClick={() => go(-1)}>← {prev ? short(prev.label) : ""}</button>
          {item.kind === "section" && (
            <button className={"btn main" + (st.read[id] ? " on" : "")} onClick={() => toggle("read", id)}>
              {st.read[id] ? "✓ Read" : "Mark section as read"}
            </button>
          )}
          <button className="btn" disabled={!next} onClick={() => go(1)}>{next ? short(next.label) : ""} →</button>
        </div>
      </article>
    </div>
  );
}

const short = (s: string) => (s.length > 30 ? s.slice(0, 29) + "…" : s);
