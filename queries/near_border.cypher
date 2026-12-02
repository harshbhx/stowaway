// Close to the border: species recorded by $asOf within $km of $place but not in it, nearest first.
// Params: $place, $asOf, $km, $limit
MATCH (b:Region {id: $place})
MATCH (t:Taxon)-[r:RECORDED_IN]->(n:Region)
WHERE n <> b AND r.year <= $asOf
  AND point.distance(n.location, b.location) <= $km * 1000
  AND NOT EXISTS { MATCH (t)-[r2:RECORDED_IN]->(b) WHERE r2.year <= $asOf }
WITH t, min(point.distance(n.location, b.location)) / 1000 AS km, collect(n.name)[0..3] AS near
RETURN t.id AS id, t.name AS name, t.group AS group, round(km) AS km, near
ORDER BY km ASC, id ASC
LIMIT $limit
