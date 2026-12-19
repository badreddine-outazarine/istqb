import { useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { allLOs, chapters, examInfo, exams, isCorrect, pool, poolByUid, poolU, unofficialExams } from "../data";
import { PdfBtn } from "../components/Rich";
import { Bar, KBadge } from "../components/Progress";
import { useStore } from "../store";
import { shuffle, startRun, fmtTime } from "../examRun";
import { chVar } from "../util";
import QuestionBank from "../components/QuestionBank";
import UnofficialBank from "../components/UnofficialBank";

const cv = (c: string) => ({ "--c": c }) as React.CSSProperties;
const TABLES = examInfo.documents.find((d) => d.id === "tables")!;

export default function Exams() {
  const st = useStore();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const [plus25, setPlus25] = useState(false);
  const [chs, setChs] = useState<number[]>((params.get("chapters") ?? "").split(",").filter(Boolean).map(Number));
  const [ks, setKs] = useState<string[]>((params.get("k") ?? "").split(",").filter(Boolean));
  const [src, setSrc] = useState<"all" | "todo">("all");
  const [count, setCount] = useState(20);

  const go = (spec: Parameters<typeof startRun>[0]) => { startRun(spec); nav("/exams/run"); };
  const e = examInfo.exam;

  // --- history-derived stats
  const stats = useMemo(() => {
    const per = new Map<string, { ok: number; all: number; last: boolean }>();
    [...st.attempts].reverse().forEach((a) =>
      a.qids.forEach((u) => {
        const pq = poolByUid.get(u); if (!pq) return;
        const sel = a.answers[u] ?? [];
        if (!sel.length) return;
        const s = per.get(u) ?? { ok: 0, all: 0, last: false };
        const ok = isCorrect(pq.q, sel);
        s.all++; if (ok) s.ok++; s.last = ok;
        per.set(u, s);
      })
    );
    return per;
  }, [st.attempts]);

  const poolFiltered = pool.filter((p) =>
    (!chs.length || chs.includes(p.chapter)) && (!ks.length || ks.includes(p.q.k)) &&
    (src === "all" || !(stats.get(p.uid)?.last))
  );
  const lo = new Map<string, { ok: number; all: number }>();
  stats.forEach((v, u) => { const l = poolByUid.get(u)!.q.lo; const x = lo.get(l) ?? { ok: 0, all: 0 }; x.ok += v.ok; x.all += v.all; lo.set(l, x); });
  const weak = [...lo.entries()].filter(([, v]) => v.ok < v.all).sort((a, b) => a[1].ok / a[1].all - b[1].ok / b[1].all || b[1].all - a[1].all).slice(0, 8);

  const chStats = chapters.map((c) => {
    let ok = 0, all = 0;
    stats.forEach((v, u) => { if (poolByUid.get(u)!.chapter === c.n) { ok += v.ok; all += v.all; } });
    return { n: c.n, ok, all };
  });
  const toggle = <T,>(arr: T[], v: T) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);

  return (
    <div className="page">
      <h1>Practice exams</h1>
      <p className="lead">
        The four official ISTQB sample exams for CTFL v4.0 — questions, answer keys and the explanations for every option,
        exactly as in the PDFs. Figures and tables are shown as in the original PDF.
      </p>

      <section className="panel">
        <h3>How the real CTFL v4.0 exam works</h3>
        <ul className="facts2">
          <li><b>{e.questions}</b> multiple-choice questions, <b>{e.points}</b> points (one point each)</li>
          <li>Pass mark: <b>{e.passScore}</b> points (65%)</li>
          <li>Time: <b>{e.minutes} minutes</b> — <b>{e.minutesPlus25} minutes</b> if the exam is not in your native language (+25%)</li>
          <li>Chapter split: {examInfo.chapters.map((c) => `Ch ${c.n}: ${c.questions}`).join(" · ")}</li>
          <li>Levels: {examInfo.kLevels.filter((k) => k.questions).map((k) => `${k.k}: ${k.questions}`).join(" · ")}</li>
        </ul>
        <p className="muted small">
          Source: Exam Structure Tables, pages 4–6 <PdfBtn file={TABLES.file} page={e.page} label="📄 Open page 4" />
          <PdfBtn file={TABLES.file} page={5} label="📄 Page 5" /> Every sample exam below follows this split exactly.
        </p>
      </section>

      {st.draft && (
        <section className="panel resume">
          <b>You have a run in progress:</b> {st.draft.label} ({Object.keys(st.draft.answers).length}/{st.draft.qids.length} answered)
          <div className="actgroup">
            <Link className="btn main" to="/exams/run">Continue</Link>
            <button className="btn" onClick={() => { if (confirm("Discard the run in progress?")) { import("../store").then((m) => m.saveDraft(undefined)); } }}>Discard</button>
          </div>
        </section>
      )}

      <h2 className="sub">Sample exams</h2>
      <label className="check"><input type="checkbox" checked={plus25} onChange={(x) => setPlus25(x.target.checked)} /> Give me the extra 25% time ({e.minutesPlus25} min)</label>
      <div className="examgrid">
        {exams.map((x) => {
          const mine = st.attempts.filter((a) => a.label.startsWith(x.title) && a.qids.length === x.main);
          const best = mine.length ? Math.max(...mine.map((a) => a.qids.filter((u) => isCorrect(poolByUid.get(u)!.q, a.answers[u])).length)) : null;
          const mainIds = x.questions.filter((q) => !q.id.startsWith("A")).map((q) => `${x.id}:${q.id}`);
          const extraIds = x.questions.filter((q) => q.id.startsWith("A")).map((q) => `${x.id}:${q.id}`);
          return (
            <article className="card examcard" key={x.id}>
              <h3>{x.title}</h3>
              <p className="muted small">Version {x.version} · {x.main} questions{extraIds.length ? ` + ${extraIds.length} additional` : ""}</p>
              <p className="small">{best == null ? "Not taken yet" : <>Best: <b>{best}/{x.main}</b> · {mine.length} attempt{mine.length > 1 ? "s" : ""}</>}</p>
              <div className="actgroup left">
                <button className="btn main" onClick={() => go({ mode: "exam", label: `${x.title} (timed)`, qids: mainIds, limitSec: (plus25 ? e.minutesPlus25 : e.minutes) * 60 })}>Timed exam</button>
                <button className="btn" onClick={() => go({ mode: "practice", label: `${x.title} (practice)`, qids: mainIds, limitSec: null })}>Practice</button>
                {extraIds.length > 0 && <button className="btn" onClick={() => go({ mode: "practice", label: `${x.title} — additional questions`, qids: extraIds, limitSec: null })}>Additional ({extraIds.length})</button>}
              </div>
              <p className="muted small">
                <PdfBtn file={x.questionsFile} page={1} label="📄 Questions" /> <PdfBtn file={x.answersFile} page={1} label="📄 Answers" />
              </p>
            </article>
          );
        })}
      </div>

      <h2 className="sub">Unofficial question sets</h2>
      <section className="panel unoff">
        <p>
          Three free question PDFs found online (exam "dumps"), added to the Data folder. They are <b>not</b> from ISTQB:
          many questions come from older syllabi or the Advanced Test Manager level, some miss the scenario they refer to,
          and some printed answers are wrong. So every question was checked against the <b>CTFL v4.0.1 syllabus</b>:
          each one shows the PDF's answer, the answer the syllabus supports, the reason, and the syllabus passage
          (highlighted in the syllabus PDF).
        </p>
        <ul className="facts2 small">
          <li><b>{poolU.length}</b> questions · <b>{poolU.filter((p) => p.q.unofficial!.scope === "v4").length}</b> answerable from v4.0.1 · <b>{poolU.filter((p) => p.q.unofficial!.scope === "old").length}</b> only from an older syllabus · <b>{poolU.filter((p) => p.q.unofficial!.scope === "out").length}</b> outside CTFL / unusable (not practised)</li>
          <li>The PDF's printed answer is wrong in <b>{poolU.filter((p) => p.q.answer.length && !p.q.unofficial!.agrees).length}</b> questions — practice uses the syllabus answer</li>
          <li><b>{poolU.filter((p) => p.q.unofficial!.dups.length).length}</b> questions appear in more than one set</li>
        </ul>
      </section>
      <div className="examgrid">
        {unofficialExams.map((x) => {
          const qs = poolU.filter((p) => p.exam.id === x.id);
          const v4 = qs.filter((p) => p.q.unofficial!.scope === "v4" && p.q.answer.length);
          const ans = qs.filter((p) => p.q.answer.length);
          const wrong = ans.filter((p) => !p.q.unofficial!.agrees);
          return (
            <article className="card examcard" key={x.id}>
              <h3>{x.title}</h3>
              <p className="muted small">{x.publisher} · {qs.length} questions: {v4.length} in v4.0.1, {ans.length - v4.length} older syllabus, {qs.length - ans.length} outside CTFL</p>
              <p className="small">PDF's answer wrong in <b>{wrong.length}</b></p>
              <div className="actgroup left">
                <button className="btn main" onClick={() => go({ mode: "practice", label: `${x.title} (v4.0.1 questions)`, qids: v4.map((p) => p.uid), limitSec: null })}>Practice v4.0.1 ({v4.length})</button>
                <button className="btn" onClick={() => go({ mode: "practice", label: `${x.title} (all answerable)`, qids: ans.map((p) => p.uid), limitSec: null })}>All answerable ({ans.length})</button>
                {v4.length >= 40 && <button className="btn" onClick={() => go({ mode: "exam", label: `${x.title} (timed, 40 random)`, qids: shuffle(v4).slice(0, 40).map((p) => p.uid), limitSec: (plus25 ? e.minutesPlus25 : e.minutes) * 60 })}>Timed 40</button>}
              </div>
              <p className="muted small"><PdfBtn file={x.questionsFile} page={1} label="📄 Source PDF (questions + answers)" /></p>
            </article>
          );
        })}
      </div>
      <UnofficialBank onPractise={(items, label) => go({ mode: "practice", label, qids: shuffle(items).map((p) => p.uid), limitSec: null })} />

      <h2 className="sub">Custom practice</h2>
      <section className="panel">
        <div className="row" role="group" aria-label="Chapters">
          <span className="muted small">Chapters</span>
          {chapters.map((c) => (
            <button key={c.n} className="chip" style={cv(chVar(c.n))} aria-pressed={chs.includes(c.n)} onClick={() => setChs(toggle(chs, c.n))}>Ch {c.n}</button>
          ))}
          <span className="muted small">(none selected = all)</span>
        </div>
        <div className="row" role="group" aria-label="Levels">
          <span className="muted small">Levels</span>
          {["K1", "K2", "K3"].map((k) => <button key={k} className="chip" aria-pressed={ks.includes(k)} onClick={() => setKs(toggle(ks, k))}>{k}</button>)}
        </div>
        <div className="row">
          <div className="seg" role="group" aria-label="Which questions">
            <button aria-pressed={src === "all"} onClick={() => setSrc("all")}>All questions</button>
            <button aria-pressed={src === "todo"} onClick={() => setSrc("todo")}>Not yet right</button>
          </div>
          <div className="seg" role="group" aria-label="How many">
            {[10, 20, 40].map((c) => <button key={c} aria-pressed={count === c} onClick={() => setCount(c)}>{c}</button>)}
          </div>
          <span className="muted small">{poolFiltered.length} questions match (from all {pool.length} in the 4 sample exams)</span>
        </div>
        <button className="btn main" disabled={!poolFiltered.length} onClick={() =>
          go({ mode: "practice", label: `Custom practice${chs.length ? " · Ch " + chs.join(",") : ""}${ks.length ? " · " + ks.join(",") : ""}`, qids: shuffle(poolFiltered).slice(0, count).map((p) => p.uid), limitSec: null })
        }>Start practice ({Math.min(count, poolFiltered.length)} questions)</button>
      </section>

      <h2 className="sub">Questions by level, with answers</h2>
      <QuestionBank initialK={(params.get("bank") ?? "").split(",").filter(Boolean)}
        onPractise={(items, label) => go({ mode: "practice", label, qids: shuffle(items).map((p) => p.uid), limitSec: null })} />

      {stats.size > 0 && (
        <>
          <h2 className="sub">Where you are weak</h2>
          <div className="twocol">
            <section className="panel">
              <h3>Accuracy by chapter</h3>
              <div className="chprog">
                {chStats.map((c) => (
                  <div className="chrow" key={c.n}>
                    <Link to={`/read/ch${c.n}`}>Ch {c.n}</Link>
                    <Bar value={c.ok} max={c.all} color={chVar(c.n)} />
                    <span>{c.all ? Math.round((c.ok / c.all) * 100) + "%" : "–"}</span>
                  </div>
                ))}
              </div>
            </section>
            <section className="panel">
              <h3>Learning objectives to revisit</h3>
              {weak.length === 0 && <p className="muted">No wrong answers so far.</p>}
              <ul className="los">
                {weak.map(([id, v]) => {
                  const l = allLOs.find((x) => x.id === id);
                  return (
                    <li key={id}>
                      <Link className="lo" to={`/read/${l?.section ?? id.slice(0, 3)}?lo=${id}`}>
                        {l && <KBadge k={l.k} />}<span className="code">FL-{id}</span> <span className="txt">{l?.text}</span>
                        <span className="muted small"> {v.ok}/{v.all} right</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
              {weak.length > 0 && (
                <button className="btn" onClick={() => go({ mode: "practice", label: "Weak spots", limitSec: null,
                  qids: shuffle(pool.filter((p) => weak.some(([id]) => id === p.q.lo))).slice(0, 20).map((p) => p.uid) })}>Practise these objectives</button>
              )}
            </section>
          </div>
        </>
      )}

      {st.attempts.length > 0 && (
        <>
          <h2 className="sub">Your results</h2>
          <div className="list">
            {st.attempts.slice(0, 15).map((a) => {
              const s = a.qids.filter((u) => isCorrect(poolByUid.get(u)!.q, a.answers[u])).length;
              return (
                <Link key={a.id} to={`/exams/result/${a.id}`} className="card attempt">
                  <b>{a.label}</b>
                  <span className={s / a.qids.length >= 0.65 ? "okc" : "badc"}>{s}/{a.qids.length} ({Math.round((s / a.qids.length) * 100)}%)</span>
                  <span className="muted small">{new Date(a.ts).toLocaleString()} · {fmtTime(a.secs)}</span>
                </Link>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
