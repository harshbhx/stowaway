// Find a place by name (full-text index region_name).
// Params: $text, $limit
CALL db.index.fulltext.queryNodes('region_name', $text) YIELD node, score
RETURN node.id AS id, node.name AS name, node.subregion AS subregion, score
ORDER BY score DESC
LIMIT $limit
