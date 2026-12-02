// What a capsule is: its year, test role, the years its routes were learned from, and what it contains.
MATCH (c:Capsule)
OPTIONAL MATCH (m:Meta)
RETURN c.year AS year, c.role AS role, c.windowStart AS revealFrom, c.windowEnd AS revealTo,
       c.routesFrom AS routesFrom, c.routesUntil AS routesUntil, m.source AS source, m.licence AS licence
ORDER BY year
