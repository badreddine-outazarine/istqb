import { examInfo, exams } from "../data";
import { PdfBtn } from "../components/Rich";
import { pdfHref, SYLLABUS_FILE, GLOSSARY_FILE } from "../util";

export default function Docs() {
  const e = examInfo.exam;
  const tables = examInfo.documents.find((d) => d.id === "tables")!;
  return (
    <div className="page">
      <h1>Official documents</h1>
      <p className="lead">
        Every PDF in the <code>Data</code> folder, opened inside the app. Use <b>Open</b> to read it page by page without leaving the app.
      </p>

      <div className="list">
        <article className="card">
          <div className="top"><h2 className="term">CTFL Syllabus v4.0.1</h2></div>
          <p className="muted">The syllabus itself — read it (with keywords and goals) in the <a href="#/read/ch1">Read</a> section.</p>
          <p><PdfBtn file={SYLLABUS_FILE} page={1} label="📄 Open" /> <a className="small" href={pdfHref(1)} target="_blank" rel="noreferrer">new tab</a></p>
        </article>

        <article className="card" data-testid="doc-istqb-glossary">
          <div className="top"><h2 className="term">ISTQB Standard Glossary (v4.8.1)</h2></div>
          <p className="muted">Official definitions for 639 software testing terms — integrated into every underlined term in the <a href="#/read/ch1">Read</a> section and browsable in <a href="#/keywords">Keywords</a>.</p>
          <p><PdfBtn file={GLOSSARY_FILE} page={1} label="📄 Open" /> <a className="small" href={pdfHref(1, GLOSSARY_FILE)} target="_blank" rel="noreferrer">new tab</a></p>
        </article>

        {examInfo.documents.map((d) => (
          <article className="card" key={d.id}>
            <div className="top"><h2 className="term">{d.title}</h2></div>
            <p className="muted">{d.about}</p>
            <p>
              <PdfBtn file={d.file} page={1} label="📄 Open" />
              {d.id === "tables" && <> <PdfBtn file={d.file} page={e.page} label="📄 CTFL v4.0 pages 4–6" /></>}
              {" "}<a className="small" href={pdfHref(1, d.file)} target="_blank" rel="noreferrer">new tab</a>
            </p>
          </article>
        ))}

        {exams.map((x) => (
          <article className="card" key={x.id}>
            <div className="top"><h2 className="term">{x.title}</h2><span className="muted small">version {x.version}</span></div>
            <p className="muted">{x.main} exam questions{x.questions.length > x.main ? ` + ${x.questions.length - x.main} additional` : ""}, with the answer key and explanations. Take it in <a href="#/exams">Practice exams</a>.</p>
            <p>
              <PdfBtn file={x.questionsFile} page={1} label="📄 Questions" /> <PdfBtn file={x.answersFile} page={1} label="📄 Answers" />
            </p>
          </article>
        ))}
      </div>

      <h2 className="sub">CTFL v4.0 exam blueprint</h2>
      <section className="panel">
        <p className="muted small">From the Exam Structure Tables (pages 4–6). <PdfBtn file={tables.file} page={4} label="📄 p.4" /><PdfBtn file={tables.file} page={5} label="📄 p.5" /><PdfBtn file={tables.file} page={6} label="📄 p.6" /></p>
        <table className="tbl">
          <thead><tr><th>Level</th><th>Questions</th><th>Minutes per question</th><th>Total minutes</th></tr></thead>
          <tbody>
            {examInfo.kLevels.map((k) => <tr key={k.k}><td>{k.k}</td><td>{k.questions}</td><td>{k.minutesEach}</td><td>{k.minutes}</td></tr>)}
            <tr><th>Totals</th><th>{examInfo.kTotal.questions}</th><th></th><th>{examInfo.kTotal.minutes}</th></tr>
          </tbody>
        </table>
        <p className="muted small">The exam itself lasts {examInfo.total.minutes} minutes for {examInfo.total.questions} questions ({e.minutesPlus25} minutes with +25%).</p>
        <table className="tbl">
          <thead><tr><th>Chapter</th><th>Questions</th><th>K1</th><th>K2</th><th>K3</th><th>Points</th></tr></thead>
          <tbody>
            {examInfo.chapters.map((c) => <tr key={c.n}><td>{c.n}</td><td>{c.questions}</td><td>{c.k1}</td><td>{c.k2}</td><td>{c.k3}</td><td>{c.points}</td></tr>)}
          </tbody>
        </table>
      </section>
    </div>
  );
}
