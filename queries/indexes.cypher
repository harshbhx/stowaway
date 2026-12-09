// The indexes Relate keeps on the graph, as SHOW INDEXES lists them: the range indexes behind the uniqueness
// constraints and the year filters, the full-text indexes behind search, the point index behind "near the border"
// and the vector index behind "spreads like". Relate's two token-lookup indexes (one for labels, one for
// relationship types, named by a hash) are left out. The same file runs on data/stowaway.rl and in the browser,
// and the parity tests check the browser's graph keeps the store's indexes.
// No parameters.
SHOW INDEXES YIELD name, type, entityType, labelsOrTypes, properties, state
WHERE type <> 'LOOKUP'
RETURN name, type, entityType, labelsOrTypes, properties, state
ORDER BY name
