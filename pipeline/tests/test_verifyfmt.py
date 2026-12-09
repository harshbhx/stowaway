"""The look of `stowaway verify`: pure formatting, no Relate and no data files."""
import json

from stowaway import verifyfmt as V
from stowaway.verifyfmt import Check, Style

PLAIN, COLOUR = Style(False, False), Style(True, True)

PASS = Check("The registered test, re-run in Relate", "1990 graph hits", True,
             "8.17 hits per 100 recomputed, 8.17 published, over 30 places", 23.64)
FAIL = Check("The registered test, re-run in Relate", "2000 against the rules", False,
             "1.40x the size rule (needs 1.5x)", None, expected=">= 1.5x the size rule", found="1.40x",
             hint="The graph no longer clears a registered bar.")
INFO = {"relate": "1.5.0 (relate-db)", "store": "data/stowaway.rl", "capsules": [1980, 1990], "years": [1990, 2000],
        "places": 30, "top": 100, "bars": (1.5, 1.25)}


class Tty:
    def __init__(self, tty, encoding="utf-8"):
        self._tty, self.encoding = tty, encoding

    def isatty(self):
        return self._tty


def test_pass_line_plain_is_ascii_with_name_time_and_numbers():
    (line,) = V.check_lines(PASS, PLAIN)
    assert line.isascii() and "\x1b" not in line
    assert line.startswith("  ok  ")
    assert "1990 graph hits" in line and "23.6 s" in line
    assert "8.17 hits per 100 recomputed, 8.17 published, over 30 places" in line


def test_fail_line_prints_expected_found_and_hint():
    lines = V.check_lines(FAIL, PLAIN)
    assert lines[0].lstrip().startswith("FAIL")
    text = "\n".join(lines)
    assert "expected" in text and ">= 1.5x the size rule" in text
    assert "found" in text and "1.40x" in text
    assert "hint" in text and "no longer clears" in text
    assert "s" not in V.fmt_seconds(None)   # a check without its own time shows none


def test_colour_mode_adds_ansi_and_unicode_marks_plain_mode_does_not():
    coloured = V.check_lines(PASS, COLOUR)[0]
    assert "\x1b[" in coloured and "✓" in coloured
    assert "✗" in V.check_lines(FAIL, COLOUR)[0]
    for line in V.check_lines(PASS, PLAIN) + V.check_lines(FAIL, PLAIN) + V.summary([PASS, FAIL], 5.0, "PASS", PLAIN) + V.header(INFO, PLAIN):
        assert line.isascii() and "\x1b" not in line


def test_detect_style_only_colours_a_capable_terminal():
    vt = lambda: True
    assert V.detect_style(Tty(False), {}, vt) == Style(False, False)                          # piped
    assert V.detect_style(Tty(True), {}, vt) == Style(True, True)                             # a terminal
    assert V.detect_style(Tty(True), {"NO_COLOR": "1"}, vt) == Style(False, True)             # NO_COLOR
    assert V.detect_style(Tty(True), {"TERM": "dumb"}, vt).color is False
    assert V.detect_style(Tty(True), {}, lambda: False).color is False                        # console without VT
    assert V.detect_style(Tty(True, "cp437"), {}, vt).unicode is False                        # code page without the marks


def test_summary_box_counts_time_verdict_and_pointer():
    box = "\n".join(V.summary([PASS, PASS], 51.2, "PASS", PLAIN))
    assert "2 of 2 checks hold." in box and "51.2 s" in box and "PASS, reproduced." in box and "JUDGE.md" in box
    assert len({len(l) for l in box.splitlines() if l}) == 1   # a box: every line the same width
    bad = "\n".join(V.summary([PASS, FAIL], 5.0, "PASS", PLAIN))
    assert "1 of 2 checks hold." in bad and "NOT reproduced" in bad


def test_json_shape():
    d = V.to_json([PASS, FAIL], 5.04, INFO, "PASS")
    assert list(d) == ["ok", "passed", "total", "seconds", "relate", "verdict", "checks"]
    assert d["ok"] is False and d["passed"] == 1 and d["total"] == 2 and d["verdict"] == "NOT REPRODUCED"
    assert set(d["checks"][0]) == {"group", "name", "ok", "detail", "seconds", "expected", "found", "hint"}
    assert json.loads(json.dumps(d)) == d
    assert V.to_json([PASS], 1.0, INFO, "PASS")["verdict"] == "PASS"
