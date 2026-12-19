import { useContext } from "react";
import { Link } from "react-router-dom";
import { KeywordCtx } from "../components/Rich";
import { topics } from "../data/roadmapTopics";
import { chapters, allLOs, sectionDays, chapterDays, termFromMatch } from "../data";
import { toggle, useStore } from "../store";
import { Bar } from "../components/Progress";
import { chVar } from "../util";

const cv = (c: string) => ({ "--c": c }) as React.CSSProperties;

export default function Roadmap() {
  const st = useStore();
  const openTerm = useContext(KeywordCtx);

  const secStats = (id: string) => {
    const los = allLOs.filter((l) => l.section === id);
    const known = los.filter((l) => st.los[l.id]).length;
    const done = !!st.read[id] || (los.length > 0 && known === los.length);
    return { los, known, done, part: !done && (known > 0 || !!st.read[id]) };
  };

  // first unfinished section = "next up"
  let next: { id: string; title: string; ch: number } | null = null;
  for (const c of chapters) {
    for (const s of c.sections) {
      if (!next && !secStats(s.id).done) next = { id: s.id, title: s.title, ch: c.n };
    }
  }
  const totalLO = allLOs.length;
  const knownLO = allLOs.filter((l) => st.los[l.id]).length;

  return (
    <div className="page rmpage">
      <h1>CTFL roadmap</h1>
      <p className="lead">
        The whole syllabus as one path. Tap a topic to see its learning objectives, tick them off as you master them,
        and follow the line from fundamentals to test tools.
      </p>

      <div className="overall">
        <span>{knownLO} of {totalLO} learning objectives</span>
        <Bar value={knownLO} max={totalLO} />
      </div>

      {next ? (
        <div className="rmnext" style={cv(chVar(next.ch))}>
          <div>
            <span className="muted small">Next up</span>
            <b>{next.id} {next.title}</b>
          </div>
          <Link className="btn main" to={`/read/${next.id}`}>Continue</Link>
        </div>
      ) : (
        <div className="rmnext"><b>Every topic is done — time for the sample exams!</b><Link className="btn main" to="/exams">Exams</Link></div>
      )}

      <div className="rmkey" aria-hidden="true">
        <span><i className="y" />Topic</span><span><i />Learning objective</span><span><i className="d" />Done</span>
        <span>Tap a yellow topic to read it · tap a box to tick it</span>
      </div>

      <div className="rmx">
        <Link to="/" className="rmstart">CTFL v4.0.1</Link>

        {chapters.map((c) => {
          const los = allLOs.filter((l) => l.chapter === c.n);
          const known = los.filter((l) => st.los[l.id]).length;
          let idx = 0;
          return (
            <div key={c.n} style={cv(chVar(c.n))}>
              <div className="rmchap">
                <Link className="rmcl" to={`/read/ch${c.n}`}>
                  <span className="no">{c.n}</span><h2>{c.title}</h2>
                  <small>{known}/{los.length} objectives · {Math.round(c.minutes / 60 * 10) / 10} h{chapterDays(c.n) ? ` · ${chapterDays(c.n)}` : ""}</small>
                </Link>
              </div>

              {c.sections.map((s) => {
                const { los: slos, done } = secStats(s.id);
                const side = idx++ % 2 ? "r" : "l";
                const days = sectionDays.get(s.id);
                return (
                  <div key={s.id} className={`rmn ${side}${done ? " done" : ""}${next?.id === s.id ? " today" : ""}`}>
                    <Link className="rmy" to={`/read/${s.id}`}>
                      {done ? "✓ " : ""}{s.id} {s.title}
                      {days && days.length ? <small>Day {days.join(", ")}</small> : null}
                    </Link>
                    <div className="rmside">
                      {slos.length === 0 && (
                        <button className={"rmt" + (st.read[s.id] ? " on" : "")} aria-pressed={!!st.read[s.id]} onClick={() => toggle("read", s.id)}>
                          <span className="ck">{st.read[s.id] ? "✓" : ""}</span><span className="tx">Mark section as read</span>
                        </button>
                      )}
                      {slos.map((l) => {
                        const tp = topics[l.id];
                        const on = !!st.los[l.id];
                        return (
                          <div className={"rmg" + (on ? " on" : "")} key={l.id}>
                            <button className={"rmt head" + (on ? " on" : "")} aria-pressed={on} onClick={() => toggle("los", l.id)} title={l.text}>
                              <span className="ck">{on ? "✓" : ""}</span>
                              <span className="tx"><span className="id">{l.id}</span> {tp?.label ?? l.text}</span>
                              <span className="kk">{l.k}</span>
                            </button>
                            {tp && (
                              <div className="rmchips">
                                {tp.points.map((pt) => {
                                  const term = termFromMatch(pt);
                                  return term ? (
                                    <button key={pt} className="chp kwc" onClick={() => openTerm(term)} title="Show definition">{pt}</button>
                                  ) : (
                                    <span key={pt} className="chp">{pt}</span>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          );
        })}

        <Link to="/exams" className="rmendn">Sample exams → CTFL certified</Link>
      </div>
    </div>
  );
}
