# stowaway-mcp

Which invasive species reaches your country next? [STOWAWAY](https://stowaway.byharsh.cv) answers from a graph of 79,621 first records of 26,303 alien species in 267 countries, islands and regions: routes between places are learned in Cypher from the decade before a year, and a species ranks high for a place when it already sits in places with strong routes into it. Registered before it ran, the back-test found 2 to 2.7 times as many hits as ranking by how widespread a species is, though most picks still miss. This package is STOWAWAY's MCP server: the same 14 tools the site's agent uses, on the same graph, over stdio. The graph ships in the package and is built in memory with Relate's WebAssembly build, so there is nothing to clone, build or sign up for, and no key: your MCP client's own model does the asking.

```sh
npx -y stowaway-mcp
```

Needs Node.js 22.18 or later and up to about 430 MB of memory while it runs. The first `npx` run installs the package and its dependencies (about 40 MB on disk, most of it Relate's WebAssembly and the MCP SDK's dependencies), which takes a few seconds to half a minute. After that the server answers `initialize` within about a second and builds the graph in 5 to 10 seconds; a call made before then waits for it.

## Add it to your client

**Nothing to install:** the same server is hosted at `https://stowaway.byharsh.cv/mcp` (Streamable HTTP, read-only, no sign-in). In Claude Code: `claude mcp add --transport http stowaway https://stowaway.byharsh.cv/mcp`; in claude.ai and Claude Desktop, add it as a custom connector. The rest of this section runs it on your own machine.

**Claude Code**

```sh
claude mcp add stowaway -- npx -y stowaway-mcp
```

On native Windows (not WSL), start npx through cmd: `claude mcp add stowaway -- cmd /c npx -y stowaway-mcp`.

**Claude Desktop** (`claude_desktop_config.json`), **Cursor** (`.cursor/mcp.json`) and most other clients take the same block:

```json
{
  "mcpServers": {
    "stowaway": {
      "command": "npx",
      "args": ["-y", "stowaway-mcp"]
    }
  }
}
```

On Windows, if the client can't start `npx`, use `"command": "cmd"` with `"args": ["/c", "npx", "-y", "stowaway-mcp"]`.

**Any other client:** the command is `npx`, the arguments `-y stowaway-mcp`, the transport stdio.

## Tools

Find the place or species first: the other tools take a `place_id` or `species_id`. `as_of` picks the graph: 2023 is today; 1980, 1990, 2000 and 2010 are sealed past graphs that know nothing after that year.

- `find_place`: find a country, island or region by name; returns up to 5 matches with their `place_id`.
- `find_species`: find a species by scientific or common name; returns up to 5 matches with their `species_id`, how many places each is in and when it was first recorded anywhere.
- `watch_list`: the ranked watch list for one place: foreign species not yet recorded there, scored by the routes from the places they are already in. Today's list sets aside species GBIF or the country's GRIIS checklist already places there.
- `where_next`: the places one species is most likely to be first recorded in next, with the routes behind each.
- `how_it_could_get_here`: the strongest chains of up to three routes from places a species is in to a place. A description of the route graph, not a forecast.
- `route_evidence`: the evidence behind the routes into a place: each source's route strength, the species it passed on in the learning decade and the species it could have.
- `what_arrived`: for a past graph, which species were really first recorded in the place in the ten years after; how a past list is graded.
- `run_cypher`: any read-only Cypher query on the graph (the schema is in the tool's description); at most 50 rows.
- `what_if`: suppose a species were found in one more place: write that sighting, re-score a watch list and roll it back, in one Relate transaction.
- `add_to_shortlist`: add a species to your own shortlist for a place.
- `remove_from_shortlist`: remove a species from the shortlist.
- `view_shortlist`: the shortlist, by place, with your notes.
- `export_csv`: a place's watch list as CSV, with the routes behind each species and the data's credits.
- `open_view`: a link to the view on the STOWAWAY site that shows the answer.

The server also offers two prompts, `watch_briefing` (a one-page briefing for a place) and `check_past_list` (grade a past list against what arrived), and two resources, `stowaway://guide` and `stowaway://about`.

## Options

```text
--graph-dir DIR    another exported graph (default: the one in this package)
--shortlist FILE   where the shortlist is kept (default: $STOWAWAY_SHORTLIST or ~/.stowaway/shortlist.json)
--query-timeout S  stop a query that runs longer than S seconds and reload the graph (default: 30; or $STOWAWAY_QUERY_TIMEOUT)
--http             serve Streamable HTTP at /mcp instead of stdio: stateless, no shortlist file or trail;
                   GET /health answers 200 once the whole graph is loaded
--port N           the HTTP port (default: 8080)
--host ADDR        the address to listen on (default: 127.0.0.1)
--version          the package version
--help             this, and the server's own help
```

Logs go to stderr; stdout carries only the protocol. The graph runs in a worker thread: Relate can't interrupt a running query, so one that runs past the time limit is stopped by restarting the graph, the call says how to narrow it, and the next call works after a reload of about 5 seconds. Each run keeps its calls as a trail in the graph, which `run_cypher` can read back.

## How far to trust it

The lists are a forecast, not a record: most picks miss, 17 of the 30 places the test scored are in Europe, and a first record is a detection, not an arrival. The method, the registered test and its results are on [the site](https://stowaway.byharsh.cv) and in [the repository](https://github.com/harshbhx/stowaway).

## Data

- FirstRecords v4.0: Seebens & Renard Truong (2026), [doi:10.5281/zenodo.18759840](https://doi.org/10.5281/zenodo.18759840), CC BY 4.0. The graph in `public/graph/` is adapted from it and shared under the same licence; please credit the dataset's authors.
- GBIF.org (December 2026): occurrence counts by country and vernacular names, [gbif.org](https://www.gbif.org).
- GRIIS, the Global Register of Introduced and Invasive Species: the country checklists published on GBIF by ISSG.

## Built on Relate by Neo4j

The graph runs in [Relate](https://github.com/relatedb/relate)'s WebAssembly build (`@relate/relate-wasm` 1.5.0), with the same Cypher files the pipeline, the website and the tests use.

## Source and licence

Published from [`packages/stowaway-mcp`](https://github.com/harshbhx/stowaway/tree/main/packages/stowaway-mcp) in [harshbhx/stowaway](https://github.com/harshbhx/stowaway); the server's code is [`apps/web/src/mcp/`](https://github.com/harshbhx/stowaway/tree/main/apps/web/src/mcp). Code: MIT. The graph data: CC BY 4.0, as above. The STOWAWAY name and logo are not covered by the MIT licence. Problems: [issues](https://github.com/harshbhx/stowaway/issues).
