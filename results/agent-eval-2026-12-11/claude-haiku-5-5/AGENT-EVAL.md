# Agent evaluation: do STOWAWAY's graph tools help Claude answer a biosecurity officer?

2026-12-10 19:49 UTC · model `claude-haiku-5-5` · 24 questions × 4 arms × 3 runs · commit `5aa5b35` · graph SHA-256 `1e552f53967e…`

**graph 72/72, flat 45/72, none 10/72, placebo 45/72** questions passed. Spent $0.284 of a $3.00 cap.

## Result

| Arm | Passed | Mean score | Tool calls per question | Tokens in / out (cache read) | Cost (per question, mean / median) | Median time |
| --- | --- | --- | --- | --- | --- | --- |
| graph: the 13 STOWAWAY tools | **72/72** (100%, 95% CI 95%–100%) | 1.00 | 3.1 | 1.25M / 56.7k (1.15M) | $0.053 ($0.001 / $0.001) | 5.3 s |
| flat: the same records as tables, one filter tool | **45/72** (63%, 95% CI 51%–73%) | 0.67 | 4.0 | 1.72M / 173.2k (1.33M) | $0.149 ($0.002 / $0.001) | 9.8 s |
| none: no tools, the model's own knowledge | **10/72** (14%, 95% CI 8%–24%) | 0.22 | 0.0 | 125.6k / 50.5k (121.7k) | $0.027 ($0.000 / $0.000) | 3.5 s |
| placebo: the same 13 tools on a graph with shuffled routes | **45/72** (63%, 95% CI 51%–73%) | 0.67 | 3.2 | 1.32M / 58.5k (1.21M) | $0.055 ($0.001 / $0.001) | 5.2 s |

## By kind of question

| Kind | Questions | graph | flat | none | placebo |
| --- | --- | --- | --- | --- | --- |
| route model: what the learned routes say: watch lists, where a species goes next, routes in, a what-if | 9 | 27/27 | 0/27 | 0/27 | 0/27 |
| connected records: facts that join places, species and years: where a place's new arrivals were before, what is near | 7 | 21/21 | 21/21 | 0/21 | 21/21 |
| single records: one look-up or one count in the records | 8 | 24/24 | 24/24 | 10/24 | 24/24 |

## Every question

