# STOWAWAY plugin for Claude Code

Which invasive species reaches your country next? This plugin adds [STOWAWAY](https://stowaway.byharsh.cv)'s MCP server and a skill for answering biosecurity questions with it.

- **MCP server** (`.mcp.json`): runs [`npx -y stowaway-mcp`](https://www.npmjs.com/package/stowaway-mcp), the 14 tools on a Relate graph of 79,621 first records of 26,303 alien species in 267 places, over stdio. The graph ships in the npm package; no key, no account. Needs Node.js 22.18 or later.
- **Skill** (`skills/stowaway/SKILL.md`): when to use the tools and how: resolve places and species first, then the watch list, where a species goes next, how it could get here, the route evidence and what really arrived; say the list is a forecast; cite the routes.

Install from this repository's marketplace:

```text
/plugin marketplace add harshbhx/stowaway
/plugin install stowaway@stowaway
```

Then ask, for example, "Which insects should New Zealand watch for next, and by which routes?"

Data: FirstRecords v4.0 (Seebens & Renard Truong 2026, [doi:10.5281/zenodo.18759840](https://doi.org/10.5281/zenodo.18759840), CC BY 4.0), GBIF.org and GRIIS. Built on Relate by Neo4j. Code: MIT. Source: [harshbhx/stowaway](https://github.com/harshbhx/stowaway).
