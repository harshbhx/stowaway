"""`stowaway validate` (exploratory, after the registered test): name matching, list building and the counts."""
import json

import numpy as np
import pytest

from stowaway import config as C, validate as V, validate_parts as P
from stowaway.official import EXTERNAL, Name, parse, synonyms_in


@pytest.mark.parametrize("raw, want", [
    ("Lithobates (Rana) catesbeianus Shaw, 1802", Name("lithobates", "catesbeianus")),
    ("Vespa velutina nigrithorax de Buysson, 1905", Name("vespa", "velutina", "nigrithorax")),
    ("Pueraria montana (Lour.) Merr. var. lobata (Willd.)", Name("pueraria", "montana", "lobata")),
    ("Procambarus fallax (Hagen, 1870) f. virginalis", Name("procambarus", "fallax", "virginalis", True)),
    ("Reynoutria \u00d7 bohemica Chrtek & Chrtkov\u00e1", Name("reynoutria", "bohemica")),
    ("Acacia mearnsii [as \u2018mearnsi\u2019] De Wild., Pl. Bequaert. 3: 61 (1925)", Name("acacia", "mearnsii")),
    ("Hydrocotyle ranunculoides L. f.", Name("hydrocotyle", "ranunculoides")),
    ("Hakea sericea Schrad. & J.C.Wendl. s.l.", Name("hakea", "sericea")),
    ("Herpestes javanicus auropunctatus", Name("herpestes", "javanicus", "auropunctatus")),
    ("Pyricularia oryzae Triticum lineage", Name("pyricularia", "oryzae", "triticum lineage", True)),
    ("Fusarium oxysporum f. sp. albedinis", Name("fusarium", "oxysporum", "f.sp. albedinis", True)),
    ("Plum pox virus", Name("~virus", "plum pox virus")),
    ("Candidatus Liberibacter solanacearum", Name("liberibacter", "solanacearum")),
])
def test_names_are_normalised(raw, want):
    assert parse(raw) == want


@pytest.mark.parametrize("raw", ["Fallopia japonica x sachalinensis (F x bohemica)", "Abutilon darwinii x Abutilon pictum",
                                 "Prosopis", "Acanthurus cfr gahhm (Forsskal, 1775)", "Tamias spp"])
def test_hybrid_formulas_and_vague_names_match_nothing(raw):
    assert parse(raw) is None


def test_synonyms_in_brackets_are_split_from_authors():
    assert synonyms_in("Persicaria perfoliata (L.) H. Gross ( Polygonum perfoliatum L.)") == \
        ("Persicaria perfoliata (L.) H. Gross", ["Polygonum perfoliatum L."])
    assert synonyms_in("Cenchrus setaceus (Forssk.) Morrone (Pennisetum setaceum (Forssk.) Chiov.)")[1] == \
        ["Pennisetum setaceum (Forssk.) Chiov."]
    assert synonyms_in("Cortaderia jubata (Lemoine ex Carri\u00e8re) Stapf")[1] == []


def _store(names, gbif=None):
    n = len(names)
    return V.Store(np.arange(1, n + 1), names, gbif or [""] * n, np.zeros(n, int), {1: 0}, ["X"], ["XX"],
                   np.zeros(1, int), np.full((n, 1), np.inf))


def test_matching_rules():
    st = _store(["Vespa velutina", "Vespa velutina nigrithorax", "Vespa velutina auraria", "Cortaderia selloana",
                 "Procambarus virginalis", "Pueraria montana lobata", "Pueraria montana thomsonii", "Mustela vison"],
                gbif=["", "", "", "", "", "", "", "5218823"])
    entries = [V.Entry("a", "Vespa velutina nigrithorax de Buysson, 1905", "Union list", 2016, True, []),
               V.Entry("b", "Cortaderia jubata (Lemoine ex Carriere) Stapf", "Union list", 2019, True,
                       ["Cortaderia selloana subsp. jubata"]),
               V.Entry("c", "Procambarus fallax (Hagen, 1870) f. virginalis", "Union list", 2016, True,
                       ["Procambarus virginalis Lyko, 2017"]),
               V.Entry("d", "Pueraria montana (Lour.) Merr. var. lobata (Willd.)", "Union list", 2016, True, []),
               V.Entry("e", "Neogale vison (Schreber, 1777)", "Union list", 2025, True, [])]
    gbif = {"Neogale vison (Schreber, 1777)": {"match_type": "EXACT", "usage_key": "5218823", "accepted_key": "5218823",
                                                "accepted_name": "Neogale vison", "synonyms": "Mustela vison; Neovison vison"}}
    m = V.match(entries, st, gbif)
    assert m["a"] == {"rows": [0, 1], "tier": "listed name"}            # the bare species and the listed subspecies
    assert m["b"] == {"rows": [], "tier": "unmatched"}                  # never widened to pampas grass
    assert m["c"] == {"rows": [4], "tier": "synonym given by the source"}
    assert m["d"]["rows"] == [5]                                         # not var. thomsonii
    assert m["e"] == {"rows": [7], "tier": "GBIF backbone"}


def test_a_taxon_named_by_two_entries_counts_for_one():
    st = _store(["Diabrotica virgifera", "Clavibacter michiganensis insidiosus", "Clavibacter michiganensis"])
    entries = [V.Entry("z", "Diabrotica virgifera zeae", "A1", 1999, True, []),
               V.Entry("v", "Diabrotica virgifera virgifera", "A2", 2003, True, []),
               V.Entry("i", "Clavibacter insidiosus", "A2", 1975, True, ["Clavibacter michiganensis subsp. insidiosus"]),
               V.Entry("m", "Clavibacter michiganensis", "A2", 1975, True, [])]
    m = V.match(entries, st, {})
    assert m["v"]["rows"] == [0] and m["z"] == {"rows": [], "tier": "unmatched"}   # the bare species, once
    assert m["i"]["rows"] == [1] and m["m"]["rows"] == [2]                          # the exact name wins


