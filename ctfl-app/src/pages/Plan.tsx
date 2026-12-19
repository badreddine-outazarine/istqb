import { useState } from "react";
import { Link } from "react-router-dom";
import { plan, allLOs, loById, chapters, allSections } from "../data";
import { toggle, useStore } from "../store";
import { Bar, KBadge } from "../components/Progress";
import { chVar } from "../util";

const cv = (c: string) => ({ "--c": c }) as React.CSSProperties;

export default function Plan() {
  const st = useStore();
  const first = plan.days.find((d) => !st.days[d.n]) ?? plan.days[0];
  const [cur, setCur] = useState(first.n);
  const d = plan.days.find((x) => x.n === cur)!;
  const color = d.review ? "var(--cr)" : chVar(d.ch[0]);
  const nd = Object.keys(st.days).length;
  const nl = allLOs.filter((l) => st.los[l.id]).length;

  // group this day's learning objectives by syllabus section
  const bySec = new Map<string, string[]>();
  (d.los ?? []).forEach((id) => {
    const s = loById.get(id)!.section;
    bySec.set(s, [...(bySec.get(s) ?? []), id]);
  });
  const firstRead = d.los?.length ? loById.get(d.los[0])!.section : d.chprog ? "ch" + d.chprog[0] : "ch1";

  return (
    <div className="page">
      <h1>14-day study plan</h1>
      <p className="lead">
        Two hours a day for two weeks. Pick a day, read the exact syllabus text, tick each goal when you can do it
        without looking, then mark the day done.
      </p>

      <div className="overall">
        <span>{nd} of 14 days done</span>
        <Bar value={nd} max={14} />
        <span>{nl}/{allLOs.length} goals</span>
      </div>

      <div className="cal" role="group" aria-label="14 study days">
        {[0, 1].map((w) => (
          <div className="week" key={w}>
            <div className="wk">Week {w + 1}</div>
            <div className="weekgrid">
              {plan.days.slice(w * 7, w * 7 + 7).map((x) => (
                <button
                  key={x.n}
                  type="button"
                  className={"day" + (x.review ? " review" : "") + (st.days[x.n] ? " isdone" : "")}
                  style={cv(x.review ? "var(--cr)" : chVar(x.ch[0]))}
                  aria-pressed={x.n === cur}
                  aria-label={`Day ${x.n}: ${x.en}${st.days[x.n] ? ", done" : ""}`}
                  onClick={() => setCur(x.n)}
                >
                  <span className="n">{x.n}</span>
                  <span className="t">{x.en}</span>
                  <span className="chs">
                    {(x.ch.length ? x.ch : [0]).map((c) => <i key={c} style={cv(chVar(c))} />)}
                  </span>
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="legend">
        {chapters.map((c) => (
          <span key={c.n}><span className="sw" style={cv(chVar(c.n))} />Ch {c.n}</span>
        ))}
        <span><span className="sw" style={cv("var(--cr)")} />Review / practice</span>
        <span><KBadge k="K1" />Remember</span>
        <span><KBadge k="K2" />Understand</span>
        <span><KBadge k="K3" />Apply</span>
      </div>

      <section className="detail" style={cv(color)} aria-live="polite">
        <div className="dtop">
          <h2>Day {d.n} — {d.en}</h2>
          <div className="facts">
            <span><b>2 hours</b></span>
            <span>Pages <b>{d.pages}</b></span>
            {d.ch.length > 0 && !d.review && (
              <span>Chapter {d.ch.map((c) => `${c}: ${plan.chapterTitles[c]}`).join(" · ")}</span>
            )}
          </div>
        </div>

        <div className="plan">
          <p className="h">What to study</p>
          <ul className="topics">{d.topics.map((t, i) => <li key={i}>{t}</li>)}</ul>
        </div>

        {d.tasks && (
          <div className="task">
            <h3>Today’s tasks</h3>
            <ul>{d.tasks.map((t, i) => <li key={i}>{t}</li>)}</ul>
          </div>
        )}

        {d.chprog && (
          <div className="task">
            <h3>Your learning goals so far</h3>
            <div className="chprog">
              {d.chprog.map((c) => {
                const l = allLOs.filter((x) => x.chapter === c);
                const k = l.filter((x) => st.los[x.id]).length;
                return (
                  <div className="chrow" key={c}>
                    <span>Ch {c}</span>
                    <Bar value={k} max={l.length} color={chVar(c)} />
                    <span>{k}/{l.length} goals</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {[...bySec.entries()].map(([sid, ids]) => {
          const sec = allSections.find((s) => s.id === sid)!;
          return (
            <div className="sec" key={sid}>
              <h3>
                <Link className="secbtn" to={`/read/${sid}`}>
                  <span className="num">{sid}</span>
                  <span className="stitle">{sec.title}</span>
                  <span className="pg">p. {sec.page}</span>
                  <span className="readtag">Read</span>
                </Link>
              </h3>
              <ul className="los">
                {ids.map((id) => {
                  const l = loById.get(id)!;
                  return (
                    <li key={id} className={st.los[id] ? "isdone" : ""}>
                      <input
                        type="checkbox"
                        id={"lo-" + id}
                        checked={!!st.los[id]}
                        onChange={() => toggle("los", id)}
                        aria-label={`I know: ${l.text}`}
                      />
                      <Link className="lo" to={`/read/${l.section}?lo=${l.id}`}>
                        <KBadge k={l.k} />
                        <span className="code">FL-{id}</span> <span className="txt">{l.text}</span>
                        <span className="go" aria-hidden>›</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}

        <div className="actions">
          <button className="btn" disabled={d.n === 1} onClick={() => setCur(d.n - 1)}>← Day {d.n - 1 || ""}</button>
          <div className="actgroup">
            <Link className="btn" to={`/read/${firstRead}`}>Start reading</Link>
            {(d.review || d.n === 14) && <Link className="btn" to="/goals?practice=1">Practise goals</Link>}
            {(d.n === 14 || d.n === 6) && <Link className="btn" to="/keywords">Keywords</Link>}
            {d.n === 6 && <Link className="btn" to="/exams?chapters=1,2,3">Questions Ch 1–3</Link>}
            {d.n === 12 && <Link className="btn" to="/exams?k=K3">K3 questions</Link>}
            {(d.n === 13 || d.n === 14) && <Link className="btn" to="/exams">{d.n === 13 ? "Mock exam" : "Practice exams"}</Link>}
            <button className={"btn main" + (st.days[d.n] ? " on" : "")} onClick={() => toggle("days", d.n)}>
              {st.days[d.n] ? "✓ Day done" : "Mark day as done"}
            </button>
          </div>
          <button className="btn" disabled={d.n === 14} onClick={() => setCur(d.n + 1)}>
            Day {d.n < 14 ? d.n + 1 : ""} →
          </button>
        </div>
      </section>
    </div>
  );
}
