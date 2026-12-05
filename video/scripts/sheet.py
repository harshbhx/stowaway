# Two-across contact sheet of stills: python3 scripts/sheet.py out/sheet.jpg out/st-a.png out/st-b.png ...
import sys
from PIL import Image
o, fs = sys.argv[1], sys.argv[2:]
ims = [Image.open(f).convert("RGB").resize((960, 540)) for f in fs]
rows = (len(ims) + 1) // 2
s = Image.new("RGB", (1925, rows * 545), (60, 60, 60))
for i, im in enumerate(ims): s.paste(im, ((i % 2) * 965, (i // 2) * 545))
s.save(o, quality=85)
