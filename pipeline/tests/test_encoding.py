"""Every text file the pipeline reads or writes names its encoding.

Without it Python uses the platform's default, cp1252 on most Windows set-ups: species names with accents then
fail to read or come out garbled in the site's JSON. CI runs `stowaway verify` on Windows.
"""
import ast
from pathlib import Path

SRC = Path(__file__).resolve().parents[1] / "stowaway"


def _mode(call: ast.Call) -> str:
    """The open() mode, when it is a literal."""
    args = call.args[1:2] + [k.value for k in call.keywords if k.arg == "mode"]
    return next((a.value for a in args if isinstance(a, ast.Constant) and isinstance(a.value, str)), "r")


def _missing(tree: ast.AST):
    for node in ast.walk(tree):
        if not isinstance(node, ast.Call) or any(k.arg == "encoding" for k in node.keywords):
            continue
        f = node.func
        if isinstance(f, ast.Name) and f.id == "open" and "b" not in _mode(node):
            yield node.lineno
        elif isinstance(f, ast.Attribute) and f.attr in ("read_text", "write_text"):
            yield node.lineno


def test_every_text_read_and_write_names_utf8():
    found = [f"{p.name}:{line}" for p in sorted(SRC.glob("*.py")) for line in _missing(ast.parse(p.read_text(encoding="utf-8")))]
    assert not found, "add encoding=\"utf-8\" at " + ", ".join(found)


def test_the_check_sees_what_it_should():
    tree = ast.parse('open(p)\nopen(p, "rb")\nopen(p, encoding="utf-8")\nq.read_text()\nq.write_text(s, encoding="utf-8")\n')
    assert list(_missing(tree)) == [1, 4]
