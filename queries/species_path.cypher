// A species' journey: every place it was first recorded in, in order.
// Params: $id (Taxon.id)
MATCH (t:Taxon {id: $id})-[r:RECORDED_IN]->(p:Region)
RETURN p.id AS id, p.name AS name, r.year AS year, p.lat AS lat, p.lon AS lon, p.subregion AS subregion
ORDER BY year, name
