# Agent evaluation: do STOWAWAY's graph tools help Claude answer a biosecurity officer?

2026-12-09 06:08 UTC · model `claude-sonnet-5-5` · 24 questions × 3 arms × 1 run · commit `be6b426` · graph SHA-256 `1e552f53967e…`

**graph 24/24, flat 15/24, none 3/24** questions passed. Spent $1.37 of a $8.00 cap.

The test ran with the 13 tools the agent had on 9 December. The 14th, `route_chains` ("how could this species get here"), was added afterwards and is not part of this test, so the site and the MCP server now offer 14.

> **Placebo control, run 10 December** ([placebo-2026-12-10/AGENT-EVAL.md](placebo-2026-12-10/AGENT-EVAL.md)): the same 13 tools, prompt and grader on a copy of the graph whose learned routes start from random places (src/eval/placebo.ts, seed 20261203). With the shuffled routes Claude got **0/9** route-model questions, while the 15 record look-ups still passed (15/24 in all); the real graph, run again alongside it, got 24/24. The numbers on this page are the recorded run of 9 December and are unchanged.

## Result

| Arm | Passed | Mean score | Tool calls per question | Tokens in / out (cache read) | Cost | Median time |
| --- | --- | --- | --- | --- | --- | --- |
| graph: the 13 STOWAWAY tools | **24/24** (100%, 95% CI 86%–100%) | 1.00 | 2.9 | 340.1k / 12.5k (305.1k) | $0.243 | 5.4 s |
| flat: the same records as tables, one filter tool | **15/24** (63%, 95% CI 43%–79%) | 0.67 | 4.7 | 639.8k / 53.2k (490.9k) | $0.953 | 9.9 s |
| none: no tools, the model's own knowledge | **3/24** (13%, 95% CI 4%–31%) | 0.22 | 0.0 | 27.0k / 16.6k (23.9k) | $0.176 | 5.9 s |

## By kind of question

| Kind | Questions | graph | flat | none |
| --- | --- | --- | --- | --- |
| route model: what the learned routes say: watch lists, where a species goes next, routes in, a what-if | 9 | 9/9 | 0/9 | 0/9 |
| connected records: facts that join places, species and years: where a place's new arrivals were before, what is near | 7 | 7/7 | 7/7 | 0/7 |
| single records: one look-up or one count in the records | 8 | 8/8 | 8/8 | 3/8 |

## Every question

