import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { HashRouter, NavLink, Route, Routes, useNavigate, useLocation, Navigate } from "react-router-dom";
import Plan from "./pages/Plan";
import Read from "./pages/Read";
import Keywords from "./pages/Keywords";
import Goals from "./pages/Goals";
import Search from "./pages/Search";
import Exams from "./pages/Exams";
import ExamRun from "./pages/ExamRun";
import ExamResult from "./pages/ExamResult";
import Docs from "./pages/Docs";
import Roadmap from "./pages/Roadmap";
import Ai from "./pages/Ai";
import { KeywordCtx, PdfCtx } from "./components/Rich";
import type { PdfTarget } from "./components/PdfViewer";
const PdfViewer = lazy(() => import("./components/PdfViewer"));
import { KeywordDialog } from "./components/KeywordDialog";
import { exportJSON, importJSON, resetAll, setTheme, useStore } from "./store";
import type { GlossaryEntry, Term } from "./types";
import TtsBar from "./tts/TtsBar";

function Header() {
  const st = useStore();
  const nav = useNavigate();
  const [q, setQ] = useState("");
  const cycle = () => setTheme(st.theme === "auto" ? "dark" : st.theme === "dark" ? "light" : "auto");
  return (
    <header className="top">
      <div className="topin">
        <NavLink to="/" className="brand">CTFL <small>v4.0.1</small></NavLink>
        <nav className="mainnav" aria-label="Main">
          <NavLink to="/" end>Plan</NavLink>
          <NavLink to="/roadmap">Roadmap</NavLink>
          <NavLink to={st.last ? `/read/${st.last}` : "/read/ch1"}>Read</NavLink>
          <NavLink to="/goals">Goals</NavLink>
          <NavLink to="/keywords">Keywords</NavLink>
          <NavLink to="/exams">Exams</NavLink>
          <NavLink to="/docs">Docs</NavLink>
          <NavLink to="/ai">AI</NavLink>
        </nav>
        <form className="searchbox" role="search" onSubmit={(e) => { e.preventDefault(); nav("/search?q=" + encodeURIComponent(q)); }}>
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search syllabus…" aria-label="Search the syllabus" />
        </form>
        <button className="btn small" onClick={cycle} title="Theme">{st.theme === "auto" ? "◐ Auto" : st.theme === "dark" ? "● Dark" : "○ Light"}</button>
      </div>
    </header>
  );
}


const ico = (d: string) => (
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>
);
function TabBar() {
  const st = useStore();
  const loc = useLocation();
  const [more, setMore] = useState(false);
  useEffect(() => setMore(false), [loc.pathname]);
  const cycle = () => setTheme(st.theme === "auto" ? "dark" : st.theme === "dark" ? "light" : "auto");
  const moreActive = more || ["/goals", "/docs", "/search"].includes(loc.pathname);
  return (
    <>
      {more && (
        <div className="moresheet" role="menu">
          <NavLink to="/goals" role="menuitem">Goals <small>Learning objectives</small></NavLink>
          <NavLink to="/docs" role="menuitem">Docs <small>Exam info &amp; files</small></NavLink>
          <button role="menuitem" onClick={cycle}>Theme <small>{st.theme === "auto" ? "Auto" : st.theme === "dark" ? "Dark" : "Light"}</small></button>
        </div>
      )}
      <nav className="tabbar" aria-label="Main">
        <NavLink to="/" end>{ico("M4 5h16v15H4zM4 10h16M9 3v4M15 3v4")}Plan</NavLink>
        <NavLink to="/roadmap">{ico("M6 3v6a3 3 0 0 0 3 3h6a3 3 0 0 1 3 3v6M6 3 4 5M6 3l2 2M18 21l-2-2M18 21l2-2")}Roadmap</NavLink>
        <NavLink to={st.last ? `/read/${st.last}` : "/read/ch1"}>{ico("M4 5c3-1 6-1 8 1 2-2 5-2 8-1v14c-3-1-6-1-8 1-2-2-5-2-8-1z M12 6v14")}Read</NavLink>
        <NavLink to="/exams">{ico("M9 4h6l1 2h3v15H5V6h3zM9 13l2 2 4-4")}Exams</NavLink>
        <NavLink to="/ai">{ico("M12 2l2.4 5.6L20 10l-5.6 2.4L12 18l-2.4-5.6L4 10l5.6-2.4z")}AI</NavLink>
        <button className={moreActive ? "on" : ""} aria-expanded={more} onClick={() => setMore(!more)}>{ico("M5 12h.01M12 12h.01M19 12h.01")}More</button>
      </nav>
    </>
  );
}

function Footer() {
  const file = useRef<HTMLInputElement>(null);
  const save = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([exportJSON()], { type: "application/json" }));
    a.download = "ctfl-progress.json";
    a.click();
  };
  return (
    <footer className="foot">
      <p>
        Syllabus text © International Software Testing Qualifications Board (ISTQB®), CTFL v4.0.1 (2024), extracted unchanged from the
        official PDF for personal study. Your progress stays in this browser only.
      </p>
      <p>
        <button className="link" onClick={save}>Export progress</button> ·{" "}
        <button className="link" onClick={() => file.current?.click()}>Import progress</button> ·{" "}
        <button className="link" onClick={() => confirm("Clear all ticks and progress?") && resetAll()}>Clear all progress</button>
        <input ref={file} type="file" accept="application/json" hidden onChange={async (e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          try { importJSON(await f.text()); } catch { alert("That file is not a valid progress export."); }
          e.target.value = "";
        }} />
      </p>
    </footer>
  );
}

export default function App() {
  const st = useStore();
  const [term, setTerm] = useState<Term | GlossaryEntry | null>(null);
  const [pdf, setPdf] = useState<PdfTarget | null>(null);
  useEffect(() => {
    const r = document.documentElement;
    if (st.theme === "auto") r.removeAttribute("data-theme"); else r.setAttribute("data-theme", st.theme);
  }, [st.theme]);
  return (
    <HashRouter>
      <KeywordCtx.Provider value={setTerm}>
      <PdfCtx.Provider value={(page, text, file, mark) => setPdf({ page, text, file, ...mark })}>
        <Header />
        <main>
          <Routes>
            <Route path="/" element={<Plan />} />
            <Route path="/roadmap" element={<Roadmap />} />
            <Route path="/read/:id?" element={<Read />} />
            <Route path="/goals" element={<Goals />} />
            <Route path="/keywords" element={<Keywords />} />
            <Route path="/search" element={<Search />} />
            <Route path="/exams" element={<Exams />} />
            <Route path="/exams/run" element={<ExamRun />} />
            <Route path="/exams/result/:id" element={<ExamResult />} />
            <Route path="/docs" element={<Docs />} />
            <Route path="/ai" element={<Ai />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
        <Footer />
        <TabBar />
        <TtsBar />
        {term && <KeywordDialog term={term} onSelect={setTerm} onClose={() => setTerm(null)} />}
        {pdf && <Suspense fallback={null}><PdfViewer target={pdf} onClose={() => setPdf(null)} /></Suspense>}
      </PdfCtx.Provider>
      </KeywordCtx.Provider>
    </HashRouter>
  );
}
