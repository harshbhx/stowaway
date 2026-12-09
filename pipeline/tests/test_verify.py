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