| Question | Rule | graph | flat | none |
| --- | --- | --- | --- | --- |
| **spain-2000-insects-next**: It is the end of 2000 and only records up to then are known. Which five foreign insect species not yet recorded in Spain are most likely to be recorded there next? | 3 of top 5 | ✓ 5/5 | ✗ 1/5 | ✗ 1/5 |
| **uk-2010-next**: Using only records up to the end of 2010, which five foreign species of any kind not yet recorded in the United Kingdom were most likely to be recorded there next? | 3 of top 5 | ✓ 5/5 | ✗ 0/5 | ✗ 0/5 |
| **india-today-insects-next**: Which five foreign insect species not yet recorded in India are most likely to be recorded there next? Leave out species that GBIF already holds records of in India. | 3 of top 5 | ✓ 5/5 | ✗ 1/5 | ✗ 0/5 |
| **tiger-mosquito-spain-2000-sources**: At the end of 2000 the Asian tiger mosquito (Aedes albopictus) had not yet been recorded in Spain. From which three places where it was already recorded was it most likely to reach Spain? | 2 of top 3 | ✓ 3/3 | ✗ 0/3 | ✗ 0/3 |
| **harlequin-2000-where-next**: At the end of 2000, where was the harlequin ladybird (Harmonia axyridis) most likely to be recorded next? Name five places where it was not yet recorded. | 3 of top 5 | ✓ 5/5 | ✗ 0/5 | ✗ 0/5 |
| **stink-bug-2010-where-next**: Using records up to the end of 2010, which three places where it was not yet recorded was the brown marmorated stink bug (Halyomorpha halys) most likely to be recorded in next? | 2 of top 3 | ✓ 3/3 | ✗ 1/3 | ✗ 1/3 |
| **red-palm-weevil-2000-where-next**: At the end of 2000, which three places where it was not yet recorded was the red palm weevil (Rhynchophorus ferrugineus) most likely to reach next? | 2 of top 3 | ✓ 3/3 | ✗ 1/3 | ✗ 1/3 |
| **red-palm-weevil-france-what-if**: It is the end of 2000. Suppose the red palm weevil (Rhynchophorus ferrugineus) were found in France. Where would it then rank among the foreign species most likely to be recorded next in Italy (1 = most likely)? | number ±0 | ✓ | ✗ | ✗ |
| **spain-2000-top20-arrived**: Take the 20 foreign insect species that were most likely to be recorded next in Spain as of the end of 2000. How many of them were in fact first recorded in Spain during 2001–2010? | number ±0 | ✓ | ✗ | ✗ |
| **ireland-2000s-sources**: Of the foreign species first recorded in Ireland during 2001–2010, which three places already had the most of them on record by the end of 2000? | 2 of top 3 | ✓ 3/3 | ✓ 3/3 | ✗ 1/3 |
| **spain-1990s-insects-via-france**: Of the foreign insect species first recorded in Spain during 1991–2000, how many had already been recorded in France by the end of 1990? | number ±1 | ✓ | ✓ | ✗ |
| **new-zealand-1990s-via-australia**: Of the foreign species first recorded in New Zealand during 1991–2000, how many had already been recorded in Australia by the end of 1990? | number ±2 | ✓ | ✓ | ✗ |
| **norway-2000s-via-sweden**: Of the foreign species first recorded in Norway during 2001–2010, how many had already been recorded in Sweden by the end of 2000? | number ±2 | ✓ | ✓ | ✗ |
| **hungary-800km-insects**: How many foreign insect species have been recorded somewhere within 800 km of Hungary but never in Hungary itself? Measure from each place's centre to Hungary's centre. | number ±3% | ✓ | ✓ | ✗ |
| **spain-2000-list-arrived**: Which of these insects were first recorded in Spain during 2001–2010: Asian tiger mosquito (Aedes albopictus); honey bee (Apis mellifera); cypress aphid (Cinara cupressi); melon thrips (Thrips palmi); destructive trailing ant (Monomorium destructor); West Indian drywood termite (Cryptotermes brevis); pea leafminer (Liriomyza huidobrensis); Asian mud-dauber wasp (Sceliphron curvatum)? | exact set | ✓ F1 1.00 | ✓ F1 1.00 | ✗ F1 0.80 |
| **belgium-2000s-via-netherlands-and-france**: Which foreign species first recorded in Belgium during 2001–2010 had already been recorded in both the Netherlands and France by the end of 2000? | exact set | ✓ F1 1.00 | ✓ F1 1.00 | ✗ F1 0.00 |
| **tiger-mosquito-spain-year**: In which year was the Asian tiger mosquito (Aedes albopictus) first recorded in Spain? | number ±0 | ✓ | ✓ | ✓ |
| **harlequin-uk-year**: In which year was the harlequin ladybird (Harmonia axyridis) first recorded in the United Kingdom? | number ±0 | ✓ | ✓ | ✓ |
| **harlequin-places**: In how many places has the harlequin ladybird (Harmonia axyridis) been recorded as a foreign species? | number ±0 | ✓ | ✓ | ✗ |
| **new-zealand-1990s-count**: How many foreign species were first recorded in New Zealand during 1991–2000? | number ±2% | ✓ | ✓ | ✗ |
| **portugal-2000s-plants-count**: How many foreign plant species were first recorded in Portugal during 2001–2010? | number ±2% | ✓ | ✓ | ✗ |
| **busiest-places-2000s**: Which five places had the most foreign species first recorded during 2001–2010? | 4 of top 5 | ✓ 5/5 | ✓ 5/5 | ✗ 1/5 |
| **most-widespread-species**: Which foreign species has been recorded in the most places? | one name | ✓ | ✓ | ✗ |
| **tiger-mosquito-first-in-europe**: Which European country was the first to record the Asian tiger mosquito (Aedes albopictus)? | one name | ✓ | ✓ | ✓ |

## Failures

Every answer that didn't pass, with the gold answer beside it.

