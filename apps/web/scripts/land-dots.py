"""Land as a field of dots, for the globe on the site and the social preview.

Reads public/graph/map.json (Natural Earth land, equirectangular 1000 x 500) and writes public/graph/land.json:
a flat list [lon0, lat0, lon1, lat1, ...] in tenths of a degree, one dot per cell of a near-equal-area grid.
Run it only when map.json changes:  python3 apps/web/scripts/land-dots.py
Needs numpy and matplotlib (for point-in-polygon).
"""
import json
import math
import re
from pathlib import Path

import numpy as np
from matplotlib.path import Path as Poly

HERE = Path(__file__).resolve().parent.parent / "public" / "graph"
STEP = 1.5  # degrees of latitude between rows

land = json.loads((HERE / "map.json").read_text())["land"]
polys = []
for sub in re.findall(r"M[^M]*", land):
    pts = [(float(a) / 1000 * 360 - 180, 90 - float(b) / 500 * 180) for a, b in re.findall(r"(-?[\d.]+)[ ,](-?[\d.]+)", sub)]
    if len(pts) > 2:
        polys.append(Poly(pts))

out: list[int] = []
for lat in np.arange(-56 + STEP / 2, 84, STEP):
    step = STEP / max(math.cos(math.radians(lat)), 0.15)
    lons = np.arange(-180 + step / 2, 180, step)
    pts = np.column_stack([lons, np.full_like(lons, lat)])
    inside = np.zeros(len(pts), bool)
    for p in polys:
        bb = p.get_extents()
        if bb.y0 <= lat <= bb.y1:
            inside |= p.contains_points(pts)
    for lon, la in pts[inside]:
        out += [round(lon * 10), round(la * 10)]

(HERE / "land.json").write_text(json.dumps(out, separators=(",", ":")))
print(f"{len(out) // 2} land dots, {len((HERE / 'land.json').read_bytes()) // 1024} KB")
