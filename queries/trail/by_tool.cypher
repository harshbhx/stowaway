// The cookbook's audit view: for each tool, how often it ran, the rows its queries returned, and how often
// it was refused.
MATCH (:Session)-[:HAS_CALL]->(c:ToolCall)
RETURN c.name AS tool, count(*) AS calls, sum(c.rows) AS rows,
       sum(CASE c.status WHEN 'rolled_back' THEN 1 ELSE 0 END) AS refused,
       sum(CASE c.status WHEN 'committed' THEN 1 ELSE 0 END) AS acted
ORDER BY calls DESC, tool
