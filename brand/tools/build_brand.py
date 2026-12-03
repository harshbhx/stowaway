"""Build every STOWAWAY brand asset from one source of truth.

Run from the repo root:  python brand/tools/build_brand.py
Needs: fonttools, rsvg-convert, ffmpeg (for the GIFs).

Writes SVG and PNG logos, the favicon set, the social preview and the
animated GIFs into brand/. Colours and geometry live here only; DESIGN.md
documents them and the apps read brand/tokens.json.
"""
from __future__ import annotations

import json
import math
import shutil
import subprocess
import tempfile
from pathlib import Path

from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

ROOT = Path(__file__).resolve().parents[1]
FONTS = ROOT / "fonts"

# ---------------------------------------------------------------- tokens ----
TOKENS = {
    "name": "STOWAWAY",
    "tagline": "Know what's coming on the next ship.",
    "color": {
        "ink": "#0F1B2D",        # night sea: page background (dark)
        "deck": "#16263D",       # raised surface (dark)
        "hold": "#1D3150",       # second surface, hover (dark)
        "rule": "#2A4363",       # hairlines, borders (dark)
        "fog": "#9DB0C9",        # muted text (dark), 7.8:1 on ink
        "paper": "#F4F1EA",      # main text (dark) / background (light)
        "card": "#FFFFFF",       # raised surface (light)
        "stamp": "#FF6B5E",      # brand accent: the stowaway, ARRIVED stamps (dark)
        "stampInk": "#C2372B",   # accent on paper (light), 4.8:1 on paper
        "tide": "#5FD0A0",       # hits, pass (dark)
        "tideInk": "#1E7A55",    # hits, pass (light)
        "amber": "#E8B45A",      # caution, partial data
        "amberInk": "#8A5A00",
        "slate": "#4A5D78",      # muted text (light)
        "night": "#0A1421",      # the sky at the top of a scene (dark)
        "lamp": "#FFB54A",       # sodium light: the scanner beam, score bars and the selected row (dark)
        "lampInk": "#B56A00",    # the same on light surfaces
        "board": "#0B1524",      # an arrivals board (dark): a shade under the page
        "mist": "#E7EDF1",       # page background (light): harbour haze
        "foam": "#F8FAFB",       # quiet surface (light)
    },
    # Container paints. One per species group, and the colours of every scene. Never used for status.
    "paint": {
        "signal": "#F2762E",
        "cobalt": "#3E7BFA",
        "kelp": "#27A376",
        "mustard": "#EBC043",
        "magenta": "#D9418C",
        "sky": "#62C3E8",
        "oxide": "#B44A33",
        "reefer": "#DDE6EA",
    },
    "font": {
        "display": "Big Shoulders",          # signage: the wordmark, page titles, big numbers
        "stencil": "Big Shoulders Stencil",  # numbers painted on containers, 40 px and up only
        "text": "IBM Plex Sans",             # everything read
        "serif": "Newsreader",               # scientific names, always italic
        "mono": "IBM Plex Mono",             # Cypher and code only
    },
    "radius": {"sm": 3, "md": 5, "lg": 8, "xl": 12},
    "space": [0, 4, 8, 12, 16, 24, 32, 48, 64, 96, 128],
    "motion": {"fast": "120ms", "base": "220ms", "slow": "420ms", "ease": "cubic-bezier(0.2, 0.8, 0.2, 1)",
               "stamp": "cubic-bezier(0.3, 1.6, 0.5, 1)"},
}
C = TOKENS["color"]


# ------------------------------------------------------------------ mark ----
# Version 2. Everything sits on an 8-unit grid inside a 200 x 200 box (one unit, u = 8):
#   container   outer 152 x 88 (19u x 11u), stroke 1u, corner radius 1.5u, top edge on y = 82
#   ribs        three, 1u wide, 3.5u apart, the middle one on the centre line
#   stowaway    dome radius 3u resting on the container's top edge, eyes 0.5u, antennae stroke 1u
# The drawing is 140 tall, so it is shifted up 6 to leave equal space (30) above and below.
U = 8
TOP = 82            # y of the container's outer top edge
BOX = (24, TOP, 152, 88)


