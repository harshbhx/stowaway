// Forget the trail: every session, lookup and answer, and their edges. The records are not touched.
MATCH (n)
WHERE n:Session OR n:ToolCall OR n:Answer
DETACH DELETE n
RETURN count(*) AS removed
