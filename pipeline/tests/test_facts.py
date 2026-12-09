"""Every headline number is read from the files that hold it, and README.md and JUDGE.md state each one exactly.

results/facts.json is written by `python -m stowaway.facts` from results/, data/, the store and the test suite,
never by hand. A doc that states one of its numbers differently (79,612 first records, 8.18 hits per 100, an old
hash) fails here, and so does a facts.json or a JUDGE.md table that has fallen behind its sources.
"""
import pytest

from stowaway import facts as F

# The numbers README.md must state (and state right): the headline, the registered test and the main stress test.
README_STATES = [
    "records", "species", "places", "places_scored", "verdict", "bar_size", "bar_neighbour", "verify_checks",
    "graph_p100_1990", "graph_p100_2000", "size_p100_1990", "size_p100_2000", "neighbour_p100_1990",
    "neighbour_p100_2000", "chance_1990", "chance_2000", "vs_size_1990", "vs_size_2000", "vs_neighbour_1990",
    "vs_neighbour_2000", "settings_passed", "settings_total", "shuffled_1990", "shuffled_2000",
]


@pytest.fixture(scope="module")
def facts():
    # read here, not at import: counting the tests collects this file
    return F.read()


def _wrong(path, facts):
    said = F.scan(path.read_text(encoding="utf-8"), facts, path.name, F.published_hashes())
    return said, [str(s) for s in said if not s.ok]


def test_facts_file_is_current(facts):
    assert F.OUT.read_text(encoding="utf-8") == F.document(facts), "results/facts.json is stale: python -m stowaway.facts"


def test_judge_table_is_generated_from_the_facts(facts):
    text = F.JUDGE.read_text(encoding="utf-8")
    assert F._between(text, F.TABLE_START, F.TABLE_END) == F.table(facts), "JUDGE.md's table is stale: python -m stowaway.facts"
    n = facts['verify_checks']['value']
    assert f"| {n} of {n} checks hold. |" in F.expected_verify(text)   # the summary box


def test_readme_states_every_number_exactly(facts):
    said, wrong = _wrong(F.README, facts)
    assert not wrong, "\n".join(wrong)
    missing = set(README_STATES) - {s.key for s in said}
    assert not missing, f"README.md no longer states {sorted(missing)} where this test can find it"
    text = F.README.read_text(encoding="utf-8")
    assert facts["prereg_sha256"]["value"] in text and facts["forecast_sha256"]["value"] in text


def test_judge_states_every_number_exactly(facts):
    said, wrong = _wrong(F.JUDGE, facts)
    assert not wrong, "\n".join(wrong)
    text = F.JUDGE.read_text(encoding="utf-8")
    assert facts["prereg_sha256"]["value"] in text and facts["forecast_sha256"]["value"] in text


def test_a_stale_number_is_caught(facts):
    stale = "\n".join([
        "A Relate graph of 79,612 first records.",                  # transposed digits
        "| 1990 | **test** | 2,413 | **8.18** | 3.47 | 3.93 | 0.44 |",  # one hit per 100 out
        "No: 74 of 75 other settings pass.",
        "routes pointed from random places score 3.96 and 2.76",
        "SHA-256 `51413d7602249e6d3aa418c7303dd6fcfb7b3fa35a52a8e370cd4d238509311d`",
        "16 of 17 checks hold. Result: PASS, reproduced.",
    ])
    flagged = [s for s in F.scan(stale, facts, "stale", F.published_hashes()) if not s.ok]
    assert [s.line for s in flagged] == [1, 2, 3, 4, 5, 6]
    # rounding is not staleness: fewer decimals pass, as long as they round from the files' value
    fine = "\n".join([
        "79,621 first records",
        "| 1990 | test | 2,413 | 8.2 | 3.5 | 3.9 | 0.4 |",
        "At best about 8 of every 100 top picks",
        "75 of 75 other settings; 16 of 16 checks hold",
    ])
    said = F.scan(fine, facts, "fine")
    assert len(said) == 9 and all(s.ok for s in said), [str(s) for s in said]


def test_every_docs_page_states_numbers_right(facts):
    # the docs site, the design notes and the contributor guides state the same numbers as README.md and JUDGE.md
    pages = sorted((F.C.ROOT / "apps" / "docs" / "content" / "docs").glob("*.mdx")) + sorted((F.C.ROOT / "docs").glob("*.md"))
    pages += [p for p in (F.C.ROOT / "AGENTS.md", F.C.ROOT / "CONTRIBUTING.md") if p.exists()]
    assert len(pages) > 20, "the docs pages moved: update this test"
    wrong = [w for p in pages for w in _wrong(p, facts)[1]]
    assert not wrong, "\n".join(wrong)


def test_a_facts_ignore_marker_covers_only_the_block_after_it(facts):
    text = "{/* facts-ignore: another study's figures */}\n\nThey used 45,984 first records.\n\nWe use 12,345 first records."
    said = F.scan(text, facts, "x.mdx")
    assert [s.text for s in said if s.key == "records"] == ["12,345"]
    assert [s.text for s in F.scan("| Pipeline tests | 3 | x |", facts, "x.mdx") if s.key == "pipeline_tests"] == ["3"]
