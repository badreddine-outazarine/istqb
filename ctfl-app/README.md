# ISTQB CTFL v4.0.1 – Study App

React + Vite + TypeScript. Replaces the two HTML pages with one app:

- **Plan** – your 14-day study map (same days, topics, pages, tasks), with progress.
- **Read** – the full syllabus (chapters 1–6, Appendix A and C) with contents tree, page numbers,
  clickable exam keywords, and each learning objective at the place it is taught. Opens the PDF at the right page.
- **Goals** – all 64 learning objectives (K1/K2/K3), filters, and a *Practise* mode (goal → reveal exact syllabus text).
- **Keywords** – the 97 keywords with the syllabus's own sentences, list or flashcards.
- **Exams** – the 4 official sample exams (186 questions in all) with answer keys and the explanation for every option: timed exam mode (60 min / 75 min with +25%), practice mode with instant feedback, custom practice by chapter / K-level, results review, weak-spot report, retry-the-ones-I-missed. Figures and tables are shown as cropped slices of the original PDF page.
- **Unofficial question sets** – the three free question PDFs ("dumps") in `Data` (190 questions). Each question shows the PDF's printed answer, the answer the CTFL v4.0.1 syllabus supports, the reason and the syllabus passage (highlighted in the syllabus PDF). They are marked *in syllabus v4.0.1*, *older syllabus* or *outside CTFL*. Only questions that have a syllabus answer can be practised. Filters: by set, by scope, "only where the PDF's answer is wrong", hide repeated questions.
- **Docs** – the other PDFs from the `Data` folder (exam rules, exam structure tables, release notes, accreditation guidelines), the CTFL v4.0 exam blueprint, all openable inside the app.
- **Read aloud** – 🔊 *Listen to this section* in the reader, or the 🔊 next to any paragraph to start from there. Also on keyword popups and exam explanations. A player bar gives pause / previous / next, speed and voice. Two engines: your browser's built-in voice (instant) and the open-source **Kokoro** neural voice (Apache-2.0, `kokoro-js`), which runs fully in your browser in a background worker. Small version ≈ 90 MB, GPU version ≈ 330 MB; downloaded once from Hugging Face, then cached by the browser. Nothing you read is sent anywhere.
- **Search** – full-text search of the syllabus. Light/dark theme. Export/import progress (JSON).

## Run
    npm install
    npm run dev        # http://localhost:5173
    npm run build      # static site in dist/ (hash routing, works from any folder/host)

## Where the text comes from (no hand-typed content)
`npm run data` re-extracts everything:
- `tools/extract_syllabus.py` → `src/data/syllabus.json` straight from `ISTQB_CTFL_Syllabus_v4.0.1.pdf` (needs `pdftotext`).
- `tools/build_data.mjs` reads the study-map and keywords HTML for the plan and keyword sentences, then **verifies**
  against the PDF: all 64 learning objectives, the 97 keywords, and that every keyword sentence appears verbatim in the PDF.
  Result is written to `src/data/_verification.txt`.

Unofficial sets: `tools/extract_unofficial.py` reads the dump PDFs and `tools/unofficial_review.json` holds the hand check of each question against the syllabus (answer, learning objective, supporting passage, repairs for options the PDF broke apart). `tools/build_unofficial.mjs` merges them and verifies them: every question is reviewed, every answer letter exists and every passage is found word for word in the syllabus. It writes `src/data/unofficial.json`. To add a new dump, put the PDF in `Data`, add it under `sets` in the review file, and review its questions.

The same command reads every PDF in `../Data`, extracts the sample exams (`tools/extract_exams.py`) and the exam facts (`tools/extract_examinfo.py`), copies the PDFs to `public/pdfs/`, and cross-checks: every question's learning objective and K-level against the syllabus, and each sample exam's chapter and K-level split against the CTFL blueprint (all four match exactly).

## Share the app + neural voice with every device on your Wi-Fi
One computer runs the voice; phones, tablets and laptops just open a link and hear it. Nothing is downloaded on them.

    start-study-server.bat        (or: npm run build, then npm run serve)

It prints addresses such as `http://192.168.2.103:8080/`. Open that on any device connected to the same Wi-Fi.
- The voice model (~90 MB) is downloaded **once**, into `server/models/`, the first time the server starts.
- Devices that open the app for the first time pick **"Home server voice"** automatically. They can still switch to the browser voice in the player bar.
- Generated sentences are cached in `server/cache/` (max 1.5 GB), so anything read before is instant for everyone.
- Reading something for the first time is generated live (about 80% of real-time speed on a typical PC, so there can be short pauses). To avoid that, pre-generate sections while the server is running: `npm run warm -- 1.3 4.2` (or `-- ch1` for a chapter, or no argument for everything — hours; run it overnight).
- The server speaks one sentence at a time; if several people listen together, they take turns.
- Windows will ask once whether `node.exe` may use the network: allow it on **Private networks**.
  If the other devices still can't connect, open PowerShell as administrator and run:
  `netsh advfirewall firewall add rule name="CTFL study server" dir=in action=allow protocol=TCP localport=8080 profile=private`
- Each device keeps its **own** progress (ticks, exam results) in its own browser; use *Export / Import progress* to move it.
- Anyone on the same network can use the server. Don't run it on a public Wi-Fi.
