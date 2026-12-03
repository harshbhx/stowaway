// Early-warning places: where species tend to be recorded before they turn up elsewhere.
// For each place, count the species that were recorded there and then turned up next in places its routes
// lead to, over the ten years a capsule learned from. Routes are the strongest into each place, so this
// counts how often a place has been the stepping stone for others.
// Capinha et al. (2023, PNAS) found such hubs in first-record data and proposed them as early warning.
// Params: $asOf, $group (null for all), $limit
MATCH (a:Region)-[rt:ROUTE {asOf: $asOf}]->(b:Region)
WHERE $group IS NULL OR rt.group = $group
WITH a, sum(rt.moved) AS moved, count(DISTINCT b) AS reach
RETURN a.id AS id, a.name AS name, a.subregion AS subregion, a.lat AS lat, a.lon AS lon,
       moved, reach
ORDER BY moved DESC, id ASC
LIMIT $limit
