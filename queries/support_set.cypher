// How solid is a pick: the first records one species' place on a watch list rests on. queries/watchlist.cypher
// scores a species 1 - prod(1 - q)^w over the places a it is already recorded in that have a route into $place, so
// -ln(1 - score) = sum over those records of -w * ln(1 - q_a->place): each first record adds its own term, and
// taking a record away takes away exactly its term. This returns every first record of $taxon up to $asOf, the
// route from its place into $place for the species' group (null where none was learned) and the record's term,
// plus whether its place is in $place's world region (the watch list's possibly-native flag reads that). Nothing
// here changes the model: it is the list's own score, read record by record. lib/support.ts finds the fewest
// records whose removal drops the species off the list.
// Params: $taxon (Taxon.id), $place (Region.id), $asOf (capsule year)
// Returns one row per first record: placeId, place, year, inSubregion, q, moved, eligible, w, term
// (term = -w * ln(1 - q), 0 where no route), largest term first.
MATCH (t:Taxon {id: $taxon}), (b:Region {id: $place})
MATCH (t)-[r:RECORDED_IN]->(a:Region)
WHERE r.year <= $asOf
OPTIONAL MATCH (a)-[rt:ROUTE {asOf: $asOf}]->(b)
WHERE rt.group = t.group
WITH a, b, r, rt, CASE WHEN r.year > $asOf - 20 THEN 1.0 ELSE 0.3 END AS w
RETURN a.id AS placeId, a.name AS place, r.year AS year, a.subregion = b.subregion AS inSubregion,
       rt.q AS q, rt.moved AS moved, rt.eligible AS eligible, w,
       CASE WHEN rt IS NULL THEN 0.0 ELSE -log(1 - rt.q) * w END AS term
ORDER BY term DESC, year ASC, placeId ASC
