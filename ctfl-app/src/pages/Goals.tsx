import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { allLOs, chapters, subOf } from "../data";
import { toggle, useStore } from "../store";
import { Bar, KBadge } from "../components/Progress";
import { BlocksView } from "../components/Rich";
import { chVar } from "../util";

const cv = (c: string) => ({ "--c": c }) as React.CSSProperties;

function Practice({ ids }: { ids: string[] }) {
  const st = useStore();
  const [i, setI] = useState(0);
  const [open, setOpen] = useState(false);
  if (!ids.length) return <p className="empty">Nothing to practise here — try another filter.</p>;
  const l = allLOs.find((x) => x.id === ids[Math.min(i, ids.length - 1)])!;
  const u = subOf(l.id)!;
  const step = (d: number) => { setOpen(false); setI((x) => (x + d + ids.length) % ids.length); };
  return (
    <div className="fc">
      <div className="flash practice" style={cv(chVar(l.chapter))}>
        <div className="top"><KBadge k={l.k} /><span className="code">FL-{l.id}</span></div>
        <p className="prompt">{l.text}</p>
        <p className="hint">Try to do this from memory — then check the syllabus text.</p>
        {!open ? (
          <button className="btn main" onClick={() => setOpen(true)}>Show the syllabus text</button>
        ) : (
          <div className="answer">
            <h3>{u.id} {u.title} <span className="pgref">(p. {u.page})</span></h3>
            <BlocksView blocks={u.blocks} />
            <p><Link to={`/read/${l.section}?lo=${l.id}`}>Open in the reader →</Link></p>
          </div>
        )}
      </div>
      <div className="fcnav">
        <button className="btn" onClick={() => step(-1)}>← Back</button>
        <span className="count">{Math.min(i, ids.length - 1) + 1} / {ids.length}</span>
        <button className="btn no" onClick={() => { toggle("los", l.id, false); step(1); }}>Not yet</button>
        <button className="btn yes" onClick={() => { toggle("los", l.id, true); step(1); }}>I can do it</button>
      </div>
      <p className="muted small center">{st.los[l.id] ? "Currently marked as known." : "Currently not marked as known."}</p>
    </div>
  );
}

export default function Goals() {
  const st = useStore();
  const [params, setParams] = useSearchParams();
  const [chap, setChap] = useState(0);
  const [k, setK] = useState("");
  const [show, setShow] = useState<"all" | "todo" | "done">("all");
  const practice = params.get("practice") === "1";

  const list = useMemo(
    () =>
      allLOs.filter(
        (l) =>
          (!chap || l.chapter === chap) &&
          (!k || l.k === k) &&
          (show === "all" || (show === "done") === !!st.los[l.id])
      ),
    [chap, k, show, st.los]
  );
  const known = allLOs.filter((l) => st.los[l.id]).length;

  return (
    <div className="page">
      <h1>Learning objectives</h1>
      <p className="lead">
        These are the {allLOs.length} learning objectives the exam is built on, worded exactly as in the syllabus.
        K1 = remember, K2 = understand, K3 = apply. Tick a goal when you can do it without looking.
      </p>
      <div className="overall"><span>{known} of {allLOs.length} goals known</span><Bar value={known} max={allLOs.length} /></div>

      <div className="chprog wide">
        {chapters.map((c) => {
          const l = allLOs.filter((x) => x.chapter === c.n);
          const n = l.filter((x) => st.los[x.id]).length;
          return (<div className="chrow" key={c.n}><span>Ch {c.n}</span><Bar value={n} max={l.length} color={chVar(c.n)} /><span>{n}/{l.length}</span></div>);
        })}
      </div>

      <div className="toolbar">
        <div className="row">
          <div className="seg" role="group" aria-label="Mode">
            <button aria-pressed={!practice} onClick={() => setParams({}, { replace: true })}>List</button>
            <button aria-pressed={practice} onClick={() => setParams({ practice: "1" }, { replace: true })}>Practise</button>
          </div>
          <div className="seg" role="group" aria-label="Show">
            {(["all", "todo", "done"] as const).map((s) => (
              <button key={s} aria-pressed={show === s} onClick={() => setShow(s)}>{s === "all" ? "All" : s === "todo" ? "Still learning" : "Known"}</button>
            ))}
          </div>
          <div className="seg" role="group" aria-label="Level">
            {["", "K1", "K2", "K3"].map((x) => <button key={x} aria-pressed={k === x} onClick={() => setK(x)}>{x || "All levels"}</button>)}
          </div>
        </div>
        <div className="row" role="group" aria-label="Chapter">
          <button className="chip" aria-pressed={chap === 0} onClick={() => setChap(0)}>All chapters</button>
          {chapters.map((c) => (
            <button key={c.n} className="chip" style={cv(chVar(c.n))} aria-pressed={chap === c.n} onClick={() => setChap(c.n)}>Ch {c.n}</button>
          ))}
        </div>
      </div>

      {practice ? (
        <Practice key={chap + k + show} ids={list.map((l) => l.id)} />
      ) : (
        <ul className="los biglist">
          {list.map((l) => (
            <li key={l.id} className={st.los[l.id] ? "isdone" : ""} style={cv(chVar(l.chapter))}>
              <input type="checkbox" checked={!!st.los[l.id]} onChange={() => toggle("los", l.id)} aria-label={`I know: ${l.text}`} />
              <Link className="lo" to={`/read/${l.section}?lo=${l.id}`}>
                <KBadge k={l.k} /><span className="code">FL-{l.id}</span> <span className="txt">{l.text}</span><span className="go">›</span>
              </Link>
            </li>
          ))}
          {!list.length && <p className="empty">No goals match these filters.</p>}
        </ul>
      )}
    </div>
  );
}