def test_member_pages_are_parsed_with_entities_decoded():
    from stowaway.official import parse_eppo_members, parse_eu_states
    eppo = ("<p>EPPO currently has 52 member countries.</p><ul><li>Albania</li><li>Republic of&nbsp;North Macedonia</li>"
            "<li>T&uuml;rkiye</li><li>&nbsp;</li></ul><h3>Potential member countries</h3><li>Egypt</li>")
    assert [r["name"] for r in parse_eppo_members(eppo)] == ["Albania", "Republic of North Macedonia", "T\u00fcrkiye"]
    eu = "<h3>Czechia</h3><p>EU Member State since 2004, Schengen area member since 2007</p><h3>Malta</h3><p>x</p>"
    assert parse_eu_states(eu) == [{"name": "Czechia", "member_since": 2004}]


def test_top_breaks_ties_by_taxon_id_like_the_queries():
    st = _store(["A a", "B b", "C c", "D d"])
    score = np.array([0.5, 0.9, 0.5, -np.inf])
    assert V.top(st, score, np.array([True, True, True, True]), 3) == [1, 0, 2]
    assert V.top(st, score, np.array([True, False, True, True]), 5) == [0, 2]


def test_rules_match_the_registered_baselines():
    from stowaway import model
    st = _store(["A a", "B b", "C c"])
    st.Y = np.array([[1990, 2005, np.inf], [1950, np.inf, np.inf], [1999, 1999, 1999]], dtype=float)
    st.sub = np.array([0, 0, 1])
    d = type("D", (), {"Y": st.Y.astype(np.float32), "subregion_idx": st.sub})()
    for k, fn in (("size", model.size_rule), ("neighbour", model.neighbour_rule)):
        assert np.allclose(V.rule_scores(st, 2000)[k], fn(d, 2000))


# ---------------------------------------------------------------- the committed files

def test_the_union_list_has_114_species_with_the_year_each_was_added():
    rows = V._csv("eu_union_list.csv")
    years = {}
    for r in rows:
        years[int(r["year_listed"])] = years.get(int(r["year_listed"]), 0) + 1
    assert years == {2016: 37, 2017: 12, 2019: 17, 2022: 22, 2025: 26}
    assert all(r["easin_id"] for r in rows) and len({r["easin_id"] for r in rows}) == 114   # each tied to one EASIN record
    assert len(V._csv("eu_member_states.csv")) == 27


def test_sources_are_recorded():
    src = json.loads((EXTERNAL / "sources.json").read_text(encoding="utf-8"))["sources"]
    assert {s["id"] for s in src} >= {"32016R1141.xhtml", "32025R1422.xhtml", "easin_euconcern.json",
                                      "eppo_categorization.csv", "gbif_backbone", "gbif_counts", "gbif_species_counts"}
    assert all(s["url"] and s["fetchedAt"] and s["licence"] for s in src)


@pytest.fixture(scope="module")
def stores():
    return V.load("data/stowaway.rl", seen=True), {T: V.load(f"data/capsules/{T}.rl", [T]) for T in V.CAPSULES}


def test_capsule_lists_are_the_watch_list_query(stores):
    assert all(p["identical"] == p["places"] for p in P.parity(stores[1], places=(86, 126, 22, 163)).values())


def test_the_simple_rules_reproduce_the_registered_scorecard(stores):
    """Same rules, same candidates as the registered test: hits per 100 over the 30 registered places in 2000."""
    full, caps = stores
    card = json.loads((C.RESULTS / "scorecard.json").read_text())["years"]["2000"]
    st, T = caps[2000], 2000
    P0, native, rules = st.Y <= T, V.possibly_native(st, T), V.rule_scores(st, T)
    row = {int(t): i for i, t in enumerate(full.ids)}
    for k in ("size", "neighbour"):
        hits = []
        for p in card["places"]:
            j, jf = st.places[p["id"]], full.places[p["id"]]
            rows = V.top(st, rules[k][:, j], P0.any(axis=1) & ~P0[:, j] & ~native[:, j], 100)
            hits.append(np.mean([T < full.Y[row[int(st.ids[r])], jf] <= T + 10 for r in rows]))
        assert abs(100 * np.mean(hits) - card["methods"][k]["p100"]) < 1e-9


def test_validate_reproduces_the_committed_result():
    want = json.loads((C.RESULTS / "validation.json").read_text(encoding="utf-8"))
    got = V.run()
    for key in ("matching", "places", "today", "ahead", "parity", "headline", "inputs"):
        assert json.loads(json.dumps(got[key], ensure_ascii=False)) == want[key], key


def test_counts_add_up():
    res = json.loads((C.RESULTS / "validation.json").read_text(encoding="utf-8"))
    for part in ("eu", "eppo"):
        t = res["today"][part]
        for m in V.METHODS:
            assert t[m]["species"] <= t[m]["placeSpeciesPairs"] <= t[m]["picks"]
            assert t[m]["placesWithOne"] <= t["places"]
        for y in res["ahead"][part]["years"].values():
            assert y["eligible"] <= y["recordedSomewhere"] <= y["matched"] <= y["listedAfter"]
            for k in (str(V.K), str(V.K_WIDE)):
                assert all(y["flagged"][k][m] <= y["eligible"] for m in V.METHODS)
            for m in V.METHODS:      # a top 20 is a prefix of the top 100
                assert y["flagged"][str(V.K)][m] <= y["flagged"][str(V.K_WIDE)][m]
            assert sum(r["graph"] > 0 for r in y["species"]) == y["flagged"][str(V.K)]["graph"]
