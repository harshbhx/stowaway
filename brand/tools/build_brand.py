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
    # Version 4, "Night watch". The discipline is Linear's (getdesign.md/linear.app/design-md): a near-black
    # canvas, a four-step surface ladder, hairline borders instead of shadows, one chromatic accent used
    # sparingly, and green only for an outcome. DESIGN.md has the rules and the measured contrast.
    "color": {
        "canvas": "#010102",       # page (dark)
        "surface1": "#0F1011",     # cards, panels, the product frame
        "surface2": "#141516",     # hovered and featured cards
        "surface3": "#18191A",     # inputs, sub-nav, code wells
        "hairline": "#23252A",     # every 1px border
        "hairlineStrong": "#34343A",
        "ink": "#F7F8F8",          # headlines and body (dark)
        "inkMuted": "#D0D6E0",     # secondary text
        "inkSubtle": "#8A8F98",    # tertiary text, captions (6.1:1 on canvas)
        "inkTertiary": "#62666D",  # disabled only
        "accent": "#5E6AD2",       # the one accent: primary action, focus, the selected row, the forecast
        "accentHover": "#828FFF",  # hover, and accent text on dark
        "arrived": "#4CC38A",      # it happened: arrived, passed (dark)
        "arrivedInk": "#1C7A4A",   # the same on light surfaces
        "caution": "#F2C94C",      # read this before you trust the number (dark)
        "cautionInk": "#8A6100",
        "danger": "#EB5757",
        "paper": "#FFFFFF",        # page (light)
        "paper1": "#F7F8F8",       # cards (light)
        "paper2": "#F0F1F3",
        "paperLine": "#E3E5E8",
        "paperInk": "#0F1011",
        "paperMuted": "#3C4149",
        "paperSubtle": "#5E636B",
    },
    # Label colours, Linear's own set. Categories only (species groups, the methods in a chart); never status.
    "paint": {
        "orange": "#F2994A",
        "teal": "#26B5CE",
        "purple": "#BB87FC",
        "blue": "#4EA7FC",
        "yellow": "#F2C94C",
        "grey": "#95A2B3",
    },
    "font": {
        "display": "Inter",        # with its optical size axis: the Display cut at headline sizes
        "text": "Inter",
        "mono": "Geist Mono",      # Cypher, code and IDs only
    },
    "radius": {"xs": 4, "sm": 6, "md": 8, "lg": 12, "xl": 16},
    "space": [0, 4, 8, 12, 16, 24, 32, 48, 64, 96, 128],
    "motion": {"fast": "120ms", "base": "200ms", "slow": "400ms", "ease": "cubic-bezier(0.25, 0.1, 0.25, 1)"},
}
# The drawing code below names colours by what they are in the picture; these map them onto the tokens.
_ROLE = {"ink": "canvas", "night": "canvas", "deck": "surface1", "rule": "hairline", "paper": "ink", "fog": "inkSubtle",
         "stamp": "accent", "stampInk": "accent", "lamp": "accentHover", "card": "paper", "mist": "paper1"}
