// Keep one tool call: the call, the session it belongs to, and a TOUCHED edge to every place and species
// it was asked about or returned. One statement, so the call and its edges are kept together or not at all.
// status: 'read' (it only read the graph), 'committed' (it acted), 'rolled_back' (it was refused; no edges).
// Params: $session, $seq, $turn, $ts (epoch ms, integer), $origin ('site' or 'mcp'), $by, $model, $name,
//         $title, $ask, $status, $rows, $ms, $queries, $input (JSON text), $error, $places, $species (ids)
MERGE (s:Session {id: $session})
  ON CREATE SET s.startedAt = $ts, s.origin = $origin
CREATE (s)-[:HAS_CALL {ts: $ts}]->(c:ToolCall {
  session: $session, seq: $seq, turn: $turn, name: $name, title: $title, ask: $ask, by: $by, model: $model,
  status: $status, rows: $rows, ms: $ms, queries: $queries, input: $input, error: $error
})
WITH c
OPTIONAL MATCH (r:Region) WHERE r.id IN $places
WITH c, collect(r) AS places
OPTIONAL MATCH (t:Taxon) WHERE t.id IN $species
WITH c, places, collect(t) AS species
FOREACH (x IN places | CREATE (c)-[:TOUCHED]->(x))
FOREACH (x IN species | CREATE (c)-[:TOUCHED]->(x))
RETURN c.seq AS seq, size(places) AS places, size(species) AS species
