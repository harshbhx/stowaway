// Spreads like this one: species whose spread across the 12 world sub-regions looks most like $id's
// (vector index on Taxon.genome), and where those have gone that $id has not.
// Params: $id, $limit
MATCH (s:Taxon {id: $id})
MATCH (t:Taxon)
SEARCH t IN (VECTOR INDEX taxon_genome FOR s.genome LIMIT $limit) SCORE AS similarity
WHERE t <> s
OPTIONAL MATCH (t)-[:RECORDED_IN]->(p:Region)
WHERE NOT EXISTS { MATCH (s)-[:RECORDED_IN]->(p) }
RETURN t.id AS id, t.name AS name, t.group AS group, similarity, collect(DISTINCT p.name)[0..5] AS goneWhereThisHasNot
ORDER BY similarity DESC
