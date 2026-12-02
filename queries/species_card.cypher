// One species: its names, group, and where it had been recorded by the end of $asOf.
// Params: $taxon (Taxon.id), $asOf
MATCH (t:Taxon {id: $taxon})
OPTIONAL MATCH (t)-[r:RECORDED_IN]->(p:Region)
WHERE r.year <= $asOf
RETURN t.id AS id, t.name AS name, t.common AS common, t.gbif AS gbifKey, t.group AS group, t.taxaGroup AS fine,
       count(p) AS spread, min(r.year) AS firstSeen, collect(p.id) AS places
