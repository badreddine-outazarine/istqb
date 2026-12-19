import { useEffect, useRef, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { isCorrect, poolByUid } from "../data";
import QuestionCard from "../components/QuestionCard";
import { finishAttempt, saveDraft, useStore } from "../store";
import { fmtTime } from "../examRun";
import type { Draft } from "../types";

export default function ExamRun() {
  const { draft } = useStore();
  const nav = useNavigate();
  const since = useRef(Date.now());
  const [, tick] = useState(0);

  const elapsed = () => (draft ? draft.elapsed + (Date.now() - since.current) / 1000 : 0);
  useEffect(() => { since.current = Date.now(); }, [draft?.label]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, []);

  const finish = (d: Draft) => {
    const id = String(Date.now());
    finishAttempt({ id, ts: Date.now(), mode: d.mode, label: d.label, secs: Math.round(elapsed()), qids: d.qids, answers: d.answers });
    nav(`/exams/result/${id}`, { replace: true });
  };
  const remaining = draft?.limitSec != null ? draft.limitSec - elapsed() : null;
  useEffect(() => {
    if (draft && remaining != null && remaining <= 0) finish(draft);
  }); // eslint-disable-line react-hooks/exhaustive-deps

  if (!draft) return <Navigate to="/exams" replace />;
  const patch = (p: Partial<Draft>) => {
    saveDraft({ ...draft, ...p, elapsed: elapsed() });
    since.current = Date.now();
  };

  const n = draft.qids.length;
  const uid = draft.qids[draft.idx];
  const pq = poolByUid.get(uid)!;
  const sel = draft.answers[uid] ?? [];
  const practice = draft.mode === "practice";
  const checked = practice && !!draft.checked[uid];
  const answered = draft.qids.filter((u) => (draft.answers[u] ?? []).length).length;
  const go = (i: number) => patch({ idx: Math.min(n - 1, Math.max(0, i)) });

  const tryFinish = () => {
    const left = n - answered;
    const msg = left ? `${left} question${left > 1 ? "s are" : " is"} not answered. Finish anyway?` : "Finish and see your result?";
    if (confirm(msg)) finish(draft);
  };

  return (
    <div className="page run">
      <div className="runbar">
        <div>
          <b>{draft.label}</b>
          <span className="muted"> · {practice ? "practice (answers shown as you go)" : "exam mode (answers shown at the end)"}</span>
        </div>
        <div className="runright">
          {remaining != null && <span className={"timer" + (remaining < 300 ? " low" : "")} aria-live="off">⏱ {fmtTime(remaining)}</span>}
          <span className="count">{answered}/{n} answered</span>
          <button className="btn small main" onClick={tryFinish}>Finish</button>
        </div>
      </div>

      <div className="navgrid" role="group" aria-label="Question navigator">
        {draft.qids.map((u, i) => {
          const a = draft.answers[u] ?? [];
          const q = poolByUid.get(u)!.q;
          const cls =
            "nq" + (i === draft.idx ? " cur" : "") + (a.length ? " done" : "") + (draft.flags[u] ? " flag" : "") +
            (practice && draft.checked[u] ? (isCorrect(q, a) ? " right" : " wrong") : "");
          return (
            <button key={u} className={cls} onClick={() => go(i)} aria-label={`Question ${i + 1}${a.length ? ", answered" : ""}${draft.flags[u] ? ", flagged" : ""}`}>
              {i + 1}
            </button>
          );
        })}
      </div>

      <section className="qwrap">
        <div className="qhead">
          <h2>Question {draft.idx + 1} <span className="muted">of {n}</span></h2>
          <span className="muted small">
            {pq.exam.title} · #{pq.q.id}{(practice && checked) || false ? ` · FL-${pq.q.lo}` : ""}
          </span>
        </div>
        <QuestionCard
          pq={pq}
          selected={sel}
          reveal={checked}
          onChange={checked ? undefined : (s) => patch({ answers: { ...draft.answers, [uid]: s } })}
        />
        <div className="actions">
          <button className="btn" disabled={draft.idx === 0} onClick={() => go(draft.idx - 1)}>← Previous</button>
          <div className="actgroup">
            <button className={"btn" + (draft.flags[uid] ? " on" : "")} onClick={() => {
              const f = { ...draft.flags }; if (f[uid]) delete f[uid]; else f[uid] = 1; patch({ flags: f });
            }}>{draft.flags[uid] ? "⚑ Flagged" : "⚐ Flag for review"}</button>
            {practice && !checked && (
              <button className="btn main" disabled={!sel.length} onClick={() => patch({ checked: { ...draft.checked, [uid]: 1 } })}>Check answer</button>
            )}
          </div>
          {draft.idx < n - 1 ? (
            <button className="btn" onClick={() => go(draft.idx + 1)}>Next →</button>
          ) : (
            <button className="btn main" onClick={tryFinish}>Finish</button>
          )}
        </div>
      </section>
    </div>
  );
}
