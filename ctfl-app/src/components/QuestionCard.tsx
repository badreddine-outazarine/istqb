import { lazy, Suspense } from "react";
import { Link } from "react-router-dom";
import { allLOs, answerMark, answerSources, isCorrect, stemText, type PoolQ } from "../data";
import type { StemBlock } from "../types";
import { PdfBtn } from "./Rich";
import { KBadge } from "./Progress";
import { play } from "../tts/controller";

const PdfCrop = lazy(() => import("./PdfCrop"));
const ROMAN = /^(i{1,3}|iv|v|vi)\. /;

/** Question text: paragraphs, statement lists and pseudo code. */
export function StemBlocks({ blocks }: { blocks: StemBlock[] }) {
  return (
    <>
      {blocks.map((b, i) =>
        b.t === "p" ? (
          <p key={i}>{b.x}</p>
        ) : b.t === "code" ? (
          <pre key={i} className="qcode">{b.lines.join("\n")}</pre>
        ) : (
          <ul key={i} className={b.items.every((x) => ROMAN.test(x)) || b.items.every((x) => /^[a-h]\) /.test(x)) ? "roman" : undefined}>
            {b.items.map((it, j) => <li key={j}>{it}</li>)}
          </ul>
        )
      )}
    </>
  );
}

export function Stem({ pq }: { pq: PoolQ }) {
  const { q, exam } = pq;
  const crop = (
    <Suspense fallback={<div className="crop muted">Loading figure…</div>}>
      <PdfCrop file={exam.questionsFile} regions={q.regions} />
    </Suspense>
  );
  // official exams: the crop shows the whole stem; unofficial sets: the text, then the picture it refers to
  if (q.visual && !q.unofficial) return crop;
  return <><StemBlocks blocks={q.stem} />{q.visual && crop}</>;
}

/** The syllabus text with the passage that supports the answer marked. */
function Marked({ text, quote }: { text: string; quote?: string }) {
  const i = quote ? text.indexOf(quote) : -1;
  if (!quote || i < 0) return <>{text}</>;
  return <>{text.slice(0, i)}<mark>{quote}</mark>{text.slice(i + quote.length)}</>;
}

/** The syllabus passage behind the answer: a short quote, a button that shows it highlighted in the syllabus PDF,
 *  and a link to the section in the reader. */
export function SyllabusSource({ pq }: { pq: PoolQ }) {
  const s = answerSources[pq.uid];
  if (!s) return null;
  const sec = s.section.split(".").slice(0, 2).join(".");
  return (
    <div className="sylsrc">
      <p className="small muted">In the syllabus (§{s.section}, page {s.page}) — {s.quote ? "the passage that gives the answer:" : "closest passage:"}</p>
      <blockquote><Marked text={s.text} quote={s.quote} /></blockquote>
      <p className="meta">
        <PdfBtn page={s.page} text={s.quote ?? s.text} label={`📖 Syllabus source (p. ${s.page})`} />
        <Link className="small" to={`/read/${sec}?lo=${pq.q.lo}`}>Read §{sec} in the app →</Link>
      </p>
    </div>
  );
}

export const SCOPE: Record<string, { label: string; tip: string }> = {
  v4: { label: "In syllabus v4.0.1", tip: "Answered from the CTFL v4.0.1 syllabus" },
  old: { label: "Older syllabus", tip: "Not (or no longer) in v4.0.1 — answered with the older CTFL syllabus' logic" },
  out: { label: "Outside CTFL", tip: "Outside the Foundation syllabus, needs a scenario that is not in the PDF, or the PDF text is too garbled" },
};

/** What the unofficial PDF says vs. what the syllabus says. */
export function DumpVerdict({ pq }: { pq: PoolQ }) {
  const u = pq.q.unofficial!;
  const dump = u.dumpAnswer.length ? u.dumpAnswer.join(", ").toUpperCase() : "none";
  if (!pq.q.answer.length) return <p className="dumpv out">The PDF's answer: <b>{dump}</b> — not checked: {SCOPE.out.tip.toLowerCase()}.</p>;
  return u.agrees
    ? <p className="dumpv ok">The PDF's answer <b>{dump}</b> agrees with the syllabus.</p>
    : <p className="dumpv bad">⚠ The PDF says <b>{dump}</b>, but the syllabus supports <b>{pq.q.answer.join(", ").toUpperCase()}</b>.</p>;
}

