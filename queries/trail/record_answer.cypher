// Keep an answer, with a BASED_ON edge to each lookup it was written from.
// Params: $session, $turn, $ts (epoch ms), $ask, $text, $by, $model, $ms, $seqs (the calls' seq numbers)
MATCH (s:Session {id: $session})
CREATE (s)-[:ANSWERED {ts: $ts}]->(a:Answer {session: $session, turn: $turn, ask: $ask, text: $text, by: $by, model: $model, ms: $ms})
WITH a
OPTIONAL MATCH (c:ToolCall {session: $session}) WHERE c.seq IN $seqs
WITH a, collect(c) AS calls
FOREACH (c IN calls | CREATE (a)-[:BASED_ON]->(c))
RETURN a.turn AS turn, size(calls) AS basedOn
