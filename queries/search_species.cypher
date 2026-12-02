// Find a species by any part of its scientific name (full-text index taxon_name).
// Params: $text, $limit
CALL db.index.fulltext.queryNodes('taxon_name', $text) YIELD node, score
MATCH (node)-[r:RECORDED_IN]->(p:Region)
RETURN node.id AS id, node.name AS name, node.group AS group, score, count(p) AS places, min(r.year) AS firstSeen
ORDER BY score DESC
LIMIT $limit
