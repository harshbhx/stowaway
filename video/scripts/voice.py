"""The narration, one file per scene, from src/script.json.

    python3 scripts/voice.py                 # every scene
    python3 scripts/voice.py --only hint,try  # just these scenes (after changing their lines)

Speaks each line on its own with Kokoro (an open-weights model that runs on this machine, no key), so
the captions and the pictures are cued to the real length of each line. Writes public/vo/<scene>.wav
(the lines laid out with the same LEAD and GAP as src/lib.ts) and src/voice.json (seconds per line).
The model files are read from $KOKORO_DIR (default ~/tts): kokoro.onnx and voices.bin.
"""
import json, os, sys
from pathlib import Path
import numpy as np, soundfile as sf
from kokoro_onnx import Kokoro

ROOT = Path(__file__).resolve().parent.parent
LEAD, GAP = 0.3, 0.22  # the same numbers as src/lib.ts
# How a few words are said: the script stays readable, the voice gets the spelling it needs.
SAY = {"stowaway.byharsh.cv": "stowaway dot by harsh dot C V", "STOWAWAY": "Stowaway", "Cypher": "Cypher", "CI": "C I", "5.5": "five point five", "79,621": "79621"}

sys.path.insert(0, str(Path(__file__).resolve().parent))
from script import load
cfg, _ = load()
v = cfg["voice"]
only = set(sys.argv[sys.argv.index("--only") + 1].split(",")) if "--only" in sys.argv else None
kdir = Path(os.environ.get("KOKORO_DIR", Path.home() / "tts"))
k = Kokoro(str(kdir / "kokoro.onnx"), str(kdir / "voices.bin"))
out = ROOT / "public/vo"; out.mkdir(parents=True, exist_ok=True)
vj = ROOT / "src/voice.json"
timings = json.loads(vj.read_text()) if vj.exists() else {}

for sc in cfg["scenes"]:
    if only and sc["id"] not in only: continue
    parts, lines, sr = [], [], 24000
    for text in sc["vo"]:
        said = text
        for a, b in SAY.items(): said = said.replace(a, b)
        audio, sr = k.create(said, voice=v["speaker"], speed=v["speed"], lang=v["lang"])
        # trim the model's own silence so the timings are the words
        idx = np.where(np.abs(audio) > 0.01)[0]
        audio = audio[max(0, idx[0] - int(0.03 * sr)): idx[-1] + int(0.08 * sr)] if len(idx) else audio
        lines.append(round(len(audio) / sr, 3)); parts.append(audio)
    buf = [np.zeros(int(LEAD * sr))]
    for i, a in enumerate(parts):
        buf.append(a)
        if i < len(parts) - 1: buf.append(np.zeros(int(GAP * sr)))
    sf.write(out / f"{sc['id']}.wav", np.concatenate(buf).astype(np.float32), sr)
    timings[sc["id"]] = {"lines": lines}
    print(sc["id"], lines)
vj.write_text(json.dumps(timings, indent=1) + "\n")
