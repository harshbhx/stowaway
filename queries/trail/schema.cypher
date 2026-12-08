// The agent's trail: every lookup the agent makes is kept in the graph, after Relate's cookbook recipe
// "Audit where an agent's memories came from" (relatedb.ai/cookbook/tool-call-provenance).
//   (:Session)-[:HAS_CALL {ts}]->(:ToolCall)-[:TOUCHED]->(:Region | :Taxon)
//   (:Session)-[:ANSWERED {ts}]->(:Answer)-[:BASED_ON]->(:ToolCall)
// Created once in a graph that lacks it. Statements are separated by semicolons.
CREATE CONSTRAINT trail_session IF NOT EXISTS FOR (s:Session) REQUIRE s.id IS UNIQUE;

CREATE CONSTRAINT trail_call IF NOT EXISTS FOR (c:ToolCall) REQUIRE (c.session, c.seq) IS NODE KEY;

CREATE CONSTRAINT trail_call_ts IF NOT EXISTS FOR ()-[h:HAS_CALL]-() REQUIRE h.ts IS :: INTEGER;

CREATE CONSTRAINT trail_call_ts_set IF NOT EXISTS FOR ()-[h:HAS_CALL]-() REQUIRE h.ts IS NOT NULL;

CREATE CONSTRAINT trail_answer IF NOT EXISTS FOR (a:Answer) REQUIRE (a.session, a.turn) IS NODE KEY;
