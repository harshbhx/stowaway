"""`stowaway verify` reproduces the published result from the committed files."""
import json

from stowaway import verify
from stowaway.verifyfmt import Check


class Pipe:
    """Stands in for a piped stdout."""
    encoding = "utf-8"

    def __init__(self):
        self.text = ""

    def write(self, s):
        self.text += s

    def flush(self):
        pass

    def isatty(self):
        return False


def test_verify_reproduces_the_registered_result(capsys):
    assert verify.run()
    out = capsys.readouterr().out
    assert "16 of 16 checks hold." in out
    assert "8.17 hits per 100 recomputed, 8.17 published" in out
    assert "\x1b" not in out and out.isascii()


def test_verify_json_is_one_object_and_exit_status_follows(monkeypatch):
    def fake(card, build, st, live):   # no Relate here: the shape and the exit status are what is tested
        yield Check("Verdict", "ok one", True, "fine", 0.1)
        yield Check("Verdict", "bad one", False, "broken", 0.1, expected="a", found="b", hint="h")
    monkeypatch.setattr(verify, "checks", fake)
    pipe = Pipe()
    assert verify.run(as_json=True, out=pipe) is False
    d = json.loads(pipe.text)
    assert d["ok"] is False and (d["passed"], d["total"]) == (1, 2) and d["checks"][1]["expected"] == "a"


def test_verify_explains_a_store_a_newer_relate_converted(monkeypatch):
    """Relate 1.6 converts a store it opens for writing; relate-db 1.5.0 then can't read it. A judge who queried
    the store without --read-only gets the cause and the undo, not a traceback. (The error is Relate 1.6's own.)"""
    def newer(path, read_only=False):
        raise verify.relate.DatabaseError("unsupported snapshot version 9")
    monkeypatch.setattr(verify.relate, "connect", newer)
    pipe = Pipe()
    assert verify.run(as_json=True, out=pipe) is False
    d = json.loads(pipe.text)
    last = d["checks"][-1]
    assert last["name"] == "Stores readable" and last["ok"] is False
    assert "git checkout -- data/" in last["hint"] and "--read-only" in last["hint"]
    assert all(c["ok"] for c in d["checks"][:-1])   # the hashes still hold: this copy of the files is unchanged


def test_a_converted_store_gets_the_specific_hint(monkeypatch, tmp_path):
    """When a store's hash differs because a newer Relate converted it, the hash check says so."""
    store = verify.C.DATA / "stowaway.rl"
    monkeypatch.setattr(verify, "_sha", lambda path: "0" * 64 if path == store else verify.hashlib.sha256(path.read_bytes()).hexdigest())
    monkeypatch.setattr(verify.relate, "connect", lambda path, read_only=False: (_ for _ in ()).throw(verify.relate.DatabaseError("unsupported snapshot version 9")))
    c = verify._hash_check("Published hashes", "data/stowaway.rl", store, "f" * 64, verify.detect_style(Pipe()), "matches")
    assert c.ok is False and "newer Relate" in c.hint and "git checkout -- data/" in c.hint
