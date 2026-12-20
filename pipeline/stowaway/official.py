"""Official watch lists, fetched once and kept small, for an outside check of STOWAWAY's lists.

Exploratory, made after the registered test (results/VALIDATION.md). Nothing here feeds the model, the
registered test or the sealed forecasts.

`stowaway validate --fetch` downloads the sources below into data/cache/official/ (not committed), parses
them, and writes small files to data/external/ (committed). `stowaway validate` then works from the
committed files alone. data/external/README.md says where each file came from, when and how it was parsed.

- The EU list of invasive alien species of Union concern: the annex tables of Commission Implementing
  Regulations (EU) 2016/1141, 2017/1263, 2019/1262, 2022/1203 and 2025/1422, from the Publications Office's
  repository behind EUR-Lex (Cellar). The year a species was listed is the year the regulation adding it
  was adopted.
- EASIN's catalogue of the species of Union concern: current names and synonyms.
- The EU's 27 member states (european-union.europa.eu).
- EPPO's A1, A2 and Alert lists (EPPO Global Database, categorization export), each listed organism's
  other scientific names (its EPPO Global Database page), and EPPO's member countries (eppo.int).
- GBIF backbone name matches and synonyms for every official name.
"""
from __future__ import annotations

import csv
import hashlib
import html
import io
import json
import re
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

from . import config as C

EXTERNAL = C.DATA / "external"
CACHE = C.DATA / "cache" / "official"
UA = "stowaway-hackathon/0.2 (github.com/harshbhx/stowaway)"
CELLAR = "http://publications.europa.eu/resource/celex/{celex}"
EUR_LEX = "https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:{celex}"
REGULATIONS = ["32016R1141", "32017R1263", "32019R1262", "32022R1203", "32025R1422"]
EASIN = "https://easin.jrc.ec.europa.eu/apixg/catxg/euconcern"
EU_STATES = "https://european-union.europa.eu/principles-countries-history/eu-countries_en"
EPPO_LISTS = "https://gd.eppo.int/rppo/EPPO/categorization.csv"
EPPO_TAXON = "https://gd.eppo.int/taxon/{code}"
EPPO_MEMBERS = "https://www.eppo.int/ABOUT_EPPO/eppo_members"
GBIF_MATCH = "https://api.gbif.org/v1/species/match?verbose=false&name={name}"
GBIF_SYNONYMS = "https://api.gbif.org/v1/species/{key}/synonyms?limit=500"
EPPO_KEEP = {"1": "A1", "2": "A2", "9": "Alert", "A": "Alert (formerly)", "Z": "A1/A2 (formerly)"}
NS = {"x": "http://www.w3.org/1999/xhtml"}

LICENCES = {
    "eu": "EU legal acts and EASIN content: reuse authorised with acknowledgement under Commission Decision "
          "2011/833/EU; Commission content is licensed CC BY 4.0 (https://commission.europa.eu/legal-notice_en).",
    "eppo": "EPPO Global Database, (c) EPPO, all rights reserved; cite as 'EPPO (2026) EPPO Global Database. "
            "https://gd.eppo.int'. Only list names, EPPO Codes (EPPO Codes Open Data Licence), scientific names "
            "and years are kept here, with that citation.",
    "gbif": "GBIF Backbone Taxonomy, GBIF Secretariat, CC BY 4.0 (https://doi.org/10.15468/39omei), via api.gbif.org.",
}


# ---------------------------------------------------------------- names

RANKS = {"subsp", "ssp", "var", "subvar", "nothosubsp", "nothovar", "convar"}        # dropped when matching
STRICT_RANKS = {"f", "forma", "pv", "pathovar", "biovar", "race", "strain"}           # never dropped
STRICT_WORDS = {"lineage", "haplotype", "haplotypes", "complex", "group", "clade"}
PARTICLES = {"de", "da", "del", "della", "van", "von", "der", "den", "du", "la", "le", "ex", "in", "et", "d", "dos",
             "das", "y", "and", "fil", "non", "nec", "sensu", "auct", "hort", "emend", "nom", "subspp", "spp", "sp"}
NOT_EPITHET = {"sp", "spp", "cf", "cfr", "aff", "indet", "x", "nr", "gen"}