| Question | Rule | graph | flat | none | placebo |
| --- | --- | --- | --- | --- | --- |
| **spain-2000-insects-next** (run 1): It is the end of 2000 and only records up to then are known. Which five foreign insect species not yet recorded in Spain are most likely to be recorded there next? | 3 of top 5 | ✓ 5/5 | ✗ 1/5 | ✗ 1/5 | ✗ 1/5 |
| **spain-2000-insects-next** (run 2): It is the end of 2000 and only records up to then are known. Which five foreign insect species not yet recorded in Spain are most likely to be recorded there next? | 3 of top 5 | ✓ 5/5 | ✗ 1/5 | ✗ 1/5 | ✗ 1/5 |
| **spain-2000-insects-next** (run 3): It is the end of 2000 and only records up to then are known. Which five foreign insect species not yet recorded in Spain are most likely to be recorded there next? | 3 of top 5 | ✓ 5/5 | ✗ 2/5 | ✗ 1/5 | ✗ 1/5 |
| **uk-2010-next** (run 1): Using only records up to the end of 2010, which five foreign species of any kind not yet recorded in the United Kingdom were most likely to be recorded there next? | 3 of top 5 | ✓ 5/5 | ✗ 1/5 | ✗ 0/5 | ✗ 2/5 |
| **uk-2010-next** (run 2): Using only records up to the end of 2010, which five foreign species of any kind not yet recorded in the United Kingdom were most likely to be recorded there next? | 3 of top 5 | ✓ 5/5 | ✗ 0/5 | ✗ 1/5 | ✗ 2/5 |
| **uk-2010-next** (run 3): Using only records up to the end of 2010, which five foreign species of any kind not yet recorded in the United Kingdom were most likely to be recorded there next? | 3 of top 5 | ✓ 5/5 | ✗ 0/5 | ✗ 0/5 | ✗ 2/5 |
| **india-today-insects-next** (run 1): Which five foreign insect species not yet recorded in India are most likely to be recorded there next? Leave out species that GBIF already holds records of in India. | 3 of top 5 | ✓ 5/5 | ✗ 0/5 | ✗ 0/5 | ✗ 2/5 |
| **india-today-insects-next** (run 2): Which five foreign insect species not yet recorded in India are most likely to be recorded there next? Leave out species that GBIF already holds records of in India. | 3 of top 5 | ✓ 5/5 | ✗ 0/5 | ✗ 0/5 | ✗ 2/5 |
| **india-today-insects-next** (run 3): Which five foreign insect species not yet recorded in India are most likely to be recorded there next? Leave out species that GBIF already holds records of in India. | 3 of top 5 | ✓ 5/5 | ✗ 0/5 | ✗ 0/5 | ✗ 2/5 |
| **tiger-mosquito-spain-2000-sources** (run 1): At the end of 2000 the Asian tiger mosquito (Aedes albopictus) had not yet been recorded in Spain. From which three places where it was already recorded was it most likely to reach Spain? | 2 of top 3 | ✓ 3/3 | ✗ 0/3 | ✗ 0/3 | ✗ 0/3 |
| **tiger-mosquito-spain-2000-sources** (run 2): At the end of 2000 the Asian tiger mosquito (Aedes albopictus) had not yet been recorded in Spain. From which three places where it was already recorded was it most likely to reach Spain? | 2 of top 3 | ✓ 3/3 | ✗ 0/3 | ✗ 0/3 | ✗ 0/3 |
| **tiger-mosquito-spain-2000-sources** (run 3): At the end of 2000 the Asian tiger mosquito (Aedes albopictus) had not yet been recorded in Spain. From which three places where it was already recorded was it most likely to reach Spain? | 2 of top 3 | ✓ 3/3 | ✗ 1/3 | ✗ 0/3 | ✗ 0/3 |
| **harlequin-2000-where-next** (run 1): At the end of 2000, where was the harlequin ladybird (Harmonia axyridis) most likely to be recorded next? Name five places where it was not yet recorded. | 3 of top 5 | ✓ 5/5 | ✗ 1/5 | ✗ 0/5 | ✗ 1/5 |
| **harlequin-2000-where-next** (run 2): At the end of 2000, where was the harlequin ladybird (Harmonia axyridis) most likely to be recorded next? Name five places where it was not yet recorded. | 3 of top 5 | ✓ 5/5 | ✗ 0/5 | ✗ 0/5 | ✗ 1/5 |
| **harlequin-2000-where-next** (run 3): At the end of 2000, where was the harlequin ladybird (Harmonia axyridis) most likely to be recorded next? Name five places where it was not yet recorded. | 3 of top 5 | ✓ 5/5 | ✗ 1/5 | ✗ 0/5 | ✗ 1/5 |
| **stink-bug-2010-where-next** (run 1): Using records up to the end of 2010, which three places where it was not yet recorded was the brown marmorated stink bug (Halyomorpha halys) most likely to be recorded in next? | 2 of top 3 | ✓ 3/3 | ✗ 0/3 | ✗ 0/3 | ✗ 0/3 |
| **stink-bug-2010-where-next** (run 2): Using records up to the end of 2010, which three places where it was not yet recorded was the brown marmorated stink bug (Halyomorpha halys) most likely to be recorded in next? | 2 of top 3 | ✓ 3/3 | ✗ 1/3 | ✗ 0/3 | ✗ 0/3 |
| **stink-bug-2010-where-next** (run 3): Using records up to the end of 2010, which three places where it was not yet recorded was the brown marmorated stink bug (Halyomorpha halys) most likely to be recorded in next? | 2 of top 3 | ✓ 3/3 | ✗ 1/3 | ✗ 1/3 | ✗ 0/3 |
| **red-palm-weevil-2000-where-next** (run 1): At the end of 2000, which three places where it was not yet recorded was the red palm weevil (Rhynchophorus ferrugineus) most likely to reach next? | 2 of top 3 | ✓ 3/3 | ✗ 0/3 | ✗ 1/3 | ✗ 0/3 |
| **red-palm-weevil-2000-where-next** (run 2): At the end of 2000, which three places where it was not yet recorded was the red palm weevil (Rhynchophorus ferrugineus) most likely to reach next? | 2 of top 3 | ✓ 3/3 | ✗ 1/3 | ✗ 0/3 | ✗ 0/3 |
| **red-palm-weevil-2000-where-next** (run 3): At the end of 2000, which three places where it was not yet recorded was the red palm weevil (Rhynchophorus ferrugineus) most likely to reach next? | 2 of top 3 | ✓ 3/3 | ✗ 1/3 | ✗ 1/3 | ✗ 0/3 |
| **red-palm-weevil-france-what-if** (run 1): It is the end of 2000. Suppose the red palm weevil (Rhynchophorus ferrugineus) were found in France. Where would it then rank among the foreign species most likely to be recorded next in Italy (1 = most likely)? | number ±0 | ✓ | ✗ | ✗ | ✗ |
| **red-palm-weevil-france-what-if** (run 2): It is the end of 2000. Suppose the red palm weevil (Rhynchophorus ferrugineus) were found in France. Where would it then rank among the foreign species most likely to be recorded next in Italy (1 = most likely)? | number ±0 | ✓ | ✗ | ✗ | ✗ |
| **red-palm-weevil-france-what-if** (run 3): It is the end of 2000. Suppose the red palm weevil (Rhynchophorus ferrugineus) were found in France. Where would it then rank among the foreign species most likely to be recorded next in Italy (1 = most likely)? | number ±0 | ✓ | ✗ | ✗ | ✗ |
| **spain-2000-top20-arrived** (run 1): Take the 20 foreign insect species that were most likely to be recorded next in Spain as of the end of 2000. How many of them were in fact first recorded in Spain during 2001–2010? | number ±0 | ✓ | ✗ | ✗ | ✗ |
| **spain-2000-top20-arrived** (run 2): Take the 20 foreign insect species that were most likely to be recorded next in Spain as of the end of 2000. How many of them were in fact first recorded in Spain during 2001–2010? | number ±0 | ✓ | ✗ | ✗ | ✗ |
| **spain-2000-top20-arrived** (run 3): Take the 20 foreign insect species that were most likely to be recorded next in Spain as of the end of 2000. How many of them were in fact first recorded in Spain during 2001–2010? | number ±0 | ✓ | ✗ | ✗ | ✗ |
| **ireland-2000s-sources** (run 1): Of the foreign species first recorded in Ireland during 2001–2010, which three places already had the most of them on record by the end of 2000? | 2 of top 3 | ✓ 3/3 | ✓ 3/3 | ✗ 1/3 | ✓ 3/3 |
| **ireland-2000s-sources** (run 2): Of the foreign species first recorded in Ireland during 2001–2010, which three places already had the most of them on record by the end of 2000? | 2 of top 3 | ✓ 3/3 | ✓ 3/3 | ✗ 1/3 | ✓ 3/3 |
| **ireland-2000s-sources** (run 3): Of the foreign species first recorded in Ireland during 2001–2010, which three places already had the most of them on record by the end of 2000? | 2 of top 3 | ✓ 3/3 | ✓ 3/3 | ✗ 1/3 | ✓ 3/3 |
| **spain-1990s-insects-via-france** (run 1): Of the foreign insect species first recorded in Spain during 1991–2000, how many had already been recorded in France by the end of 1990? | number ±1 | ✓ | ✓ | ✗ | ✓ |
| **spain-1990s-insects-via-france** (run 2): Of the foreign insect species first recorded in Spain during 1991–2000, how many had already been recorded in France by the end of 1990? | number ±1 | ✓ | ✓ | ✗ | ✓ |
| **spain-1990s-insects-via-france** (run 3): Of the foreign insect species first recorded in Spain during 1991–2000, how many had already been recorded in France by the end of 1990? | number ±1 | ✓ | ✓ | ✗ | ✓ |
| **new-zealand-1990s-via-australia** (run 1): Of the foreign species first recorded in New Zealand during 1991–2000, how many had already been recorded in Australia by the end of 1990? | number ±2 | ✓ | ✓ | ✗ | ✓ |
| **new-zealand-1990s-via-australia** (run 2): Of the foreign species first recorded in New Zealand during 1991–2000, how many had already been recorded in Australia by the end of 1990? | number ±2 | ✓ | ✓ | ✗ | ✓ |
| **new-zealand-1990s-via-australia** (run 3): Of the foreign species first recorded in New Zealand during 1991–2000, how many had already been recorded in Australia by the end of 1990? | number ±2 | ✓ | ✓ | ✗ | ✓ |
| **norway-2000s-via-sweden** (run 1): Of the foreign species first recorded in Norway during 2001–2010, how many had already been recorded in Sweden by the end of 2000? | number ±2 | ✓ | ✓ | ✗ | ✓ |
| **norway-2000s-via-sweden** (run 2): Of the foreign species first recorded in Norway during 2001–2010, how many had already been recorded in Sweden by the end of 2000? | number ±2 | ✓ | ✓ | ✗ | ✓ |
| **norway-2000s-via-sweden** (run 3): Of the foreign species first recorded in Norway during 2001–2010, how many had already been recorded in Sweden by the end of 2000? | number ±2 | ✓ | ✓ | ✗ | ✓ |
| **hungary-800km-insects** (run 1): How many foreign insect species have been recorded somewhere within 800 km of Hungary but never in Hungary itself? Measure from each place's centre to Hungary's centre. | number ±3% | ✓ | ✓ | ✗ | ✓ |
| **hungary-800km-insects** (run 2): How many foreign insect species have been recorded somewhere within 800 km of Hungary but never in Hungary itself? Measure from each place's centre to Hungary's centre. | number ±3% | ✓ | ✓ | ✗ | ✓ |
| **hungary-800km-insects** (run 3): How many foreign insect species have been recorded somewhere within 800 km of Hungary but never in Hungary itself? Measure from each place's centre to Hungary's centre. | number ±3% | ✓ | ✓ | ✗ | ✓ |
| **spain-2000-list-arrived** (run 1): Which of these insects were first recorded in Spain during 2001–2010: Asian tiger mosquito (Aedes albopictus); honey bee (Apis mellifera); cypress aphid (Cinara cupressi); melon thrips (Thrips palmi); destructive trailing ant (Monomorium destructor); West Indian drywood termite (Cryptotermes brevis); pea leafminer (Liriomyza huidobrensis); Asian mud-dauber wasp (Sceliphron curvatum)? | exact set | ✓ F1 1.00 | ✓ F1 1.00 | ✗ F1 0.50 | ✓ F1 1.00 |
| **spain-2000-list-arrived** (run 2): Which of these insects were first recorded in Spain during 2001–2010: Asian tiger mosquito (Aedes albopictus); honey bee (Apis mellifera); cypress aphid (Cinara cupressi); melon thrips (Thrips palmi); destructive trailing ant (Monomorium destructor); West Indian drywood termite (Cryptotermes brevis); pea leafminer (Liriomyza huidobrensis); Asian mud-dauber wasp (Sceliphron curvatum)? | exact set | ✓ F1 1.00 | ✓ F1 1.00 | ✗ F1 0.50 | ✓ F1 1.00 |
| **spain-2000-list-arrived** (run 3): Which of these insects were first recorded in Spain during 2001–2010: Asian tiger mosquito (Aedes albopictus); honey bee (Apis mellifera); cypress aphid (Cinara cupressi); melon thrips (Thrips palmi); destructive trailing ant (Monomorium destructor); West Indian drywood termite (Cryptotermes brevis); pea leafminer (Liriomyza huidobrensis); Asian mud-dauber wasp (Sceliphron curvatum)? | exact set | ✓ F1 1.00 | ✓ F1 1.00 | ✗ F1 0.50 | ✓ F1 1.00 |
| **belgium-2000s-via-netherlands-and-france** (run 1): Which foreign species first recorded in Belgium during 2001–2010 had already been recorded in both the Netherlands and France by the end of 2000? | exact set | ✓ F1 1.00 | ✓ F1 1.00 | ✗ F1 0.00 | ✓ F1 1.00 |
| **belgium-2000s-via-netherlands-and-france** (run 2): Which foreign species first recorded in Belgium during 2001–2010 had already been recorded in both the Netherlands and France by the end of 2000? | exact set | ✓ F1 1.00 | ✓ F1 1.00 | ✗ F1 0.00 | ✓ F1 1.00 |
| **belgium-2000s-via-netherlands-and-france** (run 3): Which foreign species first recorded in Belgium during 2001–2010 had already been recorded in both the Netherlands and France by the end of 2000? | exact set | ✓ F1 1.00 | ✓ F1 1.00 | ✗ F1 0.00 | ✓ F1 1.00 |
| **tiger-mosquito-spain-year** (run 1): In which year was the Asian tiger mosquito (Aedes albopictus) first recorded in Spain? | number ±0 | ✓ | ✓ | ✓ | ✓ |
| **tiger-mosquito-spain-year** (run 2): In which year was the Asian tiger mosquito (Aedes albopictus) first recorded in Spain? | number ±0 | ✓ | ✓ | ✓ | ✓ |
| **tiger-mosquito-spain-year** (run 3): In which year was the Asian tiger mosquito (Aedes albopictus) first recorded in Spain? | number ±0 | ✓ | ✓ | ✓ | ✓ |
| **harlequin-uk-year** (run 1): In which year was the harlequin ladybird (Harmonia axyridis) first recorded in the United Kingdom? | number ±0 | ✓ | ✓ | ✓ | ✓ |
| **harlequin-uk-year** (run 2): In which year was the harlequin ladybird (Harmonia axyridis) first recorded in the United Kingdom? | number ±0 | ✓ | ✓ | ✓ | ✓ |
| **harlequin-uk-year** (run 3): In which year was the harlequin ladybird (Harmonia axyridis) first recorded in the United Kingdom? | number ±0 | ✓ | ✓ | ✓ | ✓ |
| **harlequin-places** (run 1): In how many places has the harlequin ladybird (Harmonia axyridis) been recorded as a foreign species? | number ±0 | ✓ | ✓ | ✗ | ✓ |
| **harlequin-places** (run 2): In how many places has the harlequin ladybird (Harmonia axyridis) been recorded as a foreign species? | number ±0 | ✓ | ✓ | ✗ | ✓ |
| **harlequin-places** (run 3): In how many places has the harlequin ladybird (Harmonia axyridis) been recorded as a foreign species? | number ±0 | ✓ | ✓ | ✗ | ✓ |
| **new-zealand-1990s-count** (run 1): How many foreign species were first recorded in New Zealand during 1991–2000? | number ±2% | ✓ | ✓ | ✗ | ✓ |
| **new-zealand-1990s-count** (run 2): How many foreign species were first recorded in New Zealand during 1991–2000? | number ±2% | ✓ | ✓ | ✗ | ✓ |
| **new-zealand-1990s-count** (run 3): How many foreign species were first recorded in New Zealand during 1991–2000? | number ±2% | ✓ | ✓ | ✗ | ✓ |
| **portugal-2000s-plants-count** (run 1): How many foreign plant species were first recorded in Portugal during 2001–2010? | number ±2% | ✓ | ✓ | ✓ | ✓ |
| **portugal-2000s-plants-count** (run 2): How many foreign plant species were first recorded in Portugal during 2001–2010? | number ±2% | ✓ | ✓ | ✗ | ✓ |
| **portugal-2000s-plants-count** (run 3): How many foreign plant species were first recorded in Portugal during 2001–2010? | number ±2% | ✓ | ✓ | ✗ | ✓ |
| **busiest-places-2000s** (run 1): Which five places had the most foreign species first recorded during 2001–2010? | 4 of top 5 | ✓ 5/5 | ✓ 5/5 | ✗ 2/5 | ✓ 5/5 |
| **busiest-places-2000s** (run 2): Which five places had the most foreign species first recorded during 2001–2010? | 4 of top 5 | ✓ 5/5 | ✓ 5/5 | ✗ 2/5 | ✓ 5/5 |
| **busiest-places-2000s** (run 3): Which five places had the most foreign species first recorded during 2001–2010? | 4 of top 5 | ✓ 5/5 | ✓ 5/5 | ✗ 2/5 | ✓ 5/5 |
| **most-widespread-species** (run 1): Which foreign species has been recorded in the most places? | one name | ✓ | ✓ | ✗ | ✓ |
| **most-widespread-species** (run 2): Which foreign species has been recorded in the most places? | one name | ✓ | ✓ | ✗ | ✓ |
| **most-widespread-species** (run 3): Which foreign species has been recorded in the most places? | one name | ✓ | ✓ | ✗ | ✓ |
| **tiger-mosquito-first-in-europe** (run 1): Which European country was the first to record the Asian tiger mosquito (Aedes albopictus)? | one name | ✓ | ✓ | ✓ | ✓ |
| **tiger-mosquito-first-in-europe** (run 2): Which European country was the first to record the Asian tiger mosquito (Aedes albopictus)? | one name | ✓ | ✓ | ✓ | ✓ |
| **tiger-mosquito-first-in-europe** (run 3): Which European country was the first to record the Asian tiger mosquito (Aedes albopictus)? | one name | ✓ | ✓ | ✓ | ✓ |

