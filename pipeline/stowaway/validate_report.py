"""results/VALIDATION.md, written from the numbers `stowaway validate` computes (see validate.py)."""
from __future__ import annotations

from .validate import K, K_WIDE
from .validate_parts import _versus

LABEL = {"graph": "STOWAWAY (graph)", "size": "Size rule", "neighbour": "Neighbour rule"}


def _sources(res: dict) -> list[str]:
    L = ["| Source | Where | Fetched (UTC) | SHA-256 of what was fetched | Reuse |", "| --- | --- | --- | --- | --- |"]
    for s in res["sources"]:
        where = s["page"].split("//")[-1].split("?")[0]
        L.append(f"| {s['what']} | [{where[:60]}]({s['page']}) | {s['fetchedAt'][:16].replace('T', ' ')} "
                 f"| `{s['sha256'][:16]}\u2026` | {s['licence'].split(';')[0]} |")
    return L


def _today(t: dict, what: str) -> list[str]:
    L = [f"{t['places']} places, {t['lists']} sealed lists, {t['picks']:,} picks. Each simple rule is ranked on the same "
         "place, group and list length, over the same candidates.", "",
         f"| Method | Picks on {what} | Place-and-species pairs | Distinct species | Places with at least one |",
         "| --- | --- | --- | --- | --- |"]
    for m in ("graph", "size", "neighbour"):
        x = t[m]
        L.append(f"| {LABEL[m]} | {x['picks']} | **{x['placeSpeciesPairs']}** | {x['species']} | {x['placesWithOne']} |")
    L += [f"| Random picks from the same candidates (expected) | {t['expectedByChance']:.1f} | | | |", "",
          "A pick counts once per list; a species on a place's list for all species and on its group list is one "
          "place-and-species pair. "
          f"Picks GBIF could not be asked about (no GBIF key): graph {t['graph']['picksGbifCouldNotCheck']}, size rule "
          f"{t['size']['picksGbifCouldNotCheck']}, neighbour rule {t['neighbour']['picksGbifCouldNotCheck']}."]
    return L


def _ahead(a: dict, places: str) -> list[str]:
    L = [f"| Capsule | Listed after it | Matched to a STOWAWAY species | Recorded somewhere by then | Could be flagged ({places}) "
         f"| Graph, top {K} | Size rule, top {K} | Neighbour rule, top {K} | Graph, top {K_WIDE} | Size, top {K_WIDE} | Neighbour, top {K_WIDE} |",
         "| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |"]
    for T, y in a["years"].items():
        f, w = y["flagged"][str(K)], y["flagged"][str(K_WIDE)]
        L.append(f"| {T} | {y['listedAfter']} | {y['matched']} | {y['recordedSomewhere']} | {y['eligible']} | **{f['graph']}** "
                 f"| {f['size']} | {f['neighbour']} | {w['graph']} | {w['size']} | {w['neighbour']} |")
    return L


def _where(row: dict, n: int = 4) -> str:
    out = []
    for p in row.get("graphPlaces", [])[:n]:
        fr = p["firstRecorded"]
        out.append(f"{p['place']} (#{p['rank']}" + (f", first recorded there {fr}" if fr else ", no first record there yet") + ")")
    more = len(row.get("graphPlaces", [])) - n
    return "; ".join(out) + (f"; and {more} more" if more > 0 else "")


def _species_table(y: dict, n: int) -> list[str]:
    L = [f"| Species (as listed) | Listed | Already recorded in (of {n}) | Graph | Size | Neighbour | Where the graph had it (rank) |",
         "| --- | --- | --- | --- | --- | --- | --- |"]
    for r in y["species"]:
        L.append(f"| *{r['species']}* | {r['listed']} | {r['alreadyIn']} | {r['graph']} | {r['size']} | {r['neighbour']} | {_where(r)} |")
    return L


def _only(y: dict, meth: str) -> list[str]:
    others = [m for m in ("graph", "size", "neighbour") if m != meth]
    return [r["species"] for r in y["species"] if r[meth] and not any(r[o] for o in others)]