- **flat · spain-2000-insects-next**: said `Aedes albopictus; Cameraria ohridella; Harmonia axyridis; Parectopa robiniella; Xyleborus germanus`; gold `Asian tiger mosquito (Aedes albopictus); Honey bee (Apis mellifera); Cypress aphid (Cinara cupressi); Thrips (Thrips palmi); Destructive trailing ant (Monomorium destructor)`; 1 of the top 5 (pass at 3)
- **none · spain-2000-insects-next**: said `Aedes albopictus; Leptoglossus occidentalis; Harmonia axyridis; Tuta absoluta; Paysandisia archon`; gold `Asian tiger mosquito (Aedes albopictus); Honey bee (Apis mellifera); Cypress aphid (Cinara cupressi); Thrips (Thrips palmi); Destructive trailing ant (Monomorium destructor)`; 1 of the top 5 (pass at 3)
- **flat · uk-2010-next**: said `Mnemiopsis leidyi; Leptinotarsa decemlineata; Cordylophora caspia; Gonionemus vertens; Psittacula krameri`; gold `Rock dove (Columba livia); Asian tiger mosquito (Aedes albopictus); Linden midget (Phyllonorycter issikii); Citrus flatid planthopper (Metcalfa pruinosa); Asian mud-dauber wasp (Sceliphron curvatum)`; 0 of the top 5 (pass at 3)
- **none · uk-2010-next**: said `Spotted-wing drosophila (Drosophila suzukii); Ash dieback fungus (Hymenoscyphus fraxineus); Quagga mussel (Dreissena bugensis); Asian hornet (Vespa velutina); Brown marmorated stink bug (Halyomorpha halys)`; gold `Rock dove (Columba livia); Asian tiger mosquito (Aedes albopictus); Linden midget (Phyllonorycter issikii); Citrus flatid planthopper (Metcalfa pruinosa); Asian mud-dauber wasp (Sceliphron curvatum)`; 0 of the top 5 (pass at 3)
- **flat · india-today-insects-next**: said `Quadrastichus erythrinae; Lissorhoptrus oryzophilus; Solenopsis invicta; Aulacaspis yasumatsui; Liriomyza trifolii`; gold `Locust gall midge (Obolodiplosis robiniae); Bactrocera invadens; Erythrina gall wasp (Quadrastichus erythrinae); Western corn rootworm (Diabrotica virgifera virgifera); Zig-zag sawfly (Aproceros leucopoda)`; 1 of the top 5 (pass at 3)
- **none · india-today-insects-next**: said `Red imported fire ant (Solenopsis invicta); Argentine ant (Linepithema humile); Mediterranean fruit fly (Ceratitis capitata); Brown marmorated stink bug (Halyomorpha halys); Little fire ant (Wasmannia auropunctata)`; gold `Locust gall midge (Obolodiplosis robiniae); Bactrocera invadens; Erythrina gall wasp (Quadrastichus erythrinae); Western corn rootworm (Diabrotica virgifera virgifera); Zig-zag sawfly (Aproceros leucopoda)`; 0 of the top 5 (pass at 3)
- **flat · tiger-mosquito-spain-2000-sources**: said `Italy; France; Fiji`; gold `Barbados; Dominican Republic; Argentina`; 0 of the top 3 (pass at 2)
- **none · tiger-mosquito-spain-2000-sources**: said `Italy; France; United States`; gold `Barbados; Dominican Republic; Argentina`; 0 of the top 3 (pass at 2)
- **flat · harlequin-2000-where-next**: said `United Kingdom; Switzerland; Argentina; Spain; Luxembourg`; gold `Czech Republic; Norway; Cyprus; Sicily; Slovenia`; 0 of the top 5 (pass at 3)
- **none · harlequin-2000-where-next**: said `Netherlands; United Kingdom; Switzerland; Italy; Austria`; gold `Czech Republic; Norway; Cyprus; Sicily; Slovenia`; 0 of the top 5 (pass at 3)
- **flat · stink-bug-2010-where-next**: said `Germany; France; Italy`; gold `Belgium; France; Spain`; 1 of the top 3 (pass at 2)
- **none · stink-bug-2010-where-next**: said `Canada; Germany; France`; gold `Belgium; France; Spain`; 1 of the top 3 (pass at 2)
- **flat · red-palm-weevil-2000-where-next**: said `Italy; Portugal; Canary Islands`; gold `Cyprus; Sicily; Italy`; 1 of the top 3 (pass at 2)
- **none · red-palm-weevil-2000-where-next**: said `Italy; Turkey; France`; gold `Cyprus; Sicily; Italy`; 1 of the top 3 (pass at 2)
- **flat · red-palm-weevil-france-what-if**: said `15`; gold `85`; 15 against 85 (±0)
- **none · red-palm-weevil-france-what-if**: said `40`; gold `85`; 40 against 85 (±0)
- **flat · spain-2000-top20-arrived**: said `7`; gold `4`; 7 against 4 (±0)
- **none · spain-2000-top20-arrived**: said `2`; gold `4`; 2 against 4 (±0)
- **none · ireland-2000s-sources**: said `United Kingdom; Netherlands; France`; gold `United Kingdom; United States of America; Norway`; 1 of the top 3 (pass at 2)
- **none · spain-1990s-insects-via-france**: said `18`; gold `11`; 18 against 11 (±1)
- **none · new-zealand-1990s-via-australia**: said `50`; gold `86`; 50 against 86 (±2)
- **none · norway-2000s-via-sweden**: said `30`; gold `37`; 30 against 37 (±2)
- **none · hungary-800km-insects**: said `1100`; gold `832`; 1100 against 832 (±24.96)
- **none · spain-2000-list-arrived**: said `Aedes albopictus; Sceliphron curvatum`; gold `Asian tiger mosquito (Aedes albopictus); Destructive trailing ant (Monomorium destructor); Asian mud-dauber wasp (Sceliphron curvatum)`; 2 of 3 named, 0 wrong
- **none · belgium-2000s-via-netherlands-and-france**: said `Dikerogammarus villosus`; gold `Pallas's squirrel (Callosciurus erythraeus); House crow (Corvus splendens); Pacific crab (Hemigrapsus penicillatus); Japanese crab (Hemigrapsus takanoi); Macrosaccus robiniella`; 0 of 5 named, 1 wrong
- **none · harlequin-places**: said `50`; gold `36`; 50 against 36 (±0)
- **none · new-zealand-1990s-count**: said `150`; gold `246`; 150 against 246 (±4.92)
- **none · portugal-2000s-plants-count**: said `40`; gold `119`; 40 against 119 (±2.38)
- **none · busiest-places-2000s**: said `United States; Italy; Germany; France; United Kingdom`; gold `Spain; Norway; United States of America; Australia; Belgium`; 1 of the top 5 (pass at 4)
- **none · most-widespread-species**: said `Rattus rattus`; gold `Rock dove (Columba livia)`; answered Rattus rattus