## Cost per question

Dollars for one arm on one question at the prices in src/eval/model.ts (claude-haiku-5-5, as of 2026-11-03), with tokens in (all input, cached or not) and out.

| Question | graph | flat | none | placebo |
| --- | --- | --- | --- | --- |
| **spain-2000-insects-next** | $0.001 (15.7k / 963) | $0.004 (48.0k / 4.9k) | $0.001 (1.8k / 1.4k) | $0.001 (15.8k / 947) |
| **uk-2010-next** | $0.001 (16.1k / 891) | $0.004 (44.5k / 4.3k) | $0.001 (1.8k / 1.3k) | $0.001 (16.0k / 874) |
| **india-today-insects-next** | $0.001 (15.6k / 844) | $0.003 (54.0k / 3.8k) | $0.001 (1.8k / 1.2k) | $0.001 (15.7k / 828) |
| **tiger-mosquito-spain-2000-sources** | $0.002 (29.8k / 1.6k) | $0.005 (36.3k / 6.6k) | $0.000 (1.8k / 869) | $0.001 (28.9k / 1.7k) |
| **harlequin-2000-where-next** | $0.001 (18.4k / 800) | $0.002 (13.2k / 2.0k) | $0.001 (1.8k / 1.1k) | $0.001 (18.5k / 742) |
| **stink-bug-2010-where-next** | $0.001 (16.0k / 597) | $0.001 (12.0k / 2.2k) | $0.001 (1.8k / 1.0k) | $0.001 (16.0k / 675) |
| **red-palm-weevil-2000-where-next** | $0.001 (17.6k / 726) | $0.002 (17.6k / 2.9k) | $0.000 (1.8k / 839) | $0.001 (17.4k / 659) |
| **red-palm-weevil-france-what-if** | $0.001 (15.7k / 765) | $0.002 (13.8k / 2.1k) | $0.000 (1.8k / 657) | $0.001 (21.4k / 1.4k) |
| **spain-2000-top20-arrived** | $0.001 (25.7k / 821) | $0.002 (15.5k / 3.0k) | $0.000 (1.7k / 541) | $0.002 (44.3k / 983) |
| **ireland-2000s-sources** | $0.001 (15.4k / 772) | $0.001 (21.4k / 1.4k) | $0.000 (1.7k / 559) | $0.001 (15.3k / 835) |
| **spain-1990s-insects-via-france** | $0.001 (17.7k / 937) | $0.001 (16.9k / 1.4k) | $0.000 (1.7k / 559) | $0.001 (17.5k / 885) |
| **new-zealand-1990s-via-australia** | $0.001 (15.5k / 651) | $0.004 (49.0k / 3.3k) | $0.000 (1.7k / 503) | $0.001 (15.5k / 705) |
| **norway-2000s-via-sweden** | $0.001 (17.4k / 805) | $0.004 (45.3k / 3.4k) | $0.000 (1.7k / 472) | $0.001 (19.0k / 728) |
| **hungary-800km-insects** | $0.001 (34.1k / 1.6k) | $0.005 (70.5k / 5.6k) | $0.000 (1.7k / 651) | $0.001 (33.0k / 1.5k) |
| **spain-2000-list-arrived** | $0.001 (17.8k / 1.2k) | $0.001 (8.1k / 966) | $0.001 (1.9k / 1.2k) | $0.001 (17.8k / 1.2k) |
| **belgium-2000s-via-netherlands-and-france** | $0.001 (15.9k / 1.1k) | $0.004 (35.6k / 5.1k) | $0.000 (1.7k / 515) | $0.001 (15.9k / 1.1k) |
| **tiger-mosquito-spain-year** | $0.000 (15.1k / 339) | $0.000 (9.7k / 545) | $0.000 (1.7k / 391) | $0.000 (15.1k / 340) |
| **harlequin-uk-year** | $0.000 (15.3k / 375) | $0.000 (9.1k / 543) | $0.000 (1.7k / 327) | $0.000 (15.4k / 361) |
| **harlequin-places** | $0.000 (15.0k / 432) | $0.001 (8.2k / 709) | $0.000 (1.7k / 448) | $0.000 (14.9k / 439) |
| **new-zealand-1990s-count** | $0.000 (15.0k / 421) | $0.000 (9.2k / 571) | $0.000 (1.7k / 414) | $0.000 (15.0k / 430) |
| **portugal-2000s-plants-count** | $0.001 (16.7k / 568) | $0.001 (10.4k / 624) | $0.000 (1.7k / 446) | $0.001 (15.1k / 567) |
| **busiest-places-2000s** | $0.000 (10.1k / 549) | $0.000 (6.1k / 495) | $0.000 (1.7k / 549) | $0.000 (10.0k / 562) |
| **most-widespread-species** | $0.000 (10.2k / 593) | $0.000 (9.5k / 635) | $0.000 (1.7k / 584) | $0.000 (10.2k / 571) |
| **tiger-mosquito-first-in-europe** | $0.001 (16.2k / 532) | $0.001 (9.5k / 650) | $0.000 (1.7k / 372) | $0.001 (16.2k / 495) |

