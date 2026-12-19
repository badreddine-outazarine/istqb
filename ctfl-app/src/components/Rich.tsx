import { createContext, useContext, Fragment } from "react";
import { richRegex, richFromMatch } from "../data";
import type { Block, GlossaryEntry, Term } from "../types";
import { itemsFrom, play } from "../tts/controller";

export const KeywordCtx = createContext<(t: Term | GlossaryEntry) => void>(() => {});
export interface PdfMark { parts?: string[]; scope?: string }
export const PdfCtx = createContext<(page: number, text?: string, file?: string, mark?: PdfMark) => void>(() => {});

/** 🔊 on a paragraph / bullet: read the whole reader from here to the end of the page. */
export function TtsBtn() {
  return (
    <button type="button" className="ttsbtn" title="Read aloud from here" aria-label="Read aloud from here"
      onClick={(e) => {
        const el = e.currentTarget.closest("p, li") as HTMLElement | null;
        const root = e.currentTarget.closest(".reader");
        if (!el || !root) return;
        const list = itemsFrom(root);
        play(list, Math.max(0, list.findIndex((i) => i.el === el)));
      }}>🔊</button>
  );
}

export function PdfBtn({ page, text, file, mark, label = "📄 PDF" }: { page: number; text?: string; file?: string; mark?: PdfMark; label?: string }) {
  const open = useContext(PdfCtx);
  return (
    <button type="button" className="pdfbtn" onClick={() => open(page, text, file, mark)} title="Show this exact text highlighted in the PDF" aria-label="Show in PDF">
      {label}
    </button>
  );
}

export function Rich({ text, mark = true }: { text: string; mark?: boolean }) {
  const open = useContext(KeywordCtx);
  if (!mark) return <>{text}</>;
  const out: React.ReactNode[] = [];
  let last = 0, i = 0;
  for (const m of text.matchAll(richRegex)) {
    const hit = richFromMatch(m[0]);
    if (!hit) continue;
    if (m.index! > last) out.push(text.slice(last, m.index));
    if (hit.term) {
      const t = hit.term;
      out.push(
        <button key={i++} type="button" className="kw" data-testid={`kw-${t.term}`} onClick={() => open(t)} title="Syllabus keyword — click for official definition & syllabus text">
          {m[0]}
        </button>
      );
    } else if (hit.glossary) {
      const g = hit.glossary;
      out.push(
        <button key={i++} type="button" className="kw gl" data-testid={`gl-${g.term}`} onClick={() => open(g)} title="ISTQB Glossary term — click for official definition">
          {m[0]}
        </button>
      );
    }
    last = m.index! + m[0].length;
  }
  out.push(text.slice(last));
  return <>{out.map((n, k) => <Fragment key={k}>{n}</Fragment>)}</>;
}

export function BlocksView({ blocks, mark = true, showPages = true }: { blocks: Block[]; mark?: boolean; showPages?: boolean }) {
  let lastPg = 0;
  return (
    <>
      {blocks.map((b, i) => {
        const pg = showPages && b.pg !== lastPg ? b.pg : 0;
        lastPg = b.pg;
        return (
          <Fragment key={i}>
            {pg ? <div className="pgmark" aria-label={`Syllabus page ${pg}`}>page {pg}</div> : null}
            {b.t === "p" ? (
              <p><Rich text={b.x} mark={mark} /> <PdfBtn page={b.pg} text={b.x} /><TtsBtn /></p>
            ) : (
              <ul>{b.items.map((it, j) => <li key={j}><Rich text={it} mark={mark} /> <PdfBtn page={b.pg} text={it} /><TtsBtn /></li>)}</ul>
            )}
          </Fragment>
        );
      })}
    </>
  );
}
