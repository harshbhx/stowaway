// One answer's provenance: the lookups it was based on, in order, and the places and species each touched.
// Params: $session, $turn
MATCH (a:Answer {session: $session, turn: $turn})-[:BASED_ON]->(c:ToolCall)
OPTIONAL MATCH (c)-[:TOUCHED]->(e)
WITH c, e
ORDER BY coalesce(e.name, '')
WITH c, [x IN collect(e) | {kind: CASE WHEN x:Region THEN 'place' ELSE 'species' END, id: x.id, name: x.name, common: x.common}] AS touched
RETURN c.seq AS seq, c.name AS name, c.title AS title, c.status AS status, c.rows AS rows, c.ms AS ms,
       c.queries AS queries, c.input AS input, touched
ORDER BY seq