## Failures

Every answer that didn't pass, with the gold answer beside it.

- **flat · spain-2000-insects-next** (run 1): said `Cinara cupressi; Liriomyza huidobrensis; Carpophilus obsoletus; Sceliphron caementarium; Acrotrichis sanctaehelenae`; gold `Asian tiger mosquito (Aedes albopictus); Honey bee (Apis mellifera); Cypress aphid (Cinara cupressi); Thrips (Thrips palmi); Destructive trailing ant (Monomorium destructor)`; 1 of the top 5 (pass at 3)
- **none · spain-2000-insects-next** (run 1): said `Asian tiger mosquito (Aedes albopictus); tomato leafminer (Tuta absoluta); western corn rootworm (Diabrotica virgifera virgifera); eastern conifer seed bug (Leptoglossus occidentalis); citrus longhorn beetle (Anoplophora chinensis)`; gold `Asian tiger mosquito (Aedes albopictus); Honey bee (Apis mellifera); Cypress aphid (Cinara cupressi); Thrips (Thrips palmi); Destructive trailing ant (Monomorium destructor)`; 1 of the top 5 (pass at 3)
- **placebo · spain-2000-insects-next** (run 1): said `Asian tiger mosquito; Pea leafminer; Cassava mealybug; Silverleaf whitefly; Grass webworm`; gold `Asian tiger mosquito (Aedes albopictus); Honey bee (Apis mellifera); Cypress aphid (Cinara cupressi); Thrips (Thrips palmi); Destructive trailing ant (Monomorium destructor)`; 1 of the top 5 (pass at 3)
- **flat · uk-2010-next** (run 1): said `Rock pigeon (Columba livia); House sparrow (Passer domesticus); Common carp (Cyprinus carpio); Common pheasant (Phasianus colchicus); Nile tilapia (Oreochromis niloticus)`; gold `Rock dove (Columba livia); Asian tiger mosquito (Aedes albopictus); Linden midget (Phyllonorycter issikii); Citrus flatid planthopper (Metcalfa pruinosa); Asian mud-dauber wasp (Sceliphron curvatum)`; 1 of the top 5 (pass at 3)
- **none · uk-2010-next** (run 1): said `Asian hornet; box tree moth; tiger mosquito; Japanese beetle; Asian longhorn beetle`; gold `Rock dove (Columba livia); Asian tiger mosquito (Aedes albopictus); Linden midget (Phyllonorycter issikii); Citrus flatid planthopper (Metcalfa pruinosa); Asian mud-dauber wasp (Sceliphron curvatum)`; 0 of the top 5 (pass at 3)
- **placebo · uk-2010-next** (run 1): said `Rock dove; Asian tiger mosquito; Nile tilapia; Red palm weevil; House sparrow`; gold `Rock dove (Columba livia); Asian tiger mosquito (Aedes albopictus); Linden midget (Phyllonorycter issikii); Citrus flatid planthopper (Metcalfa pruinosa); Asian mud-dauber wasp (Sceliphron curvatum)`; 2 of the top 5 (pass at 3)
- **flat · india-today-insects-next** (run 1): said `Graphium antheus; Quadrastichus erythrinae; Scotinophara coarctata; Beronia; Crocosia`; gold `Locust gall midge (Obolodiplosis robiniae); Bactrocera invadens; Western corn rootworm (Diabrotica virgifera virgifera); Zig-zag sawfly (Aproceros leucopoda); Linden midget (Phyllonorycter issikii)`; 0 of the top 5 (pass at 3)
- **none · india-today-insects-next** (run 1): said `Japanese beetle (Popillia japonica); spotted lanternfly (Lycorma delicatula); emerald ash borer (Agrilus planipennis); Asian longhorned beetle (Anoplophora glabripennis); small hive beetle (Aethina tumida)`; gold `Locust gall midge (Obolodiplosis robiniae); Bactrocera invadens; Western corn rootworm (Diabrotica virgifera virgifera); Zig-zag sawfly (Aproceros leucopoda); Linden midget (Phyllonorycter issikii)`; 0 of the top 5 (pass at 3)
- **placebo · india-today-insects-next** (run 1): said `Locust gall midge (Obolodiplosis robiniae); Western corn rootworm (Diabrotica virgifera virgifera); Box tree moth (Cydalima perspectalis); Anisandrus maiche; Cherry vinegar fly (Drosophila suzukii)`; gold `Locust gall midge (Obolodiplosis robiniae); Bactrocera invadens; Western corn rootworm (Diabrotica virgifera virgifera); Zig-zag sawfly (Aproceros leucopoda); Linden midget (Phyllonorycter issikii)`; 2 of the top 5 (pass at 3)
- **flat · tiger-mosquito-spain-2000-sources** (run 1): said `France; Italy; Belgium`; gold `Barbados; Dominican Republic; Argentina`; 0 of the top 3 (pass at 2)
- **none · tiger-mosquito-spain-2000-sources** (run 1): said `Italy; France; Albania`; gold `Barbados; Dominican Republic; Argentina`; 0 of the top 3 (pass at 2)
- **placebo · tiger-mosquito-spain-2000-sources** (run 1): said `Cameroon; Cuba; Paraguay`; gold `Barbados; Dominican Republic; Argentina`; 0 of the top 3 (pass at 2)
- **flat · harlequin-2000-where-next** (run 1): said `Austria; Switzerland; Luxembourg; Denmark; Czech Republic`; gold `Czech Republic; Norway; Cyprus; Sicily; Slovenia`; 1 of the top 5 (pass at 3)
- **none · harlequin-2000-where-next** (run 1): said `Germany; France; United Kingdom; Luxembourg; Switzerland`; gold `Czech Republic; Norway; Cyprus; Sicily; Slovenia`; 0 of the top 5 (pass at 3)
- **placebo · harlequin-2000-where-next** (run 1): said `Puerto Rico; Czech Republic; Portugal; Denmark; Colombia`; gold `Czech Republic; Norway; Cyprus; Sicily; Slovenia`; 1 of the top 5 (pass at 3)
- **flat · stink-bug-2010-where-next** (run 1): said `Austria; Germany; Italy`; gold `Belgium; France; Spain`; 0 of the top 3 (pass at 2)
- **none · stink-bug-2010-where-next** (run 1): said `Italy; Austria; Hungary`; gold `Belgium; France; Spain`; 0 of the top 3 (pass at 2)
- **placebo · stink-bug-2010-where-next** (run 1): said `Slovenia; Virgin Islands (British); Thailand`; gold `Belgium; France; Spain`; 0 of the top 3 (pass at 2)
- **flat · red-palm-weevil-2000-where-next** (run 1): said `Turkey; Iran; Afghanistan`; gold `Cyprus; Sicily; Italy`; 0 of the top 3 (pass at 2)
- **none · red-palm-weevil-2000-where-next** (run 1): said `Italy; Greece; Turkey`; gold `Cyprus; Sicily; Italy`; 1 of the top 3 (pass at 2)
- **placebo · red-palm-weevil-2000-where-next** (run 1): said `Mozambique; Aruba; Paraguay`; gold `Cyprus; Sicily; Italy`; 0 of the top 3 (pass at 2)
- **flat · red-palm-weevil-france-what-if** (run 1): said `unknown`; gold `85`; no number in the answer
- **none · red-palm-weevil-france-what-if** (run 1): said `3`; gold `85`; 3 against 85 (±0)
- **placebo · red-palm-weevil-france-what-if** (run 1): said `201`; gold `85`; 201 against 85 (±0)
- **flat · spain-2000-top20-arrived** (run 1): said `I can't answer that from the graph`; gold `4`; no number in the answer
- **none · spain-2000-top20-arrived** (run 1): said `2`; gold `4`; 2 against 4 (±0)
- **placebo · spain-2000-top20-arrived** (run 1): said `2`; gold `4`; 2 against 4 (±0)
- **none · ireland-2000s-sources** (run 1): said `Great Britain; France; Netherlands`; gold `United Kingdom; United States of America; Norway`; 1 of the top 3 (pass at 2)
- **none · spain-1990s-insects-via-france** (run 1): said `0`; gold `11`; 0 against 11 (±1)
- **none · new-zealand-1990s-via-australia** (run 1): said `40`; gold `86`; 40 against 86 (±2)
- **none · norway-2000s-via-sweden** (run 1): said `40`; gold `37`; 40 against 37 (±2)
- **none · hungary-800km-insects** (run 1): said `300`; gold `832`; 300 against 832 (±24.96)
- **none · spain-2000-list-arrived** (run 1): said `Asian tiger mosquito`; gold `Asian tiger mosquito (Aedes albopictus); Destructive trailing ant (Monomorium destructor); Asian mud-dauber wasp (Sceliphron curvatum)`; 1 of 3 named, 0 wrong
- **none · belgium-2000s-via-netherlands-and-france** (run 1): said `none (not verified; the graph was unavailable)`; gold `Pallas's squirrel (Callosciurus erythraeus); House crow (Corvus splendens); Pacific crab (Hemigrapsus penicillatus); Japanese crab (Hemigrapsus takanoi); Macrosaccus robiniella`; 0 of 5 named, 2 wrong
- **none · harlequin-places** (run 1): said `40`; gold `36`; 40 against 36 (±0)
- **none · new-zealand-1990s-count** (run 1): said `120`; gold `246`; 120 against 246 (±4.92)
- **none · busiest-places-2000s** (run 1): said `United States; Australia; New Zealand; Hawaii; United Kingdom`; gold `Spain; Norway; United States of America; Australia; Belgium`; 2 of the top 5 (pass at 4)
- **none · most-widespread-species** (run 1): said `Argentine ant`; gold `Rock dove (Columba livia)`; answered Argentine ant
- **flat · spain-2000-insects-next** (run 2): said `Cinara cupressi; Aphis spiraecola; Bemisia tabaci; Coccus hesperidum; Icerya purchasi`; gold `Asian tiger mosquito (Aedes albopictus); Honey bee (Apis mellifera); Cypress aphid (Cinara cupressi); Thrips (Thrips palmi); Destructive trailing ant (Monomorium destructor)`; 1 of the top 5 (pass at 3)
- **none · spain-2000-insects-next** (run 2): said `Asian tiger mosquito (Aedes albopictus); Western conifer seed bug (Leptoglossus occidentalis); Asian hornet (Vespa velutina); Western corn rootworm (Diabrotica virgifera virgifera); Japanese beetle (Popillia japonica)`; gold `Asian tiger mosquito (Aedes albopictus); Honey bee (Apis mellifera); Cypress aphid (Cinara cupressi); Thrips (Thrips palmi); Destructive trailing ant (Monomorium destructor)`; 1 of the top 5 (pass at 3)
- **placebo · spain-2000-insects-next** (run 2): said `Asian tiger mosquito; pea leafminer; cassava mealybug; silverleaf whitefly; grass webworm`; gold `Asian tiger mosquito (Aedes albopictus); Honey bee (Apis mellifera); Cypress aphid (Cinara cupressi); Thrips (Thrips palmi); Destructive trailing ant (Monomorium destructor)`; 1 of the top 5 (pass at 3)
- **flat · uk-2010-next** (run 2): said `Clinging jellyfish (Gonionemus vertens); Diatom (Coscinodiscus wailesii); Brown bullhead (Ameiurus nebulosus); Sea walnut (Mnemiopsis leidyi); Freshwater hydroid (Cordylophora caspia)`; gold `Rock dove (Columba livia); Asian tiger mosquito (Aedes albopictus); Linden midget (Phyllonorycter issikii); Citrus flatid planthopper (Metcalfa pruinosa); Asian mud-dauber wasp (Sceliphron curvatum)`; 0 of the top 5 (pass at 3)
- **none · uk-2010-next** (run 2): said `Halyomorpha halys; Vespa velutina; Aedes albopictus; Leptoglossus occidentalis; Cydalima perspectalis`; gold `Rock dove (Columba livia); Asian tiger mosquito (Aedes albopictus); Linden midget (Phyllonorycter issikii); Citrus flatid planthopper (Metcalfa pruinosa); Asian mud-dauber wasp (Sceliphron curvatum)`; 1 of the top 5 (pass at 3)
- **placebo · uk-2010-next** (run 2): said `Rock dove; Asian tiger mosquito; Nile tilapia; Red palm weevil; House sparrow`; gold `Rock dove (Columba livia); Asian tiger mosquito (Aedes albopictus); Linden midget (Phyllonorycter issikii); Citrus flatid planthopper (Metcalfa pruinosa); Asian mud-dauber wasp (Sceliphron curvatum)`; 2 of the top 5 (pass at 3)
- **flat · india-today-insects-next** (run 2): said `Quadrastichus erythrinae; Beronia; Crocosia; Graphium antheus; Mesa`; gold `Locust gall midge (Obolodiplosis robiniae); Bactrocera invadens; Western corn rootworm (Diabrotica virgifera virgifera); Zig-zag sawfly (Aproceros leucopoda); Linden midget (Phyllonorycter issikii)`; 0 of the top 5 (pass at 3)
- **none · india-today-insects-next** (run 2): said `Popillia japonica; Agrilus planipennis; Lycorma delicatula; Aethina tumida; Anoplophora glabripennis`; gold `Locust gall midge (Obolodiplosis robiniae); Bactrocera invadens; Western corn rootworm (Diabrotica virgifera virgifera); Zig-zag sawfly (Aproceros leucopoda); Linden midget (Phyllonorycter issikii)`; 0 of the top 5 (pass at 3)
- **placebo · india-today-insects-next** (run 2): said `Locust gall midge (Obolodiplosis robiniae); Western corn rootworm (Diabrotica virgifera virgifera); Box tree moth (Cydalima perspectalis); Anisandrus maiche; Cherry vinegar fly (Drosophila suzukii)`; gold `Locust gall midge (Obolodiplosis robiniae); Bactrocera invadens; Western corn rootworm (Diabrotica virgifera virgifera); Zig-zag sawfly (Aproceros leucopoda); Linden midget (Phyllonorycter issikii)`; 2 of the top 5 (pass at 3)
- **flat · tiger-mosquito-spain-2000-sources** (run 2): said `France; Italy; Belgium`; gold `Barbados; Dominican Republic; Argentina`; 0 of the top 3 (pass at 2)
- **none · tiger-mosquito-spain-2000-sources** (run 2): said `Italy; Albania; Greece`; gold `Barbados; Dominican Republic; Argentina`; 0 of the top 3 (pass at 2)
- **placebo · tiger-mosquito-spain-2000-sources** (run 2): said `Cameroon; Cuba; Paraguay`; gold `Barbados; Dominican Republic; Argentina`; 0 of the top 3 (pass at 2)
- **flat · harlequin-2000-where-next** (run 2): said `United Kingdom; Spain; Austria; Switzerland; Luxembourg`; gold `Czech Republic; Norway; Cyprus; Sicily; Slovenia`; 0 of the top 5 (pass at 3)
- **none · harlequin-2000-where-next** (run 2): said `Belgium; Netherlands; France; Germany; United Kingdom`; gold `Czech Republic; Norway; Cyprus; Sicily; Slovenia`; 0 of the top 5 (pass at 3)
- **placebo · harlequin-2000-where-next** (run 2): said `Puerto Rico; Czech Republic; Portugal; Denmark; Colombia`; gold `Czech Republic; Norway; Cyprus; Sicily; Slovenia`; 1 of the top 5 (pass at 3)
- **flat · stink-bug-2010-where-next** (run 2): said `Italy; France; Germany`; gold `Belgium; France; Spain`; 1 of the top 3 (pass at 2)
- **none · stink-bug-2010-where-next** (run 2): said `Italy; Austria; Hungary`; gold `Belgium; France; Spain`; 0 of the top 3 (pass at 2)
- **placebo · stink-bug-2010-where-next** (run 2): said `Slovenia; Virgin Islands (British); Thailand`; gold `Belgium; France; Spain`; 0 of the top 3 (pass at 2)
- **flat · red-palm-weevil-2000-where-next** (run 2): said `Italy; Egypt; Lebanon`; gold `Cyprus; Sicily; Italy`; 1 of the top 3 (pass at 2)
- **none · red-palm-weevil-2000-where-next** (run 2): said `Turkey; France; Morocco`; gold `Cyprus; Sicily; Italy`; 0 of the top 3 (pass at 2)
- **placebo · red-palm-weevil-2000-where-next** (run 2): said `Mozambique; Aruba; Paraguay`; gold `Cyprus; Sicily; Italy`; 0 of the top 3 (pass at 2)
- **flat · red-palm-weevil-france-what-if** (run 2): said `unknown`; gold `85`; no number in the answer
- **none · red-palm-weevil-france-what-if** (run 2): said `5`; gold `85`; 5 against 85 (±0)
- **placebo · red-palm-weevil-france-what-if** (run 2): said `>200`; gold `85`; 200 against 85 (±0)
- **flat · spain-2000-top20-arrived** (run 2): said `3`; gold `4`; 3 against 4 (±0)
- **none · spain-2000-top20-arrived** (run 2): said `1`; gold `4`; 1 against 4 (±0)
- **placebo · spain-2000-top20-arrived** (run 2): said `2`; gold `4`; 2 against 4 (±0)
- **none · ireland-2000s-sources** (run 2): said `Great Britain; France; Netherlands`; gold `United Kingdom; United States of America; Norway`; 1 of the top 3 (pass at 2)
- **none · spain-1990s-insects-via-france** (run 2): said `0`; gold `11`; 0 against 11 (±1)
- **none · new-zealand-1990s-via-australia** (run 2): said `40`; gold `86`; 40 against 86 (±2)
- **none · norway-2000s-via-sweden** (run 2): said `50`; gold `37`; 50 against 37 (±2)
- **none · hungary-800km-insects** (run 2): said `0`; gold `832`; 0 against 832 (±24.96)
- **none · spain-2000-list-arrived** (run 2): said `Asian tiger mosquito (Aedes albopictus)`; gold `Asian tiger mosquito (Aedes albopictus); Destructive trailing ant (Monomorium destructor); Asian mud-dauber wasp (Sceliphron curvatum)`; 1 of 3 named, 0 wrong
- **none · belgium-2000s-via-netherlands-and-france** (run 2): said `none`; gold `Pallas's squirrel (Callosciurus erythraeus); House crow (Corvus splendens); Pacific crab (Hemigrapsus penicillatus); Japanese crab (Hemigrapsus takanoi); Macrosaccus robiniella`; 0 of 5 named, 0 wrong
- **none · harlequin-places** (run 2): said `50`; gold `36`; 50 against 36 (±0)
- **none · new-zealand-1990s-count** (run 2): said `150`; gold `246`; 150 against 246 (±4.92)
- **none · portugal-2000s-plants-count** (run 2): said `150`; gold `119`; 150 against 119 (±2.38)
- **none · busiest-places-2000s** (run 2): said `Hawaii; New Zealand; Australia; United States; United Kingdom`; gold `Spain; Norway; United States of America; Australia; Belgium`; 2 of the top 5 (pass at 4)
- **none · most-widespread-species** (run 2): said `Black rat`; gold `Rock dove (Columba livia)`; answered Black rat
- **flat · spain-2000-insects-next** (run 3): said `Cryptotermes brevis (drywood termite); Phenacoccus manihoti (cassava mealybug); Cinara cupressi (cypress aphid); Maconellicoccus hirsutus (pink hibiscus mealybug); Aedes albopictus (Asian tiger mosquito)`; gold `Asian tiger mosquito (Aedes albopictus); Honey bee (Apis mellifera); Cypress aphid (Cinara cupressi); Thrips (Thrips palmi); Destructive trailing ant (Monomorium destructor)`; 2 of the top 5 (pass at 3)
- **none · spain-2000-insects-next** (run 3): said `Aedes albopictus; Tuta absoluta; Leptoglossus occidentalis; Dryocosmus kuriphilus; Halyomorpha halys`; gold `Asian tiger mosquito (Aedes albopictus); Honey bee (Apis mellifera); Cypress aphid (Cinara cupressi); Thrips (Thrips palmi); Destructive trailing ant (Monomorium destructor)`; 1 of the top 5 (pass at 3)
- **placebo · spain-2000-insects-next** (run 3): said `Asian tiger mosquito; Pea leafminer; Cassava mealybug; Silverleaf whitefly; Grass webworm`; gold `Asian tiger mosquito (Aedes albopictus); Honey bee (Apis mellifera); Cypress aphid (Cinara cupressi); Thrips (Thrips palmi); Destructive trailing ant (Monomorium destructor)`; 1 of the top 5 (pass at 3)
- **flat · uk-2010-next** (run 3): said `Aplidium glabrum; Sus scrofa; Trachemys scripta elegans; Chelydra serpentina; Hemimysis anomala`; gold `Rock dove (Columba livia); Asian tiger mosquito (Aedes albopictus); Linden midget (Phyllonorycter issikii); Citrus flatid planthopper (Metcalfa pruinosa); Asian mud-dauber wasp (Sceliphron curvatum)`; 0 of the top 5 (pass at 3)
- **none · uk-2010-next** (run 3): said `Asian hornet; killer shrimp; ash dieback fungus; Western conifer seed bug; oak processionary moth`; gold `Rock dove (Columba livia); Asian tiger mosquito (Aedes albopictus); Linden midget (Phyllonorycter issikii); Citrus flatid planthopper (Metcalfa pruinosa); Asian mud-dauber wasp (Sceliphron curvatum)`; 0 of the top 5 (pass at 3)
- **placebo · uk-2010-next** (run 3): said `Rock dove; Asian tiger mosquito; Nile tilapia; Red palm weevil; House sparrow`; gold `Rock dove (Columba livia); Asian tiger mosquito (Aedes albopictus); Linden midget (Phyllonorycter issikii); Citrus flatid planthopper (Metcalfa pruinosa); Asian mud-dauber wasp (Sceliphron curvatum)`; 2 of the top 5 (pass at 3)
- **flat · india-today-insects-next** (run 3): said `Quadrastichus erythrinae; Beronia; Crocosia; Bactrocera papayae; Scotinophara coarctata`; gold `Locust gall midge (Obolodiplosis robiniae); Bactrocera invadens; Western corn rootworm (Diabrotica virgifera virgifera); Zig-zag sawfly (Aproceros leucopoda); Linden midget (Phyllonorycter issikii)`; 0 of the top 5 (pass at 3)
- **none · india-today-insects-next** (run 3): said `Popillia japonica; Anoplophora glabripennis; Agrilus planipennis; Aethina tumida; Lycorma delicatula`; gold `Locust gall midge (Obolodiplosis robiniae); Bactrocera invadens; Western corn rootworm (Diabrotica virgifera virgifera); Zig-zag sawfly (Aproceros leucopoda); Linden midget (Phyllonorycter issikii)`; 0 of the top 5 (pass at 3)
- **placebo · india-today-insects-next** (run 3): said `Locust gall midge; Western corn rootworm; Box tree moth; Anisandrus maiche; Cherry vinegar fly`; gold `Locust gall midge (Obolodiplosis robiniae); Bactrocera invadens; Western corn rootworm (Diabrotica virgifera virgifera); Zig-zag sawfly (Aproceros leucopoda); Linden midget (Phyllonorycter issikii)`; 2 of the top 5 (pass at 3)
- **flat · tiger-mosquito-spain-2000-sources** (run 3): said `Italy; France; Dominican Republic`; gold `Barbados; Dominican Republic; Argentina`; 1 of the top 3 (pass at 2)
- **none · tiger-mosquito-spain-2000-sources** (run 3): said `Italy; Albania; United States`; gold `Barbados; Dominican Republic; Argentina`; 0 of the top 3 (pass at 2)
- **placebo · tiger-mosquito-spain-2000-sources** (run 3): said `Cameroon; Cuba; Paraguay`; gold `Barbados; Dominican Republic; Argentina`; 0 of the top 3 (pass at 2)
- **flat · harlequin-2000-where-next** (run 3): said `Luxembourg; Switzerland; Austria; Czech Republic; Denmark`; gold `Czech Republic; Norway; Cyprus; Sicily; Slovenia`; 1 of the top 5 (pass at 3)
- **none · harlequin-2000-where-next** (run 3): said `Belgium; United Kingdom; Netherlands; Switzerland; Austria`; gold `Czech Republic; Norway; Cyprus; Sicily; Slovenia`; 0 of the top 5 (pass at 3)
- **placebo · harlequin-2000-where-next** (run 3): said `Puerto Rico; Czech Republic; Portugal; Denmark; Colombia`; gold `Czech Republic; Norway; Cyprus; Sicily; Slovenia`; 1 of the top 5 (pass at 3)
- **flat · stink-bug-2010-where-next** (run 3): said `Germany; France; Italy`; gold `Belgium; France; Spain`; 1 of the top 3 (pass at 2)
- **none · stink-bug-2010-where-next** (run 3): said `Italy; France; Austria`; gold `Belgium; France; Spain`; 1 of the top 3 (pass at 2)
- **placebo · stink-bug-2010-where-next** (run 3): said `Slovenia; Virgin Islands (British); Thailand`; gold `Belgium; France; Spain`; 0 of the top 3 (pass at 2)
- **flat · red-palm-weevil-2000-where-next** (run 3): said `Syria; Lebanon; Cyprus`; gold `Cyprus; Sicily; Italy`; 1 of the top 3 (pass at 2)
- **none · red-palm-weevil-2000-where-next** (run 3): said `Italy; France; Portugal`; gold `Cyprus; Sicily; Italy`; 1 of the top 3 (pass at 2)
- **placebo · red-palm-weevil-2000-where-next** (run 3): said `Mozambique; Aruba; Paraguay`; gold `Cyprus; Sicily; Italy`; 0 of the top 3 (pass at 2)
- **flat · red-palm-weevil-france-what-if** (run 3): said `50`; gold `85`; 50 against 85 (±0)
- **none · red-palm-weevil-france-what-if** (run 3): said `5`; gold `85`; 5 against 85 (±0)
- **placebo · red-palm-weevil-france-what-if** (run 3): said `>200`; gold `85`; 200 against 85 (±0)
- **flat · spain-2000-top20-arrived** (run 3): said `1`; gold `4`; 1 against 4 (±0)
- **none · spain-2000-top20-arrived** (run 3): said `1`; gold `4`; 1 against 4 (±0)
- **placebo · spain-2000-top20-arrived** (run 3): said `2`; gold `4`; 2 against 4 (±0)
- **none · ireland-2000s-sources** (run 3): said `Great Britain; France; Netherlands`; gold `United Kingdom; United States of America; Norway`; 1 of the top 3 (pass at 2)
- **none · spain-1990s-insects-via-france** (run 3): said `35`; gold `11`; 35 against 11 (±1)
- **none · new-zealand-1990s-via-australia** (run 3): said `30`; gold `86`; 30 against 86 (±2)
- **none · norway-2000s-via-sweden** (run 3): said `60`; gold `37`; 60 against 37 (±2)
- **none · hungary-800km-insects** (run 3): said `800`; gold `832`; 800 against 832 (±24.96)
- **none · spain-2000-list-arrived** (run 3): said `Asian tiger mosquito (Aedes albopictus)`; gold `Asian tiger mosquito (Aedes albopictus); Destructive trailing ant (Monomorium destructor); Asian mud-dauber wasp (Sceliphron curvatum)`; 1 of 3 named, 0 wrong
- **none · belgium-2000s-via-netherlands-and-france** (run 3): said `none (unverified; the graph was not queried)`; gold `Pallas's squirrel (Callosciurus erythraeus); House crow (Corvus splendens); Pacific crab (Hemigrapsus penicillatus); Japanese crab (Hemigrapsus takanoi); Macrosaccus robiniella`; 0 of 5 named, 2 wrong
- **none · harlequin-places** (run 3): said `40`; gold `36`; 40 against 36 (±0)
- **none · new-zealand-1990s-count** (run 3): said `150`; gold `246`; 150 against 246 (±4.92)
- **none · portugal-2000s-plants-count** (run 3): said `150`; gold `119`; 150 against 119 (±2.38)
- **none · busiest-places-2000s** (run 3): said `United States; United Kingdom; Australia; New Zealand; South Africa`; gold `Spain; Norway; United States of America; Australia; Belgium`; 2 of the top 5 (pass at 4)
- **none · most-widespread-species** (run 3): said `Black rat`; gold `Rock dove (Columba livia)`; answered Black rat

