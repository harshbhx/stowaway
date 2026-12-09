// Where the latest answer came from, as a graph: the session, the answer, the lookups it was based on and the places
// and species each lookup touched. The shape of Relate's tool-call provenance recipe, read back from the trail.
//   (:Session)-[:ANSWERED]->(:Answer)-[:BASED_ON]->(:ToolCall)-[:TOUCHED]->(:Region | :Taxon)
//   (:Session)-[:HAS_CALL]->(:ToolCall)
// No parameters. No rows until the agent has answered a question in this browser.
MATCH (s:Session)-[asked:ANSWERED]->(a:Answer)
WITH s, a ORDER BY asked.ts DESC LIMIT 1
MATCH based = (s)-[:ANSWERED]->(a)-[:BASED_ON]->(c:ToolCall)
MATCH made = (s)-[:HAS_CALL]->(c)
OPTIONAL MATCH touched = (c)-[:TOUCHED]->()
RETURN based, made, touched
