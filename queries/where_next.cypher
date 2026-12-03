// Where next: the places a species is most likely to be first recorded in, as of the end of $asOf.
// The watch list turned around: one species, every place it has not reached, same routes and same score.
// Params: $taxon (Taxon.id), $asOf (capsule year), $limit
MATCH (t:Taxon {id: $taxon})-[r:RECORDED_IN]->(a:Region)-[rt:ROUTE {asOf: $asOf}]->(b:Region)
WHERE r.year <= $asOf AND rt.group = t.group
  AND NOT EXISTS { MATCH (t)-[r2:RECORDED_IN]->(b) WHERE r2.year <= $asOf }
WITH b, sum(log(1 - rt.q) * CASE WHEN r.year > $asOf - 20 THEN 1.0 ELSE 0.3 END) AS lq,
     collect({place: a.name, placeId: a.id, q: rt.q, since: r.year}) AS via
RETURN b.id AS id, b.name AS name, b.subregion AS subregion, b.lat AS lat, b.lon AS lon,
       1 - exp(lq) AS score, via
ORDER BY score DESC, id ASC
LIMIT $limit
