// Baseline 2, the neighbour rule: species already in the most places of $place's world sub-region.
// Params: $place, $asOf, $limit, $group (optional: 'plants', 'insects' or 'other'), $fine (optional finer group)
MATCH (b:Region {id: $place})-[:IN]->(sub:Subregion)<-[:IN]-(n:Region)<-[r:RECORDED_IN]-(t:Taxon)
WHERE n <> b AND r.year <= $asOf AND ($group IS NULL OR t.group = $group)
  AND ($fine IS NULL OR t.taxaGroup = $fine)
  AND NOT EXISTS { MATCH (t)-[r2:RECORDED_IN]->(b) WHERE r2.year <= $asOf }
RETURN t.id AS id, t.name AS name, count(n) AS neighbours
ORDER BY neighbours DESC, id ASC
LIMIT $limit