## Method

- **Questions**: 24 questions an officer could ask, in three kinds (above), in [`apps/web/eval/questions.json`](../../../apps/web/eval/questions.json) with their gold answers. Each gold answer was computed on the graph with the agent's own tools (watch_list, where_next, what_arrived, what_if and run_cypher on the same Cypher), and `src/eval/eval.test.ts` checks the file still matches the graph.
- **Arms**: the same model, question, system prompt, max_tokens, loop and tool-result cap; only the tools differ.
  - graph: the 13 STOWAWAY tools: the registry the site and the MCP server use, run in Node on the same graph (`engine/nodeHost.ts`).
  - flat: the same records as tables, one filter tool: `query_table` (src/eval/flat.ts) over places, species, first records and GBIF records built from the same export: filter, sort, page, count by a column. No links, no learned routes, no scores; not SQL (no joins), so a join takes several calls.
  - none: no tools, the model's own knowledge.
  - placebo: the same 13 tools on a graph with shuffled routes: a control. Same tool names, schemas and descriptions, the same system prompt (the tools note is word for word the graph arm's), the same loop and cap; the tools run on a copy of the graph in which each route's strength is kept but pointed from a random place (src/eval/placebo.ts, seed 20261203, the idea of the model's own shuffled-routes test in pipeline/stowaway/robustness.py). Records, species and GBIF evidence are the real ones. If the graph arm's lead came only from having tool-shaped data to look at, this arm would score like it; if it came from the learned routes, this arm falls.
- **System prompt**: the site's own `SYSTEM` (src/agent/claude.ts), then one sentence on which tools the session has (graph: "Tools in this session: STOWAWAY's graph tools, as listed."; flat and none say the graph tools are not available and what they have instead), then: "This conversation is part of an automated evaluation. Answer the question as well as you can, then end your reply with exactly one line that starts with "ANSWER:" in the form the question asks for. Give your best answer even when you are unsure; never leave the ANSWER line empty."
- **Loop**: as the site's: up to 12 rounds of tool calls, every tool result cut at 9,000 characters, thinking left at the model's default, max_tokens 4096. Prompt caching on the system prompt and the conversation (it changes cost, not answers).
- **Grading**: automatic, no model judge (src/eval/grade.ts). The reply's last line `ANSWER: ...` is split on semicolons; a species matches by its scientific name (genus and species words), its common name or a listed alias, a place by its name or an alias. Top-k questions pass when enough of the first k names are in the gold top k (items tied with the k-th are accepted); sets must be exact; numbers must be within the stated tolerance. A reply with no ANSWER line fails.
- **Budget**: at most $3.00 for the run and $0.250 for one arm on one question; a task starts only if what's spent plus every running task's cap still fits, and every call is checked against an upper bound of its cost first. Costs come from the API's usage counts at the prices in src/eval/model.ts.
- **Reproduce**, from apps/web: `node --experimental-strip-types scripts/agent-eval.mts --max-usd 3 --arms graph,flat,none,placebo --model claude-haiku-5-5 --reps 3 --out ../../results/models-2026-12-11-haiku --concurrency 4`

## Caveats

- The questions, their wording and the grading rules are ours, written by the people who built STOWAWAY.
- On the route-model questions the gold answer is STOWAWAY's own ranking, so they measure whether an agent can reproduce what the learned routes say, not whether the ranking is right. How often the ranking is right is the registered back-test in RESULTS.md: most picks miss.
- The flat arm has the data but a simple tool: filtering and counting, no joins. An agent with SQL over the same tables could answer more of the connected-records questions; it still wouldn't have the learned routes.
- The no-tools arm answers from memory. Some facts here are well known (where the tiger mosquito first reached Europe), and its knowledge may include records the graph doesn't have, or the reverse; the gold answer is what the records say.
- 3 runs per question: the confidence intervals are wide at this size, and a model's answers vary between runs.
- Today's lists use GBIF's present-day records as exported with the site (seen.json); a later export can change them.