C = {**TOKENS["color"], **{k: TOKENS["color"][v] for k, v in _ROLE.items()}}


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
def load_font(path: Path, wght: int | None = None, opsz: float | None = None) -> TTFont:
    f = TTFont(path)
    if "fvar" in f:
        axes = {a.axisTag for a in f["fvar"].axes}
        pin = {k: v for k, v in (("wght", wght), ("opsz", opsz)) if v is not None and k in axes}
        if pin:
            f = instantiateVariableFont(f, pin)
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

    bold = load_font(FONTS / "Inter-Latin-Variable.woff2", 640, 32)
    cap = bold["OS/2"].sCapHeight / bold["head"].unitsPerEm      # Inter Display: 0.727
    word_size = BOX[3] / cap                                      # cap height = container height
    word, word_w = text_path(bold, "STOWAWAY", word_size, tracking=0.02)
    cap_h = BOX[3]

    themes = {
        "dark": dict(fg=C["paper"], body=C["deck"], accent=C["stamp"], eye=C["ink"], text=C["paper"], bg=C["ink"], lamp=C["lamp"]),
        "light": dict(fg=C["paperInk"], body=C["paper"], accent=C["accent"], eye=C["paper"], text=C["paperInk"], bg=C["paper"], lamp=C["accent"]),
        "mono-dark": dict(fg=C["paper"], body=C["ink"], accent=C["paper"], eye=C["ink"], text=C["paper"], bg=C["ink"]),
        "mono-light": dict(fg=C["paperInk"], body=C["paper"], accent=C["paperInk"], eye=C["paper"], text=C["paperInk"], bg=C["paper"]),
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
    # The site's first screen in one picture: the question, and the dotted globe with routes into Spain.
    T = TOKENS["color"]   # token names here, not the picture roles above
    reg = load_font(FONTS / "Inter-Latin-Variable.woff2", 400, 14)
    med = load_font(FONTS / "Inter-Latin-Variable.woff2", 500, 14)
    serif = load_font(FONTS / "Inter-Latin-Italic-Variable.woff2", 500, 20)
    head = load_font(FONTS / "Inter-Latin-Variable.woff2", 600, 32)
    land = json.loads((ROOT.parent / "apps/web/public/graph/land.json").read_text())
    places = {p["name"]: p for p in json.loads((ROOT.parent / "apps/web/public/graph/places.json").read_text())}
    lon0, lat0, R, gx, gy = -2.0, 26.0, 262.0, 1000.0, 330.0

    def ortho(lon: float, lat: float, r: float = R) -> tuple[float, float, float]:
        l, ph, l0, p0 = map(math.radians, (lon, lat, lon0, lat0))
        c = math.sin(p0) * math.sin(ph) + math.cos(p0) * math.cos(ph) * math.cos(l - l0)
        return (gx + r * math.cos(ph) * math.sin(l - l0),
                gy - r * (math.cos(p0) * math.sin(ph) - math.sin(p0) * math.cos(ph) * math.cos(l - l0)), c)

    def vec(lon: float, lat: float) -> tuple[float, float, float]:
        l, ph = math.radians(lon), math.radians(lat)
        return (math.cos(ph) * math.cos(l), math.cos(ph) * math.sin(l), math.sin(ph))

    def arc(a: dict, b: dict) -> str:
        va, vb = vec(a["lon"], a["lat"]), vec(b["lon"], b["lat"])
        w = math.acos(max(-1.0, min(1.0, sum(i * j for i, j in zip(va, vb)))))
        pts = []
        for i in range(49):
            t = i / 48
            s1, s2 = math.sin((1 - t) * w) / math.sin(w), math.sin(t * w) / math.sin(w)
            x, y, z = (s1 * va[k] + s2 * vb[k] for k in range(3))
            px, py, _ = ortho(math.degrees(math.atan2(y, x)), math.degrees(math.asin(z)), R * (1 + 0.16 * math.sin(math.pi * t) * min(w, 1.6) / 1.6))
            pts.append(f"{px:.1f} {py:.1f}")
        return "M" + "L".join(pts)

    dots = []
    for i in range(0, len(land), 2):
        x, y, c = ortho(land[i] / 10, land[i + 1] / 10)
        if c > 0.04:
            dots.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="1.9" fill="{T["inkSubtle"]}" opacity="{0.18 + 0.62 * c:.2f}"/>')
    target = places["Spain"]
    tx, ty, _ = ortho(target["lon"], target["lat"])
    arcs = ""
    for k, name in enumerate(["Italy", "France", "Netherlands", "Morocco", "Turkey", "Brazil"]):
        if name not in places:
            continue
        src = places[name]
        sx, sy, sc = ortho(src["lon"], src["lat"])
        arcs += (f'<path d="{arc(src, target)}" fill="none" stroke="{T["accentHover"]}" stroke-width="2" stroke-linecap="round" opacity="{0.9 - 0.08 * k:.2f}"/>'
                 + (f'<circle cx="{sx:.1f}" cy="{sy:.1f}" r="4" fill="{T["ink"]}"/>' if sc > 0 else ""))
    q1, _ = text_path(head, "Which invasive species", 54, -0.03)
    q2, _ = text_path(head, "reaches your country next?", 54, -0.03)
    sub, _ = text_path(reg, "A Relate graph of 79,621 first sightings, graded", 25)
    sub2, _ = text_path(reg, "against the ten years that followed.", 25)
    foot, _ = text_path(med, "stowaway.byharsh.cv", 20)
    social = (
        f'<rect width="1280" height="640" fill="{T["canvas"]}"/>'
        f'<defs><radialGradient id="halo"><stop offset="0.72" stop-color="{T["accent"]}" stop-opacity="0.16"/>'
        f'<stop offset="1" stop-color="{T["accent"]}" stop-opacity="0"/></radialGradient></defs>'
        f'<circle cx="{gx}" cy="{gy}" r="{R * 1.32}" fill="url(#halo)"/>'
        f'<circle cx="{gx}" cy="{gy}" r="{R}" fill="{T["surface1"]}" stroke="{T["hairline"]}" stroke-width="2"/>'
        + "".join(dots) + arcs
        + f'<circle cx="{tx:.1f}" cy="{ty:.1f}" r="16" fill="{T["accent"]}" opacity="0.3"/>'
        f'<circle cx="{tx:.1f}" cy="{ty:.1f}" r="7" fill="{T["ink"]}"/>'
        f'<g transform="translate(80 70) scale(0.3)">{mark(T["ink"], T["surface1"], T["accent"], T["canvas"])}'
        f'<path transform="translate({BOX[0] + BOX[2] + 4 * U} {TOP + BOX[3]})" d="{word}" fill="{T["ink"]}"/></g>'
        f'<path transform="translate(80 300)" d="{q1}" fill="{T["ink"]}"/>'
        f'<path transform="translate(80 368)" d="{q2}" fill="{T["ink"]}"/>'
        f'<path transform="translate(80 446)" d="{sub}" fill="{T["inkSubtle"]}"/>'
        f'<path transform="translate(80 482)" d="{sub2}" fill="{T["inkSubtle"]}"/>'
        f'<path transform="translate(80 572)" d="{foot}" fill="{T["inkMuted"]}"/>'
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

        # outcome GIF: a row of the watch list opens and its outcome appears (README and the loading screen)
        card_title, _ = text_path(serif, "Harmonia axyridis", 34)
        card_sub, _ = text_path(reg, "Harlequin ladybird. Number 4 on the list made with records up to 2000.", 15)
        pill_txt, pill_w = text_path(med, "Arrived 2004", 17)
        fps = 30
        for i in range(60):
            t = i / fps
            s_ = 0.0 if t < 0.5 else min(1.0, (t - 0.5) / 0.3)
            e_ = ease(s_)
            body = (f'<rect width="640" height="320" fill="{T["canvas"]}"/>'
                    f'<rect x="60" y="80" width="520" height="160" rx="12" fill="{T["surface1"]}" stroke="{T["hairline"]}" stroke-width="1.5"/>'
                    f'<path transform="translate(92 148)" d="{card_title}" fill="{T["ink"]}"/>'
                    f'<path transform="translate(92 182)" d="{card_sub}" fill="{T["inkSubtle"]}"/>'
                    f'<g opacity="{e_:.3f}" transform="translate({436 + 8 * (1 - e_):.2f} 112)">'
                    f'<rect width="{pill_w + 44:.0f}" height="32" rx="16" fill="{T["arrived"]}" fill-opacity="0.14" stroke="{T["arrived"]}" stroke-opacity="0.5"/>'
                    f'<circle cx="18" cy="16" r="4" fill="{T["arrived"]}"/>'
                    f'<path transform="translate(30 22)" d="{pill_txt}" fill="{T["arrived"]}"/></g>')
            f = tdp / f"s{i:03d}.svg"
            f.write_text(svg("0 0 640 320", body))
            png(f, tdp / f"s{i:03d}.png", 640)
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(fps), "-i", str(tdp / "s%03d.png"),
                        "-vf", "split[a][b];[a]palettegen=max_colors=64[p];[b][p]paletteuse=dither=none",
                        "-loop", "0", str(out / "gif/stamp-arrived.gif")], check=True)

    (out / "tokens.json").write_text(json.dumps(TOKENS, indent=2) + "\n")
    css = [":root {"] + [f"  --sw-{k}: {v};" for k, v in TOKENS["color"].items()] + [
        f"  --sw-paint-{k}: {v};" for k, v in TOKENS["paint"].items()] + [
        f"  --sw-font-display: '{TOKENS['font']['display']}', ui-sans-serif, system-ui, sans-serif;",
        f"  --sw-font-text: '{TOKENS['font']['text']}', ui-sans-serif, system-ui, sans-serif;",
        f"  --sw-font-mono: '{TOKENS['font']['mono']}', ui-monospace, monospace;",
    ] + [f"  --sw-radius-{k}: {v}px;" for k, v in TOKENS["radius"].items()] + [
        f"  --sw-space-{i}: {v}px;" for i, v in enumerate(TOKENS["space"])] + [
        f"  --sw-motion-{k}: {v};" for k, v in TOKENS["motion"].items()] + ["}"]
    (out / "tokens.css").write_text("\n".join(css) + "\n")
    print("brand built:", len(files), "svgs")


if __name__ == "__main__":
    main()
