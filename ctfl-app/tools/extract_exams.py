"""Parse the ISTQB CTFL v4.0 sample exams (questions + answers PDFs) into JSON.

Input : <dir>/{Q,A}{A..D}.json   (made by tools/pdf_items.mjs: positioned text of each page)
Output: <out.json>  {"exams":[{id,title,version,questions:[...]}]}

Everything is read from the PDFs' text layer by position; nothing is typed by hand.
Usage: python -I extract_exams.py <items_dir> <out.json>
"""
import json, re, sys, os

items_dir, out = sys.argv[1], sys.argv[2]
HEAD_Y, FOOT_Y = 75, 760          # question PDFs (A4 portrait)
BUL = "•"

def load(name):
    return json.load(open(os.path.join(items_dir, name), encoding="utf8"))

def lines_of(page, ymin, ymax):
    """Group a page's text items into visual lines: [{y, items:[(x,s,w)]}] sorted top→bottom."""
    rows = []
    for it in sorted(page["items"], key=lambda i: (i["y"], i["x"])):
        if not (ymin <= it["y"] <= ymax):
            continue
        for r in rows:
            if abs(r["y"] - it["y"]) <= 2.0:
                r["items"].append((it["x"], it["s"], it["w"], it["h"]))
                break
        else:
            rows.append({"y": it["y"], "items": [(it["x"], it["s"], it["w"], it["h"])]})
    for r in rows:
        r["items"].sort()
    return rows

def join_items(items):
    """Join positioned chunks into text (adds a space only where there is a visible gap)."""
    txt, gaps, prev_end = "", 0, None
    for x, s, w, _h in items:
        if prev_end is not None:
            gap = x - prev_end
            if gap > 12: gaps += 1
            if gap > 0.8 and not txt.endswith(" ") and not s.startswith(" "):
                txt += " "
        txt += s
        prev_end = x + w
    return re.sub(r"\s+", " ", txt).strip(), gaps

# ------------------------------------------------------------------ questions
Q_RE = re.compile(r"^Question #(A?\d+) \((\d+) Points?\)$")
OPT_RE = re.compile(r"^([a-e])\)$")
ROMAN_RE = re.compile(r"^(i{1,3}|iv|v|vi)\.$")

def parse_questions(pages):
    qs, cur = [], None
    for page in pages:
        for ln in lines_of(page, HEAD_Y, FOOT_Y):
            text, gaps = join_items(ln["items"])
            first_x, first_s = ln["items"][0][0], ln["items"][0][1]
            m = Q_RE.match(text)
            if m:
                cur = {"id": m.group(1), "points": int(m.group(2)), "page": page["p"], "y": ln["y"],
                       "stem": [], "options": [], "select": None, "regions": [], "_phase": "stem"}
                qs.append(cur); continue
            if cur is None or cur["_phase"] == "done":
                continue
            if text.startswith("Select ") and text.endswith("."):
                cur["select"] = text; cur["_phase"] = "done"; cur["end_page"] = page["p"]; continue
            om = OPT_RE.match(first_s.strip()) if first_x < 85 else None
            if om:
                cur["_phase"] = "opts"
                body = join_items(ln["items"][1:])[0]
                cur["options"].append({"key": om.group(1), "text": body, "page": page["p"], "y": ln["y"]})
                continue
            if cur["_phase"] == "opts":
                cur["options"][-1]["text"] += " " + text
            else:
                cur["stem"].append({"page": page["p"], "y": ln["y"], "x": first_x, "text": text, "gaps": gaps,
                                    "h": max(i[3] for i in ln["items"])})
    return qs

def build_stem(q):
    """Turn raw stem lines into blocks (paragraph / list), and decide whether the stem needs a picture."""
    blocks, cur, prev = [], None, None
    visual = False
    for ln in q["stem"]:
        if ln["gaps"] >= 3:                       # a table row (several widely spaced cells)
            visual = True
        if prev and ln["page"] == prev["page"] and ln["y"] - prev["y"] > 60:   # empty band => a picture sits there
            visual = True
        marker = ln["text"].startswith(BUL) or re.match(r"^(i{1,3}|iv|v|vi)\. ", ln["text"]) or re.match(r"^[-–] ", ln["text"])
        newpara = (prev is None or ln["page"] != prev["page"] and False or
                   (ln["page"] == prev["page"] and ln["y"] - prev["y"] > 18))
        if marker:
            txt = ln["text"][1:].strip() if ln["text"].startswith(BUL) else ln["text"]
            if cur and cur["t"] == "ul":
                cur["items"].append(txt)
            else:
                cur = {"t": "ul", "items": [txt]}; blocks.append(cur)
        elif cur is None or newpara:
            cur = {"t": "p", "x": ln["text"]}; blocks.append(cur)
        else:
            if cur["t"] == "ul":
                cur["items"][-1] += " " + ln["text"]
            else:
                cur["x"] += " " + ln["text"]
        prev = ln
    return blocks, visual

def regions(q, pages_h):
    """PDF regions (page, y0, y1 in points from the top) covering the stem, for rendering pictures/tables."""
    first_opt = q["options"][0] if q["options"] else None
    byp = {}
    for ln in q["stem"]:
        byp.setdefault(ln["page"], []).append(ln)
    res = []
    for p, lns in sorted(byp.items()):
        y0 = min(l["y"] for l in lns) - 9
        if p == q["page"]:
            y0 = min(y0, q["y"] + 10)
        # end: just before the first option if it is on this page, else the bottom of the text area
        if first_opt and first_opt["page"] == p:
            y1 = first_opt["y"] - 12
        else:
            y1 = FOOT_Y - 20
        res.append({"page": p, "y0": round(y0, 1), "y1": round(y1, 1)})
    return res

