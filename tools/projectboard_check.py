#!/usr/bin/env python3
"""ProjectBoard data check. Run after every edit of projectboard/data.json.
For each house it confirms (1) the house page exists, (2) every phase on the board
appears in that page's stage list with the same trade, (3) every ready date on the board
is a ready date written on that page for that trade, and (4) no price-like text is in the data.
Exit code 1 on any mismatch, so a wrong date can never ship quietly."""
import json, re, sys, html, datetime, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
data = json.load(open(root / "projectboard" / "data.json"))
bad = []
MON = {m: i + 1 for i, m in enumerate("Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split())}
def text(s): return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", s)))
for h in data["houses"]:
    page = root / h["dir"] / "index.html"
    if not page.exists(): bad.append(f"{h['dir']}: page missing"); continue
    raw = page.read_text()
    steps = [text(m) for m in re.findall(r'<div class="hp-step[^"]*">(.*?)</div>\s*</div>', raw, flags=re.S)]
    stage_text = " | ".join(steps)
    rd = re.search(r"Ready dates on record:(.*?)(?:</|$)", text(raw)) or re.search(r"EXJ ready dates on record:(.*?)\.", text(raw))
    ready_blob = (rd.group(1) if rd else "") + " | " + stage_text
    for l in h["lanes"]:
        trade, phase = l["trade"], l["phase"]
        if not phase.startswith(trade + " "): bad.append(f"{h['dir']}: phase '{phase}' does not name trade {trade}")
        name = phase[len(trade) + 1:].replace("Rough-In", "Rough-In").replace("Machine & Trims", "Machine & Trims")
        if name not in stage_text: bad.append(f"{h['dir']}: stage '{name}' not in page stage list")
        if l["ready"]:
            d = datetime.date.fromisoformat(l["ready"])
            pat = f"{list(MON)[d.month-1]} {d.day}"
            label = {"Electrical Rough-In": "Rough Electric", "HVAC Rough-In": "Rough Mechanical"}.get(phase)
            if not label: bad.append(f"{h['dir']}: no page ready-date label known for '{phase}' - date must stay null")
            elif f"{label} \u2014 {pat}" not in ready_blob: bad.append(f"{h['dir']}: '{label} \u2014 {pat}' not written on page (for {phase})")
    if re.search(r"\$\s?\d|price|cost|\bUSD\b", json.dumps(h), re.I): bad.append(f"{h['dir']}: price-like text in data")
print("OK: %d houses checked" % len(data["houses"]) if not bad else "\n".join(bad))
sys.exit(1 if bad else 0)
