"""The film's sound, written from the same timings as the pictures: python3 scripts/score.py

Nothing is sampled or licensed. A low drone on D, a slow pad, a sparse plucked line, the soft ping of
a scanner (the brand mark's beam), and a click wherever the cursor clicks in the footage of the real
site, all made here with numpy, plus the narration from public/vo. The music dips under every line.
Writes public/mix.wav (48 kHz stereo), which the film plays and scripts/build.mjs muxes in.
"""
import json
from pathlib import Path
import numpy as np
import soundfile as sf
from scipy.signal import butter, sosfilt, resample_poly

ROOT = Path(__file__).resolve().parent.parent
SR, FPS = 48000, 30
LEAD, GAP, PAD = 0.3, 0.22, 0.45  # the same numbers as src/lib.ts
rng = np.random.default_rng(23)

import sys; sys.path.insert(0, str(Path(__file__).resolve().parent))
from script import load
_cfg, research = load(); scenes = _cfg["scenes"]
voice = json.loads((ROOT / "src/voice.json").read_text())
clips = json.loads((ROOT / "src/clips.json").read_text())
clicks = json.loads((ROOT / "src/data/clicks.json").read_text())

# --- the timeline, exactly as the film computes it (src/lib.ts) ---
start, lines, t = {}, {}, 0.0
for sc in scenes:
    rows, x = [], LEAD
    for d in voice[sc["id"]]["lines"]:
        rows.append((x, x + d)); x += d + GAP
    dur = np.ceil(max(sc["min"], rows[-1][1] + PAD) * FPS) / FPS
    start[sc["id"]], lines[sc["id"]] = t, rows
    t += dur
TOTAL = t
N = int((TOTAL + 2.5) * SR)
text = {sc["id"]: sc["vo"] for sc in scenes}
def cue(s, i, f=0.0): a, b = lines[s][i]; return start[s] + a + (b - a) * f
def at(s, i, phrase):
    a, b = lines[s][i]; tx = text[s][i]; return start[s] + a + (b - a) * max(0, tx.find(phrase)) / len(tx)
S = lambda scene, sec: start[scene] + sec

def lp(x, hz, o=2): return sosfilt(butter(o, hz, "low", fs=SR, output="sos"), x)
def hp(x, hz, o=2): return sosfilt(butter(o, hz, "high", fs=SR, output="sos"), x)
def env(n, a, r):
    e = np.exp(-np.arange(n) / (r * SR)); k = max(int(a * SR), 1); e[:k] *= np.linspace(0, 1, k); return e
def tone(hz, n, ph=0.0): return np.sin(2 * np.pi * hz * np.arange(n) / SR + ph)
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
music = np.zeros((N, 2)); fx = np.zeros((N, 2))
def put(buf, at_s, x, gain=1.0, pan=0.0):
    i = int(at_s * SR)
    if i < 0 or i >= len(buf): return
    x = x[: len(buf) - i]
    l, r = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
    buf[i:i + len(x), 0] += x * gain * l * 1.414; buf[i:i + len(x), 1] += x * gain * r * 1.414

# --- drone: D1 and D2 with a quiet fifth, breathing slowly, under the whole film ---
n = N; a = np.arange(n) / SR
drone = (tone(hz(26), n) * 0.55 + tone(hz(38), n) * (0.5 + 0.12 * np.sin(2 * np.pi * a / 9.0)) + tone(hz(45), n) * 0.16 * (0.6 + 0.4 * np.sin(2 * np.pi * a / 13.0 + 1)))
drone = lp(drone, 420) * np.minimum(1, a / 2.5)
music[:, 0] += drone * 0.045; music[:, 1] += drone * 0.045

# --- pad: a slow progression in D minor that opens out to D major on the end card ---
BAR = 4.8
PROG = [[50, 57, 60, 64], [46, 53, 57, 62], [43, 50, 55, 58], [45, 52, 57, 61]]  # Dm9-ish, Bbmaj7, Gm, A
end = start["close"]
for b in range(int(end / BAR) + 1):
    nn = int((BAR + 2.2) * SR); aa = np.arange(nn) / SR
    e = np.minimum(1, aa / 1.8) * np.minimum(1, np.maximum(0, BAR + 2.2 - aa) / 2.0)
    x = sum(tone(hz(m) * d, nn, rng.random() * 6) * (0.5 if m < 50 else 0.3) for m in PROG[b % 4] for d in (0.996, 1.004))
    put(music, b * BAR, lp(x * e, 900), 0.026)

