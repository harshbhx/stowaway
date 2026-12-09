// The constraints Relate enforces on the graph, as SHOW CONSTRAINTS lists them: unique ids for places and species,
// and, once the agent has kept a trail, the NODE KEYs and typed relationship properties of its provenance recipe.
// The same file runs on data/stowaway.rl and in the browser; the parity tests compare the two.
// No parameters.
SHOW CONSTRAINTS YIELD name, type, entityType, labelsOrTypes, properties, propertyType
RETURN name, type, entityType, labelsOrTypes, properties, propertyType
ORDER BY name