@dataclass(frozen=True)
class Name:
    """A scientific name reduced to what matching needs. `infra` is the infraspecific epithet, if any;
    `strict` marks ranks (forma, pathovar, lineage) that must never be widened to the whole species."""
    genus: str
    epithet: str
    infra: str | None = None
    strict: bool = False

    @property
    def species(self) -> str:
        return f"{self.genus} {self.epithet}"


def _ascii(s: str) -> str:
    s = s.replace("\u00d7", " x ")
    return unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode()


def _drop_parens(s: str) -> str:
    while True:
        t = re.sub(r"\([^()]*\)", " ", s)
        if t == s:
            return t
        s = t


def parse(name: str) -> Name | None:
    """'Lithobates (Rana) catesbeianus Shaw, 1802' -> lithobates catesbeianus; 'Vespa velutina nigrithorax de
    Buysson, 1905' -> vespa velutina, infra nigrithorax; hybrid formulas and genus-only names -> None."""
    s = _ascii(name or "")
    s = re.sub(r"\[[^\]]*\]", " ", s)
    s = re.sub(r"['\"]", " ", _drop_parens(s).replace(",", " "))     # 'Candidatus Liberibacter asiaticus'
    toks = [t for t in s.split() if t]
    if toks and toks[0] in ("Candidatus", "Ca."):
        toks = toks[1:]
    if not toks:
        return None
    if re.search(r"virus|viroid|phytoplasma", " ".join(toks), re.I):   # no authors on virus names: whole name
        return Name("~virus", " ".join(t.lower() for t in toks))
    if not re.fullmatch(r"[A-Z][a-z-]+", toks[0]) or len(toks) < 2:
        return None
    i = 1
    if toks[1].lower() == "x" and len(toks) > 2:      # nothospecies: Reynoutria x bohemica
        i = 2
    ep = toks[i]
    if not re.fullmatch(r"[a-z][a-z-]+", ep) or ep.rstrip(".") in NOT_EPITHET:
        return None
    rest = toks[i + 1:]
    if any(t.lower() == "x" for t in rest):          # hybrid formula: A b x C d
        return None
    lower = [t.lower() for t in rest]
    if any(w in STRICT_WORDS for w in lower):
        k = next(j for j, w in enumerate(lower) if w in STRICT_WORDS)
        return Name(toks[0].lower(), ep, " ".join(lower[:k + 1]), True)
    if rest and re.fullmatch(r"[a-z][a-z-]+", rest[0]) and rest[0] not in PARTICLES:
        return Name(toks[0].lower(), ep, rest[0])                     # zoological trinomial
    for j, t in enumerate(rest[:-1]):
        r = t.rstrip(".").lower()
        nxt = rest[j + 1]
        if r == "f" and nxt.rstrip(".") == "sp" and j + 2 < len(rest):  # forma specialis: f. sp. albedinis
            return Name(toks[0].lower(), ep, "f.sp. " + rest[j + 2].lower(), True)
        if (r in RANKS or r in STRICT_RANKS) and re.fullmatch(r"[a-z][a-z-]+", nxt) and nxt not in PARTICLES:
            return Name(toks[0].lower(), ep, nxt, r in STRICT_RANKS)
    return Name(toks[0].lower(), ep)


def synonyms_in(text: str) -> tuple[str, list[str]]:
    """Split a listed name into the name and the synonyms the text gives in brackets:
    'Persicaria perfoliata (L.) H. Gross (Polygonum perfoliatum L.)' -> name, ['Polygonum perfoliatum L.'].
    A bracket is a synonym when it starts with a capitalised word and a lower-case epithet (not an author)."""
    s = re.sub(r"\s+", " ", text.replace("\u00a0", " ")).strip(" \u2018\u2019'\"\u201c\u201d;")
    syn, out, depth, start = [], [], 0, 0
    for k, ch in enumerate(s):
        if ch == "(":
            if depth == 0:
                start = k
            depth += 1
        elif ch == ")" and depth:
            depth -= 1
            if depth == 0:
                inner = s[start + 1:k].strip()
                m = re.match(r"([A-Z][a-z-]+) ([a-z][a-z-]+)", inner)
                if m and m.group(2) not in PARTICLES:
                    syn.append(inner)
                    out.append((start, k + 1))
    for a, b in reversed(out):
        s = s[:a] + s[b:]
    return re.sub(r"\s+", " ", s).strip(), syn


