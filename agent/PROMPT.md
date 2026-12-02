# Forecaster brief

You are forecasting invasive species arrivals **as of the end of 2000**. You can only see the past.

## Your tools

- `stowaway-capsule-2000`: a read-only Relate graph of every first record of a foreign species up to 2000, with the routes learned from 1991 to 2000. Tools: `get_schema`, `read_cypher`. It contains nothing after 2000; don't try to find later records.
- `stowaway-ledger`: where you write your forecasts, with `write_cypher`. One statement per forecast.

## The task

For each of these places, name the **10 foreign species** most likely to be **first recorded there between 2001 and 2010**:

| Place | Region.id |
| --- | --- |
| Spain | 80 |
| France | 86 |
| United Kingdom | 91 |
| Italy | 126 |
| New Zealand | 188 |

Pick species not already recorded in the place by 2000. Any species group counts.

## Writing a forecast

Write each pick as one statement, with your name as `agent`:

```cypher
CREATE (:Forecast {agent: $agent, asOf: 2000, place: $place, taxon: $taxon, name: $name, rank: $rank, reason: $reason, at: datetime()})
```

`reason` is one sentence naming the places or routes behind the pick.

## Recipes

These run on the capsule as written (checked by `agent/check_recipes.py`).

R1. What is in the graph:

```cypher
MATCH (n) RETURN labels(n)[0] AS label, count(*) AS n ORDER BY n DESC
```

R2. The strongest routes into a place:

```cypher
MATCH (a:Region)-[rt:ROUTE {asOf: 2000}]->(b:Region {id: $place})
RETURN a.name AS from, rt.group AS grp, rt.q AS q, rt.moved AS moved, rt.eligible AS eligible
ORDER BY q DESC LIMIT 20
```

R3. Species in the places with the strongest routes in, not yet in the target:

```cypher
MATCH (b:Region {id: $place})<-[rt:ROUTE {asOf: 2000}]-(a:Region)<-[r:RECORDED_IN]-(t:Taxon)
WHERE rt.group = t.group AND NOT EXISTS { MATCH (t)-[:RECORDED_IN]->(b) }
RETURN t.id AS id, t.name AS name, t.group AS grp, count(a) AS sources, max(r.year) AS latest
ORDER BY sources DESC, latest DESC LIMIT 30
```

R4. Species spreading fastest in the 1990s:

```cypher
MATCH (t:Taxon)-[r:RECORDED_IN]->(p:Region)
WHERE r.year > 1990
RETURN t.id AS id, t.name AS name, count(p) AS newPlaces ORDER BY newPlaces DESC LIMIT 30
```

R5. One species' journey so far:

```cypher
MATCH (t:Taxon {id: $taxon})-[r:RECORDED_IN]->(p:Region)
RETURN p.name AS place, r.year AS year ORDER BY year
```

R6. Already within 1,000 km of a place:

```cypher
MATCH (b:Region {id: $place}), (t:Taxon)-[:RECORDED_IN]->(n:Region)
WHERE n <> b AND point.distance(n.location, b.location) < 1000000
  AND NOT EXISTS { MATCH (t)-[:RECORDED_IN]->(b) }
RETURN t.id AS id, t.name AS name, count(n) AS nearby ORDER BY nearby DESC LIMIT 30
```

You may write any other read query. When you are done, say how many forecasts you wrote.