def mark(fg: str, body: str, accent: str, eye: str, peek: float = 0.0, small: bool = False,
         blink: float = 0.0, wobble: float = 0.0, rib: str | None = None) -> str:
    """The container with the stowaway peeking over its top edge.

    peek: 0 = fully up, 1 = hidden inside. blink: 0 = eyes open, 1 = shut.
    small: thicker strokes, two ribs and no eyes, for 16 to 32 px.
    rib: rib colour; defaults to the outline colour at half strength.
    """
    sw = 12 if small else U
    x, y, w, h = BOX
    cx = x + w / 2
    dy = 60 * peek
    r = 28 if small else 3 * U
    eye_ry = 4 * (1 - blink) + 0.6 * blink
    ant = 11 if small else U
    bug = (
        f'<g transform="translate(0 {dy:.2f}) rotate({wobble:.2f} {cx} {y})">'
        f'<path d="M{cx - 10} {y - r + 4}q-7-20-23-22M{cx + 10} {y - r + 4}q7-20 23-22" stroke="{accent}" '
        f'stroke-width="{ant}" fill="none" stroke-linecap="round"/>'
        f'<path d="M{cx - r} {y + 2}a{r} {r} 0 0 1 {2 * r} 0z" fill="{accent}"/>'
        + ("" if small else
           f'<ellipse cx="{cx - 9}" cy="{y - 10}" rx="4" ry="{eye_ry:.2f}" fill="{eye}"/>'
           f'<ellipse cx="{cx + 9}" cy="{y - 10}" rx="4" ry="{eye_ry:.2f}" fill="{eye}"/>')
        + "</g>"
    )
    ribs = [cx - 30, cx + 30] if small else [cx - 36, cx, cx + 36]
    rw = 11 if small else U
    rib_attr = f'stroke="{rib}"' if rib else f'stroke="{fg}" opacity="0.5"'
    box = (
        f'<rect x="{x + sw / 2}" y="{y + sw / 2}" width="{w - sw}" height="{h - sw}" rx="{12 - sw / 4:.0f}" fill="{body}" '
        f'stroke="{fg}" stroke-width="{sw}"/>'
        + "".join(f'<path d="M{rx} {y + 24}v{h - 48}" {rib_attr} stroke-width="{rw}" stroke-linecap="round"/>' for rx in ribs)
    )
    # The container is drawn after the stowaway, so a lowered stowaway hides inside it.
    return bug + box


def construction(fg: str, line: str, accent: str) -> str:
    """The mark over its grid, with clear space and the measurements that define it."""
    x, y, w, h = BOX
    grid = "".join(f'<path d="M{i} 0v200M0 {i}h200" stroke="{line}" stroke-width="0.4"/>' for i in range(0, 201, U))
    clear = 3 * U
    return (
        grid
        + f'<rect x="{x - clear}" y="{y - 46 - clear}" width="{w + 2 * clear}" height="{h + 46 + 2 * clear}" fill="none" '
          f'stroke="{accent}" stroke-width="0.8" stroke-dasharray="3 3"/>'
        + f'<g opacity="0.92">{mark(fg, "none", accent, "none")}</g>'
        + f'<path d="M100 20v170" stroke="{accent}" stroke-width="0.6" stroke-dasharray="1 3"/>'
        + f'<circle cx="100" cy="{y + 2}" r="{3 * U}" fill="none" stroke="{line}" stroke-width="0.8"/>'
    )


# ------------------------------------------------------------- animation ----
# One six-second loop tells the product's story: the stowaway looks around, sees the scanner coming and
# ducks into the container; the beam sweeps across and shows it anyway; then it peeks back out.
# The tracks below are the single source for the animated SVGs (as CSS keyframes) and for the GIF and
# MP4 (sampled frame by frame), so they can never drift apart.
LOOP = 6.0
EASE = {"linear": (0, 0, 1, 1), "out": (0.2, 0.8, 0.2, 1), "in": (0.6, 0, 0.85, 0.35), "inout": (0.6, 0, 0.2, 1),
        "spring": (0.3, 1.6, 0.5, 1)}
BEAM = (1.95, 3.65)                        # the scanner enters and leaves
MID = (BEAM[0] + BEAM[1]) / 2              # it crosses the centre line


def _rib(p: float) -> list[tuple[float, float, str]]:
    t = BEAM[0] + p * (BEAM[1] - BEAM[0])
    return [(0, 0.5, "linear"), (t - 0.16, 0.5, "out"), (t, 1, "in"), (t + 0.22, 0.5, "linear"), (LOOP, 0.5, "linear")]


