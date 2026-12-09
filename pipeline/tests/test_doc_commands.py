"""The commands the docs tell a judge to run are marked so CI can run them, and no command is left unmarked.

scripts/run-doc-commands.mjs finds every shell block in README.md and JUDGE.md. Each carries a marker comment
(`<!-- runnable -->`, or `<!-- runnable skip-ci="reason" -->`); CI's "Documented commands" job runs the marked
ones. This test runs only the quick half, `--check`, which fails on a shell block with no marker, a skip with no
reason, or a bad marker. It needs Node, which CI's runners and the site's own build already have.
"""
import shutil
import subprocess
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
SCRIPT = ROOT / "scripts" / "run-doc-commands.mjs"

pytestmark = pytest.mark.skipif(shutil.which("node") is None, reason="needs Node")


def _node(*args):
    return subprocess.run(["node", str(SCRIPT), *args], cwd=ROOT, capture_output=True, text=True)


def test_every_command_block_is_marked_and_every_skip_has_a_reason():
    r = _node("--check")
    assert r.returncode == 0, r.stderr + r.stdout


def test_the_quick_start_is_among_the_commands_that_run():
    out = _node("--list").stdout
    runs = [l for l in out.splitlines() if l.startswith("run")]
    assert any("README.md" in l and "python3 -m venv" in l for l in runs)
    assert any("JUDGE.md" in l and "python3 -m venv" in l for l in runs), out
    assert any("curl -sSfL https://relatedb.ai" in l for l in runs), out
