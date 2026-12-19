import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { answerMark, chapters, exams, isAnswerLine, loById, pool, stemText as stemOf, type PoolQ } from "../data";
import { PdfBtn } from "./Rich";
import { KBadge } from "./Progress";
import { StemBlocks, SyllabusSource } from "./QuestionCard";
import { chVar } from "../util";

const PdfCrop = lazy(() => import("./PdfCrop"));
const LEVELS = ["K1", "K2", "K3"] as const;
const cv = (c: string) => ({ "--c": c }) as React.CSSProperties;
const toggle = <T,>(arr: T[], v: T) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);

/** Renders its children only once scrolled near the screen (figures are drawn from the PDF, which is slow). */
export function WhenVisible({ children, minHeight = 120 }: { children: React.ReactNode; minHeight?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || on) return;
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { setOn(true); io.disconnect(); } }, { rootMargin: "400px" });
    io.observe(el);
    return () => io.disconnect();
  }, [on]);
  return <div ref={ref} style={on ? undefined : { minHeight }}>{on ? children : null}</div>;
}

function BankItem({ pq, hidden }: { pq: PoolQ; hidden: boolean }) {
  const { q, exam } = pq;
  const [shown, setShown] = useState(!hidden);
  useEffect(() => setShown(!hidden), [hidden]);   // "Show all answers" resets every question
  const reveal = shown;
  const lo = loById.get(q.lo);
  const answerLines = q.explanation.filter((e) => isAnswerLine(q, e));
  const otherLines = q.explanation.filter((e) => e.label && !isAnswerLine(q, e));
  const stemText = stemOf(q);
  return (
    <article className="card bankq" style={cv(chVar(pq.chapter))}>
      <div className="bankhead">
        <KBadge k={q.k} />
        <b>{exam.title.replace("Sample ", "")} · Q{q.id}</b>
        {pq.extra && <span className="muted small">additional question</span>}
        {lo ? <Link className="small" to={`/read/${lo.section}?lo=${lo.id}`} title={lo.text}>FL-{lo.id}</Link> : <span className="small">FL-{q.lo}</span>}
      </div>
      <div className="qcard">
        {q.visual ? (
          <WhenVisible minHeight={200}>
            <Suspense fallback={<div className="crop muted">Loading figure…</div>}>
              <PdfCrop file={exam.questionsFile} regions={q.regions} />
            </Suspense>
          </WhenVisible>
        ) : (
          <StemBlocks blocks={q.stem} />
        )}
        <ul className="bankopts">
          {q.options.map((o) => {
            const ok = reveal && q.answer.includes(o.key);
            return (
              <li key={o.key} className={"opt" + (ok ? " isans" : "")}>
                <span className="key">{o.key})</span>
                <span className="otext">{o.text}</span>
                {ok && <span className="mk" aria-label="correct answer">✓</span>}
              </li>
            );
          })}
        </ul>
      </div>
      {reveal ? (
        <div className="bankans">
          <p className="bankkey">Answer: <b>{q.answer.join(", ")}</b>
            <button type="button" className="btn small hideans" onClick={() => setShown(false)}>Hide answer</button></p>
          {answerLines.map((e, i) => (
            <p key={i} className="ok">{e.label && <b>{e.label} </b>}{e.text}</p>
          ))}
          {otherLines.length > 0 && (
            <details>
              <summary className="small">Why the other options are wrong</summary>
              {otherLines.map((e, i) => <p key={i}><b>{e.label} </b>{e.text}</p>)}
            </details>
          )}
          <p className="meta">
            <PdfBtn file={exam.answersFile} page={q.answerPage} mark={answerMark(q)} label={`📄 Source: answer in PDF (p. ${q.answerPage})`} />
            <PdfBtn file={exam.questionsFile} page={q.page} text={stemText} label={`📄 Question in PDF (p. ${q.page})`} />
          </p>
          <SyllabusSource pq={pq} />
        </div>
      ) : (
        <button type="button" className="btn small" onClick={() => setShown(true)}>Show answer</button>
      )}
    </article>
  );
}

/** Every sample-exam question for the chosen K-levels, with its answer and a link to the highlighted answer in the PDF. */
export default function QuestionBank({ initialK, onPractise }: { initialK: string[]; onPractise: (items: PoolQ[], label: string) => void }) {
  const [ks, setKs] = useState<string[]>(initialK);
  const [chs, setChs] = useState<number[]>([]);
  const [ex, setEx] = useState<string[]>([]);
  const [showAll, setShowAll] = useState(false);   // answers stay hidden until asked for
  const items = ks.length
    ? pool.filter((p) => ks.includes(p.q.k) && (!chs.length || chs.includes(p.chapter)) && (!ex.length || ex.includes(p.exam.id)))
    : [];
  const count = (k: string) => pool.filter((p) => p.q.k === k).length;
  const label = `${ks.join(", ")} questions${chs.length ? " · Ch " + chs.join(",") : ""}${ex.length ? " · Exam " + ex.join(",") : ""}`;
  return (
    <section className="panel" id="bank">
      <div className="row" role="group" aria-label="K-level">
        <span className="muted small">Level</span>
        {LEVELS.map((k) => (
          <button key={k} className={"chip kchip " + k} aria-pressed={ks.includes(k)} onClick={() => setKs(toggle(ks, k))}>{k} <small>({count(k)})</small></button>
        ))}
      </div>
      {ks.length > 0 && (
        <>
          <div className="row" role="group" aria-label="Chapters">
            <span className="muted small">Chapters</span>
            {chapters.map((c) => (
              <button key={c.n} className="chip" style={cv(chVar(c.n))} aria-pressed={chs.includes(c.n)} onClick={() => setChs(toggle(chs, c.n))}>Ch {c.n}</button>
            ))}
            <span className="muted small">Exams</span>
            {exams.map((e) => (
              <button key={e.id} className="chip" aria-pressed={ex.includes(e.id)} onClick={() => setEx(toggle(ex, e.id))}>{e.id}</button>
            ))}
          </div>
          <div className="row">
            <b>{items.length} question{items.length === 1 ? "" : "s"}</b>
            <label className="check"><input type="checkbox" checked={showAll} onChange={(x) => setShowAll(x.target.checked)} /> Show all answers</label>
            <button className="btn" disabled={!items.length} onClick={() => onPractise(items, label)}>Practise these ({items.length})</button>
          </div>
        </>
      )}
      {!ks.length && <p className="muted">Pick a level to see all of its questions from the 4 sample exams. Answers stay hidden until you click "Show answer" (or tick "Show all answers").</p>}
      <div className="banklist">
        {items.map((p) => <BankItem key={p.uid} pq={p} hidden={!showAll} />)}
      </div>
    </section>
  );
}