def _findings(res: dict) -> list[str]:
    ae, te, tp, ap = res["ahead"]["eu"]["years"], res["today"]["eu"], res["today"]["eppo"], res["ahead"]["eppo"]["years"]
    y0, y1 = ae["2000"], ae["2010"]
    f0, f1, w0 = y0["flagged"][str(K)], y1["flagged"][str(K)], y0["flagged"][str(K_WIDE)]
    md = y0["medianAlreadyIn"]
    short = lambda names: ", ".join(f"*{' '.join(n.split()[:2])}*" for n in names)
    g_only, n_only = _only(y0, "graph"), _only(y0, "neighbour")
    pairs = lambda t, m: t[m]["placeSpeciesPairs"]
    return [
        f"- **EU, ahead of the listing (the main test).** From records up to 2000, STOWAWAY's top {K} named {f0['graph']} of "
        f"{y0['eligible']} later-listed Union species for at least one member state: {_versus(f0['graph'], f0['size'], f0['neighbour'])}. "
        f"From 2010: {f1['graph']}, {_versus(f1['graph'], f1['size'], f1['neighbour'])}. In a top {K_WIDE} (2000): {w0['graph']}, "
        f"{_versus(w0['graph'], w0['size'], w0['neighbour'])}.",
        f"- **They name different species.** Only the graph named {len(g_only)} ({short(g_only)}); only the neighbour rule named "
        f"{len(n_only)} ({short(n_only)}). The neighbour rule's flags are mostly species already spread through Europe, flagged "
        f"for the last few member states: in 2000 they were already recorded in a median of {md['neighbour']:.0f} of the 27, "
        f"against {md['graph']:.0f} for the graph's (description, not a test).",
        f"- **EU, today.** The sealed lists hold {pairs(te, 'graph')} Union-list place-and-species pairs ({te['graph']['species']} "
        f"species), {_versus(pairs(te, 'graph'), pairs(te, 'size'), pairs(te, 'neighbour'))}; random picks would give about "
        f"{te['expectedByChance']:.0f}. All three methods are far above chance; the graph is not closer to the Union list than "
        f"the neighbour rule." if pairs(te, "graph") <= pairs(te, "neighbour") else
        f"- **EU, today.** The sealed lists hold {pairs(te, 'graph')} Union-list place-and-species pairs, "
        f"{_versus(pairs(te, 'graph'), pairs(te, 'size'), pairs(te, 'neighbour'))}; random picks would give about {te['expectedByChance']:.0f}.",
        f"- **EPPO, today.** The sealed lists hold {pairs(tp, 'graph')} place-and-pest pairs from EPPO's A1, A2 and Alert lists "
        f"({tp['graph']['species']} distinct pests), {_versus(pairs(tp, 'graph'), pairs(tp, 'size'), pairs(tp, 'neighbour'))} "
        f"({tp['size']['species']} and {tp['neighbour']['species']} distinct pests); random picks would give about "
        f"{tp['expectedByChance']:.0f}.",
        f"- **EPPO, ahead of the listing.** Few pests qualify and the counts are small: from 2000, {ap['2000']['flagged'][str(K)]['graph']} "
        f"in a top {K} against {ap['2000']['flagged'][str(K)]['size']} for the size rule and {ap['2000']['flagged'][str(K)]['neighbour']} "
        f"for the neighbour rule; from 2010, {ap['2010']['flagged'][str(K)]['graph']} against {ap['2010']['flagged'][str(K)]['size']} "
        f"and {ap['2010']['flagged'][str(K)]['neighbour']}.",
    ]


