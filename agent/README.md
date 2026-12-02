# agent

Agents forecast from a **sealed capsule** over Relate's MCP server, write each forecast into a shared ledger, and get graded against what really happened.

| File | What |
| --- | --- |
| `mcp.json` | Two MCP servers: the 2000 capsule, read-only (tools: `get_schema`, `read_cypher`), and the writable ledger `results/ledger.rl` (adds `write_cypher`) |
| `PROMPT.md` | The forecaster brief: five places, ten picks each, six checked query recipes |
| `check_recipes.py` | Runs every recipe on the capsule and checks the capsule holds no record after 2000 |
| `grade.py` | Grades every agent's picks next to the route graph's and the size rule's top 10; writes `results/AGENTS.md` |

## Run it

```sh
relate skill install --agent claude-code     # optional: teaches Claude Code the Relate CLI
python agent/check_recipes.py                 # recipes run, capsule is sealed
```

Start a **fresh** Claude Code session in the repo root with `agent/mcp.json` as its MCP config, paste `agent/PROMPT.md`, and give it a name such as `claude-a`. Run two or three agents; they write into the same ledger, one statement (one transaction) per forecast. Then:

```sh
python agent/grade.py
```

Use a fresh session: an agent that has seen the full graph or the scorecard has seen the answers.

## Status

The setup, recipes and grader are tested. The blinded agent run hasn't happened yet; `results/AGENTS.md` appears once it has.
