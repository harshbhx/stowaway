// The dataset's finer species groups, each with the route group it belongs to and its number of species.
MATCH (t:Taxon)
WHERE t.taxaGroup <> ''
RETURN t.taxaGroup AS fine, t.group AS group, count(t) AS species
ORDER BY species DESC, fine ASC
