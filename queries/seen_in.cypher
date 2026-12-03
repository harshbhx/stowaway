// Outside evidence for Today's list: does GBIF already hold occurrence records of these species in
// $place's country? FirstRecords only knows foreign arrivals, so a species can top a watch list and yet
// be native there, or present but never published as a first record. Present-day data: never used on a
// sealed capsule or in the back-test.
// Params: $place (Region.id), $ids (list of Taxon.id)
MATCH (b:Region {id: $place})
UNWIND $ids AS id
MATCH (t:Taxon {id: id})
OPTIONAL MATCH (t)-[s:SEEN_IN]->(b)
RETURN t.id AS id, t.gbif AS gbifKey, coalesce(t.gbifChecked, false) AS checked,
       coalesce(s.records, 0) AS records, b.gbifScope AS scope
