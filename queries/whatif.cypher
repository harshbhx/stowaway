// What if: suppose $taxon is found in $at at the end of $asOf. Write that sighting, re-score the watch list
// for $place, then delete it, all inside one statement. Relate runs each statement as one transaction,
// so the hypothetical sighting never outlives the query.
// Params: $taxon (Taxon.id), $at (Region.id), $place, $asOf, $limit
MATCH (h:Taxon {id: $taxon}), (at:Region {id: $at})
CREATE (h)-[x:RECORDED_IN {year: $asOf, confidence: 'hypothetical'}]->(at)
WITH x
CALL {
  MATCH (b:Region {id: $place})<-[rt:ROUTE {asOf: $asOf}]-(a:Region)<-[r:RECORDED_IN]-(t:Taxon)
  WHERE r.year <= $asOf AND rt.group = t.group
    AND NOT EXISTS { MATCH (t)-[r2:RECORDED_IN]->(b) WHERE r2.year <= $asOf }
  WITH t, sum(log(1 - rt.q) * CASE WHEN r.year > $asOf - 20 THEN 1.0 ELSE 0.3 END) AS lq
  RETURN t.id AS id, t.name AS name, 1 - exp(lq) AS score
  ORDER BY score DESC, id ASC
  LIMIT $limit
}
WITH x, collect({id: id, name: name, score: score}) AS ranked
DELETE x
RETURN ranked