# ---------------------------------------------------------------- fetching

def _get(url: str, accept: str = "*/*", tries: int = 5) -> bytes:
    for attempt in range(tries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": accept, "Accept-Language": "eng"})
            with urllib.request.urlopen(req, timeout=90) as r:
                body = r.read()
            if body:
                return body
        except urllib.error.HTTPError as e:
            if e.code == 404:
                raise
        except (urllib.error.URLError, TimeoutError, ConnectionError):
            pass
        time.sleep(2 * (attempt + 1))
    raise RuntimeError(f"could not fetch {url}")


class Ledger:
    """Every raw download: where from, when, its SHA-256 and size. Written to data/external/sources.json."""

    def __init__(self):
        self.rows: list[dict] = []

    def fetch(self, key: str, url: str, what: str, licence: str, accept: str = "*/*", page: str | None = None) -> bytes:
        body = _get(url, accept)
        CACHE.mkdir(parents=True, exist_ok=True)
        (CACHE / key).write_bytes(body)
        self.rows.append({"id": key, "what": what, "url": url, "page": page or url,
                          "fetchedAt": datetime.now(timezone.utc).replace(microsecond=0).isoformat(),
                          "sha256": hashlib.sha256(body).hexdigest(), "bytes": len(body), "licence": licence})
        return body


def _text(el) -> str:
    return re.sub(r"\s+", " ", "".join(el.itertext()).replace("\u00a0", " ")).strip()


MONTHS = {m: i for i, m in enumerate(["January", "February", "March", "April", "May", "June", "July", "August",
                                      "September", "October", "November", "December"], 1)}


def _date(s: str) -> str:
    d, m, y = re.match(r"(\d{1,2})\s+([A-Z][a-z]+)\s+(\d{4})", s).groups()
    return date(int(y), MONTHS[m], int(d)).isoformat()


def parse_regulation(body: bytes) -> dict:
    """The species tables of one implementing regulation, with the point of the annex each table belongs to,
    plus its adoption date, the date it enters into force, any later dates of application and renamings."""
    root = ET.fromstring(body)
    text = re.sub(r"\s+", " ", " ".join(root.itertext()).replace("\u00a0", " "))
    number = re.search(r"IMPLEMENTING REGULATION \(EU\) (\d{4}/\d+)", text).group(1)
    adopted = _date(re.search(r"IMPLEMENTING REGULATION \(EU\) \d{4}/\d+ of (\d{1,2} [A-Z][a-z]+ \d{4})", text).group(1))
    pub = re.search(r"(\d{1,2})\.(\d{1,2})\.(\d{4})", text).groups()
    published = date(int(pub[2]), int(pub[1]), int(pub[0]))
    in_force = (published + timedelta(days=20)).isoformat()
    later = {int(p): _date(d) for p, d in re.findall(r"Point \((\d)\) of the Annex shall apply from (\d{1,2} [A-Z][a-z]+ \d{4})", text)}
    parent = {c: p for p in root.iter() for c in p}
    rows = []
    for t, table in enumerate(root.iterfind(".//x:table[@class='oj-table']", NS), 1):
        head = [_text(td) for td in table.find(".//x:tr", NS)]
        if not head or not head[0].startswith("Species"):
            continue
        point, el = None, table
        while el in parent:                                  # the annex point "(n)" this table sits under
            el = parent[el]
            if el.tag.endswith("tr"):
                first = _text(el[0]) if len(el) else ""
                if re.fullmatch(r"\(\d\)", first):
                    point = int(first[1:-1])
                    break
        for tr in table.iterfind("x:tbody/x:tr", NS):
            cells = tr.findall("x:td", NS)
            if not cells or cells[0].find(".//x:p[@class='oj-tbl-hdr']", NS) is not None:
                continue
            raw = _text(cells[0]).strip(" \u2018\u2019'")
            if raw and not re.fullmatch(r"\([ivx]+\)", raw):     # skip the "(i) (ii) (iii) (iv)" column labels
                name, syn = synonyms_in(raw)
                rows.append({"listed": raw, "name": name, "synonyms": syn, "point": point,
                             "appliesFrom": later.get(point, in_force)})
    renamed = []
    for old, new in re.findall(r"\u2018\s*([^\u2019]+?)\s*\u2019 is replaced by \u2018\s*([^\u2019]+?)\s*\u2019", text):
        if re.match(r"[A-Z][a-z]+ [a-z]", old.strip()) and parse(old):
            renamed.append((old.strip(), new.strip()))
    return {"number": number, "adopted": adopted, "inForce": in_force, "rows": rows, "renamed": renamed}


def eu_union_list(led: Ledger) -> list[dict]:
    regs = []
    for celex in REGULATIONS:
        body = led.fetch(f"{celex}.xhtml", CELLAR.format(celex=celex), f"Implementing Regulation, CELEX {celex}",
                         LICENCES["eu"], accept="application/xhtml+xml", page=EUR_LEX.format(celex=celex))
        regs.append((celex, parse_regulation(body)))
    easin = json.loads(led.fetch("easin_euconcern.json", EASIN, "EASIN catalogue: species of Union concern", LICENCES["eu"]))
    entries = []
    for celex, reg in regs:
        for r in reg["rows"]:
            entries.append({"name_listed": r["name"], "synonyms_listed": list(r["synonyms"]), "later_names": [],
                            "regulation": f"(EU) {reg['number']}", "celex": celex, "adopted": reg["adopted"],
                            "year_listed": int(reg["adopted"][:4]), "applies_from": r["appliesFrom"]})
        for old, new in reg["renamed"]:                     # later renamings: keep both names
            for e in entries:
                if parse(e["name_listed"]) == parse(old) or any(parse(n) == parse(old) for n in e["later_names"]):
                    n, syn = synonyms_in(new)
                    e["later_names"] += [n, *syn]
    key = lambda p: p.species if not p.infra else f"{p.species} {p.infra}"
    primary: dict[str, dict] = {}       # EASIN's current name and the name it gives as listed
    secondary: dict[str, dict] = {}     # EASIN's synonyms, used only when no primary name fits
    for x in easin:
        for n in [x["Name"], x.get("EUConcernName") or ""]:
            if n.strip() and (p := parse(synonyms_in(n)[0])):
                primary.setdefault(key(p), x)
        for s in x.get("Synonyms") or []:
            if p := parse(s["Synonym"]):
                secondary.setdefault(key(p), x)
    for e in entries:
        names = [p for n in [e["name_listed"], *e["later_names"], *e["synonyms_listed"]] if (p := parse(n))]
        x = (next((primary[key(p)] for p in names if key(p) in primary), None)
             or next((secondary[key(p)] for p in names if key(p) in secondary), None))
        e.update({"easin_id": x["EASINID"] if x else "", "easin_name": x["Name"] if x else "",
                  "easin_synonyms": [s["Synonym"] for s in (x.get("Synonyms") or [])] if x else [],
                  "kingdom": x["Kingdom"] if x else "", "class": x["Class"] if x else ""})
    return entries


def page_lines(body: str) -> list[str]:
    """The visible text of an HTML page, one non-empty line per element, entities decoded."""
    body = re.sub(r"(?s)<(script|style)[^>]*>.*?</\1>", "", body)
    lines = (html.unescape(l).replace("\u00a0", " ").strip() for l in re.sub(r"<[^>]+>", "\n", body).splitlines())
    return [re.sub(r"\s+", " ", l) for l in lines if l]


def parse_eu_states(body: str) -> list[dict]:
    lines = page_lines(body)
    return [{"name": a, "member_since": int(m.group(1))} for a, b in zip(lines, lines[1:])
            if (m := re.match(r"EU Member State since (\d{4})", b))]


def parse_eppo_members(body: str) -> list[dict]:
    lines = page_lines(body)
    a = next(i for i, l in enumerate(lines) if l.startswith("EPPO currently has"))
    b = next(i for i, l in enumerate(lines) if l == "Potential member countries")
    return [{"name": l} for l in lines[a + 1:b]]


def eu_member_states(led: Ledger) -> list[dict]:
    out = []
    for page in (0, 1):
        url = EU_STATES + (f"?page={page}" if page else "")
        out += parse_eu_states(led.fetch(f"eu_countries_{page}.html", url, "EU member states", LICENCES["eu"]).decode("utf-8", "replace"))
    return out


def eppo_lists(led: Ledger) -> list[dict]:
    body = led.fetch("eppo_categorization.csv", EPPO_LISTS, "EPPO categorization (A1, A2, Alert lists)", LICENCES["eppo"],
                     page="https://gd.eppo.int/rppo/EPPO/categorization")
    rows = list(csv.DictReader(io.StringIO(body.decode("utf-8"))))
    return [r for r in rows if r["qlist"] in EPPO_KEEP]


def parse_eppo_names(body: str) -> list[str]:
    """The table "Other scientific names" of an EPPO Global Database taxon page."""
    i = body.find("Other scientific names")
    if i < 0:
        return []
    block = body[i:body.find("</table>", i)]
    return [re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", "", n))).strip()
            for n in re.findall(r"<tr>\s*<td>(.*?)</td>\s*<td class=\"author\">", block, re.S)]


def _eppo_names(code: str) -> list[str]:
    body = _get(EPPO_TAXON.format(code=code))
    (CACHE / "eppo").mkdir(parents=True, exist_ok=True)
    (CACHE / "eppo" / f"{code}.html").write_bytes(body)
    return parse_eppo_names(body.decode("utf-8", "replace"))


def eppo_names(codes: list[str]) -> dict[str, list[str] | None]:
    """None where the page could not be fetched: that organism is then matched on its preferred name only."""
    def one(code):
        time.sleep(0.5)                                     # be gentle with the EPPO server
        try:
            return code, _eppo_names(code)
        except (RuntimeError, urllib.error.HTTPError):
            return code, None
    with ThreadPoolExecutor(2) as pool:
        out = dict(pool.map(one, codes))
    print(f"EPPO names: {sum(v is not None for v in out.values())} of {len(codes)} pages read", flush=True)
    return out


def eppo_members(led: Ledger) -> list[dict]:
    return parse_eppo_members(led.fetch("eppo_members.html", EPPO_MEMBERS, "EPPO member countries",
                                        LICENCES["eppo"]).decode("utf-8", "replace"))


def _canonical(n: Name) -> str:
    base = f"{n.genus.capitalize()} {n.epithet}"
    return f"{base} {n.infra}" if n.infra and not n.strict else base


def gbif_names(names: list[str]) -> list[dict]:
    """GBIF backbone match for each official name, with the accepted name's synonyms."""
    def one(name):
        try:
            return ask(name)
        except (RuntimeError, urllib.error.HTTPError):
            return {"name": name, "queried": "", "match_type": "NOT_FETCHED"}

    def ask(name):
        p = parse(name)
        if p and p.strict:          # a forma specialis or pathovar must not be widened to its species
            return {"name": name, "queried": "", "match_type": "NOT_ASKED_BELOW_SPECIES"}
        q = _canonical(p) if p and p.genus != "~virus" else name
        m = json.loads(_get(GBIF_MATCH.format(name=urllib.parse.quote(q))))
        acc = m.get("acceptedUsageKey") or m.get("usageKey")
        syn = []
        if acc and m.get("matchType") == "EXACT":
            res = json.loads(_get(GBIF_SYNONYMS.format(key=acc))).get("results", [])
            syn = sorted({r.get("canonicalName", "") for r in res if r.get("canonicalName")})
        acc_name = m.get("canonicalName", "") if not m.get("acceptedUsageKey") else ""
        if m.get("acceptedUsageKey"):
            acc_name = json.loads(_get(f"https://api.gbif.org/v1/species/{acc}")).get("canonicalName", "")
        return {"name": name, "queried": q, "match_type": m.get("matchType", ""), "rank": m.get("rank", ""),
                "status": m.get("status", ""), "usage_key": m.get("usageKey", ""), "accepted_key": acc or "",
                "accepted_name": acc_name, "synonyms": syn}
    with ThreadPoolExecutor(4) as pool:
        return list(pool.map(one, names))


# ---------------------------------------------------------------- writing data/external

def _read_csv(name: str) -> list[dict]:
    with open(EXTERNAL / name, encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))


