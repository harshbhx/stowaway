// Stepping stones: the strongest routes into $place in capsule $asOf, all groups together.
// Params: $place, $asOf, $limit
MATCH (a:Region)-[rt:ROUTE {asOf: $asOf}]->(b:Region {id: $place})
RETURN a.id AS id, a.name AS name, a.lat AS lat, a.lon AS lon, rt.group AS group,
       rt.q AS q, rt.moved AS moved, rt.eligible AS eligible
ORDER BY q DESC
LIMIT $limit
