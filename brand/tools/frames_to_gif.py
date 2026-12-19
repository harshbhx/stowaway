"""Builds a GIF from the frames brand/tools/record_gifs.mjs captured (a Chromium screencast).

    python brand/tools/frames_to_gif.py FRAMES_DIR OUT.gif [--fps 13] [--width 1280] [--colors 128] [--hold 1.5]

times.json holds each frame's capture time and the length of the recording. The frames are resampled
to a steady --fps (a frame is held until the next one arrives), one adaptive palette is shared by all
frames, and the last frame is held for --hold seconds.
"""
import argparse
import bisect
import json
import os
from PIL import Image

ap = argparse.ArgumentParser()
ap.add_argument("frames"); ap.add_argument("out")
ap.add_argument("--fps", type=float, default=12)
ap.add_argument("--width", type=int, default=1100)
ap.add_argument("--colors", type=int, default=96)
ap.add_argument("--hold", type=float, default=1.5)
ap.add_argument("--skip", type=float, default=0.0, help="seconds to cut from the start")
ap.add_argument("--length", type=float, default=0.0, help="seconds to keep (0 = all)")
a = ap.parse_args()

meta = json.load(open(os.path.join(a.frames, "times.json")))
names = sorted(f for f in os.listdir(a.frames) if f.endswith(".jpg"))
stamps = meta["stamps"][: len(names)]
t0 = stamps[meta["first"]] + a.skip * 1000
if "ready" in meta.get("marks", {}):
    t0 = max(t0, meta["marks"]["ready"] - 500)
# cut a slow wait: keep 1.2 s after the 'click' mark and the last 0.5 s before the 'done' mark
marks = meta.get("marks", {})
cut = None
if "click" in marks and "done" in marks and marks["done"] - marks["click"] > 3500:
    cut = (marks["click"] + 1200, marks["done"] - 500)
end = stamps[meta["first"]] + meta["wall"]
if a.length:
    end = min(end, t0 + a.length * 1000)
step = 1000 / a.fps
picks, t = [], t0
while t < end:
    if cut and cut[0] <= t < cut[1]:
        t = cut[1]
        continue
    picks.append(max(bisect.bisect_right(stamps, t) - 1, meta["first"]))
    t += step
imgs = {}
def load(i):
    if i not in imgs:
        im = Image.open(os.path.join(a.frames, names[i])).convert("RGB")
        if im.width > a.width:
            im = im.resize((a.width, round(im.height * a.width / im.width)), Image.LANCZOS)
        imgs[i] = im
    return imgs[i]
uniq = [load(i) for i in sorted(set(picks))]
sample = uniq[:: max(1, len(uniq) // 14)]
sheet = Image.new("RGB", (sample[0].width, sample[0].height * len(sample)))
for k, im in enumerate(sample):
    sheet.paste(im, (0, k * sample[0].height))
pal = sheet.quantize(colors=a.colors, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
q, frames = {}, []
for i in picks:
    if i not in q:
        q[i] = load(i).quantize(palette=pal, dither=Image.Dither.NONE)
    frames.append(q[i])
dur = [round(step / 10) * 10] * len(frames)
dur[-1] = int(a.hold * 1000)
frames[0].save(a.out, save_all=True, append_images=frames[1:], duration=dur, loop=0, optimize=True, disposal=1)
print(f"{a.out}: {len(frames)} frames, {sum(dur)/1000:.1f} s, {os.path.getsize(a.out)/1e6:.2f} MB")
