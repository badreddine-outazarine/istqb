import { lazy, Suspense, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { loById, poolU, stemText, unofficialExams, type PoolQ } from "../data";
import { PdfBtn } from "./Rich";
import { KBadge } from "./Progress";
import { DumpVerdict, SCOPE, StemBlocks, SyllabusSource } from "./QuestionCard";
import { WhenVisible } from "./QuestionBank";
import { chVar } from "../util";

const PdfCrop = lazy(() => import("./PdfCrop"));
const cv = (c: string) => ({ "--c": c }) as React.CSSProperties;
const toggle = <T,>(arr: T[], v: T) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);
type Scope = "v4" | "old" | "out";

function Item({ pq, hidden }: { pq: PoolQ; hidden: boolean }) {
  const { q, exam } = pq;
  const u = q.unofficial!;
  const [shown, setShown] = useState(!hidden);
  useEffect(() => setShown(!hidden), [hidden]);
  const lo = loById.get(q.lo);
  return (
    <article className="card bankq" style={cv(pq.chapter ? chVar(pq.chapter) : "var(--line)")}>
      <div className="bankhead">
        {lo && <KBadge k={lo.k} />}
        <b>{exam.title.replace("Unofficial ", "")} · Q{q.id}</b>
        <span className="muted small">(“NEW QUESTION {q.num}”, p. {q.page})</span>
        <span className={"scope " + u.scope} title={SCOPE[u.scope].tip}>{SCOPE[u.scope].label}</span>
        {lo && <Link className="small" to={`/read/${lo.section}?lo=${lo.id}`} title={lo.text}>FL-{lo.id}</Link>}
      </div>
      <div className="qcard">
        <StemBlocks blocks={q.stem} />
        {q.visual && (
          <WhenVisible minHeight={200}>
            <Suspense fallback={<div className="crop muted">Loading figure…</div>}>
              <PdfCrop file={exam.questionsFile} regions={q.regions} />
            </Suspense>
          </WhenVisible>
        )}
        <ul className="bankopts">
          {q.options.map((o) => {
            const ok = shown && q.answer.includes(o.key);
            const dumpBad = shown && u.dumpAnswer.includes(o.key) && !q.answer.includes(o.key) && q.answer.length > 0;
            return (
              <li key={o.key} className={"opt" + (ok ? " isans" : "") + (dumpBad ? " bad" : "")}>
                <span className="key">{o.key})</span>
                <span className="otext">{o.text}</span>
                {ok && <span className="mk" aria-label="syllabus answer">✓</span>}
                {dumpBad && <span className="mk small" aria-label="the PDF's wrong answer">PDF ✗</span>}
              </li>
            );
          })}
        </ul>
      </div>
      {shown ? (
        <div className="bankans">
          <p className="bankkey">{q.answer.length ? <>Syllabus answer: <b>{q.answer.join(", ")}</b></> : <>No syllabus answer</>}
            <button type="button" className="btn small hideans" onClick={() => setShown(false)}>Hide answer</button></p>
          <DumpVerdict pq={pq} />
          <p className={q.answer.length ? "ok" : undefined}>{q.explanation[0]?.text}</p>
          {u.dumpExplanation && <details><summary className="small">Explanation printed in the PDF</summary><p className="small">{u.dumpExplanation}</p></details>}
          <p className="meta">
            <PdfBtn file={exam.questionsFile} page={q.page} text={stemText(q).slice(0, 120)} label={`📄 Source: question in PDF (p. ${q.page})`} />
            {q.answerPage !== q.page && <PdfBtn file={exam.questionsFile} page={q.answerPage} label={`📄 Its answer (p. ${q.answerPage})`} />}
            {u.dups.length > 0 && <span className="muted small">Also in {u.dups.map((d) => d.replace("U", "set ").replace(":", " Q")).join(", ")}</span>}
          </p>
          <SyllabusSource pq={pq} />
        </div>
      ) : (
        <button type="button" className="btn small" onClick={() => setShown(true)}>Show answer</button>
      )}
    </article>
  );
}

/** Every unofficial question with the PDF's answer, the syllabus answer and the syllabus passage behind it. */
export default function UnofficialBank({ onPractise }: { onPractise: (items: PoolQ[], label: string) => void }) {
  const [sets, setSets] = useState<string[]>([]);
  const [scopes, setScopes] = useState<Scope[]>(["v4"]);
  const [onlyWrong, setOnlyWrong] = useState(false);
  const [noDups, setNoDups] = useState(true);
  const [showAll, setShowAll] = useState(false);
  const [open, setOpen] = useState(false);
  const seen = new Set<string>();
  const items = poolU.filter((p) => {
    const u = p.q.unofficial!;
    if (sets.length && !sets.includes(p.exam.id)) return false;
    if (!scopes.includes(u.scope)) return false;
    if (onlyWrong && (u.agrees || !p.q.answer.length)) return false;
    if (noDups) { if (seen.has(p.uid)) return false; u.dups.forEach((d) => seen.add(d)); }
    return true;
  });
  const practisable = items.filter((p) => p.q.answer.length);
  const label = `Unofficial${sets.length ? " · " + sets.map((s) => s.replace("U", "set ")).join(",") : ""} · ${scopes.map((s) => SCOPE[s].label).join(", ")}${onlyWrong ? " · PDF answer wrong" : ""}`;
  return (
    <section className="panel" id="ubank">
      <div className="row" role="group" aria-label="Sets">
        <span className="muted small">Sets</span>
        {unofficialExams.map((e) => (
          <button key={e.id} className="chip" aria-pressed={sets.includes(e.id)} onClick={() => setSets(toggle(sets, e.id))}>{e.title.replace("Unofficial ", "")}</button>
        ))}
        <span className="muted small">(none = all)</span>
      </div>
      <div className="row" role="group" aria-label="Scope">
        <span className="muted small">Show</span>
        {(["v4", "old", "out"] as Scope[]).map((s) => (
          <button key={s} className="chip" title={SCOPE[s].tip} aria-pressed={scopes.includes(s)} onClick={() => setScopes(toggle(scopes, s))}>
            {SCOPE[s].label} <small>({poolU.filter((p) => p.q.unofficial!.scope === s).length})</small>
          </button>
        ))}
      </div>
      <div className="row">
        <label className="check"><input type="checkbox" checked={onlyWrong} onChange={(x) => setOnlyWrong(x.target.checked)} /> Only where the PDF's answer is wrong</label>
        <label className="check"><input type="checkbox" checked={noDups} onChange={(x) => setNoDups(x.target.checked)} /> Hide repeated questions</label>
        <label className="check"><input type="checkbox" checked={showAll} onChange={(x) => setShowAll(x.target.checked)} /> Show all answers</label>
      </div>
      <div className="row">
        <b>{items.length} question{items.length === 1 ? "" : "s"}</b>
        <button className="btn" disabled={!practisable.length} onClick={() => onPractise(practisable, label)}>Practise these ({practisable.length})</button>
        {!open && <button className="btn" disabled={!items.length} onClick={() => setOpen(true)}>List them with answers</button>}
        {open && <button className="btn" onClick={() => setOpen(false)}>Hide the list</button>}
      </div>
      {open && <div className="banklist">{items.map((p) => <Item key={p.uid} pq={p} hidden={!showAll} />)}</div>}
    </section>
  );
}
