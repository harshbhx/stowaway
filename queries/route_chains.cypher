// How the routes connect: chains of up to three ROUTE hops from places a species is already recorded in to $place.
// A description of the route graph, not a forecast: the README measures that stepping-stone places do not predict spread.
// A chain scores the product of its hops' route strengths (q), the chance that every hop happens if each were independent.
// Params: $taxon (Taxon.id), $place (Region.id), $asOf (capsule year: 1980, 1990, 2000, 2010 or 2023),
//         $sources (how many of the species' most recently recorded places to start from, e.g. 40), $limit
// Only routes of the species' own group are walked, and only those of capsule $asOf, so a past capsule knows nothing later.
// Bounded so it runs in the browser: the variable-length pattern grows backwards from $place (40 routes in, at most, per
// place and group, so at most 1 + 40 + 40*40 paths); the third hop is the one route out of a recorded place into where
// that path begins. Chains never revisit a place. Returns one row per chain, strongest first:
// from/places/ids (start to $place), qs (one strength per hop, same order), hops, score.
MATCH (t:Taxon {id: $taxon})
WITH t, t.group AS g
MATCH (t)-[r:RECORDED_IN]->(s0:Region)
WHERE r.year <= $asOf AND s0.id <> $place
WITH g, s0, r ORDER BY r.year DESC, s0.id ASC LIMIT $sources
WITH g, collect(s0.id) AS rec
OPTIONAL MATCH (s:Region)-[x:ROUTE {asOf: $asOf, group: g}]->(m:Region)
WHERE s.id IN rec AND NOT m.id IN rec
WITH g, rec, collect({s: s.id, sn: s.name, m: m.id, q: x.q}) AS pre
WITH g, rec, pre, [e IN pre | e.m] AS entries
MATCH p = (b:Region {id: $place})<-[hops:ROUTE*1..2 {asOf: $asOf, group: g}]-(a:Region)
WHERE a.id <> $place AND (a.id IN rec OR a.id IN entries)
WITH p, hops, a, rec, pre, reduce(ps = 1.0, h IN hops | ps * h.q) AS ps
ORDER BY ps DESC, a.id ASC LIMIT 200
UNWIND CASE WHEN a.id IN rec THEN [{s: a.id, sn: a.name, q: 1.0, first: false}] ELSE [e IN pre WHERE e.m = a.id | {s: e.s, sn: e.sn, q: e.q, first: true}] END AS via
WITH p, hops, via, [n IN nodes(p) | n.id] AS ids
WHERE NOT (via.first AND (via.s IN ids OR size(hops) = 1))
WITH reverse([n IN nodes(p) | n.name]) AS ns, reverse(ids) AS nids, reverse([h IN hops | h.q]) AS hq, via
WITH CASE WHEN via.first THEN [via.sn] + ns ELSE ns END AS places,
     CASE WHEN via.first THEN [via.s] + nids ELSE nids END AS ids,
     CASE WHEN via.first THEN [via.q] + hq ELSE hq END AS qs
RETURN ids[0] AS id, places[0] AS from, places, ids, qs, size(qs) AS hops,
       reduce(sc = 1.0, v IN qs | sc * v) AS score
ORDER BY score DESC, hops ASC, ids ASC
LIMIT $limit
