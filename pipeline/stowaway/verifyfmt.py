"""How `stowaway verify` looks: pure functions that turn check results into text, plus the terminal detection.

Nothing here runs a check or reads a file. Colour and Unicode marks are used only when stdout is a terminal that can
show them (and NO_COLOR is not set); piped output, CI logs and old Windows consoles get plain ASCII.
"""
from __future__ import annotations

import os
from dataclasses import dataclass, asdict

NAME_W = 28     # the name column
TIME_W = 7      # "123.4 s"
BOX_W = 74      # inside width of the summary box


@dataclass
class Check:
    group: str
    name: str
    ok: bool
    detail: str                 # the key numbers this check compared
    seconds: float | None = 0.0
    expected: str = ""          # printed under a failure
    found: str = ""
    hint: str = ""


@dataclass
class Style:
    color: bool = False
    unicode: bool = False

    @property
    def ok_mark(self) -> str:
        return "✓   " if self.unicode else "ok  "

    @property
    def fail_mark(self) -> str:
        return "✗   " if self.unicode else "FAIL"

    @property
    def ellipsis(self) -> str:
        return "…" if self.unicode else "..."

    @property
    def spinner(self) -> str:
        return "⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏" if self.unicode else "-\\|/"

    def paint(self, text: str, *codes: str) -> str:
        return f"\x1b[{';'.join(codes)}m{text}\x1b[0m" if self.color and codes else text


GREEN, RED, DIM, BOLD, CYAN = "32", "31", "2", "1", "36"


def _enable_windows_vt() -> bool:
    if os.name != "nt":
        return True
    try:
        import ctypes
        k = ctypes.windll.kernel32
        h = k.GetStdHandle(-11)
        mode = ctypes.c_uint32()
        if not k.GetConsoleMode(h, ctypes.byref(mode)):
            return False
        return bool(k.SetConsoleMode(h, mode.value | 0x0004))   # ENABLE_VIRTUAL_TERMINAL_PROCESSING
    except Exception:
        return False


def detect_style(stream, env=None, enable_vt=_enable_windows_vt) -> Style:
    """Colour and Unicode only on a terminal. NO_COLOR (any non-empty value) and TERM=dumb turn colour off."""
    env = os.environ if env is None else env
    try:
        tty = bool(stream.isatty())
    except Exception:
        tty = False
    if not tty:
        return Style(False, False)
    enc = getattr(stream, "encoding", None) or "ascii"
    try:
        "✓✗…─│╭╮╰╯⠋".encode(enc)
        uni = True
    except (UnicodeEncodeError, LookupError):
        uni = False
    color = not env.get("NO_COLOR") and env.get("TERM") != "dumb" and enable_vt()
    return Style(color, uni)


def fmt_seconds(s: float | None) -> str:
    return "" if s is None else f"{s:.1f} s"


def header(info: dict, st: Style) -> list[str]:
    """`info`: relate (version), store, capsules (list of years), years (test years), places, top, bars (size, neighbour)."""
    rule = (st.paint("─" * 3, DIM) if st.unicode else "---")
    rows = [
        ("Relate", info["relate"]),
        ("Stores", f"{info['store']} and {len(info['capsules'])} sealed capsules ({', '.join(map(str, info['capsules']))})"),
        ("Registered test", f"{' and '.join(map(str, info['years']))}: {info['places']} places each, the top {info['top']} of each watch list"),
        ("Pass bars", f"{info['bars'][0]}x the size rule and {info['bars'][1]}x the neighbour rule, in both years"),
    ]
    out = [f"{st.paint('STOWAWAY verify', BOLD)} {rule} re-running the published result from the committed files",
           st.paint("No download and no rebuild. Nothing is written.", DIM), ""]
    out += [f"  {st.paint(k.ljust(18), DIM)}{v}" for k, v in rows]
    return out


def group_heading(title: str, blurb: str, st: Style) -> str:
    return f"\n{st.paint(title, BOLD)}  {st.paint(blurb, DIM)}"


def check_lines(c: Check, st: Style) -> list[str]:
    """One line for a pass; the same line plus expected, found and a hint for a fail."""
    mark = st.paint(st.ok_mark, GREEN) if c.ok else st.paint(st.fail_mark, RED, BOLD)
    time = st.paint(fmt_seconds(c.seconds).rjust(TIME_W), DIM)
    name = c.name.ljust(NAME_W)
    lines = [f"  {mark}  {name}{time}  {c.detail}"]
    if not c.ok:
        pad = " " * 8
        for label, value in (("expected", c.expected), ("found", c.found), ("hint", c.hint)):
            if value:
                lines.append(f"{pad}{st.paint(label.ljust(9), RED if label != 'hint' else CYAN)}{value}")
    return lines


def progress_line(name: str, note: str, frame: int, st: Style) -> str:
    """The live line shown while a slow check runs (terminals only; it is erased when the result prints)."""
    sp = st.spinner[frame % len(st.spinner)]
    return f"  {st.paint(sp, CYAN)}  {name.ljust(NAME_W)}{st.paint(note, DIM)}"


def erase_line(st: Style) -> str:
    return "\r\x1b[K" if st.color else "\r" + " " * 100 + "\r"


def verdict_text(checks: list[Check], published: str) -> str:
    return f"{published}, reproduced." if all(c.ok for c in checks) else "NOT reproduced. See the failed checks above."


def summary(checks: list[Check], total_seconds: float, published: str, st: Style) -> list[str]:
    n, passed = len(checks), sum(c.ok for c in checks)
    good = passed == n
    tl, tr, bl, br, h, v = ("╭", "╮", "╰", "╯", "─", "│") if st.unicode else ("+", "+", "+", "+", "-", "|")
    rows = [
        (f"{passed} of {n} checks hold." if good else f"{passed} of {n} checks hold. {n - passed} failed.", GREEN if good else RED),
        (f"Total time  {fmt_seconds(total_seconds)}", None),
        (f"Verdict     {verdict_text(checks, published)}", GREEN if good else RED),
        ("Read more   JUDGE.md: each headline number and how to reproduce it", None),
    ]
    out = ["", tl + h * (BOX_W + 2) + tr]
    for text, col in rows:
        # wrap long text inside the box
        words, line, wrapped = text.split(" "), "", []
        for w in words:
            if len(line) + len(w) + 1 > BOX_W and line:
                wrapped.append(line)
                line = " " * 12 + w
            else:
                line = f"{line} {w}" if line else w
        wrapped.append(line)
        for ln in wrapped:
            out.append(f"{v} {st.paint(ln.ljust(BOX_W), *( (col, BOLD) if col else ()))} {v}")
    out.append(bl + h * (BOX_W + 2) + br)
    return out


def to_json(checks: list[Check], total_seconds: float, info: dict, published: str) -> dict:
    """The machine-readable result: one object, stable keys."""
    ok = all(c.ok for c in checks)
    return {
        "ok": ok,
        "passed": sum(c.ok for c in checks),
        "total": len(checks),
        "seconds": round(total_seconds, 2),
        "relate": info["relate"],
        "verdict": published if ok else "NOT REPRODUCED",
        "checks": [{**asdict(c), "seconds": None if c.seconds is None else round(c.seconds, 3)} for c in checks],
    }
