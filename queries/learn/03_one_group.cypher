// Route learning, pass 2 of 3: one species group. Run once per group (plants, insects, other).
// Params: $asOf, $before, $until, $group, $shrink (20), $keep (40), $base (from 02_base_rate)
// Writes the $keep strongest (a)-[:ROUTE]->(b) into every place b for this group and capsule.

MATCH (a:Region) SET a.n = 0;

MATCH (a:Region)<-[ra:RECORDED_IN]-(t:Taxon {group: $group})
WHERE ra.year <= $before
WITH a, count(t) AS n
SET a.n = n;

MATCH (a:Region)<-[ra:RECORDED_IN]-(t:Taxon {group: $group})-[rb:RECORDED_IN]->(b:Region)
WHERE ra.year <= $before AND rb.year > $before AND rb.year <= $until
WITH a, b, count(t) AS v
CREATE (a)-[:MOVED {v: v}]->(b);

MATCH (a:Region)<-[ra:RECORDED_IN]-(t:Taxon {group: $group})-[rb:RECORDED_IN]->(b:Region)
WHERE ra.year <= $before AND rb.year <= $before AND a <> b
WITH a, b, count(t) AS v
CREATE (a)-[:BOTH {v: v}]->(b);

// strength of every a -> b, smoothed towards the all-species route, itself smoothed towards the base rate;
// keep the $keep strongest into each b (ties: lower place id first)
MATCH (b:Region), (a:Region)
WHERE a <> b
OPTIONAL MATCH (a)-[m:MOVED]->(b)
OPTIONAL MATCH (a)-[bo:BOTH]->(b)
OPTIONAL MATCH (a)-[ma:MOVED_ALL]->(b)
OPTIONAL MATCH (a)-[ba:BOTH_ALL]->(b)
WITH a, b, coalesce(m.v, 0) AS moved, a.n - coalesce(bo.v, 0) AS eligible,
     (coalesce(ma.v, 0) + $shrink * $base) / (a.nAll - coalesce(ba.v, 0) + $shrink) AS qAll
WITH a, b, moved, eligible, (moved + $shrink * qAll) / (eligible + $shrink) AS q
ORDER BY b.id, q DESC, a.id
WITH b, collect({a: a, q: q, moved: moved, eligible: eligible})[0..$keep] AS strongest
UNWIND strongest AS s
WITH b, s.a AS a, s
CREATE (a)-[:ROUTE {asOf: $asOf, group: $group, q: round(s.q, 6), moved: s.moved, eligible: s.eligible,
                    learnedFrom: $before + 1, learnedUntil: $until, learnedBy: 'relate'}]->(b);

MATCH ()-[m:MOVED]->() DELETE m;

MATCH ()-[b:BOTH]->() DELETE b;