# (time in seconds, value, easing towards the next key)
TRACKS = {
    "peek": [(0, 0, "linear"), (2.10, 0, "out"), (2.20, -5, "in"), (2.46, 60, "linear"), (3.80, 60, "out"),
             (4.10, 42, "linear"), (4.42, 42, "spring"), (4.90, 0, "linear"), (LOOP, 0, "linear")],          # px down
    "tilt": [(0, 0, "linear"), (4.42, 0, "out"), (4.74, -7, "inout"), (5.00, 4, "inout"), (5.24, 0, "linear"),
             (LOOP, 0, "linear")],                                                                           # degrees
    "look": [(0, 0, "linear"), (0.35, 0, "inout"), (0.55, -3, "linear"), (0.95, -3, "inout"), (1.20, 3, "linear"),
             (1.55, 3, "inout"), (1.75, 0, "linear"), (LOOP, 0, "linear")],                                  # px sideways
    "blink": [(0, 1, "linear"), (1.84, 1, "linear"), (1.90, 0.12, "linear"), (1.98, 1, "linear"), (2.03, 1, "out"),
              (2.12, 1.3, "linear"), (2.30, 1, "linear"), (5.40, 1, "linear"), (5.46, 0.12, "linear"),
              (5.54, 1, "linear"), (LOOP, 1, "linear")],                                                     # eye height
    "beam": [(0, 0, "linear"), (BEAM[0], 0, "linear"), (BEAM[1], 110, "linear"), (LOOP, 110, "linear")],     # px across
    "glow": [(0, 0, "linear"), (BEAM[0], 0, "out"), (BEAM[0] + 0.2, 1, "linear"), (BEAM[1] - 0.2, 1, "in"),
             (BEAM[1], 0, "linear"), (LOOP, 0, "linear")],
    "xray": [(0, 0, "linear"), (MID - 0.28, 0, "out"), (MID - 0.04, 1, "linear"), (MID + 0.2, 1, "in"),
             (MID + 0.5, 0, "linear"), (LOOP, 0, "linear")],
    "rib1": _rib((64 - 45) / 110), "rib2": _rib((100 - 45) / 110), "rib3": _rib((136 - 45) / 110),
}
CSS_PROP = {
    "peek": "transform:translateY({:.2f}px)", "tilt": "transform:rotate({:.2f}deg)", "look": "transform:translateX({:.2f}px)",
    "blink": "transform:scaleY({:.3f})", "beam": "transform:translateX({:.2f}px)", "glow": "opacity:{:.3f}",
    "xray": "opacity:{:.3f}", "rib1": "opacity:{:.3f}", "rib2": "opacity:{:.3f}", "rib3": "opacity:{:.3f}",
}


def _bezier(e: tuple[float, float, float, float], x: float) -> float:
    """y of the CSS cubic-bezier `e` at progress x."""
    x1, y1, x2, y2 = e
    lo, hi = 0.0, 1.0
    for _ in range(40):
        t = (lo + hi) / 2
        if 3 * (1 - t) ** 2 * t * x1 + 3 * (1 - t) * t * t * x2 + t ** 3 < x:
            lo = t
        else:
            hi = t
    t = (lo + hi) / 2
    return 3 * (1 - t) ** 2 * t * y1 + 3 * (1 - t) * t * t * y2 + t ** 3


def at(track: str, t: float) -> float:
    """The value of a track at time t (seconds into the loop)."""
    keys = TRACKS[track]
    for (t0, v0, e), (t1, v1, _) in zip(keys, keys[1:]):
        if t0 <= t <= t1:
            return v0 if t1 == t0 else v0 + (v1 - v0) * _bezier(EASE[e], (t - t0) / (t1 - t0))
    return keys[-1][1]


def keyframes() -> str:
    # the resting frame, for when animation is off (reduced motion, or a still mark): no beam, no x-ray
    out = [".sw-glow,.sw-xray{opacity:0}.sw-rib1,.sw-rib2,.sw-rib3{opacity:.5}"]
    for name, keys in TRACKS.items():
        steps = "".join(
            f"{t / LOOP * 100:.2f}%{{{CSS_PROP[name].format(v)};animation-timing-function:cubic-bezier({','.join(str(n) for n in EASE[e])})}}"
            for t, v, e in keys)
        out.append(f"@keyframes sw-{name}{{{steps}}}")
        out.append(f".sw-{name}{{animation:sw-{name} {LOOP:g}s infinite both}}")
    return "".join(out)