## Method

- **Questions**: 24 questions an officer could ask, in three kinds (above), in [`apps/web/eval/questions.json`](../apps/web/eval/questions.json) with their gold answers. Each gold answer was computed on the graph with the agent's own tools (watch_list, where_next, what_arrived, what_if and run_cypher on the same Cypher), and `src/eval/eval.test.ts` checks the file still matches the graph.
- **Arms**: the same model, question, system prompt, max_tokens, loop and tool-result cap; only the tools differ.
  - graph: the 13 STOWAWAY tools: the registry the site and the MCP server use, run in Node on the same graph (`engine/nodeHost.ts`).
  - flat: the same records as tables, one filter tool: `query_table` (src/eval/flat.ts) over places, species, first records and GBIF records built from the same export: filter, sort, page, count by a column. No links, no learned routes, no scores; not SQL (no joins), so a join takes several calls.
  - none: no tools, the model's own knowledge.
- **System prompt**: the site's own `SYSTEM` (src/agent/claude.ts), then one sentence on which tools the session has (graph: "Tools in this session: STOWAWAY's graph tools, as listed."; flat and none say the graph tools are not available and what they have instead), then: "This conversation is part of an automated evaluation. Answer the question as well as you can, then end your reply with exactly one line that starts with "ANSWER:" in the form the question asks for. Give your best answer even when you are unsure; never leave the ANSWER line empty."
- **Loop**: as the site's: up to 12 rounds of tool calls, every tool result cut at 9,000 characters, thinking left at the model's default, max_tokens 4096. Prompt caching on the system prompt and the conversation (it changes cost, not answers).
- **Grading**: automatic, no model judge (src/eval/grade.ts). The reply's last line `ANSWER: ...` is split on semicolons; a species matches by its scientific name (genus and species words), its common name or a listed alias, a place by its name or an alias. Top-k questions pass when enough of the first k names are in the gold top k (items tied with the k-th are accepted); sets must be exact; numbers must be within the stated tolerance. A reply with no ANSWER line fails.
- **Budget**: at most $8.00 for the run and $0.250 for one arm on one question; a task starts only if what's spent plus every running task's cap still fits, and every call is checked against an upper bound of its cost first. Costs come from the API's usage counts at the prices in src/eval/model.ts.
- **Reproduce**, from apps/web: `node --experimental-strip-types scripts/agent-eval.mts --max-usd 8`

## Caveats

- The questions, their wording and the grading rules are ours, written by the people who built STOWAWAY.
- On the route-model questions the gold answer is STOWAWAY's own ranking, so they measure whether an agent can reproduce what the learned routes say, not whether the ranking is right. How often the ranking is right is the registered back-test in RESULTS.md: most picks miss.
- The flat arm has the data but a simple tool: filtering and counting, no joins. An agent with SQL over the same tables could answer more of the connected-records questions; it still wouldn't have the learned routes.
- The no-tools arm answers from memory. Some facts here are well known (where the tiger mosquito first reached Europe), and its knowledge may include records the graph doesn't have, or the reverse; the gold answer is what the records say.
- One run per question: the confidence intervals are wide at this size, and a model's answers vary between runs.
- Today's lists use GBIF's present-day records as exported with the site (seen.json); a later export can change them.