function UnofficialExplanation({ pq }: { pq: PoolQ }) {
  const { q, exam } = pq;
  const u = q.unofficial!;
  const lo = allLOs.find((l) => l.id === q.lo);
  return (
    <div className="explain">
      <DumpVerdict pq={pq} />
      <h4>Why — by the syllabus <button type="button" className="ttsbtn" aria-label="Read the explanation aloud" onClick={() => play(q.explanation.map((e) => ({ text: e.text })))}>🔊</button></h4>
      {q.explanation.map((e, i) => <p key={i}>{e.text}</p>)}
      <p className="meta"><span className={"scope " + u.scope} title={SCOPE[u.scope].tip}>{SCOPE[u.scope].label}</span>
        {u.repaired && <span className="muted small"> · options repaired: the PDF broke them apart</span>}
        {u.dups.length > 0 && <span className="muted small"> · also in {u.dups.map((d) => d.replace("U", "set ").replace(":", " Q")).join(", ")}</span>}
      </p>
      {u.dumpExplanation && <details><summary className="small">Explanation printed in the PDF</summary><p className="small">{u.dumpExplanation}</p></details>}
      {lo && (
        <p className="meta">Learning objective <Link to={`/read/${lo.section}?lo=${lo.id}`}>FL-{lo.id}</Link> <KBadge k={lo.k} /> <span className="muted">{lo.text}</span></p>
      )}
      <p className="meta">
        <PdfBtn file={exam.questionsFile} page={q.page} text={stemText(q).slice(0, 120)} label={`📄 Question in the PDF (p. ${q.page})`} />
        {q.answerPage !== q.page && <PdfBtn file={exam.questionsFile} page={q.answerPage} label={`📄 Its answer (p. ${q.answerPage})`} />}
      </p>
      <SyllabusSource pq={pq} />
    </div>
  );
}

export function Explanation({ pq }: { pq: PoolQ }) {
  if (pq.q.unofficial) return <UnofficialExplanation pq={pq} />;
  const { q, exam } = pq;
  const lo = allLOs.find((l) => l.id === q.lo);
  const stemTxt = stemText(q);
  return (
    <div className="explain">
      <h4>Why <button type="button" className="ttsbtn" aria-label="Read the explanation aloud" onClick={() => play(q.explanation.map((e) => ({ text: `${e.label.replace(")", "")} ${e.text}` })))}>🔊</button></h4>
      {q.explanation.map((e, i) => (
        <p key={i} className={/^(Is )?correct/i.test(e.text) ? "ok" : undefined}>
          {e.label && <b>{e.label} </b>}
          {e.text}
        </p>
      ))}
      <p className="meta">
        Learning objective{" "}
        {lo ? (
          <Link to={`/read/${lo.section}?lo=${lo.id}`}>FL-{lo.id}</Link>
        ) : (
          <>FL-{q.lo}</>
        )}{" "}
        <KBadge k={q.k} /> {lo && <span className="muted">{lo.text}</span>}
      </p>
      <p className="meta">
        <PdfBtn file={exam.questionsFile} page={q.page} text={stemTxt} label="📄 Question in PDF" />
        <PdfBtn file={exam.answersFile} page={q.answerPage} mark={answerMark(q)} label="📄 Answer in PDF" />
      </p>
      <SyllabusSource pq={pq} />
    </div>
  );
}

interface Props {
  pq: PoolQ;
  selected: string[];
  onChange?: (sel: string[]) => void;   // undefined = read-only
  reveal: boolean;
}

export default function QuestionCard({ pq, selected, onChange, reveal }: Props) {
  const { q } = pq;
  const multi = q.answer.length > 1;
  const toggle = (key: string) => {
    if (!onChange) return;
    if (!multi) return onChange([key]);
    if (selected.includes(key)) return onChange(selected.filter((k) => k !== key));
    onChange([...selected, key].slice(-q.answer.length));      // never more than the number asked for
  };
  const ok = isCorrect(q, selected);
  return (
    <div className={"qcard" + (reveal ? (ok ? " right" : " wrong") : "")}>
      <Stem pq={pq} />
      <fieldset className="opts" disabled={!onChange}>
        <legend className="muted small">{q.select ?? ""}</legend>
        {q.options.map((o) => {
          const picked = selected.includes(o.key);
          const isAns = q.answer.includes(o.key);
          const cls = "opt" + (picked ? " picked" : "") + (reveal && isAns ? " isans" : "") + (reveal && picked && !isAns ? " bad" : "");
          return (
            <label key={o.key} className={cls}>
              <input
                type={multi ? "checkbox" : "radio"}
                name={pq.uid}
                checked={picked}
                onChange={() => toggle(o.key)}
              />
              <span className="key">{o.key})</span>
              <span className="otext">{o.text}</span>
              {reveal && isAns && <span className="mk" aria-label="correct answer">✓</span>}
              {reveal && picked && !isAns && <span className="mk" aria-label="your wrong answer">✗</span>}
            </label>
          );
        })}
      </fieldset>
      {reveal && (
        <>
          <p className={"verdict " + (ok ? "right" : "wrong")}>
            {ok ? "Correct." : selected.length ? "Not correct." : "Not answered."} {q.unofficial ? "The syllabus answer is" : "The key answer is"}{" "}
            <b>{q.answer.join(", ")}</b>.
          </p>
          <Explanation pq={pq} />
        </>
      )}
    </div>
  );
}
