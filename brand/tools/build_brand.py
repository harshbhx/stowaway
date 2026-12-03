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
        "slate": "#4A5D78",      # muted text (light), 5.9:1 on paper
    },
    "font": {
        "display": "Space Grotesk",
        "mono": "IBM Plex Mono",
    },
    "radius": {"sm": 6, "md": 10, "lg": 16, "xl": 24},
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

    bold = load_font(FONTS / "SpaceGrotesk[wght].ttf", 700)
    cap = bold["OS/2"].sCapHeight / bold["head"].unitsPerEm      # Space Grotesk Bold: 0.70
    word_size = BOX[3] / cap                                      # cap height = container height
    word, word_w = text_path(bold, "STOWAWAY", word_size, tracking=0.035)
    cap_h = BOX[3]

    themes = {
        "dark": dict(fg=C["paper"], body=C["deck"], accent=C["stamp"], eye=C["ink"], text=C["paper"], bg=C["ink"]),
        "light": dict(fg=C["ink"], body=C["card"], accent=C["stampInk"], eye=C["paper"], text=C["ink"], bg=C["paper"]),
        "mono-dark": dict(fg=C["paper"], body=C["ink"], accent=C["paper"], eye=C["ink"], text=C["paper"], bg=C["ink"]),
        "mono-light": dict(fg=C["ink"], body=C["paper"], accent=C["ink"], eye=C["paper"], text=C["ink"], bg=C["paper"]),
    }
    files: dict[str, str] = {}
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

    for rel, body in files.items():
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
    reg = load_font(FONTS / "SpaceGrotesk[wght].ttf", 400)
    mono = load_font(FONTS / "IBMPlexMono-Medium.ttf")
    tag, tag_w = text_path(reg, "Which invasive species", 44)
    tag2, _ = text_path(reg, "reaches your country next?", 44)
    sub, _ = text_path(reg, "A Relate graph of 79,621 first sightings, graded against", 28)
    sub2, _ = text_path(reg, "the ten years that followed.", 28)
    kick, _ = text_path(mono, "RELATE BY NEO4J HACKATHON 2026", 20, tracking=0.08)
    stamp_txt, stamp_w = text_path(mono, "ARRIVED 2004", 30, tracking=0.06)
    big_word = word
    routes = "".join(
        f'<path d="M{x0} {y0} Q {(x0 + x1) / 2} {min(y0, y1) - 120} {x1} {y1}" stroke="{C["rule"]}" stroke-width="3" '
        f'fill="none" stroke-dasharray="2 14" stroke-linecap="round"/>'
        for x0, y0, x1, y1 in [(760, 560, 1180, 420), (820, 600, 1210, 560), (700, 520, 1100, 250)])
    social = (
        f'<rect width="1280" height="640" fill="{C["ink"]}"/>{routes}'
        f'<g transform="translate(900 140) scale(1.5)">{mark(C["paper"], C["deck"], C["stamp"], C["ink"])}</g>'
        f'<g transform="translate(905 500) rotate(-8)"><rect x="-14" y="-40" width="{stamp_w + 28:.0f}" height="56" rx="6" '
        f'fill="none" stroke="{C["stamp"]}" stroke-width="4"/><path d="{stamp_txt}" fill="{C["stamp"]}"/></g>'
        f'<path transform="translate(80 120)" d="{kick}" fill="{C["fog"]}"/>'
        f'<path transform="translate(80 250) scale({100 / word_size:.4f})" d="{big_word}" fill="{C["paper"]}"/>'
        f'<path transform="translate(80 340)" d="{tag}" fill="{C["stamp"]}"/>'
        f'<path transform="translate(80 396)" d="{tag2}" fill="{C["stamp"]}"/>'
        f'<path transform="translate(80 466)" d="{sub}" fill="{C["fog"]}"/>'
        f'<path transform="translate(80 504)" d="{sub2}" fill="{C["fog"]}"/>'
        f'<rect x="80" y="560" width="64" height="6" rx="3" fill="{C["stamp"]}"/>'
    )
    (out / "social/social-preview.svg").write_text(svg("0 0 1280 640", social, title="STOWAWAY social preview"))
    png(out / "social/social-preview.svg", out / "social/social-preview.png", 1280, 640)

    # ------------------------------------------------------------- GIFs ----
    def ease(t: float) -> float:
        return 1 - (1 - t) ** 3

    with tempfile.TemporaryDirectory() as td:
        tdp = Path(td)
        fps, frames = 30, []
        # 3.0 s loop: hidden, peek up, look around (blink), duck back
        n = 90
        for i in range(n):
            t = i / fps
            if t < 0.4:
                p = 1.0
            elif t < 0.9:
                p = 1 - ease((t - 0.4) / 0.5)
            elif t < 2.3:
                p = 0.0
            elif t < 2.7:
                p = ease((t - 2.3) / 0.4)
            else:
                p = 1.0
            blink = 1.0 if 1.5 < t < 1.62 else 0.0
            wob = math.sin((t - 0.9) * 6) * 7 if 0.9 < t < 2.3 else 0
            body = (f'<rect width="200" height="200" fill="{C["ink"]}"/>'
                    f'{mark(C["paper"], C["deck"], C["stamp"], C["ink"], peek=p, blink=blink, wobble=wob)}')
            f = tdp / f"f{i:03d}.svg"
            f.write_text(svg("0 0 200 200", body))
            pngf = tdp / f"f{i:03d}.png"
            png(f, pngf, 480)
            frames.append(pngf)
        gif = out / "gif/mark-peek.gif"
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(fps), "-i", str(tdp / "f%03d.png"),
                        "-vf", "split[a][b];[a]palettegen=max_colors=48[p];[b][p]paletteuse=dither=none",
                        "-loop", "0", str(gif)], check=True)
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(fps), "-i", str(tdp / "f%03d.png"),
                        "-c:v", "libx264", "-pix_fmt", "yuv420p", "-preset", "veryfast", "-crf", "20",
                        str(out / "gif/mark-peek.mp4")], check=True)

        # stamp GIF: ARRIVED stamp thumps onto a species card (used in README and loading screen)
        card_title, _ = text_path(reg, "Harmonia axyridis", 30)
        card_sub, _ = text_path(mono, "#4 ON THE 2000 WATCH LIST", 16, tracking=0.06)
        for i in range(60):
            t = i / fps
            s = 0.0 if t < 0.5 else min(1.0, (t - 0.5) / 0.18)
            scale = 2.2 - 1.2 * ease(s) if s < 1 else 1.0
            op = 0 if t < 0.5 else 1
            shake = (math.sin((t - 0.68) * 60) * 3 * max(0, 1 - (t - 0.68) * 8)) if t > 0.68 else 0
            body = (f'<rect width="640" height="320" fill="{C["ink"]}"/>'
                    f'<g transform="translate({shake:.2f} 0)"><rect x="60" y="70" width="520" height="180" rx="16" fill="{C["deck"]}" stroke="{C["rule"]}" stroke-width="2"/>'
                    f'<path transform="translate(96 140)" d="{card_title}" fill="{C["paper"]}"/>'
                    f'<path transform="translate(96 180)" d="{card_sub}" fill="{C["fog"]}"/></g>'
                    f'<g opacity="{op}" transform="translate(448 222) rotate(-9) scale({scale:.3f}) translate(-{(stamp_w + 28) / 2:.1f} 12)">'
                    f'<rect x="-14" y="-40" width="{stamp_w + 28:.0f}" height="56" rx="6" fill="none" stroke="{C["stamp"]}" stroke-width="4"/>'
                    f'<path d="{stamp_txt}" fill="{C["stamp"]}"/></g>')
            f = tdp / f"s{i:03d}.svg"
            f.write_text(svg("0 0 640 320", body))
            png(f, tdp / f"s{i:03d}.png", 640)
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(fps), "-i", str(tdp / "s%03d.png"),
                        "-vf", "split[a][b];[a]palettegen=max_colors=64[p];[b][p]paletteuse=dither=none",
                        "-loop", "0", str(out / "gif/stamp-arrived.gif")], check=True)

    (out / "tokens.json").write_text(json.dumps(TOKENS, indent=2) + "\n")
    css = [":root {"] + [f"  --sw-{k}: {v};" for k, v in C.items()] + [
        f"  --sw-font-display: '{TOKENS['font']['display']}', ui-sans-serif, system-ui, sans-serif;",
        f"  --sw-font-mono: '{TOKENS['font']['mono']}', ui-monospace, monospace;",
    ] + [f"  --sw-radius-{k}: {v}px;" for k, v in TOKENS["radius"].items()] + [
        f"  --sw-space-{i}: {v}px;" for i, v in enumerate(TOKENS["space"])] + [
        f"  --sw-motion-{k}: {v};" for k, v in TOKENS["motion"].items()] + ["}"]
    (out / "tokens.css").write_text("\n".join(css) + "\n")
    print("brand built:", len(files), "svgs")


if __name__ == "__main__":
    main()
