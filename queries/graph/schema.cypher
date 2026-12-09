// The graph's schema, drawn: one node per label and one relationship per type that joins two labels, as Relate's
// db.schema.visualization() works it out from the graph it is asked (the procedure Neo4j Browser's :schema runs).
// Each label node carries the indexes and constraints Relate keeps on it. No parameters.
CALL db.schema.visualization()
