"""stowaway verify: check the published result from the committed files alone, in a few seconds.

No download, no rebuild. It checks that

1. the pre-registration, the stores and the sealed forecasts are the files whose SHA-256 were published,
2. each sealed capsule holds nothing after its year,
3. the registered test's Relate numbers come out again: for 1990 and 2000, queries/watchlist.cypher runs on
   the sealed capsule for each of the 30 registered places, and queries/reveal.cypher on the full store
   counts which of the top 100 were first recorded there in the next ten years,
4. the verdict follows from those numbers and the baselines under the rule in docs/PREREG.md.

Exits 0 when every check holds, 1 otherwise. `--json` prints the results as one JSON object instead.
"""
from __future__ import annotations

import hashlib
import json
import sys
import time
from importlib import metadata

import relate

from . import config as C
from .verifyfmt import Check, check_lines, detect_style, erase_line, group_heading, header, progress_line, summary, to_json

FORECAST_SHA = "33a574379721a06901f0b9bc5dfe32481f6d01ff0125e742bfe77a04a259acc5"
TOP_K = 100
TOLERANCE = 0.005  # hits per 100, for rounding in the published scorecard


def _sha(path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def _topk(conn, place: int, T: int, k: int = TOP_K) -> list[int]:
    q = (C.QUERIES / "watchlist.cypher").read_text(encoding="utf-8")
    rows = conn.execute(q, {"place": place, "asOf": T, "limit": k + 60, "group": None, "fine": None}).fetchall()
    return [int(r["id"]) for r in rows if not r["possiblyNative"]][:k]


G_HASH = ("Published hashes", "the files are the ones whose SHA-256 were published")
G_CAPS = ("Sealed capsules", "each holds nothing recorded after its year")
G_TEST = ("The registered test, re-run in Relate", "watchlist.cypher on each capsule, graded on the full store")
G_VERDICT = ("Verdict", "the registered pass rule applied to those numbers")
GROUPS = {g[0]: g[1] for g in (G_HASH, G_CAPS, G_TEST, G_VERDICT)}

_REHASH = "The file differs from the one published. Restore it (git checkout -- <file>) or clone the repository again."
_UPGRADED = ("<file> was opened for writing by a newer Relate (1.6 or later), which converted it to a format the pinned "
             "relate-db 1.5.0 can't read. Restore the committed stores with "
             "`git checkout -- data/`, and add --read-only when you query them with the relate CLI.")


class NewerFormat(Exception):
    """A committed store was converted to a newer on-disk format by a newer Relate."""

    def __init__(self, path, detail: str):
        self.rel = str(path.relative_to(C.ROOT)).replace("\\", "/")
        super().__init__(f"{self.rel}: {detail}")


def _open(path):
    """Open a committed store read-only. A store that a newer Relate opened for writing (Relate 1.6 converts the
    file on open) raises NewerFormat, so verify can say what happened and how to undo it instead of a traceback."""
    try:
        return relate.connect(str(path), read_only=True)
    except Exception as e:
        if "snapshot version" in str(e).lower():
            raise NewerFormat(path, str(e)) from e
        raise


class _Live:
    """Live progress while a slow check runs. Only on a terminal; piped output and --json get nothing."""

    def __init__(self, out, st, enabled: bool):
        self.out, self.st, self.on, self.frame, self.name = out, st, enabled, 0, ""

    def begin(self, name: str, note: str = "") -> None:
        self.name, self.frame = name, 0
        self._draw(note)

    def update(self, note: str) -> None:
        self.frame += 1
        self._draw(note)

    def _draw(self, note: str) -> None:
        if self.on:
            self.out.write("\r" + progress_line(self.name, note, self.frame, self.st))
            self.out.flush()

    def clear(self) -> None:
        if self.on:
            self.out.write(erase_line(self.st))


def _hash_check(group, name, path, want, st, what) -> Check:
    t0 = time.time()
    got = _sha(path)
    ok = got == want
    rel = str(path.relative_to(C.ROOT)).replace("\\", "/")
    hint = _REHASH.replace("<file>", rel)
    if not ok and path.suffix == ".rl":
        try:
            _open(path).close()
        except NewerFormat:
            hint = _UPGRADED.replace("<file>", rel)
        except Exception:
            pass
    return Check(group, name, ok, f"sha256 {got[:16]}{st.ellipsis} {what}", time.time() - t0,
                 expected=want, found=got, hint=hint)


def checks(card: dict, build: dict, st, live: _Live):
    """Yield the checks in order, each as a Check. What is checked, and the thresholds, are the registered ones."""
    live.begin("Pre-registration")
    yield _hash_check(G_HASH[0], "docs/PREREG.md", C.ROOT / "docs" / "PREREG.md", card["prereg"]["sha256"], st,
                      "matches results/scorecard.json")
    for rel, want in build["sha256"].items():
        live.begin(rel)
        yield _hash_check(G_HASH[0], rel, C.ROOT / rel, want, st, "matches data/BUILD.json")
    live.begin("Sealed forecast")
    yield _hash_check(G_HASH[0], "results/forecasts-2023.json", C.RESULTS / "forecasts-2023.json", FORECAST_SHA, st,
                      "the sealed 2023 forecast")

    for T in C.CAPSULES:
        live.begin(f"{T} capsule")
        t0 = time.time()
        conn = _open(C.DATA / "capsules" / f"{T}.rl")
        latest = conn.execute("MATCH ()-[r:RECORDED_IN]->() RETURN max(r.year) AS y").fetchall()[0]["y"]
        conn.close()
        ok = latest is not None and latest <= T
        yield Check(G_CAPS[0], f"{T} capsule", ok, f"latest record {latest}, nothing after {T}", time.time() - t0,
                    expected=f"latest record <= {T}", found=str(latest),
                    hint="The capsule holds records from after its year, so it is not sealed. Rebuild it with `stowaway build`.")

    full = _open(C.DATA / "stowaway.rl")
    reveal = (C.QUERIES / "reveal.cypher").read_text(encoding="utf-8")
    verdict = []
    for T in C.TEST_YEARS:
        t0 = time.time()
        y = card["years"][str(T)]
        n_places = len(y["places"])
        live.begin(f"{T} graph hits", f"place 0 of {n_places}")
        cap = _open(C.DATA / "capsules" / f"{T}.rl")
        hits = []
        for i, p in enumerate(y["places"], 1):
            ids = _topk(cap, int(p["id"]), T)
            got = full.execute(reveal, {"place": int(p["id"]), "asOf": T, "ids": ids}).fetchall() if ids else []
            hits.append(len(got) / len(ids) if ids else 0.0)
            live.update(f"place {i} of {n_places}")
        cap.close()
        p100 = 100 * sum(hits) / len(hits)
        published = y["relate"]["p100"]
        yield Check(G_TEST[0], f"{T} graph hits", abs(p100 - published) <= TOLERANCE,
                    f"{p100:.2f} hits per 100 recomputed, {published:.2f} published, over {len(hits)} places",
                    time.time() - t0, expected=f"{published:.2f} (within {TOLERANCE})", found=f"{p100:.2f}",
                    hint="Relate gave different numbers than the published scorecard: compare queries/watchlist.cypher, queries/reveal.cypher and the capsule with git.")
        size, nb = y["methods"]["size"]["p100"], y["methods"]["neighbour"]["p100"]
        passed = p100 >= C.PASS_VS_SIZE * size and p100 >= C.PASS_VS_NEIGHBOUR * nb
        verdict.append(passed)
        yield Check(G_TEST[0], f"{T} against the rules", passed,
                    f"{p100 / size:.2f}x the size rule (needs {C.PASS_VS_SIZE}x), {p100 / nb:.2f}x the neighbour rule (needs {C.PASS_VS_NEIGHBOUR}x)",
                    None, expected=f">= {C.PASS_VS_SIZE}x the size rule and >= {C.PASS_VS_NEIGHBOUR}x the neighbour rule",
                    found=f"{p100 / size:.2f}x and {p100 / nb:.2f}x", hint="The graph no longer clears a registered bar (docs/PREREG.md, Pass rule).")
    full.close()
    result = "PASS" if all(verdict) else "FAIL"
    yield Check(G_VERDICT[0], "Verdict", result == card["verdict"]["result"], f"{result}, as published in results/scorecard.json", 0.0,
                expected=card["verdict"]["result"], found=result, hint="The verdict no longer follows from the numbers above.")


def run(as_json: bool = False, out=None) -> bool:
    out = out or sys.stdout
    st = detect_style(out)
    live = _Live(out, st, enabled=out.isatty() and not as_json if hasattr(out, "isatty") else False)
    t_all = time.time()
    card = json.loads((C.RESULTS / "scorecard.json").read_text(encoding="utf-8"))
    build = json.loads((C.DATA / "BUILD.json").read_text(encoding="utf-8"))
    try:
        version = metadata.version("relate-db")
    except Exception:
        version = getattr(relate, "__version__", "unknown")
    info = {"relate": f"{version} (relate-db)", "store": "data/stowaway.rl", "capsules": list(C.CAPSULES),
            "years": list(C.TEST_YEARS), "places": len(card["years"][str(C.TEST_YEARS[0])]["places"]), "top": TOP_K,
            "bars": (C.PASS_VS_SIZE, C.PASS_VS_NEIGHBOUR)}
    done: list[Check] = []

    def say(*lines: str) -> None:
        if not as_json:
            out.write("\n".join(lines) + "\n")
            out.flush()

    say(*header(info, st))
    group = None

    def show(c: Check) -> None:
        nonlocal group
        live.clear()
        if c.group != group:
            group = c.group
            say(group_heading(group, GROUPS[group], st))
        say(*check_lines(c, st))
        done.append(c)

    try:
        for c in checks(card, build, st, live):
            show(c)
    except NewerFormat as e:   # the remaining checks need the store: stop with one clear failure, not a traceback
        show(Check(G_CAPS[0], "Stores readable", False, f"{e.rel} is in a newer Relate format", 0.0,
                   expected="the committed format (relate-db 1.5.0)", found=str(e), hint=_UPGRADED.replace("<file>", e.rel)))
    live.clear()
    total = time.time() - t_all
    published = f"{card['verdict']['result']}"
    if as_json:
        out.write(json.dumps(to_json(done, total, info, published), indent=2) + "\n")
    else:
        say(*summary(done, total, published, st))
    return all(c.ok for c in done)


def main(as_json: bool = False) -> None:
    sys.exit(0 if run(as_json) else 1)
