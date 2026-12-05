"""Captions for YouTube from the same timings as the film: python3 scripts/captions.py > out/captions.srt"""
import json, math
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
LEAD, GAP, PAD = 0.3, 0.22, 0.45  # src/lib.ts
import sys; sys.path.insert(0, str(Path(__file__).resolve().parent))
from script import load
sc = load()[0]["scenes"]
v = json.loads((ROOT / "src/voice.json").read_text())
ts = lambda x: f"{int(x // 3600):02d}:{int(x % 3600 // 60):02d}:{int(x % 60):02d},{int(round(x % 1 * 1000)) % 1000:03d}"
t, n = 0.0, 1
for s in sc:
    L = v[s["id"]]["lines"]; x = LEAD
    for text, d in zip(s["vo"], L):
        print(f"{n}\n{ts(t + x)} --> {ts(t + x + d + 0.15)}\n{text}\n"); n += 1; x += d + GAP
    t += math.ceil(max(s["min"], LEAD + sum(L) + GAP * (len(L) - 1) + PAD) * 30) / 30
