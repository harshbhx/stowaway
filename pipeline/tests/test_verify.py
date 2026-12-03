"""`stowaway verify` reproduces the published result from the committed files."""
from stowaway import verify


def test_verify_reproduces_the_registered_result(capsys):
    assert verify.run()
    out = capsys.readouterr().out
    assert "16 of 16 checks hold" in out
    assert "8.17 recomputed, 8.17 published" in out
