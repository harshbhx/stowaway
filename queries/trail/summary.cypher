// How much the trail holds: sessions, lookups and answers, counted by label.
MATCH (n)
WHERE n:Session OR n:ToolCall OR n:Answer
RETURN labels(n)[0] AS label, count(*) AS n
