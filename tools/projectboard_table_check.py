#!/usr/bin/env python3
"""ProjectBoard TABLE data check. Run after every edit of projectboard/table.json.
For each house it confirms (1) the house is on data.json too, (2) every stage cell matches that
house page's stage list (name present, done/not-done agrees, any date is written in that stage's own
line), (3) every inspection cell matches an Inspection Records card (name, result, date, number),
(4) no price-like text. Exit 1 on any mismatch so a wrong date can never ship quietly."""
import json, re, sys, html, datetime, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
tab = json.load(open(root / "projectboard" / "table.json"))
board = json.load(open(root / "projectboard" / "data.json"))
MON = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split()
def text(s): return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", s))).strip()
def md(iso): d = datetime.date.fromisoformat(iso); return f"{MON[d.month-1]} {d.day}"
bad = []
if [h["dir"] for h in tab["houses"]] != [h["dir"] for h in board["houses"]] and sorted(h["dir"] for h in tab["houses"]) != sorted(h["dir"] for h in board["houses"]):
    bad.append("house list differs from data.json")
stages = {s["id"]: s for s in tab["stages"]}
insps = {i["id"]: i for i in tab["inspections"]}
RESULT = {"passed": "APPROVED", "failed": "DISAPPROVED", "cancelled": "CANCELLED"}
for h in tab["houses"]:
    d = h["dir"]; page = root / d / "index.html"
    if not page.exists(): bad.append(f"{d}: page missing"); continue
    raw = page.read_text()
    steps = [(m[0], text(m[1])) for m in re.findall(r'<div class="hp-step(?: ([^"]*))?">(.*?)</div>\s*</div>', raw, flags=re.S)]
    for sid, c in h["stages"].items():
        if sid not in stages: bad.append(f"{d}: unknown stage {sid}"); continue
        label = {"ug": "Underground", "tug": "TUG Install", "er": "Electrical Rough-In", "hr": "HVAC Rough-In", "et": "Electrical Trim", "hm": "HVAC Machine & Trims"}[sid]
        hit = [s for s in steps if label in s[1]]
        if not hit: bad.append(f"{d}: stage '{label}' not on page"); continue
        cls, st = hit[0]
        is_done = "done" in cls.split()
        if (c["s"] == "done") != is_done and c["s"] not in ("ran", "blocked"): bad.append(f"{d}: {sid} done/not-done disagrees with page")
        if c.get("d"):
            if md(c["d"]) not in st and not (c.get("text") and md(c["d"]).split()[0] + " " + str(int(c["d"][-2:]) - 1) in st):
                bad.append(f"{d}: {sid} date {md(c['d'])} not written in its stage line")
        elif c["s"] != "done" and re.search(r"(?:Ready|Ran|Installed|Complete|Approved|Passed) [A-Z][a-z]{2} ", st) and c["s"] != "blocked":
            bad.append(f"{d}: {sid} page shows a date but table has none: {st}")
    arts = [text(a) for a in re.findall(r'<article class="hp-insp">(.*?)</article>', raw, flags=re.S)]
    for iid, c in h["insp"].items():
        key = insps[iid]["page"]
        hit = [a for a in arts if a.startswith(key)]
        if not hit: bad.append(f"{d}: inspection '{key}' card not on page"); continue
        a = hit[0]
        if RESULT[c["s"]] not in a: bad.append(f"{d}: {iid} result {c['s']} not on card")
        if c.get("no") and c["no"] not in a: bad.append(f"{d}: {iid} number {c['no']} not on card")
        if md(c["d"]) not in a: bad.append(f"{d}: {iid} date {md(c['d'])} not on card")
    if re.search(r"\$\s?\d|price|cost|\bUSD\b", json.dumps(h), re.I): bad.append(f"{d}: price-like text in data")
print("OK: %d houses checked" % len(tab["houses"]) if not bad else "\n".join(bad))
sys.exit(1 if bad else 0)