# ------------------------------------------------------------------ answers
KEY_RE = re.compile(r"(A?\d+)\s+([a-e](?:\s*,\s*[a-e])*)\s+(FL-\d\.\d\.\d)\s+(K\d)\s+(\d)")

def parse_answers(pages):
    keys, expl, cur = {}, {}, None
    apage = {}
    in_expl = False
    for page in pages:
        rows = lines_of(page, 0, 10000)
        # --- answer key table rows
        for r in rows:
            s = " ".join(it[1] for it in r["items"])
            for m in KEY_RE.finditer(s):
                keys[m.group(1)] = {"answer": [a.strip() for a in m.group(2).split(",")], "lo": m.group(3)[3:],
                                    "k": m.group(4), "points": int(m.group(5))}
        # the answer-key table of the additional questions is not an explanation page
        if any("Answer Key" in it[1] for r in rows for it in r["items"]):
            continue
        # --- explanation table (header row contains "Explanation / Rationale")
        hdr = [r for r in rows if any("Explanation" in it[1] for it in r["items"])]
        if hdr:
            in_expl = True
        if not in_expl:
            continue
        top = (max(r["y"] for r in hdr) + 30) if hdr else 95     # header spans three rows (not repeated on some pages)
        for r in rows:
            if r["y"] < top or r["y"] > 505:
                continue
            its = r["items"]
            num = [it for it in its if it[0] < 135 and re.match(r"^A?\d+$", it[1].strip())]
            if num:
                cur = num[0][1].strip()
                expl.setdefault(cur, [])
                apage.setdefault(cur, page["p"])
            if cur is None:
                continue
            ex = [it for it in its if 196 <= it[0] < 585]
            if not ex:
                continue
            first = ex[0]
            lab = first[1].strip()
            if re.match(r"^[a-e]\)$", lab) or re.match(r"^(i{1,3}|iv|v|vi)\.$", lab):
                expl[cur].append({"label": lab, "text": join_items(ex[1:])[0]})
            elif first[0] < 208:                                  # unlabeled line in the label column ("Thus:")
                prev = expl[cur][-1] if expl[cur] else None
                if prev and prev["label"] == "" and not re.search(r"[.:]$", prev["text"]):
                    prev["text"] += " " + join_items(ex)[0]       # same unlabeled paragraph, next line
                else:
                    expl[cur].append({"label": "", "text": join_items(ex)[0]})
            elif expl[cur]:
                expl[cur][-1]["text"] = (expl[cur][-1]["text"] + " " + join_items(ex)[0]).strip()
    return keys, expl, apage

# ------------------------------------------------------------------ main
exams, problems = [], []
for X in "ABCD":
    qp = load(f"Q{X}.json"); ap = load(f"A{X}.json")
    ph = {p["p"]: p["h"] for p in qp}
    questions = parse_questions(qp)
    keys, expl, apage = parse_answers(ap)
    out_q = []
    for q in questions:
        blocks, visual = build_stem(q)
        k = keys.get(q["id"]); e = expl.get(q["id"], [])
        if not k: problems.append(f"{X} #{q['id']}: no answer-key row")
        if not q["options"]: problems.append(f"{X} #{q['id']}: no options")
        item = {
            "id": q["id"], "page": q["page"], "points": q["points"], "select": q["select"],
            "stem": blocks, "visual": visual, "regions": regions(q, ph) if visual else [],
            "options": [{"key": o["key"], "text": o["text"]} for o in q["options"]],
            "answer": k["answer"] if k else [], "lo": k["lo"] if k else "", "k": k["k"] if k else "",
            "explanation": e, "answerPage": apage.get(q["id"], 0),
        }
        if k:
            opts = {o["key"] for o in q["options"]}
            if not set(k["answer"]) <= opts: problems.append(f"{X} #{q['id']}: answer {k['answer']} not in options {sorted(opts)}")
            said = {x["label"][0] for x in e if re.match(r"^[a-e]\)$", x["label"]) and re.match(r"(Is )?correct", x["text"], re.I)}
            if said and said != set(k["answer"]): problems.append(f"{X} #{q['id']}: key {k['answer']} but explanation says correct = {sorted(said)}")
            if not e: problems.append(f"{X} #{q['id']}: no explanation")
            n = 1 if (q["select"] or "").startswith("Select ONE") else 2 if "TWO" in (q["select"] or "") else None
            if n and n != len(k["answer"]): problems.append(f"{X} #{q['id']}: '{q['select']}' vs {len(k['answer'])} key answers")
        out_q.append(item)
    ver = re.search(r"Version\s+([\d.]+)", " ".join(i["s"] for i in qp[0]["items"]))
    exams.append({"id": X, "title": f"Sample Exam {X}", "version": ver.group(1) if ver else "",
                  "main": len([q for q in out_q if not q["id"].startswith("A")]),
                  "questions": out_q})
    extra = [k for k in keys if k not in {q["id"] for q in questions}]
    if extra: problems.append(f"{X}: answer keys without a question: {extra}")
    print(X, "questions", len(out_q), "main", exams[-1]["main"], "keys", len(keys), "expl", len(expl),
          "visual", [q["id"] for q in out_q if q["visual"]])

json.dump({"exams": exams}, open(out, "w", encoding="utf8"), ensure_ascii=False, indent=1)
print("PROBLEMS" if problems else "no problems"); print("\n".join(problems))
