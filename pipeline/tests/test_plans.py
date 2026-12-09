"""Plan regression: the key queries answer through the index seeks Relate's own EXPLAIN reports, not label scans.

Each query is EXPLAINed on the sealed 2000 capsule (opened read-only) and its plan, relate.plan/v1, is asserted on:
the operators Relate names and the index each reads. Asserts only what the plan reports. A query that filters on a
point is left out of the no-scan checks: Relate can report a POINT index seek as a label scan (relatedb/relate#1449).
"""
import re

import pytest

from stowaway import plans as P

SCANS = {"NodeByLabelScan", "AllNodesScan"}
PARAMS = {name: params for name, params, _ in P.PLANNED}


@pytest.fixture(scope="module")
def plan():
    cache = {}

    def get(name):
        if name not in cache:
            cache[name] = P.explain(name, PARAMS[name])
        return cache[name]

    return get


def ops(plan):
    return P.operators(plan["root"])


def seeks(plan):
    return [o for o in ops(plan) if o["operator"] == "NodeIndexSeek"]


@pytest.mark.parametrize("name", [n for n, _, _ in P.PLANNED])
def test_plan_is_relates_v1_explain(plan, name):
    p = plan(name)
    assert p["schema"] == "relate.plan/v1"
    assert p["profiled"] is False
    assert p["root"]["operator"] == "ProduceResults" or p["root"]["operator"] == "EagerAggregation"
    # EXPLAIN plans the statement and does not run it: no operator carries measured numbers
    assert all(o["actual"] is None for o in ops(p))


@pytest.mark.parametrize("name", [n for n, _, _ in P.PLANNED])
def test_no_query_scans_a_whole_label(plan, name):
    assert not [o["operator"] for o in ops(plan(name)) if o["operator"] in SCANS]


@pytest.mark.parametrize("name", ["reveal", "routes_into", "neighbour_rule"])
def test_place_queries_seek_the_region_id_index(plan, name):
    found = [o["details"] for o in seeks(plan(name))]
    assert any(d.startswith("RANGE INDEX b:Region(id) WHERE id = $place") for d in found), found


@pytest.mark.parametrize("name,var,param", [("where_next", "t", "taxon"), ("species_path", "t", "id")])
def test_species_queries_seek_the_taxon_id_index(plan, name, var, param):
    found = [o["details"] for o in seeks(plan(name))]
    assert any(d.startswith(f"RANGE INDEX {var}:Taxon(id) WHERE id = ${param}") for d in found), found


def test_reveal_reads_one_place_and_its_records_in_a_single_step(plan):
    # the seek and the expand along RECORDED_IN are fused: one operator, with the two steps listed under it
    p = plan("reveal")
    first = seeks(p)[0]
    assert "(b:Region)<-[r:RECORDED_IN]-(t:Taxon)" in first["details"]
    assert [c["operator"] for c in first["children"]] == ["NodeIndexSeek", "Expand"]
    assert all(c["fused_into"] == 1 for c in first["children"])


def test_where_next_walks_records_then_routes_from_the_species_seek(plan):
    first = seeks(plan("where_next"))[0]
    assert "(t:Taxon)-[r:RECORDED_IN]->(a:Region)-[rt:ROUTE]->(b:Region)" in first["details"]


def test_watchlist_expands_records_into_routes_without_a_scan(plan):
    # the watch list has no seek: it starts from every record and route of the capsule, pruned by the filters
    # on the expand. What the plan promises is the shape: no scan operator, record -> route -> target region,
    # then a second expand over the species' records, with aggregation between.
    p = plan("watchlist")
    names = [o["operator"] for o in ops(p)]
    assert names[0] == "ProduceResults"
    assert names.count("EagerAggregation") == 2
    expands = [o["details"] for o in ops(p) if o["operator"] == "Expand"]
    assert any(re.search(r"\(t:Taxon\)-\[r:RECORDED_IN\]->\(a:Region\)-\[rt:ROUTE\]->\(b:Region\)", d) for d in expands), expands
    assert any(d.startswith("(t)-[s:RECORDED_IN]->(p:Region)") for d in expands), expands


def test_species_search_goes_through_the_full_text_index(plan):
    calls = [o["details"] for o in ops(plan("search_species")) if o["operator"] == "ProcedureCall"]
    assert calls == ["db.index.fulltext.queryNodes()"]


def test_the_plans_page_states_the_plans_relate_reports():
    # apps/docs/content/docs/plans.mdx is written by scripts/plans-doc.py from these same plans
    import runpy

    script = P.ROOT / "scripts" / "plans-doc.py"
    page = runpy.run_path(str(script), run_name="plans_doc")
    assert (P.ROOT / "apps/docs/content/docs/plans.mdx").read_text(encoding="utf-8") == page["render"](), "run: PYTHONPATH=pipeline python scripts/plans-doc.py"