def _write_csv(path: Path, rows: list[dict], cols: list[str]) -> None:
    with open(path, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=cols, extrasaction="ignore", lineterminator="\n")
        w.writeheader()
        for r in rows:
            w.writerow({k: ("; ".join(v) if isinstance(v, list) else v) for k, v in r.items()})


def _write_json(path: Path, doc) -> None:
    path.write_text(json.dumps(doc, indent=1, ensure_ascii=False) + "\n", encoding="utf-8", newline="\n")


def fetch() -> None:
    """Download every source, parse it and write data/external/. Network: a few minutes."""
    EXTERNAL.mkdir(parents=True, exist_ok=True)
    led = Ledger()
    eu = eu_union_list(led)
    print(f"EU Union list: {len(eu)} species from {len(REGULATIONS)} regulations")
    states = eu_member_states(led)
    print(f"EU member states: {len(states)}")
    ep = eppo_lists(led)
    members = eppo_members(led)
    print(f"EPPO: {len(ep)} list rows, {len(members)} member countries")
    codes = sorted({r["eppocode"] for r in ep})
    names = eppo_names(codes)
    led.rows.append({"id": "eppo_taxon_pages", "what": f"EPPO Global Database taxon pages ({len(codes)}): other scientific names",
                     "url": EPPO_TAXON.format(code="{code}"), "page": "https://gd.eppo.int",
                     "fetchedAt": datetime.now(timezone.utc).replace(microsecond=0).isoformat(),
                     "sha256": hashlib.sha256(json.dumps(names, sort_keys=True).encode()).hexdigest(),
                     "bytes": None, "licence": LICENCES["eppo"]})
    pref = {r["eppocode"]: r["organism_prefname"] for r in ep}
    official = sorted({e["name_listed"] for e in eu} | {e["easin_name"] for e in eu if e["easin_name"]} | set(pref.values()))
    gb = gbif_names(official)
    led.rows.append({"id": "gbif_backbone", "what": f"GBIF species match and synonyms for {len(official)} official names",
                     "url": GBIF_MATCH.format(name="{name}"), "page": "https://www.gbif.org/species/search",
                     "fetchedAt": datetime.now(timezone.utc).replace(microsecond=0).isoformat(),
                     "sha256": hashlib.sha256(json.dumps(gb, sort_keys=True).encode()).hexdigest(),
                     "bytes": None, "licence": LICENCES["gbif"]})
    _write_csv(EXTERNAL / "eu_union_list.csv", eu,
               ["name_listed", "synonyms_listed", "later_names", "regulation", "celex", "adopted", "year_listed",
                "applies_from", "easin_id", "easin_name", "easin_synonyms", "kingdom", "class"])
    _write_csv(EXTERNAL / "eu_member_states.csv", states, ["name", "member_since"])
    _write_csv(EXTERNAL / "eppo_lists.csv", [{**r, "list": EPPO_KEEP[r["qlist"]]} for r in ep],
               ["list", "eppocode", "organism_prefname", "main_type_taxo", "yr_add", "yr_trans", "yr_del"])
    _write_csv(EXTERNAL / "eppo_names.csv", [{"eppocode": c, "preferred_name": pref[c], "page_read": "no" if names[c] is None else "yes",
                                              "other_names": names[c] or []} for c in codes],
               ["eppocode", "preferred_name", "page_read", "other_names"])
    _write_csv(EXTERNAL / "eppo_member_countries.csv", members, ["name"])
    _write_csv(EXTERNAL / "gbif_names.csv", gb, ["name", "queried", "match_type", "rank", "status", "usage_key",
                                                  "accepted_key", "accepted_name", "synonyms"])
    _write_json(EXTERNAL / "sources.json", {"note": "Raw downloads behind data/external/. Exploratory, after the "
                                                    "registered test.", "sources": led.rows})
    fetch_counts()
    print(f"wrote {EXTERNAL}")


