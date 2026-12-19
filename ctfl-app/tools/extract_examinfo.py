"""CTFL v4.0 exam facts from the 'Exam Structure Tables' PDF (positioned text, pages 4-6).
Usage: python -I extract_examinfo.py <EST.json from pdf_items.mjs> <out.json>"""
import json, re, sys

d = json.load(open(sys.argv[1], encoding="utf8"))

def rows(page):
    rs = {}
    for it in page["items"]:
        for k in rs:
            if abs(k - it["y"]) <= 2.5:
                rs[k].append(it); break
        else:
            rs[it["y"]] = [it]
    return [sorted(v, key=lambda i: i["x"]) for _, v in sorted(rs.items())]

def txt(r): return " ".join(i["s"] for i in r)
info = {"source": {"file": "ISTQB_Exam-Structure-Tables_v1.21.pdf", "pages": [4, 5, 6]}}

# --- overview row: the CTFL v4.0 exam
for r in rows(d[3]):
    t = txt(r)
    if re.search(r"\bCTFL\b", t) and "v4.0" in t and "Agile" not in t:
        nums = [i["s"] for i in r if re.match(r"^[\d,]+$", i["s"])]
        q, pts, p65, pas, mins, plus = nums[-6:]
        info["exam"] = {"questions": int(q), "points": int(pts), "pass65": p65, "passScore": int(pas),
                        "minutes": int(mins), "minutesPlus25": int(plus), "page": 4}
        break
else:
    raise SystemExit("CTFL v4.0 row not found")

# --- K-level table + per-chapter totals (pages 5-6)
info["kLevels"], info["chapters"] = [], []
cur = None
for pg in (d[4], d[5]):
    for r in rows(pg):
        t = txt(r)
        m = re.match(r"^(K[1-4])\s+(\d+)\s+(\d+)\s+(\d+)$", t)
        if m and not cur:
            info["kLevels"].append({"k": m.group(1), "questions": int(m.group(2)), "minutesEach": int(m.group(3)), "minutes": int(m.group(4))})
        m = re.match(r"^TOTALS\s+(\d+)\s+(\d+)$", t)
        if m: info["kTotal"] = {"questions": int(m.group(1)), "minutes": int(m.group(2))}
        m = re.search(r"There is a total of (\d+) questions required for Chapter (\d)", t)
        if m: cur = {"n": int(m.group(2)), "questions": int(m.group(1))}; info["chapters"].append(cur)
        if cur:
            m = re.search(r"\b(K[1-3]) = (\d+)", t)
            if m: cur[m.group(1).lower()] = int(m.group(2))
            m = re.search(r"Number of points for this chapter = (\d+)", t)
            if m: cur["points"] = int(m.group(1))
        m = re.match(r"^TOTAL (\d+) minutes for (\d+) questions", t)
        if m: info["total"] = {"minutes": int(m.group(1)), "questions": int(m.group(2))}
json.dump(info, open(sys.argv[2], "w", encoding="utf8"), indent=1)
print(json.dumps(info)[:700])
