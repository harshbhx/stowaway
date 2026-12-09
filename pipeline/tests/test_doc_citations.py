"""The files the docs cite are where the docs say they are.

Every repository path the documentation names (a backticked path such as `apps/web/worker/feeds.ts` or
`queries/watchlist.cypher`, a Markdown link to a file in the repository, or a GitHub blob/tree link to this
repository) must exist. A `path:LINE`, `path:LINE-LINE` or `path#LLINE` reference must point at a line the file
has, and if a symbol is quoted next to it (`path:LINE` (`symbol`)) the symbol must appear within a few lines of
it. So moving or renaming a file the docs point at fails CI, and so does a stale line number.

Checked: README.md, JUDGE.md, CONTRIBUTING.md, AGENTS.md, docs/*.md and apps/docs/content/docs/*.mdx.
Left out on purpose: CHANGELOG.md (it names files as they were when each entry was written), fenced code blocks
(commands and their output), and paths that are build output or downloads and so are not committed (anything
`git check-ignore` reports, and the entries in GENERATED).
"""
import os
import re
import subprocess
from functools import lru_cache
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]

DOCS = (
    [ROOT / n for n in ("README.md", "JUDGE.md", "CONTRIBUTING.md", "AGENTS.md")]
    + sorted((ROOT / "docs").glob("*.md"))
    + sorted((ROOT / "apps" / "docs" / "content" / "docs").glob("*.mdx"))
)

# Named in the docs, made when you run something, never committed (and not in .gitignore under that exact name).
# results/ledger.rl is made by the blinded agent run, which has not happened yet.
GENERATED = ("data/raw", "results/ledger.rl", "apps/web/dist", "apps/web/dist-mcp", "apps/web/test-results", ".venv", "node_modules")

REPO_URL = re.compile(r"^https://github\.com/harshbhx/stowaway/(?:blob|tree)/[^/]+/(.+)$")
EXT = r"(?:py|ts|tsx|mts|mjs|js|json|jsonc|cypher|md|mdx|yml|yaml|toml|rl|csv|txt|svg|png|html|css|cff|sh)"
# a path: a first segment, more segments, optionally a trailing slash or a file name with an extension
PATH = rf"[A-Za-z0-9_.@\-]+(?:/[A-Za-z0-9_.@\-\[\]*{{}}]+)+/?"
LINE = r"(?::L?(?P<a>\d+)(?:-L?(?P<b>\d+))?|#L(?P<c>\d+)(?:-L(?P<d>\d+))?)"
INLINE = re.compile(rf"`(?P<path>{PATH})(?:{LINE})?`(?P<after>\s*\(`(?P<sym>[A-Za-z_][\w.$]*)(?:\(\))?`\))?")
LINK = re.compile(rf"\]\((?P<target>[^)\s]+?)(?:{LINE})?(?:#(?P<anchor>[\w-]+))?\)")


def _top_level():
    out = subprocess.run(["git", "ls-files"], cwd=ROOT, capture_output=True, text=True, check=True).stdout
    return {p.split("/")[0] for p in out.splitlines()}


TOP = _top_level()


@lru_cache(maxsize=None)
def _ignored(rel: str) -> bool:
    if any(rel == g or rel.startswith(g + "/") for g in GENERATED):
        return True
    return subprocess.run(["git", "check-ignore", "-q", rel], cwd=ROOT).returncode == 0


def strip_fences(text: str) -> list[tuple[int, str]]:
    """(line number, line) for every line outside a fenced code block."""
    keep, fence = [], False
    for n, line in enumerate(text.splitlines(), 1):
        if re.match(r"^\s*(```|~~~)", line):
            fence = not fence
            continue
        if not fence:
            keep.append((n, line))
    return keep