def render(res: dict) -> str:
    me, mp = res["matching"]["eu"], res["matching"]["eppo"]
    te, tp = res["today"]["eu"], res["today"]["eppo"]
    ae, ap = res["ahead"]["eu"], res["ahead"]["eppo"]
    y0 = ae["years"]["2000"]
    L = ["# Outside validation: STOWAWAY's lists against official watch lists", "",
         "> **Exploratory.** Defined on 9 December 2026, after the registered test ran. It is not part of the pre-registration "
         "([`docs/PREREG.md`](../docs/PREREG.md), unchanged), it changes no hashed file, and it reads only committed files. "
         "Reproduce every number with `stowaway validate` (under a minute; about 20 s on a laptop).", "",
         "## In one sentence", "", res["headline"], "",
         "## What it shows", ""] + _findings(res) + ["",
         "## The question", "",
         "Biosecurity agencies keep official lists of the species they most want to keep out. Two are public and used across "
         "Europe: the EU's **list of invasive alien species of Union concern** (Regulation (EU) No 1143/2014; 114 species, "
         "added in 2016, 2017, 2019, 2022 and 2025), binding on all 27 member states, and the **EPPO A1, A2 and Alert lists** of "
         "plant pests, which EPPO's 52 member countries in Europe, North Africa and Central Asia use to decide what to "
         "regulate. Neither was used to build STOWAWAY. Two questions:", "",
         "1. **Today.** Of the species on STOWAWAY's sealed 2023 lists ([`forecasts-2023.json`](forecasts-2023.json): each "
         f"place's top {K}, for all species and per group), how many are on the official list for that place?",
         "2. **Ahead of the authorities.** For each species the EU added to the Union list, was it already on STOWAWAY's list "
         "for at least one member state in the sealed capsule made from records up to 2000 (or 2010), years before the EU "
         "listed it? The same for EPPO's lists, by the year EPPO first listed each pest.", "",
         "Each time, the two simple rules of the registered test (the **size rule**: species in the most places; the "
         "**neighbour rule**: species in the most places of the same world sub-region) are ranked on the same places, the "
         "same groups and the same list lengths, over the same candidates, and counted the same way. "
         f"The main list length ({K}, the list the site shows and the sealed forecast holds), the main capsule (2000, a "
         "registered test year) and the bar (at least one member state) were fixed before any number was computed; "
         f"the top {K_WIDE} and the 2010 capsule are shown alongside.", "",
         "## Part 1. Today's sealed lists", "",
         "### EU member states and the Union list", ""] + _today(te, "the Union list") + [""]
    if te["graphFinds"]:
        L += ["Every Union-list species on a sealed list:", "",
              "| Place | List | Rank | Species | Also on the size rule's list | Also on the neighbour rule's list |",
              "| --- | --- | --- | --- | --- | --- |"]
        L += [f"| {f['place']} | {f['group']} | {f['rank']} | *{f['species']}* | {'yes' if f['onSize'] else 'no'} | "
              f"{'yes' if f['onNeighbour'] else 'no'} |" for f in te["graphFinds"]]
        L.append("")
    L += ["### EPPO member countries and the A1, A2 and Alert lists", ""] + _today(tp, "an EPPO list") + [""]
    for m in ("graph", "size", "neighbour"):
        sp = tp[m]["speciesNames"]
        L += [f"EPPO-listed organisms on the {LABEL[m].lower() if m != 'graph' else 'sealed'} lists ({len(sp)}): "
              + ", ".join(f"*{s}*" for s in sp) + ".", ""]
    L += ["## Part 2. Ahead of the authorities", "",
          "### The EU's Union list", "",
          "A species counts as flagged when one of its STOWAWAY taxa is in a method's top list, in the sealed capsule, for at "
          "least one EU member state where it had not yet been recorded under any of its names. Every Union species was "
          "listed in 2016 or later, so every flag here came at least six years before the listing.", ""] + _ahead(ae, "EU-27") + [""]
    ex = [r for r in y0["species"] if r["graph"]]
    if ex:
        L += [f"Every Union-list species the 2000 capsule's top {K} named for at least one member state:", ""]
        for r in sorted(ex, key=lambda r: (r["size"] + r["neighbour"] > 0, r["listed"], r["species"])):
            rules = [n for n, k in (("size rule", "size"), ("neighbour rule", "neighbour")) if r[k]]
            L.append(f"- *{r['species']}*, listed {r['listed']} (Implementing Regulation {r['regulation'].split()[-1]}), already "
                     f"recorded in {r['alreadyIn']} of 27 member states by 2000: {_where(r)}. "
                     + (f"The {' and '.join(rules)} also flagged it." if rules else "Neither simple rule flagged it."))
        L.append("")
    L += [f"Every Union-list species the 2000 capsule could have flagged, with the number of member states where each method "
          f"had it in its top {K}:", ""] + _species_table(y0, 27) + [""]
    L += ["### EPPO's lists", "",
          "The same question for every pest EPPO first put on its A1, A2 or Alert list after the capsule year (whether still "
          "listed or since removed), over EPPO's member countries.", ""] + _ahead(ap, "EPPO members") + [""]
    for T, y in ap["years"].items():
        named = [r for r in y["species"] if r["graph"]]
        if named:
            L += [f"Named by the {T} capsule's top {K}: " + "; ".join(
                f"*{r['species']}* (EPPO {r['listed']}): {_where(r, 3)}" for r in named) + ".", ""]
    L += ["## Matching names", "",
          "Species are matched by scientific name, normalised: case, accents, quotes and authors dropped, subgenus brackets "
          "dropped. A species listed below species rank (a subspecies or variety) also matches a record of the bare species; "
          "a forma, pathovar or lineage never does. Each official entry is matched, in this order, on the name as listed; "
          "failing that, on synonyms the source itself gives (the regulation's brackets and later renamings, EASIN's synonyms, "
          "EPPO's other scientific names); failing that, on GBIF's backbone (the same key, the accepted name, or a synonym GBIF "
          "gives). The first step that finds a STOWAWAY species wins. A STOWAWAY species named by two entries goes to one "
          "of them (the exact name first), so no pick counts twice.", "",
          "| List | Entries | Matched | On the name as listed | On a synonym the source gives | Through GBIF | Not in STOWAWAY's data |",
          "| --- | --- | --- | --- | --- | --- | --- |"]
    for label, mm in (("EU Union list", me), ("EPPO A1, A2 and Alert lists (current)", mp)):
        b = mm["byStep"]
        L.append(f"| {label} | {mm['entries']} | {mm['matched']} | {b.get('listed name', 0)} | "
                 f"{b.get('synonym given by the source', 0)} | {b.get('GBIF backbone', 0)} | {len(mm['unmatched'])} |")
    L += ["", f"Union-list species not found in STOWAWAY's data ({len(me['unmatched'])}): "
          + ", ".join(f"*{n}*" for n in me["unmatched"]) + ".", "",
          f"EPPO-listed organisms not found ({len(mp['unmatched'])}), most of them viruses, bacteria, fungi and North American "
          "forest pests that FirstRecords has no foreign record of: " + ", ".join(f"*{n}*" for n in mp["unmatched"]) + ".", "",
          "## Places", "",
          f"EU: the 27 member states, all places in FirstRecords ({', '.join(res['places']['eu']['names'])}). Islands and "
          "outermost regions that FirstRecords keeps as separate places are left out.", "",
          f"EPPO: {len(res['places']['eppo']['names'])} of its 52 member countries are places in FirstRecords; "
          f"not found: {', '.join(res['places']['eppo']['notInFirstRecords']) or 'none'}.", "",
          "## Read this with care", "",
          "- **A first record is a detection, not an arrival.** A species can live somewhere for years before anyone records it, "
          "and FirstRecords' coverage after 2010 is thin.",
          "- **Official lists cover only some groups and regions.** The Union list holds 114 species, chosen for their impact "
          "and for whether EU-wide action is feasible, not for how likely they are to arrive next, and many were listed because "
          "they were already widespread. EPPO's lists are plant pests. Most of STOWAWAY's picks are insects, plants and other "
          "organisms no official list tries to cover, so most picks cannot match, for any method.",
          "- **The bar is lenient and the same for every method.** \"At least one member state\" over 27 states and a "
          f"top {K} is easy to meet for a species already spreading in Europe; that is why the simple rules are scored on "
          "exactly the same bar, and why the neighbour rule does well on it.",
          "- **Set-asides.** Every list leaves out species already recorded in the place, flagged as possibly native there, "
          "or with 10 or more GBIF records in that country by the GBIF key FirstRecords gives (the sealed lists' own rule). "
          "The site had checked GBIF only for species near the top of its own lists, so GBIF was asked about every species "
          "near the top of a simple rule's list too. On top of that, an official species is not counted in a place where "
          "GBIF holds 10 or more records of its accepted species, for any method: FirstRecords sometimes carries a GBIF key "
          "with no records (the common myna's), and a species already established there is not a forecast.",
          "- **Membership changes.** The United Kingdom helped adopt the 2016, 2017 and 2019 lists but is not counted; EPPO "
          "members are today's.",
          "- **Parity.** The capsule lists here are computed as arrays from each capsule's own routes, the formula of "
          f"`queries/watchlist.cypher`. Checked against Relate on France, Spain and Germany: "
          + ", ".join(f"{T}: {p['identical']} of {p['places']} top {K} lists identical" for T, p in res["parity"].items())
          + " (the tests check more places).",
          "- **After the fact.** This check was designed after the registered test passed, by the same team, and is reported "
          "whatever it shows. The files it reads are hashed in [`validation.json`](validation.json).", "",
          "## Sources", ""] + _sources(res) + ["",
          "How each file was parsed is in [`data/external/README.md`](../data/external/README.md). Refresh with "
          "`stowaway validate --fetch` (network, about 15 minutes; official pages change, so numbers can move).", ""]
    return "\n".join(L)
