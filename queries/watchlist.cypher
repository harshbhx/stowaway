// Watch list: foreign species not yet recorded in $place by the end of $asOf, ranked by the route graph.
// Params: $place (Region.id), $asOf (capsule year: 1980, 1990, 2000, 2010 or 2023), $limit,
//         $group (optional: 'plants', 'insects' or 'other'; null for all),
//         $fine (optional: one of the dataset's finer groups, e.g. 'Birds'; null for all)
// A species scores 1 - prod(1 - q)^w over the places it is already in, where q is the strength of the
// route from that place into $place (learned from the ten years before $asOf) and w is 1 if the species
// reached that place in the last 20 years, else 0.3. Ties fall back to how widespread the species is.
MATCH (b:Region {id: $place})<-[rt:ROUTE {asOf: $asOf}]-(a:Region)<-[r:RECORDED_IN]-(t:Taxon)
WHERE r.year <= $asOf AND rt.group = t.group AND ($group IS NULL OR t.group = $group)
  AND ($fine IS NULL OR t.taxaGroup = $fine)
  AND NOT EXISTS { MATCH (t)-[r2:RECORDED_IN]->(b) WHERE r2.year <= $asOf }
WITH b, t,
     sum(log(1 - rt.q) * CASE WHEN r.year > $asOf - 20 THEN 1.0 ELSE 0.3 END) AS lq,
     collect({place: a.name, placeId: a.id, q: rt.q, since: r.year}) AS via
MATCH (t)-[s:RECORDED_IN]->(p:Region)
WHERE s.year <= $asOf
WITH b, t, lq, via, count(p) AS spread, min(s.year) AS firstSeen,
     sum(CASE WHEN p.subregion = b.subregion THEN 1 ELSE 0 END) AS inSubregion
WITH t, via, spread, firstSeen,
     (spread >= 5 AND firstSeen <= $asOf - 50 AND inSubregion = 0) AS possiblyNative,
     1 - exp(lq) + 0.000001 * spread AS score
RETURN t.id AS id, t.name AS name, t.common AS common, t.gbif AS gbifKey, t.group AS group, t.taxaGroup AS fine,
       score, spread, firstSeen, possiblyNative, via
ORDER BY possiblyNative ASC, score DESC, id ASC
LIMIT $limit