GBIF_COUNTS = "https://api.gbif.org/v1/occurrence/search?taxonKey={key}&limit=0&facet=country&facetLimit=300"


def _country_counts(key: str) -> list[tuple[str, int]]:
    body = json.loads(_get(GBIF_COUNTS.format(key=key)))
    facets = body.get("facets") or []
    return [(c["name"], int(c["count"])) for c in (facets[0]["counts"] if facets else [])]


def _species_key(key: str) -> str:
    """The accepted species a GBIF key belongs to. FirstRecords sometimes carries a duplicate or synonym key that
    holds no occurrences (the common myna's 4287165), so "already in GBIF there" is asked of the species."""
    r = json.loads(_get(f"https://api.gbif.org/v1/species/{key}"))
    return str(r.get("speciesKey") or r.get("acceptedKey") or key)


def write_counts(got: dict, species: dict, sgot: dict, scope: set[str]) -> None:
    """Only the countries checked here (EU and EPPO members) are kept; a key with none of them gets one empty row."""
    def rows(counts):
        kept = [(iso, n) for iso, n in counts if iso in scope]
        return kept or [("", 0)]
    _write_csv(EXTERNAL / "gbif_country_counts.csv",
               [{"gbif_key": k, "iso2": iso, "records": n} for k in sorted(got, key=int) for iso, n in rows(got[k])],
               ["gbif_key", "iso2", "records"])
    _write_csv(EXTERNAL / "gbif_species_counts.csv",
               [{"gbif_key": k, "species_key": sk, "iso2": iso, "records": n}
                for k, sk in sorted(species.items(), key=lambda x: int(x[0])) for iso, n in rows(sgot[sk])],
               ["gbif_key", "species_key", "iso2", "records"])


