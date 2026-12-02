// Route learning, pass 1 of 3: counts over every species. Run once per capsule.
// Params: $before (last year of "already there"), $until (last year of the learning decade)
// Leaves on the graph: Region.nAll, (a)-[:MOVED_ALL {v}]->(b), (a)-[:BOTH_ALL {v}]->(b)

// species already in each place by $before
MATCH (a:Region) SET a.nAll = 0;

MATCH (a:Region)<-[ra:RECORDED_IN]-(t:Taxon)
WHERE ra.year <= $before
WITH a, count(t) AS n
SET a.nAll = n;

// species that were in a by $before and were first recorded in b during the learning decade
MATCH (a:Region)<-[ra:RECORDED_IN]-(t:Taxon)-[rb:RECORDED_IN]->(b:Region)
WHERE ra.year <= $before AND rb.year > $before AND rb.year <= $until
WITH a, b, count(t) AS v
CREATE (a)-[:MOVED_ALL {v: v}]->(b);

// species that were already in both a and b by $before (so they could not move from a to b)
MATCH (a:Region)<-[ra:RECORDED_IN]-(t:Taxon)-[rb:RECORDED_IN]->(b:Region)
WHERE ra.year <= $before AND rb.year <= $before AND a <> b
WITH a, b, count(t) AS v
CREATE (a)-[:BOTH_ALL {v: v}]->(b);
