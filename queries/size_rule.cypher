// Baseline 1, the size rule: species already in the most places, not yet in $place by $asOf.
// Params: $place, $asOf, $limit, $group (optional: 'plants', 'insects' or 'other')
MATCH (b:Region {id: $place})
MATCH (t:Taxon)-[r:RECORDED_IN]->(:Region)
WHERE r.year <= $asOf AND ($group IS NULL OR t.group = $group)
  AND NOT EXISTS { MATCH (t)-[r2:RECORDED_IN]->(b) WHERE r2.year <= $asOf }
RETURN t.id AS id, t.name AS name, count(r) AS spread
ORDER BY spread DESC, id ASC
LIMIT $limit
