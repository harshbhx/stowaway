// The strongest routes into a place, as a graph: each route is a path (:Region)-[:ROUTE]->(:Region {id: $place}),
// and each place a route comes from is drawn in its world region, (:Region)-[:IN]->(:Subregion), so the picture shows
// which parts of the world a place's routes reach back to.
// Params: $place (Region.id), $asOf (capsule year), $group ('plants', 'insects' or 'other'), $limit
MATCH route = (a:Region)-[rt:ROUTE {asOf: $asOf, group: $group}]->(b:Region {id: $place})
WITH route, a, rt
ORDER BY rt.q DESC, a.id ASC
LIMIT $limit
MATCH region = (a)-[:IN]->(:Subregion)
RETURN route, region
