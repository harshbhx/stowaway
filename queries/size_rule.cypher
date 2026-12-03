// Baseline 1, the size rule: species already in the most places, not yet in $place by $asOf.
// Params: $place, $asOf, $limit, $group (optional: 'plants', 'insects' or 'other'), $fine (optional finer group)
// Sorted before the existence check, so the check stops as soon as $limit species pass it.
MATCH (t:Taxon)-[r:RECORDED_IN]->(:Region)
WHERE r.year <= $asOf AND ($group IS NULL OR t.group = $group) AND ($fine IS NULL OR t.taxaGroup = $fine)
WITH t, count(r) AS spread
ORDER BY spread DESC, t.id ASC
MATCH (b:Region {id: $place})
WHERE NOT EXISTS { MATCH (t)-[r2:RECORDED_IN]->(b) WHERE r2.year <= $asOf }
RETURN t.id AS id, t.name AS name, spread
ORDER BY spread DESC, id ASC
LIMIT $limit
