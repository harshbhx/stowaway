// The places and species the agent has looked at most, counted over every kept lookup.
// Params: $limit
MATCH (c:ToolCall)-[:TOUCHED]->(e)
WITH e, count(DISTINCT c) AS lookups
RETURN CASE WHEN e:Region THEN 'place' ELSE 'species' END AS kind, e.id AS id, e.name AS name, e.common AS common, lookups
ORDER BY lookups DESC, name
LIMIT $limit