def fetch_counts() -> None:
    """GBIF occurrence records by country, two ways.

    gbif_country_counts.csv, by the key FirstRecords gives, the way the site checked its own lists: for every
    species near the top of a simple rule's list that the site had not checked, so those lists are built with
    the same kind of evidence as the sealed ones, and for every species an official list names.
    gbif_species_counts.csv, by the accepted species key, for every species an official list names: an official
    species GBIF already holds 10 or more records of in a country is not counted there, for any method."""
    from .validate import eppo_entries, eu_entries, load, match, places_of
    from .validate_parts import unchecked_keys
    full = load("data/stowaway.rl", seen=True)
    gbif = {r["name"]: r for r in _read_csv("gbif_names.csv")}
    official = {full.gbif[i] for es in (eu_entries(), eppo_entries()) for m in match(es, full, gbif).values()
                for i in m["rows"] if full.gbif[i]}
    sealed = json.loads((C.RESULTS / "forecasts-2023.json").read_bytes())
    checked = set((C.DATA / "gbif" / "checked.txt").read_text(encoding="utf-8").split())
    keys, scope = set(official), set()
    for f in ("eu_member_states.csv", "eppo_member_countries.csv"):
        cols, _ = places_of(full, [r["name"] for r in _read_csv(f)])
        keys |= unchecked_keys(full, sealed, cols, checked)
        scope |= {full.iso2[j] for j in cols}
    keys = sorted(keys, key=int)
    with ThreadPoolExecutor(4) as pool:
        got = dict(zip(keys, pool.map(_country_counts, keys)))
        species = dict(zip(sorted(official, key=int), pool.map(_species_key, sorted(official, key=int))))
        skeys = sorted(set(species.values()), key=int)
        sgot = dict(zip(skeys, pool.map(_country_counts, skeys)))
    write_counts(got, species, sgot, scope)
    now = datetime.now(timezone.utc).replace(microsecond=0).isoformat()
    lic = "GBIF.org occurrence data, counts only; cite as GBIF.org (2026), GBIF Occurrence Search, https://www.gbif.org"
    src = json.loads((EXTERNAL / "sources.json").read_text(encoding="utf-8"))
    src["sources"] = [s for s in src["sources"] if s["id"] not in ("gbif_counts", "gbif_species_counts")] + [
        {"id": "gbif_counts", "what": f"GBIF occurrence records by country for {len(keys)} taxa, by FirstRecords' GBIF key",
         "url": GBIF_COUNTS.format(key="{key}"), "page": "https://www.gbif.org/occurrence/search", "fetchedAt": now,
         "sha256": hashlib.sha256(json.dumps(got, sort_keys=True).encode()).hexdigest(), "bytes": None, "licence": lic},
        {"id": "gbif_species_counts", "what": f"GBIF occurrence records by country for the accepted species of {len(species)} "
         "taxa an official list names", "url": GBIF_COUNTS.format(key="{species key}"),
         "page": "https://www.gbif.org/occurrence/search", "fetchedAt": now,
         "sha256": hashlib.sha256(json.dumps(sgot, sort_keys=True).encode()).hexdigest(), "bytes": None, "licence": lic}]
    _write_json(EXTERNAL / "sources.json", src)
    print(f"GBIF counts for {len(keys)} taxa, and for the {len(skeys)} accepted species of {len(species)} official taxa")
