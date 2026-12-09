// Where a place's watch list comes from: the list ($place, $asOf, $group, top $limit species, not possibly
// native) taken apart by source place. Each listed species s scores 1 - prod(1 - q)^w over the places a it is
// already in (queries/watchlist.cypher), so -ln(1 - score) = sum over a of -w * ln(1 - q_a->place), and each
// source place's part of that sum is its contribution to the list. This changes nothing about the model: it is
// the list's own score, read place by place, so the map can explain the list. The route strength q is the same
// one queries/routes_into.cypher returns; routes_into on its own ranks single routes, which for small samples
// is mostly noise.
// Params: $place (Region.id), $asOf (capsule year), $limit (list length, e.g. 100),
//         $group (optional: 'plants', 'insects' or 'other'; null for all)
// Returns one row per source place: id, name, lat, lon, contribution (sum of -w * ln(1 - q) over the listed
// species it holds), species (how many listed species it holds), moves (the largest observed moves behind any
// route it sends), q (its strongest single route, for reference).
CALL {
  MATCH (b:Region {id: $place})<-[rt:ROUTE {asOf: $asOf}]-(a:Region)<-[r:RECORDED_IN]-(t:Taxon)
  WHERE r.year <= $asOf AND rt.group = t.group AND ($group IS NULL OR t.group = $group)
    AND NOT EXISTS { MATCH (t)-[r2:RECORDED_IN]->(b) WHERE r2.year <= $asOf }
  WITH b, t, sum(log(1 - rt.q) * CASE WHEN r.year > $asOf - 20 THEN 1.0 ELSE 0.3 END) AS lq
  MATCH (t)-[s:RECORDED_IN]->(p:Region)
  WHERE s.year <= $asOf
  WITH b, t, lq, count(p) AS spread, min(s.year) AS firstSeen,
       sum(CASE WHEN p.subregion = b.subregion THEN 1 ELSE 0 END) AS inSubregion
  WITH t, (spread >= 5 AND firstSeen <= $asOf - 50 AND inSubregion = 0) AS possiblyNative,
       1 - exp(lq) + 0.000001 * spread AS score
  WHERE NOT possiblyNative
  ORDER BY score DESC, t.id ASC
  LIMIT $limit
  RETURN collect(t.id) AS listed
}
MATCH (b:Region {id: $place})<-[rt:ROUTE {asOf: $asOf}]-(a:Region)<-[r:RECORDED_IN]-(t:Taxon)
WHERE r.year <= $asOf AND rt.group = t.group AND t.id IN listed
WITH a, sum(-log(1 - rt.q) * CASE WHEN r.year > $asOf - 20 THEN 1.0 ELSE 0.3 END) AS contribution,
     count(DISTINCT t) AS species, max(rt.moved) AS moves, max(rt.q) AS q
RETURN a.id AS id, a.name AS name, a.lat AS lat, a.lon AS lon, contribution, species, moves, q
ORDER BY contribution DESC, id ASC
