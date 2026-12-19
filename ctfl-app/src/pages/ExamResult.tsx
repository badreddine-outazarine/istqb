import { useState } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import { examInfo, isCorrect, poolByUid, chapters } from "../data";
import QuestionCard from "../components/QuestionCard";
import { KBadge, Bar } from "../components/Progress";
import { deleteAttempt, useStore } from "../store";
import { fmtTime, startRun } from "../examRun";
import { chVar } from "../util";

type Filter = "all" | "wrong" | "none" | "right";

export default function ExamResult() {
  const { id } = useParams();
  const { attempts } = useStore();
  const nav = useNavigate();
  const [filter, setFilter] = useState<Filter>("wrong");
  const [open, setOpen] = useState<string | null>(null);
  const a = attempts.find((x) => x.id === id);
  if (!a) return <Navigate to="/exams" replace />;

  const rows = a.qids.map((u, i) => {
    const pq = poolByUid.get(u)!;
    const sel = a.answers[u] ?? [];
    return { u, i, pq, sel, ok: isCorrect(pq.q, sel), none: sel.length === 0 };
  });
  const score = rows.filter((r) => r.ok).length;
  const n = rows.length;
  const pct = Math.round((score / n) * 100);
  const full = n === examInfo.exam.questions && a.mode === "exam";
  const pass = full ? score >= examInfo.exam.passScore : pct >= 65;

  const by = (key: (r: (typeof rows)[number]) => string) => {
    const m = new Map<string, { ok: number; all: number }>();
    rows.forEach((r) => {
      const k = key(r);
      const e = m.get(k) ?? { ok: 0, all: 0 };
      e.all++; if (r.ok) e.ok++;
      m.set(k, e);
    });
    return [...m.entries()].sort((x, y) => x[0].localeCompare(y[0]));
  };
  const shown = rows.filter((r) => filter === "all" || (filter === "wrong" && !r.ok) || (filter === "none" && r.none) || (filter === "right" && r.ok));
  const wrong = rows.filter((r) => !r.ok);

  return (
    <div className="page">
      <p><Link to="/exams">← Exams</Link></p>
      <h1>{a.label}</h1>
      <div className={"scorebox " + (pass ? "pass" : "fail")}>
        <div className="big">{score}<small> / {n}</small></div>
        <div>
          <b>{pct}%</b> · {pass ? "above" : "below"} the 65% pass mark
          {full && <> (at least {examInfo.exam.passScore} of {examInfo.exam.questions} points)</>}
          <div className="muted small">
            {a.mode === "exam" ? "Exam mode" : "Practice"} · {new Date(a.ts).toLocaleString()} · time used {fmtTime(a.secs)}
            {full && <> of {examInfo.exam.minutes}:00</>}
          </div>
        </div>
      </div>

      <div className="twocol">
        <div>
          <h3>By chapter</h3>
          <div className="chprog">
            {by((r) => String(r.pq.chapter)).map(([c, v]) => (
              <div className="chrow" key={c}>
                <Link to={`/read/ch${c}`}>Ch {c}</Link>
                <Bar value={v.ok} max={v.all} color={chVar(+c)} />
                <span>{v.ok}/{v.all}</span>
              </div>
            ))}
          </div>
        </div>
        <div>
          <h3>By level</h3>
          <div className="chprog">
            {by((r) => r.pq.q.k).map(([k, v]) => (
              <div className="chrow" key={k}><KBadge k={k} /><Bar value={v.ok} max={v.all} /><span>{v.ok}/{v.all}</span></div>
            ))}
          </div>
        </div>
      </div>

      <div className="actions top">
        <div className="actgroup">
          <button className="btn main" disabled={!wrong.length} onClick={() => {
            startRun({ mode: "practice", label: "Retry: questions I got wrong", qids: wrong.map((r) => r.u), limitSec: null });
            nav("/exams/run");
          }}>Practise the {wrong.length} I missed</button>
          <button className="btn" onClick={() => { if (confirm("Delete this result?")) { deleteAttempt(a.id); nav("/exams"); } }}>Delete result</button>
        </div>
      </div>

      <h3>Review your answers</h3>
      <div className="seg" role="group" aria-label="Filter">
        {([["wrong", `Wrong (${wrong.length})`], ["none", `Not answered (${rows.filter((r) => r.none).length})`], ["right", `Right (${score})`], ["all", `All (${n})`]] as [Filter, string][]).map(([f, l]) => (
          <button key={f} aria-pressed={filter === f} onClick={() => setFilter(f)}>{l}</button>
        ))}
      </div>

      <div className="list" style={{ marginTop: 14 }}>
        {shown.map((r) => (
          <article key={r.u} className={"card rv " + (r.ok ? "right" : "wrong")}>
            <button className="rvhead" aria-expanded={open === r.u} onClick={() => setOpen(open === r.u ? null : r.u)}>
              <span className="rvn">{r.i + 1}</span>
              <span className="rvt">{r.pq.exam.title} · #{r.pq.q.id}</span>
              <span className="muted small">FL-{r.pq.q.lo}</span><KBadge k={r.pq.q.k} />
              <span className="rvres">{r.ok ? "✓ Correct" : r.none ? "— Not answered" : "✗ Wrong"}</span>
            </button>
            {open === r.u && <QuestionCard pq={r.pq} selected={r.sel} reveal />}
          </article>
        ))}
        {!shown.length && <p className="empty">Nothing in this list{filter === "wrong" ? " — no wrong answers!" : "."}</p>}
      </div>
      <p className="muted small">Chapters: {chapters.map((c) => `${c.n} ${c.title}`).join(" · ")}</p>
    </div>
  );
}
