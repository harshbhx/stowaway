// Reveal: which of these species were first recorded in $place in the ten years after $asOf.
// Params: $place (Region.id), $asOf, $ids (list of Taxon.id)
MATCH (t:Taxon)-[r:RECORDED_IN]->(b:Region {id: $place})
WHERE t.id IN $ids AND r.year > $asOf AND r.year <= $asOf + 10
RETURN t.id AS id, r.year AS arrived
ORDER BY arrived