def mark_anim(fg: str, body: str, accent: str, eye: str, lamp: str, t: float | None = None) -> str:
    """The mark in layers. With t it is one still frame of the loop; without, the layers carry the classes
    the keyframes drive, and colours become CSS variables (with these colours as the fallback)."""
    x, y, w, h = BOX
    cx, r = x + w / 2, 3 * U
    live = t is None

    def col(name: str, value: str) -> str:
        return f"var(--sw-m-{name},{value})" if live else value

    def g(track: str, inner: str, origin: str = "") -> str:
        if live:
            return f'<g class="sw-{track}"{origin}>{inner}</g>'
        v = at(track, t)
        if track in ("glow", "xray", "rib1", "rib2", "rib3"):
            return f'<g opacity="{v:.3f}">{inner}</g>'
        tf = {"peek": f"translate(0 {v:.2f})", "tilt": f"rotate({v:.2f} {cx} {y})", "look": f"translate({v:.2f} 0)",
              "blink": f"translate(0 {y - 10}) scale(1 {v:.3f}) translate(0 {-(y - 10)})", "beam": f"translate({v:.2f} 0)"}[track]
        return f'<g transform="{tf}">{inner}</g>'

    ant = f'M{cx - 10} {y - r + 4}q-7-20-23-22M{cx + 10} {y - r + 4}q7-20 23-22'
    dome = f'M{cx - r} {y + 2}a{r} {r} 0 0 1 {2 * r} 0z'
    eyes = (f'<ellipse cx="{cx - 9}" cy="{y - 10}" rx="4" ry="4"/><ellipse cx="{cx + 9}" cy="{y - 10}" rx="4" ry="4"/>')
    bug = g("peek", g("tilt",
            f'<path d="{ant}" style="stroke:{col("accent", accent)}" stroke-width="{U}" fill="none" stroke-linecap="round"/>'
            f'<path d="{dome}" style="fill:{col("accent", accent)}"/>'
            + g("look", g("blink", f'<g style="fill:{col("eye", eye)}">{eyes}</g>',
                          ' style="transform-box:fill-box;transform-origin:center"')),
            f' style="transform-origin:{cx}px {y}px"'))
    # one pixel wider than the opening on every side, so no seam shows under the frame drawn last
    inside = f'x="{x + U - 1}" y="{y + U - 1}" width="{w - 2 * U + 2}" height="{h - 2 * U + 2}"'
    hold = f'<rect {inside} rx="7" style="fill:{col("body", body)}"/>'
    # the scanner: a bright core inside a soft halo, sweeping the inside of the container
    beam = g("glow", g("beam",
             f'<rect x="{x + U}" y="{y + U}" width="26" height="{h - 2 * U}" style="fill:{col("lamp", lamp)}" opacity="0.22"/>'
             f'<rect x="{x + U + 10}" y="{y + U}" width="6" height="{h - 2 * U}" style="fill:{col("lamp", lamp)}" opacity="0.9"/>'))
    # what the scanner sees: the stowaway, hiding 60 down
    xray = g("xray",
             f'<g transform="translate(0 60)" fill="none" style="stroke:{col("accent", accent)}" stroke-width="3" stroke-linecap="round" '
             f'stroke-dasharray="5 4"><path d="{ant}"/><path d="{dome}"/></g>'
             f'<g transform="translate(0 60)" style="fill:{col("accent", accent)}"><circle cx="{cx - 9}" cy="{y - 10}" r="3"/>'
             f'<circle cx="{cx + 9}" cy="{y - 10}" r="3"/></g>')
    ribs = "".join(
        g(f"rib{i + 1}", f'<path d="M{rx} {y + 24}v{h - 48}" style="stroke:{col("fg", fg)}" stroke-width="{U}" stroke-linecap="round"/>')
        for i, rx in enumerate([cx - 36, cx, cx + 36]))
    frame = (f'<rect x="{x + U / 2}" y="{y + U / 2}" width="{w - U}" height="{h - U}" rx="10" fill="none" '
             f'style="stroke:{col("fg", fg)}" stroke-width="{U}"/>')
    return bug + hold + beam + xray + ribs + frame


