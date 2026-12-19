"""Extract the CTFL v4.0.1 syllabus text from the official PDF into JSON.
Usage: python -I extract_syllabus.py <pdf> <out.json>
Uses `pdftotext -layout` (poppler). No text is written by hand."""
import re, sys, json, subprocess, tempfile, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

pdf, out = sys.argv[1], sys.argv[2]
tmp = os.path.join(tempfile.gettempdir(), "ctfl_syl.txt")
subprocess.run(["pdftotext", "-enc", "UTF-8", "-layout", pdf, tmp], check=False,
               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
raw = open(tmp, encoding="utf8").read()
pages = raw.split("\f")

def clean_page(txt):
    lines = txt.split("\n")
    res = []
    for l in lines:
        s = l.strip()
        if re.match(r"^v4\.0\.1\s+Page \d+ of 78", s): continue
        if s.startswith("© International Software Testing Qualifications Board"): continue
        res.append(l.rstrip())
    # drop the running header at top of page
    k = 0
    while k < len(res) and k < 4 and res[k].strip() in ("", "Certified Tester", "Foundation Level"):
        k += 1
    return res[k:]

# (page_no, line)
lines = []
for i, p in enumerate(pages, 1):
    for l in clean_page(p):
        lines.append((i, l))

def find_line(pat, start=0):
    for idx in range(start, len(lines)):
        if re.search(pat, lines[idx][1]): return idx
    raise SystemExit("not found " + pat)

CH_RE = re.compile(r"^\s*([1-6])\.\s+(.+?)\s+–\s+(\d+)\s+minutes\s*$")
SEC_RE = re.compile(r"^\s{0,4}([1-6]\.\d)\.\s+(\S.*)$")
SUB_RE = re.compile(r"^\s{0,8}([1-6]\.\d\.\d)\.\s+(\S.*)$")
LO_RE = re.compile(r"^FL-(\d\.\d\.\d)\s+\(K(\d)\)\s+(.*)$")
BUL = "•"

# locate body start/end: first chapter heading that is followed by "Keywords"
start = None
for idx, (pg, l) in enumerate(lines):
    if CH_RE.match(l) and pg >= 14:
        start = idx; break
end = find_line(r"^\s*7\.\s+References\s*$", start)

body = []
for pg, l in lines[start:end]:
    # chapter 2's heading wraps: "...Lifecycle" / "– 130 minutes"
    if re.match(r"^\s*–\s+\d+\s+minutes\s*$", l) and body:
        body[-1] = (body[-1][0], body[-1][1].rstrip() + " " + l.strip())
    else:
        body.append((pg, l))

chapters = []
ch = sec = sub = None
mode = None  # 'kw','lo', or None
buf = []     # raw lines of current text region [(pg,line)]

def flush_text():
    global buf
    target = sub or sec
    if target is not None and buf:
        target["_raw"].extend(buf)
    buf = []

def new_target(kind, m, pg):
    return {"id": m.group(1), "title": m.group(2).strip().rstrip("."), "page": pg, "_raw": []}

for pg, l in body:
    m = CH_RE.match(l)
    if m:
        flush_text()
        ch = {"n": int(m.group(1)), "title": m.group(2).strip(), "minutes": int(m.group(3)), "page": pg,
              "keywords": [], "los": [], "sections": []}
        chapters.append(ch); sec = sub = None; mode = "kw0"; kwbuf = []
        continue
    if mode == "kw0":
        if l.strip() == "Keywords": mode = "kw"; continue
    if mode == "kw":
        if l.strip().startswith("Learning Objectives for Chapter"):
            ch["keywords"] = [k.strip() for k in " ".join(kwbuf).split(",") if k.strip()]
            mode = "lo"; continue
        if l.strip(): kwbuf.append(l.strip())
        continue
    if mode == "lo":
        m2 = SEC_RE.match(l)  # first real section heading of the chapter ends the LO listing
        if m2 and ch and m2.group(1) == "%d.1" % ch["n"]:
            mode = None
        else:
            s = l.strip()
            lm = LO_RE.match(s)
            if lm:
                ch["los"].append({"id": lm.group(1), "k": "K" + lm.group(2), "text": lm.group(3).strip()})
            elif s and ch["los"] and not re.match(r"^\d\.\d\.?\s", s):
                ch["los"][-1]["text"] += " " + s   # wrapped LO text
            continue
    m = SEC_RE.match(l)
    if m and ch and m.group(1).startswith(str(ch["n"]) + "."):
        flush_text()
        sec = new_target("sec", m, pg); sec["subs"] = []
        ch["sections"].append(sec); sub = None; continue
    m = SUB_RE.match(l)
    if m and sec is not None:
        flush_text()
        sub = new_target("sub", m, pg); sec["subs"].append(sub); continue
    buf.append((pg, l))
flush_text()

from blocks import to_blocks

for c in chapters:
    for s in c["sections"]:
        s["blocks"] = to_blocks(s.pop("_raw"))
        for u in s["subs"]:
            u["blocks"] = to_blocks(u.pop("_raw"))

# ---- Appendices A and C (plain text sections) ----
def appendix(title_pat, next_pat):
    a = find_line(title_pat, end + 1)
    # skip the TOC occurrence: use the last match before the end of doc content
    idxs = [i for i in range(len(lines)) if re.search(title_pat, lines[i][1])]
    a = idxs[-1] if len(idxs) > 1 else idxs[0]
    nx = [i for i in range(a + 1, len(lines)) if re.search(next_pat, lines[i][1])][0]
    return a, nx

ap = {}
a, nx = appendix(r"^\s*(?:\d+\.\s+)?Appendix C", r"^\s*(?:\d+\.\s+)?Index\b|^\s*11\.\s+Index")
ap["C"] = [ (lines[i][0], lines[i][1]) for i in range(a + 1, nx)]
a, nx = appendix(r"^\s*(?:\d+\.\s+)?Appendix A", r"Appendix B")
ap["A"] = [ (lines[i][0], lines[i][1]) for i in range(a + 1, nx)]

appendices = []
for key, title in (("A", "Appendix A – Learning Objectives / Cognitive Level of Knowledge"),
                   ("C", "Appendix C – Release Notes")):
    raw = ap[key]
    appendices.append({"id": "App" + key, "title": title, "page": raw[0][0] if raw else 0,
                       "blocks": to_blocks(raw)})

json.dump({"chapters": chapters, "appendices": appendices}, open(out, "w", encoding="utf8"),
          ensure_ascii=False, indent=1)
print("chapters", len(chapters), [len(c["sections"]) for c in chapters],
      "LOs", sum(len(c["los"]) for c in chapters),
      "keywords", sum(len(c["keywords"]) for c in chapters))