# --- a plucked line, sparse at first, a little busier while the real site is on screen ---
def pluck(m, v=1.0):
    nn = int(1.4 * SR); f = hz(m)
    x = tone(f, nn) + 0.42 * tone(f * 2.0, nn) + 0.16 * tone(f * 3.01, nn) + 0.5 * tone(f * 1.002, nn)
    return lp(x * env(nn, 0.003, 0.32) * v, 3600)
SCALE = [62, 65, 67, 69, 72, 74, 77]  # D minor pentatonic over two octaves
busy = [(start["overview"], start["relate"])]
step = 60 / 92 / 2
for i in range(int(start["title"] / step), int((start["close"] - 0.3) / step)):
    tt = i * step
    dense = any(x0 <= tt < x1 for x0, x1 in busy)
    if i % 8 in ((0, 3, 6) if dense else (0, 5)):
        put(music, tt, pluck(SCALE[(i * 3 + i // 8) % len(SCALE)], 0.9 if i % 8 == 0 else 0.6), 0.026, pan=0.35 * np.sin(i * 0.7))

# --- the sounds of the story ---
def ping(m=81, d=1.6):
    """The scanner's ping: a clean sine with a little shimmer, for a mark that lands."""
    nn = int(d * SR)
    return (tone(hz(m), nn) + 0.25 * tone(hz(m) * 2.0, nn) * env(nn, 0.001, 0.12)) * env(nn, 0.002, d * 0.28)
def click():
    """A mouse click: a short tick with a soft body."""
    nn = int(0.08 * SR)
    return (hp(rng.standard_normal(nn), 2500) * env(nn, 0.0005, 0.006) * 0.6 + tone(1800, nn) * env(nn, 0.0005, 0.01) * 0.4)
def tick(m=86):
    nn = int(0.4 * SR); return tone(hz(m), nn) * env(nn, 0.001, 0.06)
def whoosh(d=0.9):
    nn = int(d * SR); aa = np.arange(nn) / nn
    return lp(hp(rng.standard_normal(nn), 300), 2200) * np.sin(np.pi * aa) ** 2
def sweep(d=2.2):
    """The scanner's beam passing: filtered noise whose filter opens and closes."""
    nn = int(d * SR); aa = np.arange(nn) / nn
    x = rng.standard_normal(nn); out = np.zeros(nn); seg = int(0.05 * SR)
    for k in range(0, nn, seg):
        f = 300 + 1700 * np.sin(np.pi * k / nn) ** 2
        out[k:k + seg] = lp(x[k:k + seg + 400], f)[:len(out[k:k + seg])]
    return out * np.sin(np.pi * aa) ** 2
def swell(notes, d=5.0):
    nn = int(d * SR); aa = np.arange(nn) / SR
    e = np.minimum(1, aa / 1.1) * np.exp(-np.maximum(0, aa - 1.1) / (d * 0.35))
    x = sum(tone(hz(m) * k, nn, rng.random() * 6) * (0.5 if m < 55 else 0.3) for m in notes for k in (0.998, 1.002))
    return lp(x * e, 1500)

# chapter dips (each scene's "into"): a low breath across the dark
for sc in scenes[1:]:
    if sc.get("into") == "dip": put(fx, start[sc["id"]] - 0.5, lp(whoosh(1.1), 700), 0.06)

# hook: the beam passes, then Spain lands; the routes draw into it (src/scenes/Hook.tsx)
put(fx, S("hook", 0.1), sweep(2.4), 0.05, pan=-0.3)
put(fx, at("hook", 0, "first recorded"), ping(81), 0.07, pan=0.2)
for k in range(4): put(fx, cue("hook", 1) + 0.1 + k * 0.18 + 1.1, tick(74 + k * 3), 0.018, pan=-0.6 + 0.2 * k)
# title: the name, and the counts
put(music, S("title", 0.3), swell([38, 50, 57, 62, 65]), 0.03)
put(fx, cue("title", 0) + 0.2, ping(86, 2.0), 0.05)
# problem: the number lands; then the twenty dots of a watch list light, one after another (src/scenes/Problem.tsx)
put(fx, cue("problem", 0) + 2.0 + 0.8, tick(62), 0.04)
for k in range(20):
    put(fx, cue("problem", 1) + 1.2 + k * 0.08, tick(84 + (k % 5) * 2), 0.012, pan=-0.7 + 1.4 * ((k * 7) % 20) / 19)
# graph: the species, each record, the routes, Spain (src/scenes/Graph.tsx)
put(fx, cue("graph", 0), ping(74), 0.05, pan=-0.5)
for k in range(5): put(fx, at("graph", 0, "dated") + k * 0.12 + 0.6, tick(79 + k), 0.016, pan=-0.1)
put(fx, cue("graph", 1) + 0.6, ping(81), 0.055, pan=0.5)

# every click in the footage of the real site (src/clips.json places each clip; src/data/clicks.json has its click frames)
for scene, c in clips.items():
    if scene.startswith("/") or scene not in start: continue
    t0 = start[scene] + (0 if c["line"] is None else lines[scene][c["line"]][0]) + c["offset"]
    nxt = start[scene] + (np.ceil(max([s["min"] for s in scenes if s["id"] == scene][0], lines[scene][-1][1] + PAD) * FPS) / FPS)
    for f in clicks.get(c["clip"], []):
        when = t0 + (f / FPS - c["trim"]) / c["rate"]
        if start[scene] <= when < nxt: put(fx, when, click(), 0.22, pan=0.15)
# reveal: the result card lands (src/scenes/Reveal.tsx)
put(fx, at("reveal", 1, "caught") + 0.1, ping(86), 0.05, pan=0.4)
# relate: a tick per row, then the issue card (src/scenes/Relate.tsx)
for k, ph in enumerate(["sealed", "three kinds", "what-if"]): put(fx, at("relate", 0, ph), tick(79 + 2 * k), 0.02, pan=-0.3 + 0.2 * k)
put(fx, at("relate", 0, "transaction") + 0.5, tick(86), 0.02, pan=0.3)
put(fx, cue("relate", 1), ping(77), 0.05, pan=0.3)
# built: the count lands, then the verify lines tick past quietly
put(fx, cue("built", 0) + 1.1, ping(86, 1.2), 0.045)
# close: the chord opens to D major and rings out under the end card
put(music, S("close", 0.0), swell([38, 50, 57, 62, 66, 69], 6.0), 0.036)
put(fx, S("close", 0.15), ping(81, 2.4), 0.05)

# --- the narration, and the music dipping under it ---
vo = np.zeros(N)
for sc in scenes:
    x, sr = sf.read(ROOT / f"public/vo/{sc['id']}.wav", dtype="float32")
    if x.ndim > 1: x = x.mean(axis=1)
    if sr != SR: x = resample_poly(x, SR, sr)
    i = int(start[sc["id"]] * SR); vo[i:i + len(x)] += x[: N - i]
duck = np.ones(N)
for s in lines:
    for x0, x1 in lines[s]:
        i0, i1 = int((start[s] + x0 - 0.15) * SR), int((start[s] + x1 + 0.25) * SR); duck[max(0, i0):i1] = 0.4
duck = np.convolve(duck, np.ones(int(0.25 * SR)) / int(0.25 * SR), mode="same")
fade = np.ones(N); e = int(TOTAL * SR); k_ = int(1.3 * SR); fade[e:] = 0; fade[e - k_:e] = np.linspace(1, 0, k_) ** 1.5
mix = (music * duck[:, None] + fx) * fade[:, None] + np.stack([vo, vo], axis=1) * 0.9
mix = mix[: int((TOTAL + 0.05) * SR)]
# Loud enough for the web (about -15 LUFS), with a limiter that looks 5 ms ahead so no word is cut off square.
from scipy.ndimage import minimum_filter1d, uniform_filter1d
mix *= 0.89 / max(1e-9, np.abs(mix).max()) * 10 ** (3.5 / 20)
peak = np.abs(mix).max(axis=1); CEIL = 0.84
g = np.minimum(1.0, CEIL / np.maximum(peak, 1e-9))
w = int(0.005 * SR)
g = uniform_filter1d(minimum_filter1d(g, 2 * w + 1), w)
rel = np.exp(-1 / (0.12 * SR))
for i in range(1, len(g)):
    if g[i] > g[i - 1]: g[i] = min(g[i], g[i - 1] * rel + (1 - rel))
mix *= g[:, None]
mix = np.clip(mix, -CEIL, CEIL)
sf.write(ROOT / "public/mix.wav", mix.astype(np.float32), SR, subtype="PCM_16")
print(f"mix.wav {TOTAL:.2f} s")