def citations(text: str, doc: Path):
    """Yield (doc line, repo-relative path, first line, last line, symbol) for each citation in the text."""
    for n, line in strip_fences(text):
        for m in INLINE.finditer(line):
            path = m["path"]
            if path.split("/")[0] not in TOP:
                continue  # `relate/relate`, `~/.stowaway/...`, a path relative to somewhere else: can't be judged
            a = m["a"] or m["c"]
            b = m["b"] or m["d"] or a
            yield n, path, int(a) if a else None, int(b) if b else None, m["sym"]
        for m in LINK.finditer(line):
            target = m["target"]
            g = REPO_URL.match(target)
            if g:
                rel = g[1]
            elif re.match(r"^(https?:|mailto:|/|#)", target) or doc.suffix == ".mdx":
                continue  # a web page, the site's own routes, an in-page anchor; MDX links are site routes
            else:
                rel = Path(os.path.normpath(doc.parent / target)).relative_to(ROOT).as_posix()
            rel = rel.split("#")[0].removeprefix("./")
            a = m["a"] or m["c"]
            b = m["b"] or m["d"] or a
            yield n, rel, int(a) if a else None, int(b) if b else None, None


def _exists(rel: str) -> bool:
    if any(ch in rel for ch in "*{"):
        return any(ROOT.glob(rel.replace("{", "[").replace("}", "]").replace(",", "")))  # a pattern such as results/*.json
    return (ROOT / rel).exists()


def check(text: str, doc: Path) -> list[str]:
    """The broken citations in one document, as readable lines."""
    where = doc.relative_to(ROOT).as_posix() if doc.is_absolute() and ROOT in doc.parents else doc.name
    bad = []
    for n, rel, first, last, sym in citations(text, doc):
        if _ignored(rel):
            continue
        if not _exists(rel):
            bad.append(f"{where}:{n}: `{rel}` does not exist")
            continue
        if first is None:
            continue
        target = ROOT / rel
        if not target.is_file():
            bad.append(f"{where}:{n}: `{rel}` is not a file, so line {first} means nothing")
            continue
        lines = target.read_text(encoding="utf-8", errors="replace").splitlines()
        if last < first or last > len(lines):
            bad.append(f"{where}:{n}: `{rel}` cites line {first}-{last} but has {len(lines)} lines")
        elif sym:
            window = "\n".join(lines[max(first - 6, 0):min(last + 5, len(lines))])
            if sym.split(".")[-1] not in window:
                bad.append(f"{where}:{n}: `{sym}` is not within 5 lines of {rel}:{first}")
    return bad


@pytest.mark.parametrize("doc", DOCS, ids=lambda p: p.relative_to(ROOT).as_posix())
def test_every_cited_path_exists(doc):
    assert not (broken := check(doc.read_text(encoding="utf-8"), doc)), "\n".join(broken)


def test_the_checker_finds_what_it_should():
    """Guards the guard: a moved file, a line past the end and a missing symbol are all caught; good ones pass."""
    doc = ROOT / "README.md"
    sample = (
        "Good: `pipeline/stowaway/verify.py` and [the query](queries/watchlist.cypher) and `results/*.json`.\n"
        "Moved: `pipeline/stowaway/gone_away.py`, and [a link](docs/nowhere.md).\n"
        "Past the end: `queries/watchlist.cypher:99999`.\n"
        "Symbol: `pipeline/stowaway/verify.py:1` (`no_such_symbol_xyz`).\n"
        "Fenced, ignored:\n```\n`pipeline/stowaway/fenced_gone.py`\n```\n"
        "Not ours: `relate/relate` and `https://example.com/a/b.py`.\n"
        "GitHub: [x](https://github.com/harshbhx/stowaway/blob/main/pipeline/stowaway/gone_too.py)\n"
    )
    bad = "\n".join(check(sample, doc))
    for expected in ("gone_away.py", "docs/nowhere.md", "queries/watchlist.cypher` cites line 99999",
                     "no_such_symbol_xyz", "gone_too.py"):
        assert expected in bad, bad
    for unexpected in ("fenced_gone", "relate/relate", "example.com", "verify.py` does not", "watchlist.cypher` does not"):
        assert unexpected not in bad, bad
    assert check("[ok](https://github.com/harshbhx/stowaway/blob/main/queries/watchlist.cypher#L1)", doc) == []


def test_the_documents_that_are_checked_exist():
    assert len(DOCS) >= 25 and all(d.exists() for d in DOCS)
