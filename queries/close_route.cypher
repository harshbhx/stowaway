// Close a route: what if nothing could move from $from into $place? Rank $place's watch list, set the learned
// route from $from to $place (every group, capsule $asOf) to zero, rank it again, then put the route's strengths
// back, all inside one statement. Relate runs each statement as one transaction and its WebAssembly build has
// no BEGIN or ROLLBACK, so, like queries/whatif.cypher, the statement undoes its own write before it returns:
// the graph is the same afterwards. A route of strength 0 adds log(1 - 0) = 0 to every species' sum, so it is
// the same as the route not being there.
// Params: $from (Region.id), $place (Region.id), $asOf (capsule year), $limit,
//         $group (optional: 'plants', 'insects' or 'other'; null for all), $fine (optional finer group; null for all)
// Returns one row: closed (routes closed, one per group), before and after (each a list of
// {id, name, common, group, score, possiblyNative}, ordered as queries/watchlist.cypher orders them).
MATCH (a:Region {id: $from})-[rt:ROUTE {asOf: $asOf}]->(b:Region {id: $place})
WITH collect({group: rt.group, q: rt.q}) AS held, count(rt) AS closed
CALL {
  MATCH (b:Region {id: $place})<-[rt:ROUTE {asOf: $asOf}]-(a:Region)<-[r:RECORDED_IN]-(t:Taxon)
  WHERE r.year <= $asOf AND rt.group = t.group AND ($group IS NULL OR t.group = $group)
    AND ($fine IS NULL OR t.taxaGroup = $fine)
    AND NOT EXISTS { MATCH (t)-[r2:RECORDED_IN]->(b) WHERE r2.year <= $asOf }
  WITH b, t, sum(log(1 - rt.q) * CASE WHEN r.year > $asOf - 20 THEN 1.0 ELSE 0.3 END) AS lq
  MATCH (t)-[s:RECORDED_IN]->(p:Region)
  WHERE s.year <= $asOf
  WITH b, t, lq, count(p) AS spread, min(s.year) AS firstSeen,
       sum(CASE WHEN p.subregion = b.subregion THEN 1 ELSE 0 END) AS inSubregion
  WITH t, (spread >= 5 AND firstSeen <= $asOf - 50 AND inSubregion = 0) AS possiblyNative,
       1 - exp(lq) + 0.000001 * spread AS score
  ORDER BY possiblyNative ASC, score DESC, t.id ASC
  LIMIT $limit
  RETURN collect({id: t.id, name: t.name, common: t.common, group: t.group, score: score, possiblyNative: possiblyNative}) AS before
}
WITH held, closed, before
MATCH (a:Region {id: $from})-[rt:ROUTE {asOf: $asOf}]->(b:Region {id: $place})
SET rt.q = 0
WITH held, closed, before, count(rt) AS zeroed
CALL {
  MATCH (b:Region {id: $place})<-[rt:ROUTE {asOf: $asOf}]-(a:Region)<-[r:RECORDED_IN]-(t:Taxon)
  WHERE r.year <= $asOf AND rt.group = t.group AND ($group IS NULL OR t.group = $group)
    AND ($fine IS NULL OR t.taxaGroup = $fine)
    AND NOT EXISTS { MATCH (t)-[r2:RECORDED_IN]->(b) WHERE r2.year <= $asOf }
  WITH b, t, sum(log(1 - rt.q) * CASE WHEN r.year > $asOf - 20 THEN 1.0 ELSE 0.3 END) AS lq
  MATCH (t)-[s:RECORDED_IN]->(p:Region)
  WHERE s.year <= $asOf
  WITH b, t, lq, count(p) AS spread, min(s.year) AS firstSeen,
       sum(CASE WHEN p.subregion = b.subregion THEN 1 ELSE 0 END) AS inSubregion
  WITH t, (spread >= 5 AND firstSeen <= $asOf - 50 AND inSubregion = 0) AS possiblyNative,
       1 - exp(lq) + 0.000001 * spread AS score
  ORDER BY possiblyNative ASC, score DESC, t.id ASC
  LIMIT $limit
  RETURN collect({id: t.id, name: t.name, common: t.common, group: t.group, score: score, possiblyNative: possiblyNative}) AS after
}
WITH held, closed, before, after
UNWIND held AS h
MATCH (a:Region {id: $from})-[rt:ROUTE {asOf: $asOf, group: h.group}]->(b:Region {id: $place})
SET rt.q = h.q
WITH closed, before, after, count(rt) AS restored
RETURN closed, restored, before, after