def animated_svg(view: str, inner: str, title: str) -> str:
    css = keyframes() + "@media (prefers-reduced-motion:reduce){[class^=sw-]{animation:none}}"
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{view}" role="img" aria-label="{title}"><title>{title}</title>'
            f"<style>{css}</style>{inner}</svg>\n")


def svg(view: str, inner: str, w: int | None = None, h: int | None = None, title: str = "STOWAWAY") -> str:
    size = f' width="{w}" height="{h}"' if w else ""
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{view}"{size} role="img" aria-label="{title}">'
            f"<title>{title}</title>{inner}</svg>\n")


# -------------------------------------------------------------- wordmark ----
def load_font(path: Path, wght: int | None = None) -> TTFont:
    f = TTFont(path)
    if wght is not None and "fvar" in f:
        f = instantiateVariableFont(f, {"wght": wght})
    return f


def text_path(font: TTFont, text: str, size: float, tracking: float = 0.0) -> tuple[str, float]:
    """Return an SVG path for `text` at `size` px with baseline at y=0, and its width."""
    gs = font.getGlyphSet()
    cmap = font.getBestCmap()
    upm = font["head"].unitsPerEm
    scale = size / upm
    x = 0.0
    parts = []
    for ch in text:
        gname = cmap[ord(ch)]
        pen = SVGPathPen(gs)
        tpen = TransformPen(pen, (scale, 0, 0, -scale, x, 0))
        gs[gname].draw(tpen)
        parts.append(pen.getCommands())
        x += gs[gname].width * scale + tracking * size
    return " ".join(parts), x - tracking * size


