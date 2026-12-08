// The kept answers, newest first, each with the lookups it was based on and how many places and species
// those lookups touched.
// Params: $limit
MATCH (s:Session)-[h:ANSWERED]->(a:Answer)
OPTIONAL MATCH (a)-[:BASED_ON]->(c:ToolCall)
OPTIONAL MATCH (c)-[:TOUCHED]->(e)
WITH s, h, a, c, count(DISTINCT e) AS touched
ORDER BY c.seq
WITH s, h, a, collect(c {.seq, .name, .title, .status, .rows, touched: touched}) AS calls
RETURN a.session AS session, a.turn AS turn, a.ask AS ask, a.by AS by, a.model AS model, a.ms AS ms,
       h.ts AS ts, s.origin AS origin, calls
ORDER BY ts DESC
LIMIT $limit
