// How the routes connect a species to a place, as paths a graph view can draw: the places the species is recorded in
// by $asOf, (:Taxon)-[:RECORDED_IN]->(:Region), and from each, chains of one or two ROUTE hops of its own group and
// capsule that end in $place. The strongest $limit chains by the product of their hops' strengths, as in
// route_chains.cypher. A description of how the routes connect, not a forecast.
// Params: $taxon (Taxon.id), $place (Region.id), $asOf (capsule year), $limit
MATCH (t:Taxon {id: $taxon})-[r:RECORDED_IN]->(a:Region)
WHERE r.year <= $asOf AND a.id <> $place
WITH t, t.group AS g, collect(a) AS rec
MATCH chain = (b:Region {id: $place})<-[hops:ROUTE*1..2 {asOf: $asOf, group: g}]-(a:Region)
WHERE a IN rec
WITH t, chain, a, reduce(s = 1.0, h IN hops | s * h.q) AS score
ORDER BY score DESC, a.id ASC
LIMIT $limit
MATCH recorded = (t)-[:RECORDED_IN]->(a)
RETURN recorded, chain, score