def main() -> None:
    out = ROOT
    (out / "logo").mkdir(exist_ok=True)
    (out / "favicon").mkdir(exist_ok=True)
    (out / "social").mkdir(exist_ok=True)
    (out / "gif").mkdir(exist_ok=True)

    bold = load_font(FONTS / "BigShoulders-Variable.woff2", 800)
    cap = bold["OS/2"].sCapHeight / bold["head"].unitsPerEm      # Big Shoulders ExtraBold: 0.80
    word_size = BOX[3] / cap                                      # cap height = container height
    word, word_w = text_path(bold, "STOWAWAY", word_size, tracking=0.02)
    cap_h = BOX[3]

    themes = {
        "dark": dict(fg=C["paper"], body=C["deck"], accent=C["stamp"], eye=C["ink"], text=C["paper"], bg=C["ink"], lamp=C["lamp"]),
        "light": dict(fg=C["ink"], body=C["card"], accent=C["stampInk"], eye=C["card"], text=C["ink"], bg=C["mist"], lamp="#E08A00"),
        "mono-dark": dict(fg=C["paper"], body=C["ink"], accent=C["paper"], eye=C["ink"], text=C["paper"], bg=C["ink"]),
        "mono-light": dict(fg=C["ink"], body=C["paper"], accent=C["ink"], eye=C["paper"], text=C["ink"], bg=C["paper"]),
    }
    files: dict[str, str] = {}
    animated: dict[str, str] = {}
    for name, t in themes.items():
        m = mark(t["fg"], t["body"], t["accent"], t["eye"])
        files[f"logo/mark-{name}.svg"] = svg("0 0 200 200", m)
        # horizontal lockup: the wordmark is as tall as the container and shares its baseline;
        # the gap is the container's stroke times four (4u), and only the stowaway rises above the cap line
        gap = 4 * U
        wx = BOX[0] + BOX[2] + gap
        base = TOP + BOX[3]
        files[f"logo/lockup-{name}.svg"] = svg(
            f"0 0 {wx + word_w + BOX[0]:.0f} 200",
            m + f'<path transform="translate({wx} {base})" d="{word}" fill="{t["text"]}"/>')
        # stacked lockup
        k = BOX[2] / word_w                                      # stacked: the wordmark is as wide as the container
        files[f"logo/stacked-{name}.svg"] = svg(
            "0 0 200 240",
            m + f'<path transform="translate({BOX[0]} {TOP + BOX[3] + 3 * U + cap_h * k:.1f}) scale({k:.4f})" d="{word}" fill="{t["text"]}"/>')
        files[f"logo/wordmark-{name}.svg"] = svg(
            f"0 -{cap_h + 6:.0f} {word_w + 4:.0f} {cap_h + 12:.0f}", f'<path d="{word}" fill="{t["text"]}"/>')
        if "lamp" in t:
            # the animated mark and lockup: CSS keyframes inside the file, so they play in a README or an <img>
            live = mark_anim(t["fg"], t["body"], t["accent"], t["eye"], t["lamp"])
            animated[f"logo/mark-animated-{name}.svg"] = animated_svg("0 0 200 200", live, "STOWAWAY")
            animated[f"logo/lockup-animated-{name}.svg"] = animated_svg(
                f"0 0 {wx + word_w + BOX[0]:.0f} 200",
                live + f'<path transform="translate({wx} {base})" d="{word}" style="fill:var(--sw-m-fg,{t["text"]})"/>', "STOWAWAY")

    # app icon: mark on a rounded tile, and the small-size variant for favicons
    tile = (f'<rect width="200" height="200" rx="44" fill="{C["ink"]}"/>'
            f'<g transform="translate(16 16) scale(0.84)">{mark(C["paper"], C["deck"], C["stamp"], C["ink"])}</g>')
    files["logo/app-icon.svg"] = svg("0 0 200 200", tile)
    small = (f'<rect width="200" height="200" rx="44" fill="{C["ink"]}"/>'
             f'<g transform="translate(6 4) scale(0.94)">{mark(C["paper"], C["deck"], C["stamp"], C["ink"], small=True)}</g>')
    files["favicon/favicon.svg"] = svg("0 0 200 200", small)
    files["logo/construction.svg"] = svg(
        "0 0 200 200", f'<rect width="200" height="200" fill="{C["ink"]}"/>' + construction(C["paper"], C["rule"], C["stamp"]),
        title="STOWAWAY mark: construction grid and clear space")

    for rel, body in {**files, **animated}.items():
        (out / rel).write_text(body)

    def png(src: Path, dst: Path, w: int, h: int | None = None) -> None:
        cmd = ["rsvg-convert", "-w", str(w)] + (["-h", str(h)] if h else []) + ["-o", str(dst), str(src)]
        subprocess.run(cmd, check=True)

    png(out / "logo/construction.svg", out / "logo/construction-1024.png", 1024)
    for name in themes:
        png(out / f"logo/mark-{name}.svg", out / f"logo/mark-{name}-512.png", 512)
        png(out / f"logo/lockup-{name}.svg", out / f"logo/lockup-{name}-1200.png", 1200)
    png(out / "logo/app-icon.svg", out / "logo/app-icon-1024.png", 1024)
    for s in (16, 32, 48, 180, 192, 512):
        png(out / "favicon/favicon.svg", out / f"favicon/favicon-{s}.png", s)
    shutil.copy(out / "favicon/favicon-180.png", out / "favicon/apple-touch-icon.png")
    subprocess.run(["convert", str(out / "favicon/favicon-16.png"), str(out / "favicon/favicon-32.png"),
                    str(out / "favicon/favicon-48.png"), str(out / "favicon/favicon.ico")], check=True)

    # ------------------------------------------------------ social preview ----
    reg = load_font(FONTS / "IBMPlexSans-Variable.woff2", 400)
    serif = load_font(FONTS / "Newsreader-Italic-Variable.woff2", 500)
    sten = load_font(FONTS / "BigShouldersStencil-Variable.woff2", 800)
    P = TOKENS["paint"]

    def crate(x: float, y: float, w: float, h: float, paint: str, big: str, small: str) -> str:
        """A container seen from the side: corrugated wall, rails, corner castings and stencilled markings."""
        n, n_w = text_path(sten, big, h * 0.52, 0.01)
        l, _ = text_path(reg, small, h * 0.13)
        ridges = "".join(f'<rect x="{x + i:.0f}" y="{y + 7}" width="3" height="{h - 14}" fill="#000" opacity="0.16"/>'
                         for i in range(14, int(w) - 8, 14))
        cast = "".join(f'<rect x="{cx_}" y="{cy_}" width="9" height="7" fill="#000" opacity="0.32"/>'
                       for cx_ in (x, x + w - 9) for cy_ in (y, y + h - 7))
        return (f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="3" fill="{paint}"/>{ridges}'
                f'<rect x="{x}" y="{y}" width="{w}" height="7" fill="#000" opacity="0.22"/>'
                f'<rect x="{x}" y="{y + h - 7}" width="{w}" height="7" fill="#000" opacity="0.28"/>{cast}'
                f'<path transform="translate({x + 22} {y + h * 0.60:.1f})" d="{n}" fill="{C["paper"]}"/>'
                f'<path transform="translate({x + 24} {y + h * 0.82:.1f})" d="{l}" fill="{C["paper"]}" opacity="0.92"/>')

    q1, _ = text_path(bold, "Which invasive species", 66, 0.005)
    q2, _ = text_path(bold, "reaches your country next?", 66, 0.005)
    sub, _ = text_path(reg, "A Relate graph of 79,621 first sightings, graded", 27)
    sub2, _ = text_path(reg, "against the ten years that followed.", 27)
    stamp_txt, stamp_w = text_path(bold, "ARRIVED 2004", 36, tracking=0.05)
    quay = 548
    yard = (crate(788, quay - 124, 216, 124, P["cobalt"], "79,621", "first sightings")
            + crate(1010, quay - 124, 216, 124, P["kelp"], "267", "countries and islands")
            + crate(900, quay - 248, 216, 124, P["signal"], "2.7x", "the size rule's hits, 2000"))
    stow = mark(C["paper"], C["deck"], C["stamp"], C["ink"]).split("<rect")[0]     # the stowaway without its container
    social = (
        f'<rect width="1280" height="640" fill="{C["night"]}"/>'
        f'<rect y="320" width="1280" height="320" fill="{C["ink"]}"/>'
        f'<defs><radialGradient id="glow"><stop offset="0" stop-color="{C["lamp"]}" stop-opacity="0.26"/>'
        f'<stop offset="1" stop-color="{C["lamp"]}" stop-opacity="0"/></radialGradient></defs>'
        f'<circle cx="1010" cy="{quay - 150}" r="420" fill="url(#glow)"/>'
        f'<g transform="translate(1056 {quay - 248}) scale(1.25) translate(-100 -{TOP + 2})">{stow}</g>'
        f'{yard}'
        f'<rect y="{quay}" width="1280" height="6" fill="{C["paper"]}" opacity="0.9"/>'
        + "".join(f'<rect x="{x0}" y="{quay + 22 + 18 * k}" width="{wd}" height="3" rx="1.5" fill="{C["lamp"]}" opacity="{0.34 - 0.1 * k:.2f}"/>'
                  for k, (x0, wd) in enumerate([(800, 380), (860, 250), (930, 120)]))
        + f'<g transform="translate(80 86) scale(0.42)">{mark(C["paper"], C["deck"], C["stamp"], C["ink"])}'
        f'<path transform="translate({BOX[0] + BOX[2] + 4 * U} {TOP + BOX[3]})" d="{word}" fill="{C["paper"]}"/></g>'
        f'<path transform="translate(80 310)" d="{q1}" fill="{C["paper"]}"/>'
        f'<path transform="translate(80 382)" d="{q2}" fill="{C["paper"]}"/>'
        f'<path transform="translate(80 446)" d="{sub}" fill="{C["fog"]}"/>'
        f'<path transform="translate(80 484)" d="{sub2}" fill="{C["fog"]}"/>'
        f'<g transform="translate(866 150) rotate(-7)"><rect x="-16" y="-42" width="{stamp_w + 32:.0f}" height="58" rx="4" '
        f'fill="{C["night"]}" stroke="{C["stamp"]}" stroke-width="4"/><path d="{stamp_txt}" fill="{C["stamp"]}"/></g>'
    )
    (out / "social/social-preview.svg").write_text(svg("0 0 1280 640", social, title="STOWAWAY social preview"))
    png(out / "social/social-preview.svg", out / "social/social-preview.png", 1280, 640)

    # ------------------------------------------------------------- GIFs ----
    def ease(t: float) -> float:
        return 1 - (1 - t) ** 3

    with tempfile.TemporaryDirectory() as td:
        tdp = Path(td)
        fps = 25
        # the six-second loop, sampled from the same tracks the animated SVG plays
        for i in range(int(LOOP * fps)):
            body = (f'<rect width="200" height="200" fill="{C["ink"]}"/>'
                    + mark_anim(C["paper"], C["deck"], C["stamp"], C["ink"], C["lamp"], t=i / fps))
            f = tdp / f"f{i:03d}.svg"
            f.write_text(svg("0 0 200 200", body))
            png(f, tdp / f"f{i:03d}.png", 480)
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(fps), "-i", str(tdp / "f%03d.png"),
                        "-vf", "split[a][b];[a]palettegen=max_colors=64[p];[b][p]paletteuse=dither=none",
                        "-loop", "0", str(out / "gif/mark.gif")], check=True)
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(fps), "-i", str(tdp / "f%03d.png"),
                        "-c:v", "libx264", "-pix_fmt", "yuv420p", "-preset", "veryfast", "-crf", "20",
                        str(out / "gif/mark.mp4")], check=True)

        # stamp GIF: ARRIVED stamp thumps onto a species card (used in README and loading screen)
        card_title, _ = text_path(serif, "Harmonia axyridis", 38)
        card_sub, _ = text_path(reg, "Harlequin ladybird. Number 4 on the board made with records up to 2000.", 15)
        fps = 30
        for i in range(60):
            t = i / fps
            s = 0.0 if t < 0.5 else min(1.0, (t - 0.5) / 0.18)
            scale = 2.2 - 1.2 * ease(s) if s < 1 else 1.0
            op = 0 if t < 0.5 else 1
            shake = (math.sin((t - 0.68) * 60) * 3 * max(0, 1 - (t - 0.68) * 8)) if t > 0.68 else 0
            body = (f'<rect width="640" height="320" fill="{C["ink"]}"/>'
                    f'<g transform="translate({shake:.2f} 0)"><rect x="60" y="70" width="520" height="180" rx="4" fill="{C["deck"]}" stroke="{C["rule"]}" stroke-width="2"/>'
                    f'<path transform="translate(96 140)" d="{card_title}" fill="{C["paper"]}"/>'
                    f'<path transform="translate(96 180)" d="{card_sub}" fill="{C["fog"]}"/></g>'
                    f'<g opacity="{op}" transform="translate(448 222) rotate(-9) scale({scale:.3f}) translate(-{(stamp_w + 32) / 2:.1f} 12)">'
                    f'<rect x="-16" y="-42" width="{stamp_w + 32:.0f}" height="58" rx="4" fill="none" stroke="{C["stamp"]}" stroke-width="4"/>'
                    f'<path d="{stamp_txt}" fill="{C["stamp"]}"/></g>')
            f = tdp / f"s{i:03d}.svg"
            f.write_text(svg("0 0 640 320", body))
            png(f, tdp / f"s{i:03d}.png", 640)
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(fps), "-i", str(tdp / "s%03d.png"),
                        "-vf", "split[a][b];[a]palettegen=max_colors=64[p];[b][p]paletteuse=dither=none",
                        "-loop", "0", str(out / "gif/stamp-arrived.gif")], check=True)

    (out / "tokens.json").write_text(json.dumps(TOKENS, indent=2) + "\n")
    css = [":root {"] + [f"  --sw-{k}: {v};" for k, v in C.items()] + [
        f"  --sw-paint-{k}: {v};" for k, v in TOKENS["paint"].items()] + [
        f"  --sw-font-display: '{TOKENS['font']['display']}', 'Arial Narrow', sans-serif;",
        f"  --sw-font-stencil: '{TOKENS['font']['stencil']}', '{TOKENS['font']['display']}', 'Arial Narrow', sans-serif;",
        f"  --sw-font-text: '{TOKENS['font']['text']}', ui-sans-serif, system-ui, sans-serif;",
        f"  --sw-font-serif: '{TOKENS['font']['serif']}', Georgia, serif;",
        f"  --sw-font-mono: '{TOKENS['font']['mono']}', ui-monospace, monospace;",
    ] + [f"  --sw-radius-{k}: {v}px;" for k, v in TOKENS["radius"].items()] + [
        f"  --sw-space-{i}: {v}px;" for i, v in enumerate(TOKENS["space"])] + [
        f"  --sw-motion-{k}: {v};" for k, v in TOKENS["motion"].items()] + ["}"]
    (out / "tokens.css").write_text("\n".join(css) + "\n")
    print("brand built:", len(files), "svgs")


if __name__ == "__main__":
    main()
