// Reveal for one species: the places it was first recorded in during the ten years after $asOf.
// Params: $taxon (Taxon.id), $asOf
MATCH (t:Taxon {id: $taxon})-[r:RECORDED_IN]->(b:Region)
WHERE r.year > $asOf AND r.year <= $asOf + 10
RETURN b.id AS id, b.name AS name, r.year AS arrived
ORDER BY arrived, name
