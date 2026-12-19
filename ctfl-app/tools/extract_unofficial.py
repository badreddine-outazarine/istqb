"""Parse the unofficial CTFL question PDFs ("NEW QUESTION n" dumps found online) into JSON.

Input : one or more PDFs (text is read with poppler's pdftotext -layout, page by page)
Output: <out.json>  {"sets":[{file, questions:[{n, num, page, stem, options, dumpAnswer, dumpExplanation}]}]}

Only the PDF text is used; nothing is typed by hand. The dumps' own answers are kept as they are:
they are checked against the syllabus separately (tools/unofficial_review.json).
Usage: python -I extract_unofficial.py <out.json> <a.pdf> [<b.pdf> ...]
"""
import json, os, re, subprocess, sys

out, files = sys.argv[1], sys.argv[2:]

# page furniture of the dump sites (headers, footers, adverts)
JUNK = re.compile(r"^(Recommend!!|https?://|Passing Certification Exams|Certshared now|Guaranteed success|Powered by TCPDF)", re.I)
VISIT = re.compile(r"\s{2,}visit - https?://\S+\s*$|\s*visit - https?://\S+\s*$")
Q_RE = re.compile(r"^NEW QUESTION (\d+)\s*$")
OPT_RE = re.compile(r"^([A-L])\. (.*)$")
ANS_RE = re.compile(r"^Answer:\s*([A-L]*)\s*$")

def pages_of(pdf):
    txt = subprocess.run(["pdftotext", "-layout", "-enc", "UTF-8", pdf, "-"], capture_output=True).stdout.decode("utf8", "replace")
    return txt.split("\f")

def parse(pdf):
    qs, cur, mode = [], None, None
    for pno, page in enumerate(pages_of(pdf), 1):
        for raw in page.split("\n"):
            line = VISIT.sub("", raw).strip()
            if not line or JUNK.match(line):
                continue
            if line.startswith("Thank You for Trying"):
                cur = None; mode = None; continue
            m = Q_RE.match(line)
            if m:
                cur = {"num": int(m.group(1)), "page": pno, "stem": [], "options": [], "dumpAnswer": [], "dumpExplanation": ""}
                qs.append(cur); mode = "stem"; continue
            if cur is None:
                continue
            m = ANS_RE.match(line)
            if m:
                cur["dumpAnswer"] = list(m.group(1)); cur["answerPage"] = pno; mode = "answer"; continue
            if mode == "answer" and not cur["dumpAnswer"] and re.fullmatch(r"[A-L]+", line):
                cur["dumpAnswer"] = list(line); cur["answerPage"] = pno; continue   # "Answer:" at the bottom of a page, letters on the next
            if line.startswith("Explanation:"):
                mode = "expl"; rest = line[len("Explanation:"):].strip()
                if rest: cur["dumpExplanation"] = rest
                continue
            if mode == "expl":
                cur["dumpExplanation"] = (cur["dumpExplanation"] + " " + line).strip(); continue
            if mode == "answer":
                continue
            m = OPT_RE.match(line)
            if m and mode in ("stem", "opts") and (mode == "opts" or m.group(1) == "A"):
                cur["options"].append({"key": m.group(1).lower(), "text": m.group(2).strip()}); mode = "opts"; continue
            if mode == "opts":
                cur["options"][-1]["text"] += " " + line
            else:
                cur["stem"].append(line)
    res = []
    for i, q in enumerate(qs, 1):
        if not q["options"]:          # the "......" teaser at the end of a free sample
            continue
        q["n"] = i
        q["stem"] = " ".join(q["stem"]).strip()
        res.append(q)
    return res

sets = []
for f in files:
    qs = parse(f)
    sets.append({"file": os.path.basename(f), "questions": qs})
    print(os.path.basename(f), len(qs), "questions,", sum(1 for q in qs if not q["dumpAnswer"]), "without answer")
json.dump({"sets": sets}, open(out, "w", encoding="utf8"), ensure_ascii=False, indent=1)
