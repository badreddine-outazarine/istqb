import re
BUL = "•"

# Turn raw (page, layout-text line) pairs into paragraph / bullet-list blocks.
WRAP_MIN = 96   # a sentence-ending line shorter than this closes the paragraph

def to_blocks(raw):
    blocks = []
    cur = None   # {"t":"p"/"ul", ...}
    def close():
        nonlocal cur
        if cur: blocks.append(cur); cur = None
    prev_len = 0
    pending_last = None
    for pg, l in raw:
        s = l.strip()
        if not s:
            if cur: pending_last = cur
            close(); prev_len = 0; continue
        if cur is None and blocks and blocks[-1]["t"] == "ul" and l.startswith(" " * 8) and not s.startswith(BUL):
            blocks[-1]["items"][-1] += " " + s     # indented continuation after a blank line
            prev_len = len(s); continue
        if cur is None and blocks and s[0].islower() and not s.startswith(BUL):
            last = blocks[-1]
            lastx = last["x"] if last["t"] == "p" else last["items"][-1]
            if True:
                # text continues across a page break
                if last["t"] == "p": last["x"] += " " + s
                else: last["items"][-1] += " " + s
                prev_len = len(s); continue
        if s.startswith(BUL):
            txt = s[1:].strip()
            if cur and cur["t"] == "ul":
                cur["items"].append(txt)
            else:
                close(); cur = {"t": "ul", "items": [txt], "pg": pg}
            prev_len = len(s); continue
        numbered = re.match(r"^(\d)\.\s+\S", s)
        if cur and cur["t"] == "ul" and l.startswith(" " * 8) is False and not l.startswith(" "):
            # unindented non-bullet text after a list -> new paragraph
            close(); cur = {"t": "p", "x": s, "pg": pg}; prev_len = len(s); continue
        if cur and cur["t"] == "ul":
            if l.startswith("     ") or l.startswith("\t"):   # indented continuation of last bullet
                cur["items"][-1] += " " + s; prev_len = len(s); continue
            close(); cur = {"t": "p", "x": s, "pg": pg}; prev_len = len(s); continue
        if cur is None:
            cur = {"t": "p", "x": s, "pg": pg}
        else:
            ends = re.search(r"[.:?!)”\"]$", cur["x"])
            if numbered and ends:
                close(); cur = {"t": "p", "x": s, "pg": pg}
            elif ends and prev_len and prev_len < WRAP_MIN:
                close(); cur = {"t": "p", "x": s, "pg": pg}
            else:
                cur["x"] += " " + s
        prev_len = len(s)
    close()
    merged = []
    for b in blocks:
        if merged and b["t"] == "ul" and merged[-1]["t"] == "ul":
            merged[-1]["items"].extend(b["items"])
        else:
            merged.append(b)
    return merged

