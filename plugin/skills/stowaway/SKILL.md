---
name: stowaway
description: Answer biosecurity questions about invasive or alien species with STOWAWAY's graph tools (the stowaway MCP server) - which species a country, island or region should watch for next, where one species is likely to be recorded next, how it could get there, the evidence behind a route, and how past watch lists did against what really arrived.
when_to_use: Use when someone asks about invasive, alien or non-native species, pests arriving in a country, biosecurity watch lists or horizon scanning, first records of a species in a place, or introduction routes between places. Also for checking how well a past list predicted arrivals.
---

# STOWAWAY: invasive species watch lists from a graph

STOWAWAY ranks the foreign species a place has not recorded yet by the routes from the places they already sit in. The routes are learned in Cypher from 79,621 first records of 26,303 species in 267 places (FirstRecords v4.0). The tools come from the `stowaway` MCP server (`npx -y stowaway-mcp`). Its first call takes 5 to 15 seconds while the graph builds; later calls take well under a second.

## Which tool

| The question | The tool |
|---|---|
| What should this place watch for next? | `watch_list` |
| Where will this species turn up next? | `where_next` |
| How could this species reach this place? | `how_it_could_get_here` |
| Why is that route strong? What is the evidence? | `route_evidence` |
| How good was a past list? | `watch_list` with `as_of` 1980, 1990, 2000 or 2010, then `what_arrived` on its species |
| What if the species were found in one more place? | `what_if` |
| Anything else about the graph | `run_cypher` (read-only; start from an id, bound paths, add a LIMIT) |
| Show it on the site | `open_view` |
| A file to keep | `export_csv` |

Use `add_to_shortlist` and `remove_from_shortlist` only when the person asks for it.

## How to call them

1. **Resolve names first.** Call `find_place` for every place and `find_species` for every species, then pass the `place_id` and `species_id` they return. Never guess an id. When there are several matches, say which one you used.
2. **Pick the graph.** `as_of` 2023 (the default) is today; 1980, 1990, 2000 and 2010 are sealed past graphs that know nothing after that year. Only a past graph can be graded with `what_arrived`.
3. **Pick the group** when the person names one: `insects`, `plants`, `other` or `all` (the default).

## How to answer

- **Say it is a forecast.** A watch list ranks what the routes make likely; it is not a record of what is there or a promise of what comes. Most picks miss. The registered back-test found 2 to 2.7 times as many hits as ranking by how widespread a species is. A first record is a detection, not an arrival, and 17 of the 30 places the test scored are in Europe.
- **Cite the routes.** For each species you name, give the place it would ride in from and the route strength (`route_q`) the tool returned. For the claims that matter, add the `route_evidence` counts: how many of the species eligible to move along that route did move (`species_moved` of `species_eligible`).
- **Use only the numbers the tools return.** Don't round a score into a probability or invent a date.
- `how_it_could_get_here` describes the route graph; it is not a forecast. The back-test found that the places on such chains do not predict where a species goes.
- Today's lists set aside species GBIF already holds records of in that country, and species on its GRIIS checklist. If someone asks why a known species is missing, say it was set aside as already there.
- End with an `open_view` link when it helps, and credit the data: FirstRecords v4.0 (Seebens & Renard Truong 2026, CC BY 4.0), GBIF and GRIIS.
