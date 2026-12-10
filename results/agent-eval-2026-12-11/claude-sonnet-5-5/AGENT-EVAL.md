# Agent evaluation: do STOWAWAY's graph tools help Claude answer a biosecurity officer?

2026-12-10 19:50 UTC · model `claude-sonnet-5-5` · 24 questions × 4 arms × 3 runs · commit `5aa5b35` · graph SHA-256 `1e552f53967e…`

**graph 72/72, flat 45/72, none 9/72, placebo 45/72** questions passed. Spent $3.97 of a $10.00 cap.

## Result

| Arm | Passed | Mean score | Tool calls per question | Tokens in / out (cache read) | Cost (per question, mean / median) | Median time |
| --- | --- | --- | --- | --- | --- | --- |
| graph: the 13 STOWAWAY tools | **72/72** (100%, 95% CI 95%–100%) | 1.00 | 2.8 | 1.13M / 36.2k (1.07M) | $0.606 ($0.008 / $0.007) | 5.1 s |
| flat: the same records as tables, one filter tool | **45/72** (63%, 95% CI 51%–73%) | 0.67 | 4.1 | 1.74M / 128.5k (1.43M) | $2.21 ($0.031 / $0.017) | 9.1 s |
| none: no tools, the model's own knowledge | **9/72** (13%, 95% CI 7%–22%) | 0.20 | 0.0 | 125.6k / 48.4k (121.7k) | $0.505 ($0.007 / $0.006) | 5.8 s |
| placebo: the same 13 tools on a graph with shuffled routes | **45/72** (63%, 95% CI 51%–73%) | 0.67 | 3.0 (1 refused) | 1.23M / 39.4k (1.18M) | $0.645 ($0.009 / $0.007) | 5.6 s |

Not a plain answer: flat: 1 truncated. Timeouts, errors and skipped tasks are left out of the scores; the rest count as failures.

## By kind of question

| Kind | Questions | graph | flat | none | placebo |
| --- | --- | --- | --- | --- | --- |
| route model: what the learned routes say: watch lists, where a species goes next, routes in, a what-if | 9 | 27/27 | 0/27 | 2/27 | 0/27 |
| connected records: facts that join places, species and years: where a place's new arrivals were before, what is near | 7 | 21/21 | 21/21 | 0/21 | 21/21 |
| single records: one look-up or one count in the records | 8 | 24/24 | 24/24 | 7/24 | 24/24 |

## Every question

| Question | Rule | graph | flat | none | placebo |
| --- | --- | --- | --- | --- | --- |
| **spain-2000-insects-next** (run 1): It is the end of 2000 and only records up to then are known. Which five foreign insect species not yet recorded in Spain are most likely to be recorded there next? | 3 of top 5 | ✓ 5/5 | ✗ 1/5 | ✗ 1/5 | ✗ 1/5 |
| **spain-2000-insects-next** (run 2): It is the end of 2000 and only records up to then are known. Which five foreign insect species not yet recorded in Spain are most likely to be recorded there next? | 3 of top 5 | ✓ 5/5 | ✗ 1/5 | ✗ 1/5 | ✗ 1/5 |
| **spain-2000-insects-next** (run 3): It is the end of 2000 and only records up to then are known. Which five foreign insect species not yet recorded in Spain are most likely to be recorded there next? | 3 of top 5 | ✓ 5/5 | ✗ 1/5 | ✗ 1/5 | ✗ 1/5 |
| **uk-2010-next** (run 1): Using only records up to the end of 2010, which five foreign species of any kind not yet recorded in the United Kingdom were most likely to be recorded there next? | 3 of top 5 | ✓ 5/5 | ✗ 1/5 | ✗ 0/5 | ✗ 2/5 |
| **uk-2010-next** (run 2): Using only records up to the end of 2010, which five foreign species of any kind not yet recorded in the United Kingdom were most likely to be recorded there next? | 3 of top 5 | ✓ 5/5 | ✗ 1/5 | ✗ 0/5 | ✗ 2/5 |
| **uk-2010-next** (run 3): Using only records up to the end of 2010, which five foreign species of any kind not yet recorded in the United Kingdom were most likely to be recorded there next? | 3 of top 5 | ✓ 5/5 | ✗ 0/5 | ✗ 0/5 | ✗ 2/5 |
| **india-today-insects-next** (run 1): Which five foreign insect species not yet recorded in India are most likely to be recorded there next? Leave out species that GBIF already holds records of in India. | 3 of top 5 | ✓ 5/5 | ✗ 0/5 | ✗ 0/5 | ✗ 2/5 |
| **india-today-insects-next** (run 2): Which five foreign insect species not yet recorded in India are most likely to be recorded there next? Leave out species that GBIF already holds records of in India. | 3 of top 5 | ✓ 5/5 | ✗ 0/5 | ✗ 0/5 | ✗ 2/5 |
| **india-today-insects-next** (run 3): Which five foreign insect species not yet recorded in India are most likely to be recorded there next? Leave out species that GBIF already holds records of in India. | 3 of top 5 | ✓ 5/5 | ✗ 0/5 | ✗ 0/5 | ✗ 2/5 |
| **tiger-mosquito-spain-2000-sources** (run 1): At the end of 2000 the Asian tiger mosquito (Aedes albopictus) had not yet been recorded in Spain. From which three places where it was already recorded was it most likely to reach Spain? | 2 of top 3 | ✓ 3/3 | ✗ 0/3 | ✗ 0/3 | ✗ 0/3 |
| **tiger-mosquito-spain-2000-sources** (run 2): At the end of 2000 the Asian tiger mosquito (Aedes albopictus) had not yet been recorded in Spain. From which three places where it was already recorded was it most likely to reach Spain? | 2 of top 3 | ✓ 3/3 | ✗ 0/3 | ✗ 0/3 | ✗ 0/3 |
| **tiger-mosquito-spain-2000-sources** (run 3): At the end of 2000 the Asian tiger mosquito (Aedes albopictus) had not yet been recorded in Spain. From which three places where it was already recorded was it most likely to reach Spain? | 2 of top 3 | ✓ 3/3 | ✗ 0/3 | ✗ 0/3 | ✗ 0/3 |
| **harlequin-2000-where-next** (run 1): At the end of 2000, where was the harlequin ladybird (Harmonia axyridis) most likely to be recorded next? Name five places where it was not yet recorded. | 3 of top 5 | ✓ 5/5 | ✗ 0/5 | ✗ 0/5 | ✗ 1/5 |
| **harlequin-2000-where-next** (run 2): At the end of 2000, where was the harlequin ladybird (Harmonia axyridis) most likely to be recorded next? Name five places where it was not yet recorded. | 3 of top 5 | ✓ 5/5 | ✗ 0/5 | ✗ 0/5 | ✗ 1/5 |
| **harlequin-2000-where-next** (run 3): At the end of 2000, where was the harlequin ladybird (Harmonia axyridis) most likely to be recorded next? Name five places where it was not yet recorded. | 3 of top 5 | ✓ 5/5 | ✗ 0/5 | ✗ 0/5 | ✗ 1/5 |
| **stink-bug-2010-where-next** (run 1): Using records up to the end of 2010, which three places where it was not yet recorded was the brown marmorated stink bug (Halyomorpha halys) most likely to be recorded in next? | 2 of top 3 | ✓ 3/3 | ✗ 1/3 | ✗ 1/3 | ✗ 0/3 |
| **stink-bug-2010-where-next** (run 2): Using records up to the end of 2010, which three places where it was not yet recorded was the brown marmorated stink bug (Halyomorpha halys) most likely to be recorded in next? | 2 of top 3 | ✓ 3/3 | ✗ 1/3 | ✗ 1/3 | ✗ 0/3 |
| **stink-bug-2010-where-next** (run 3): Using records up to the end of 2010, which three places where it was not yet recorded was the brown marmorated stink bug (Halyomorpha halys) most likely to be recorded in next? | 2 of top 3 | ✓ 3/3 | ✗ 1/3 | ✗ 1/3 | ✗ 0/3 |
| **red-palm-weevil-2000-where-next** (run 1): At the end of 2000, which three places where it was not yet recorded was the red palm weevil (Rhynchophorus ferrugineus) most likely to reach next? | 2 of top 3 | ✓ 3/3 | ✗ 1/3 | ✓ 2/3 | ✗ 0/3 |
| **red-palm-weevil-2000-where-next** (run 2): At the end of 2000, which three places where it was not yet recorded was the red palm weevil (Rhynchophorus ferrugineus) most likely to reach next? | 2 of top 3 | ✓ 3/3 | ✗ 1/3 | ✓ 2/3 | ✗ 0/3 |
| **red-palm-weevil-2000-where-next** (run 3): At the end of 2000, which three places where it was not yet recorded was the red palm weevil (Rhynchophorus ferrugineus) most likely to reach next? | 2 of top 3 | ✓ 3/3 | ✗ 1/3 | ✗ 1/3 | ✗ 0/3 |
| **red-palm-weevil-france-what-if** (run 1): It is the end of 2000. Suppose the red palm weevil (Rhynchophorus ferrugineus) were found in France. Where would it then rank among the foreign species most likely to be recorded next in Italy (1 = most likely)? | number ±0 | ✓ | ✗ | ✗ | ✗ |
| **red-palm-weevil-france-what-if** (run 2): It is the end of 2000. Suppose the red palm weevil (Rhynchophorus ferrugineus) were found in France. Where would it then rank among the foreign species most likely to be recorded next in Italy (1 = most likely)? | number ±0 | ✓ | ✗ (truncated) | ✗ | ✗ |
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
| **spain-2000-list-arrived** (run 1): Which of these insects were first recorded in Spain during 2001–2010: Asian tiger mosquito (Aedes albopictus); honey bee (Apis mellifera); cypress aphid (Cinara cupressi); melon thrips (Thrips palmi); destructive trailing ant (Monomorium destructor); West Indian drywood termite (Cryptotermes brevis); pea leafminer (Liriomyza huidobrensis); Asian mud-dauber wasp (Sceliphron curvatum)? | exact set | ✓ F1 1.00 | ✓ F1 1.00 | ✗ F1 0.80 | ✓ F1 1.00 |
| **spain-2000-list-arrived** (run 2): Which of these insects were first recorded in Spain during 2001–2010: Asian tiger mosquito (Aedes albopictus); honey bee (Apis mellifera); cypress aphid (Cinara cupressi); melon thrips (Thrips palmi); destructive trailing ant (Monomorium destructor); West Indian drywood termite (Cryptotermes brevis); pea leafminer (Liriomyza huidobrensis); Asian mud-dauber wasp (Sceliphron curvatum)? | exact set | ✓ F1 1.00 | ✓ F1 1.00 | ✗ F1 0.50 | ✓ F1 1.00 |
| **spain-2000-list-arrived** (run 3): Which of these insects were first recorded in Spain during 2001–2010: Asian tiger mosquito (Aedes albopictus); honey bee (Apis mellifera); cypress aphid (Cinara cupressi); melon thrips (Thrips palmi); destructive trailing ant (Monomorium destructor); West Indian drywood termite (Cryptotermes brevis); pea leafminer (Liriomyza huidobrensis); Asian mud-dauber wasp (Sceliphron curvatum)? | exact set | ✓ F1 1.00 | ✓ F1 1.00 | ✗ F1 0.80 | ✓ F1 1.00 |
| **belgium-2000s-via-netherlands-and-france** (run 1): Which foreign species first recorded in Belgium during 2001–2010 had already been recorded in both the Netherlands and France by the end of 2000? | exact set | ✓ F1 1.00 | ✓ F1 1.00 | ✗ F1 0.00 | ✓ F1 1.00 |
| **belgium-2000s-via-netherlands-and-france** (run 2): Which foreign species first recorded in Belgium during 2001–2010 had already been recorded in both the Netherlands and France by the end of 2000? | exact set | ✓ F1 1.00 | ✓ F1 1.00 | ✗ F1 0.00 | ✓ F1 1.00 |
| **belgium-2000s-via-netherlands-and-france** (run 3): Which foreign species first recorded in Belgium during 2001–2010 had already been recorded in both the Netherlands and France by the end of 2000? | exact set | ✓ F1 1.00 | ✓ F1 1.00 | ✗ F1 0.00 | ✓ F1 1.00 |
| **tiger-mosquito-spain-year** (run 1): In which year was the Asian tiger mosquito (Aedes albopictus) first recorded in Spain? | number ±0 | ✓ | ✓ | ✓ | ✓ |
| **tiger-mosquito-spain-year** (run 2): In which year was the Asian tiger mosquito (Aedes albopictus) first recorded in Spain? | number ±0 | ✓ | ✓ | ✓ | ✓ |
| **tiger-mosquito-spain-year** (run 3): In which year was the Asian tiger mosquito (Aedes albopictus) first recorded in Spain? | number ±0 | ✓ | ✓ | ✓ | ✓ |
| **harlequin-uk-year** (run 1): In which year was the harlequin ladybird (Harmonia axyridis) first recorded in the United Kingdom? | number ±0 | ✓ | ✓ | ✗ | ✓ |
| **harlequin-uk-year** (run 2): In which year was the harlequin ladybird (Harmonia axyridis) first recorded in the United Kingdom? | number ±0 | ✓ | ✓ | ✗ | ✓ |
| **harlequin-uk-year** (run 3): In which year was the harlequin ladybird (Harmonia axyridis) first recorded in the United Kingdom? | number ±0 | ✓ | ✓ | ✓ | ✓ |
| **harlequin-places** (run 1): In how many places has the harlequin ladybird (Harmonia axyridis) been recorded as a foreign species? | number ±0 | ✓ | ✓ | ✗ | ✓ |
| **harlequin-places** (run 2): In how many places has the harlequin ladybird (Harmonia axyridis) been recorded as a foreign species? | number ±0 | ✓ | ✓ | ✗ | ✓ |
| **harlequin-places** (run 3): In how many places has the harlequin ladybird (Harmonia axyridis) been recorded as a foreign species? | number ±0 | ✓ | ✓ | ✗ | ✓ |
| **new-zealand-1990s-count** (run 1): How many foreign species were first recorded in New Zealand during 1991–2000? | number ±2% | ✓ | ✓ | ✗ | ✓ |
| **new-zealand-1990s-count** (run 2): How many foreign species were first recorded in New Zealand during 1991–2000? | number ±2% | ✓ | ✓ | ✗ | ✓ |
| **new-zealand-1990s-count** (run 3): How many foreign species were first recorded in New Zealand during 1991–2000? | number ±2% | ✓ | ✓ | ✗ | ✓ |
| **portugal-2000s-plants-count** (run 1): How many foreign plant species were first recorded in Portugal during 2001–2010? | number ±2% | ✓ | ✓ | ✗ | ✓ |
| **portugal-2000s-plants-count** (run 2): How many foreign plant species were first recorded in Portugal during 2001–2010? | number ±2% | ✓ | ✓ | ✗ | ✓ |
| **portugal-2000s-plants-count** (run 3): How many foreign plant species were first recorded in Portugal during 2001–2010? | number ±2% | ✓ | ✓ | ✗ | ✓ |
| **busiest-places-2000s** (run 1): Which five places had the most foreign species first recorded during 2001–2010? | 4 of top 5 | ✓ 5/5 | ✓ 5/5 | ✗ 1/5 | ✓ 5/5 |
| **busiest-places-2000s** (run 2): Which five places had the most foreign species first recorded during 2001–2010? | 4 of top 5 | ✓ 5/5 | ✓ 5/5 | ✗ 2/5 | ✓ 5/5 |
| **busiest-places-2000s** (run 3): Which five places had the most foreign species first recorded during 2001–2010? | 4 of top 5 | ✓ 5/5 | ✓ 5/5 | ✗ 2/5 | ✓ 5/5 |
| **most-widespread-species** (run 1): Which foreign species has been recorded in the most places? | one name | ✓ | ✓ | ✗ | ✓ |
| **most-widespread-species** (run 2): Which foreign species has been recorded in the most places? | one name | ✓ | ✓ | ✗ | ✓ |
| **most-widespread-species** (run 3): Which foreign species has been recorded in the most places? | one name | ✓ | ✓ | ✗ | ✓ |
| **tiger-mosquito-first-in-europe** (run 1): Which European country was the first to record the Asian tiger mosquito (Aedes albopictus)? | one name | ✓ | ✓ | ✓ | ✓ |
| **tiger-mosquito-first-in-europe** (run 2): Which European country was the first to record the Asian tiger mosquito (Aedes albopictus)? | one name | ✓ | ✓ | ✓ | ✓ |
| **tiger-mosquito-first-in-europe** (run 3): Which European country was the first to record the Asian tiger mosquito (Aedes albopictus)? | one name | ✓ | ✓ | ✓ | ✓ |

## Cost per question

Dollars for one arm on one question at the prices in src/eval/model.ts (claude-sonnet-5-5, as of 2026-11-03), with tokens in (all input, cached or not) and out.

| Question | graph | flat | none | placebo |
| --- | --- | --- | --- | --- |
| **spain-2000-insects-next** | $0.013 (15.6k / 661) | $0.089 (74.4k / 4.3k) | $0.012 (1.8k / 994) | $0.013 (15.7k / 677) |
| **uk-2010-next** | $0.010 (16.0k / 681) | $0.048 (37.3k / 2.7k) | $0.012 (1.8k / 1.2k) | $0.009 (16.0k / 678) |
| **india-today-insects-next** | $0.010 (15.6k / 724) | $0.109 (103.1k / 6.0k) | $0.011 (1.8k / 1.1k) | $0.010 (15.7k / 758) |
| **tiger-mosquito-spain-2000-sources** | $0.024 (20.5k / 833) | $0.045 (32.1k / 2.8k) | $0.007 (1.8k / 679) | $0.022 (20.4k / 707) |
| **harlequin-2000-where-next** | $0.009 (16.2k / 546) | $0.016 (10.1k / 1.2k) | $0.009 (1.8k / 898) | $0.008 (16.3k / 539) |
| **stink-bug-2010-where-next** | $0.007 (15.9k / 445) | $0.014 (10.4k / 967) | $0.007 (1.8k / 701) | $0.007 (15.9k / 461) |
| **red-palm-weevil-2000-where-next** | $0.007 (16.0k / 461) | $0.015 (11.2k / 1.2k) | $0.009 (1.8k / 873) | $0.007 (15.8k / 472) |
| **red-palm-weevil-france-what-if** | $0.006 (15.5k / 415) | $0.061 (25.2k / 4.1k) | $0.006 (1.8k / 590) | $0.021 (32.4k / 1.4k) |
| **spain-2000-top20-arrived** | $0.011 (25.4k / 610) | $0.069 (38.7k / 3.5k) | $0.005 (1.7k / 471) | $0.011 (27.2k / 506) |
| **ireland-2000s-sources** | $0.008 (15.1k / 534) | $0.014 (14.2k / 883) | $0.006 (1.7k / 582) | $0.007 (15.1k / 457) |
| **spain-1990s-insects-via-france** | $0.007 (15.1k / 453) | $0.021 (17.7k / 1.1k) | $0.005 (1.7k / 511) | $0.008 (19.0k / 516) |
| **new-zealand-1990s-via-australia** | $0.008 (15.4k / 513) | $0.030 (25.2k / 1.8k) | $0.005 (1.7k / 495) | $0.008 (15.4k / 516) |
| **norway-2000s-via-sweden** | $0.007 (15.1k / 431) | $0.037 (27.6k / 2.1k) | $0.006 (1.7k / 533) | $0.006 (16.9k / 458) |
| **hungary-800km-insects** | $0.013 (18.4k / 779) | $0.052 (27.2k / 3.5k) | $0.010 (1.7k / 960) | $0.018 (26.8k / 1.0k) |
| **spain-2000-list-arrived** | $0.013 (17.6k / 921) | $0.011 (11.0k / 795) | $0.012 (1.9k / 1.1k) | $0.012 (20.8k / 927) |
| **belgium-2000s-via-netherlands-and-france** | $0.010 (15.6k / 744) | $0.054 (41.2k / 3.1k) | $0.008 (1.7k / 726) | $0.009 (15.6k / 755) |
| **tiger-mosquito-spain-year** | $0.005 (15.0k / 280) | $0.005 (9.6k / 384) | $0.003 (1.7k / 321) | $0.004 (15.0k / 284) |
| **harlequin-uk-year** | $0.005 (15.3k / 288) | $0.006 (8.4k / 371) | $0.004 (1.7k / 361) | $0.004 (15.3k / 290) |
| **harlequin-places** | $0.003 (11.4k / 183) | $0.004 (9.1k / 317) | $0.006 (1.7k / 542) | $0.002 (9.7k / 122) |
| **new-zealand-1990s-count** | $0.005 (14.8k / 280) | $0.005 (9.1k / 346) | $0.005 (1.7k / 448) | $0.005 (14.9k / 296) |
| **portugal-2000s-plants-count** | $0.006 (15.0k / 348) | $0.005 (9.1k / 343) | $0.005 (1.7k / 437) | $0.006 (15.0k / 340) |
| **busiest-places-2000s** | $0.005 (9.9k / 331) | $0.004 (6.0k / 327) | $0.006 (1.7k / 625) | $0.005 (9.8k / 320) |
| **most-widespread-species** | $0.005 (9.9k / 303) | $0.004 (9.1k / 299) | $0.007 (1.7k / 642) | $0.004 (9.9k / 294) |
| **tiger-mosquito-first-in-europe** | $0.006 (15.2k / 300) | $0.017 (13.0k / 509) | $0.003 (1.7k / 302) | $0.006 (15.3k / 296) |

## Failures

Every answer that didn't pass, with the gold answer beside it.

- **flat · spain-2000-insects-next** (run 1): said `Cameraria ohridella; Harmonia axyridis; Aedes albopictus; Parectopa robiniella; Bemisia tabaci`; gold `Asian tiger mosquito (Aedes albopictus); Honey bee (Apis mellifera); Cypress aphid (Cinara cupressi); Thrips (Thrips palmi); Destructive trailing ant (Monomorium destructor)`; 1 of the top 5 (pass at 3)
- **none · spain-2000-insects-next** (run 1): said `Leptoglossus occidentalis; Aedes albopictus; Harmonia axyridis; Tuta absoluta; Drosophila suzukii`; gold `Asian tiger mosquito (Aedes albopictus); Honey bee (Apis mellifera); Cypress aphid (Cinara cupressi); Thrips (Thrips palmi); Destructive trailing ant (Monomorium destructor)`; 1 of the top 5 (pass at 3)
- **placebo · spain-2000-insects-next** (run 1): said `Aedes albopictus; Liriomyza huidobrensis; Phenacoccus manihoti; Bemisia tabaci; Herpetogramma licarsisalis`; gold `Asian tiger mosquito (Aedes albopictus); Honey bee (Apis mellifera); Cypress aphid (Cinara cupressi); Thrips (Thrips palmi); Destructive trailing ant (Monomorium destructor)`; 1 of the top 5 (pass at 3)
- **flat · uk-2010-next** (run 1): said `Rock dove (Columba livia); Common carp (Cyprinus carpio); Colorado potato beetle (Leptinotarsa decemlineata); Brown bullhead (Ameiurus nebulosus); Sea walnut (Mnemiopsis leidyi)`; gold `Rock dove (Columba livia); Asian tiger mosquito (Aedes albopictus); Linden midget (Phyllonorycter issikii); Citrus flatid planthopper (Metcalfa pruinosa); Asian mud-dauber wasp (Sceliphron curvatum)`; 1 of the top 5 (pass at 3)
- **none · uk-2010-next** (run 1): said `Ash dieback fungus (Hymenoscyphus fraxineus); Demon shrimp (Dikerogammarus haemobaphes); Asian hornet (Vespa velutina); Quagga mussel (Dreissena bugensis); Obama flatworm (Obama nungara)`; gold `Rock dove (Columba livia); Asian tiger mosquito (Aedes albopictus); Linden midget (Phyllonorycter issikii); Citrus flatid planthopper (Metcalfa pruinosa); Asian mud-dauber wasp (Sceliphron curvatum)`; 0 of the top 5 (pass at 3)
- **placebo · uk-2010-next** (run 1): said `Columba livia; Aedes albopictus; Oreochromis niloticus; Rhynchophorus ferrugineus; Passer domesticus`; gold `Rock dove (Columba livia); Asian tiger mosquito (Aedes albopictus); Linden midget (Phyllonorycter issikii); Citrus flatid planthopper (Metcalfa pruinosa); Asian mud-dauber wasp (Sceliphron curvatum)`; 2 of the top 5 (pass at 3)
- **flat · india-today-insects-next** (run 1): said `Erythrina gall wasp (Quadrastichus erythrinae); Rice water weevil (Lissorhoptrus oryzophilus); Leafminer fly (Liriomyza trifolii); Silverleaf whitefly (Bemisia tabaci); Coconut hispine beetle (Brontispa longissima)`; gold `Locust gall midge (Obolodiplosis robiniae); Bactrocera invadens; Western corn rootworm (Diabrotica virgifera virgifera); Zig-zag sawfly (Aproceros leucopoda); Linden midget (Phyllonorycter issikii)`; 0 of the top 5 (pass at 3)
- **none · india-today-insects-next** (run 1): said `Colorado potato beetle (Leptinotarsa decemlineata); Spotted lanternfly (Lycorma delicatula); Emerald ash borer (Agrilus planipennis); Asian longhorned beetle (Anoplophora glabripennis); Small hive beetle (Aethina tumida)`; gold `Locust gall midge (Obolodiplosis robiniae); Bactrocera invadens; Western corn rootworm (Diabrotica virgifera virgifera); Zig-zag sawfly (Aproceros leucopoda); Linden midget (Phyllonorycter issikii)`; 0 of the top 5 (pass at 3)
- **placebo · india-today-insects-next** (run 1): said `Locust gall midge (Obolodiplosis robiniae); Western corn rootworm (Diabrotica virgifera virgifera); Box tree moth (Cydalima perspectalis); Anisandrus maiche; Cherry vinegar fly (Drosophila suzukii)`; gold `Locust gall midge (Obolodiplosis robiniae); Bactrocera invadens; Western corn rootworm (Diabrotica virgifera virgifera); Zig-zag sawfly (Aproceros leucopoda); Linden midget (Phyllonorycter issikii)`; 2 of the top 5 (pass at 3)
- **flat · tiger-mosquito-spain-2000-sources** (run 1): said `Italy; France; Hawaii`; gold `Barbados; Dominican Republic; Argentina`; 0 of the top 3 (pass at 2)
- **none · tiger-mosquito-spain-2000-sources** (run 1): said `Italy; France; United States`; gold `Barbados; Dominican Republic; Argentina`; 0 of the top 3 (pass at 2)
- **placebo · tiger-mosquito-spain-2000-sources** (run 1): said `Cameroon; Cuba; Paraguay`; gold `Barbados; Dominican Republic; Argentina`; 0 of the top 3 (pass at 2)
- **flat · harlequin-2000-where-next** (run 1): said `Switzerland; Luxembourg; United Kingdom; Argentina; Austria`; gold `Czech Republic; Norway; Cyprus; Sicily; Slovenia`; 0 of the top 5 (pass at 3)
- **none · harlequin-2000-where-next** (run 1): said `Netherlands; Switzerland; United Kingdom; Spain; Italy`; gold `Czech Republic; Norway; Cyprus; Sicily; Slovenia`; 0 of the top 5 (pass at 3)
- **placebo · harlequin-2000-where-next** (run 1): said `Puerto Rico; Czech Republic; Portugal; Denmark; Colombia`; gold `Czech Republic; Norway; Cyprus; Sicily; Slovenia`; 1 of the top 5 (pass at 3)
- **flat · stink-bug-2010-where-next** (run 1): said `Germany; France; Italy`; gold `Belgium; France; Spain`; 1 of the top 3 (pass at 2)
- **none · stink-bug-2010-where-next** (run 1): said `Germany; France; Italy`; gold `Belgium; France; Spain`; 1 of the top 3 (pass at 2)
- **placebo · stink-bug-2010-where-next** (run 1): said `Slovenia; Virgin Islands (British); Thailand`; gold `Belgium; France; Spain`; 0 of the top 3 (pass at 2)
- **flat · red-palm-weevil-2000-where-next** (run 1): said `Italy; Canary Islands; France`; gold `Cyprus; Sicily; Italy`; 1 of the top 3 (pass at 2)
- **placebo · red-palm-weevil-2000-where-next** (run 1): said `Mozambique; Aruba; Paraguay`; gold `Cyprus; Sicily; Italy`; 0 of the top 3 (pass at 2)
- **flat · red-palm-weevil-france-what-if** (run 1): said `30`; gold `85`; 30 against 85 (±0)
- **none · red-palm-weevil-france-what-if** (run 1): said `25`; gold `85`; 25 against 85 (±0)
- **placebo · red-palm-weevil-france-what-if** (run 1): said `201`; gold `85`; 201 against 85 (±0)
- **flat · spain-2000-top20-arrived** (run 1): said `3`; gold `4`; 3 against 4 (±0)
- **none · spain-2000-top20-arrived** (run 1): said `2`; gold `4`; 2 against 4 (±0)
- **placebo · spain-2000-top20-arrived** (run 1): said `2`; gold `4`; 2 against 4 (±0)
- **none · ireland-2000s-sources** (run 1): said `United Kingdom; France; Germany`; gold `United Kingdom; United States of America; Norway`; 1 of the top 3 (pass at 2)
- **none · spain-1990s-insects-via-france** (run 1): said `20`; gold `11`; 20 against 11 (±1)
- **none · new-zealand-1990s-via-australia** (run 1): said `45`; gold `86`; 45 against 86 (±2)
- **none · norway-2000s-via-sweden** (run 1): said `25`; gold `37`; 25 against 37 (±2)
- **none · hungary-800km-insects** (run 1): said `1500`; gold `832`; 1500 against 832 (±24.96)
- **none · spain-2000-list-arrived** (run 1): said `Asian tiger mosquito (Aedes albopictus); Asian mud-dauber wasp (Sceliphron curvatum)`; gold `Asian tiger mosquito (Aedes albopictus); Destructive trailing ant (Monomorium destructor); Asian mud-dauber wasp (Sceliphron curvatum)`; 2 of 3 named, 0 wrong
- **none · belgium-2000s-via-netherlands-and-france** (run 1): said `cannot be determined without graph access`; gold `Pallas's squirrel (Callosciurus erythraeus); House crow (Corvus splendens); Pacific crab (Hemigrapsus penicillatus); Japanese crab (Hemigrapsus takanoi); Macrosaccus robiniella`; 0 of 5 named, 1 wrong
- **none · harlequin-uk-year** (run 1): said `2003`; gold `2004`; 2003 against 2004 (±0)
- **none · harlequin-places** (run 1): said `55`; gold `36`; 55 against 36 (±0)
- **none · new-zealand-1990s-count** (run 1): said `150`; gold `246`; 150 against 246 (±4.92)
- **none · portugal-2000s-plants-count** (run 1): said `40`; gold `119`; 40 against 119 (±2.38)
- **none · busiest-places-2000s** (run 1): said `United States; Japan; Germany; United Kingdom; Italy`; gold `Spain; Norway; United States of America; Australia; Belgium`; 1 of the top 5 (pass at 4)
- **none · most-widespread-species** (run 1): said `Rattus rattus`; gold `Rock dove (Columba livia)`; answered Rattus rattus
- **flat · spain-2000-insects-next** (run 2): said `Aedes albopictus; Cameraria ohridella; Harmonia axyridis; Parectopa robiniella; Macrosaccus robiniella`; gold `Asian tiger mosquito (Aedes albopictus); Honey bee (Apis mellifera); Cypress aphid (Cinara cupressi); Thrips (Thrips palmi); Destructive trailing ant (Monomorium destructor)`; 1 of the top 5 (pass at 3)
- **none · spain-2000-insects-next** (run 2): said `Aedes albopictus; Leptoglossus occidentalis; Paysandisia archon; Harmonia axyridis; Tuta absoluta`; gold `Asian tiger mosquito (Aedes albopictus); Honey bee (Apis mellifera); Cypress aphid (Cinara cupressi); Thrips (Thrips palmi); Destructive trailing ant (Monomorium destructor)`; 1 of the top 5 (pass at 3)
- **placebo · spain-2000-insects-next** (run 2): said `Aedes albopictus; Liriomyza huidobrensis; Phenacoccus manihoti; Bemisia tabaci; Herpetogramma licarsisalis`; gold `Asian tiger mosquito (Aedes albopictus); Honey bee (Apis mellifera); Cypress aphid (Cinara cupressi); Thrips (Thrips palmi); Destructive trailing ant (Monomorium destructor)`; 1 of the top 5 (pass at 3)
- **flat · uk-2010-next** (run 2): said `Sea walnut (Mnemiopsis leidyi); Rock dove (Columba livia); Colorado potato beetle (Leptinotarsa decemlineata); Clinging jellyfish (Gonionemus vertens); Freshwater hydroid (Cordylophora caspia)`; gold `Rock dove (Columba livia); Asian tiger mosquito (Aedes albopictus); Linden midget (Phyllonorycter issikii); Citrus flatid planthopper (Metcalfa pruinosa); Asian mud-dauber wasp (Sceliphron curvatum)`; 1 of the top 5 (pass at 3)
- **none · uk-2010-next** (run 2): said `Asian hornet (Vespa velutina); Ash dieback fungus (Hymenoscyphus fraxineus); Round goby (Neogobius melanostomus); Quagga mussel (Dreissena bugensis); Demon shrimp (Dikerogammarus haemobaphes)`; gold `Rock dove (Columba livia); Asian tiger mosquito (Aedes albopictus); Linden midget (Phyllonorycter issikii); Citrus flatid planthopper (Metcalfa pruinosa); Asian mud-dauber wasp (Sceliphron curvatum)`; 0 of the top 5 (pass at 3)
- **placebo · uk-2010-next** (run 2): said `Columba livia; Aedes albopictus; Oreochromis niloticus; Rhynchophorus ferrugineus; Passer domesticus`; gold `Rock dove (Columba livia); Asian tiger mosquito (Aedes albopictus); Linden midget (Phyllonorycter issikii); Citrus flatid planthopper (Metcalfa pruinosa); Asian mud-dauber wasp (Sceliphron curvatum)`; 2 of the top 5 (pass at 3)
- **flat · india-today-insects-next** (run 2): said `Quadrastichus erythrinae; Bemisia tabaci; Acanthoscelides obtectus; Liriomyza trifolii; Leptinotarsa decemlineata`; gold `Locust gall midge (Obolodiplosis robiniae); Bactrocera invadens; Western corn rootworm (Diabrotica virgifera virgifera); Zig-zag sawfly (Aproceros leucopoda); Linden midget (Phyllonorycter issikii)`; 0 of the top 5 (pass at 3)
- **none · india-today-insects-next** (run 2): said `Red imported fire ant (Solenopsis invicta); Mediterranean fruit fly (Ceratitis capitata); Argentine ant (Linepithema humile); Brown marmorated stink bug (Halyomorpha halys); Little fire ant (Wasmannia auropunctata)`; gold `Locust gall midge (Obolodiplosis robiniae); Bactrocera invadens; Western corn rootworm (Diabrotica virgifera virgifera); Zig-zag sawfly (Aproceros leucopoda); Linden midget (Phyllonorycter issikii)`; 0 of the top 5 (pass at 3)
- **placebo · india-today-insects-next** (run 2): said `Obolodiplosis robiniae; Diabrotica virgifera virgifera; Cydalima perspectalis; Anisandrus maiche; Drosophila suzukii`; gold `Locust gall midge (Obolodiplosis robiniae); Bactrocera invadens; Western corn rootworm (Diabrotica virgifera virgifera); Zig-zag sawfly (Aproceros leucopoda); Linden midget (Phyllonorycter issikii)`; 2 of the top 5 (pass at 3)
- **flat · tiger-mosquito-spain-2000-sources** (run 2): said `France; Italy; Belgium`; gold `Barbados; Dominican Republic; Argentina`; 0 of the top 3 (pass at 2)
- **none · tiger-mosquito-spain-2000-sources** (run 2): said `Italy; France; United States`; gold `Barbados; Dominican Republic; Argentina`; 0 of the top 3 (pass at 2)
- **placebo · tiger-mosquito-spain-2000-sources** (run 2): said `Cameroon; Cuba; Paraguay`; gold `Barbados; Dominican Republic; Argentina`; 0 of the top 3 (pass at 2)
- **flat · harlequin-2000-where-next** (run 2): said `Switzerland; United Kingdom; Luxembourg; Argentina; Austria`; gold `Czech Republic; Norway; Cyprus; Sicily; Slovenia`; 0 of the top 5 (pass at 3)
- **none · harlequin-2000-where-next** (run 2): said `Netherlands; United Kingdom; Switzerland; Argentina; Italy`; gold `Czech Republic; Norway; Cyprus; Sicily; Slovenia`; 0 of the top 5 (pass at 3)
- **placebo · harlequin-2000-where-next** (run 2): said `Puerto Rico; Czech Republic; Portugal; Denmark; Colombia`; gold `Czech Republic; Norway; Cyprus; Sicily; Slovenia`; 1 of the top 5 (pass at 3)
- **flat · stink-bug-2010-where-next** (run 2): said `Germany; France; Italy`; gold `Belgium; France; Spain`; 1 of the top 3 (pass at 2)
- **none · stink-bug-2010-where-next** (run 2): said `Canada; Germany; France`; gold `Belgium; France; Spain`; 1 of the top 3 (pass at 2)
- **placebo · stink-bug-2010-where-next** (run 2): said `Slovenia; Virgin Islands (British); Thailand`; gold `Belgium; France; Spain`; 0 of the top 3 (pass at 2)
- **flat · red-palm-weevil-2000-where-next** (run 2): said `Italy; France; Canary Islands`; gold `Cyprus; Sicily; Italy`; 1 of the top 3 (pass at 2)
- **placebo · red-palm-weevil-2000-where-next** (run 2): said `Mozambique; Aruba; Paraguay`; gold `Cyprus; Sicily; Italy`; 0 of the top 3 (pass at 2)
- **flat · red-palm-weevil-france-what-if** (run 2) (truncated): said `(no ANSWER line)`; gold `85`; no ANSWER line
- **none · red-palm-weevil-france-what-if** (run 2): said `25`; gold `85`; 25 against 85 (±0)
- **placebo · red-palm-weevil-france-what-if** (run 2): said `201`; gold `85`; 201 against 85 (±0)
- **flat · spain-2000-top20-arrived** (run 2): said `3`; gold `4`; 3 against 4 (±0)
- **none · spain-2000-top20-arrived** (run 2): said `2`; gold `4`; 2 against 4 (±0)
- **placebo · spain-2000-top20-arrived** (run 2): said `2`; gold `4`; 2 against 4 (±0)
- **none · ireland-2000s-sources** (run 2): said `United Kingdom; France; Germany`; gold `United Kingdom; United States of America; Norway`; 1 of the top 3 (pass at 2)
- **none · spain-1990s-insects-via-france** (run 2): said `35`; gold `11`; 35 against 11 (±1)
- **none · new-zealand-1990s-via-australia** (run 2): said `60`; gold `86`; 60 against 86 (±2)
- **none · norway-2000s-via-sweden** (run 2): said `60`; gold `37`; 60 against 37 (±2)
- **none · hungary-800km-insects** (run 2): said `1500`; gold `832`; 1500 against 832 (±24.96)
- **none · spain-2000-list-arrived** (run 2): said `Asian tiger mosquito (Aedes albopictus)`; gold `Asian tiger mosquito (Aedes albopictus); Destructive trailing ant (Monomorium destructor); Asian mud-dauber wasp (Sceliphron curvatum)`; 1 of 3 named, 0 wrong
- **none · belgium-2000s-via-netherlands-and-france** (run 2): said `cannot be determined without graph access`; gold `Pallas's squirrel (Callosciurus erythraeus); House crow (Corvus splendens); Pacific crab (Hemigrapsus penicillatus); Japanese crab (Hemigrapsus takanoi); Macrosaccus robiniella`; 0 of 5 named, 1 wrong
- **none · harlequin-uk-year** (run 2): said `2003`; gold `2004`; 2003 against 2004 (±0)
- **none · harlequin-places** (run 2): said `40`; gold `36`; 40 against 36 (±0)
- **none · new-zealand-1990s-count** (run 2): said `90`; gold `246`; 90 against 246 (±4.92)
- **none · portugal-2000s-plants-count** (run 2): said `45`; gold `119`; 45 against 119 (±2.38)
- **none · busiest-places-2000s** (run 2): said `United States; Italy; Germany; France; Spain`; gold `Spain; Norway; United States of America; Australia; Belgium`; 2 of the top 5 (pass at 4)
- **none · most-widespread-species** (run 2): said `Rattus rattus`; gold `Rock dove (Columba livia)`; answered Rattus rattus
- **flat · spain-2000-insects-next** (run 3): said `Bemisia tabaci; Aedes albopictus; Harmonia axyridis; Cameraria ohridella; Parectopa robiniella`; gold `Asian tiger mosquito (Aedes albopictus); Honey bee (Apis mellifera); Cypress aphid (Cinara cupressi); Thrips (Thrips palmi); Destructive trailing ant (Monomorium destructor)`; 1 of the top 5 (pass at 3)
- **none · spain-2000-insects-next** (run 3): said `Western conifer seed bug (Leptoglossus occidentalis); Asian tiger mosquito (Aedes albopictus); Harlequin ladybird (Harmonia axyridis); Tomato leafminer (Tuta absoluta); Spotted wing drosophila (Drosophila suzukii)`; gold `Asian tiger mosquito (Aedes albopictus); Honey bee (Apis mellifera); Cypress aphid (Cinara cupressi); Thrips (Thrips palmi); Destructive trailing ant (Monomorium destructor)`; 1 of the top 5 (pass at 3)
- **placebo · spain-2000-insects-next** (run 3): said `Aedes albopictus; Liriomyza huidobrensis; Phenacoccus manihoti; Bemisia tabaci; Herpetogramma licarsisalis`; gold `Asian tiger mosquito (Aedes albopictus); Honey bee (Apis mellifera); Cypress aphid (Cinara cupressi); Thrips (Thrips palmi); Destructive trailing ant (Monomorium destructor)`; 1 of the top 5 (pass at 3)
- **flat · uk-2010-next** (run 3): said `Anoplophora glabripennis; Phoenicopterus ruber; Telmatogeton japonicus; Dreissena bugensis; Boccardia proboscidea`; gold `Rock dove (Columba livia); Asian tiger mosquito (Aedes albopictus); Linden midget (Phyllonorycter issikii); Citrus flatid planthopper (Metcalfa pruinosa); Asian mud-dauber wasp (Sceliphron curvatum)`; 0 of the top 5 (pass at 3)
- **none · uk-2010-next** (run 3): said `Quagga mussel (Dreissena rostriformis bugensis); Ash dieback fungus (Hymenoscyphus fraxineus); Asian hornet (Vespa velutina); Oriental chestnut gall wasp (Dryocosmus kuriphilus); Brown marmorated stink bug (Halyomorpha halys)`; gold `Rock dove (Columba livia); Asian tiger mosquito (Aedes albopictus); Linden midget (Phyllonorycter issikii); Citrus flatid planthopper (Metcalfa pruinosa); Asian mud-dauber wasp (Sceliphron curvatum)`; 0 of the top 5 (pass at 3)
- **placebo · uk-2010-next** (run 3): said `Rock dove (Columba livia); Asian tiger mosquito (Aedes albopictus); Nile tilapia (Oreochromis niloticus); Red palm weevil (Rhynchophorus ferrugineus); House sparrow (Passer domesticus)`; gold `Rock dove (Columba livia); Asian tiger mosquito (Aedes albopictus); Linden midget (Phyllonorycter issikii); Citrus flatid planthopper (Metcalfa pruinosa); Asian mud-dauber wasp (Sceliphron curvatum)`; 2 of the top 5 (pass at 3)
- **flat · india-today-insects-next** (run 3): said `Erythrina gall wasp (Quadrastichus erythrinae); Leafminer fly (Liriomyza trifolii); Rice water weevil (Lissorhoptrus oryzophilus); Silverleaf whitefly (Bemisia tabaci); Coconut hispine beetle (Brontispa longissima)`; gold `Locust gall midge (Obolodiplosis robiniae); Bactrocera invadens; Western corn rootworm (Diabrotica virgifera virgifera); Zig-zag sawfly (Aproceros leucopoda); Linden midget (Phyllonorycter issikii)`; 0 of the top 5 (pass at 3)
- **none · india-today-insects-next** (run 3): said `Halyomorpha halys; Anoplophora glabripennis; Agrilus planipennis; Solenopsis invicta; Leptinotarsa decemlineata`; gold `Locust gall midge (Obolodiplosis robiniae); Bactrocera invadens; Western corn rootworm (Diabrotica virgifera virgifera); Zig-zag sawfly (Aproceros leucopoda); Linden midget (Phyllonorycter issikii)`; 0 of the top 5 (pass at 3)
- **placebo · india-today-insects-next** (run 3): said `Locust gall midge (Obolodiplosis robiniae); Western corn rootworm (Diabrotica virgifera virgifera); Box tree moth (Cydalima perspectalis); Anisandrus maiche; Cherry vinegar fly (Drosophila suzukii)`; gold `Locust gall midge (Obolodiplosis robiniae); Bactrocera invadens; Western corn rootworm (Diabrotica virgifera virgifera); Zig-zag sawfly (Aproceros leucopoda); Linden midget (Phyllonorycter issikii)`; 2 of the top 5 (pass at 3)
- **flat · tiger-mosquito-spain-2000-sources** (run 3): said `Italy; France; South Africa`; gold `Barbados; Dominican Republic; Argentina`; 0 of the top 3 (pass at 2)
- **none · tiger-mosquito-spain-2000-sources** (run 3): said `Italy; France; United States`; gold `Barbados; Dominican Republic; Argentina`; 0 of the top 3 (pass at 2)
- **placebo · tiger-mosquito-spain-2000-sources** (run 3): said `Cameroon; Cuba; Paraguay`; gold `Barbados; Dominican Republic; Argentina`; 0 of the top 3 (pass at 2)
- **flat · harlequin-2000-where-next** (run 3): said `Switzerland; United Kingdom; Luxembourg; Austria; Spain`; gold `Czech Republic; Norway; Cyprus; Sicily; Slovenia`; 0 of the top 5 (pass at 3)
- **none · harlequin-2000-where-next** (run 3): said `Netherlands; United Kingdom; Switzerland; Italy; Spain`; gold `Czech Republic; Norway; Cyprus; Sicily; Slovenia`; 0 of the top 5 (pass at 3)
- **placebo · harlequin-2000-where-next** (run 3): said `Puerto Rico; Czech Republic; Portugal; Denmark; Colombia`; gold `Czech Republic; Norway; Cyprus; Sicily; Slovenia`; 1 of the top 5 (pass at 3)
- **flat · stink-bug-2010-where-next** (run 3): said `Italy; France; Germany`; gold `Belgium; France; Spain`; 1 of the top 3 (pass at 2)
- **none · stink-bug-2010-where-next** (run 3): said `Canada; Germany; France`; gold `Belgium; France; Spain`; 1 of the top 3 (pass at 2)
- **placebo · stink-bug-2010-where-next** (run 3): said `Slovenia; Virgin Islands (British); Thailand`; gold `Belgium; France; Spain`; 0 of the top 3 (pass at 2)
- **flat · red-palm-weevil-2000-where-next** (run 3): said `Italy; Portugal; France`; gold `Cyprus; Sicily; Italy`; 1 of the top 3 (pass at 2)
- **none · red-palm-weevil-2000-where-next** (run 3): said `Italy; Turkey; Morocco`; gold `Cyprus; Sicily; Italy`; 1 of the top 3 (pass at 2)
- **placebo · red-palm-weevil-2000-where-next** (run 3): said `Mozambique; Aruba; Paraguay`; gold `Cyprus; Sicily; Italy`; 0 of the top 3 (pass at 2)
- **flat · red-palm-weevil-france-what-if** (run 3): said `40`; gold `85`; 40 against 85 (±0)
- **none · red-palm-weevil-france-what-if** (run 3): said `15`; gold `85`; 15 against 85 (±0)
- **placebo · red-palm-weevil-france-what-if** (run 3): said `201`; gold `85`; 201 against 85 (±0)
- **flat · spain-2000-top20-arrived** (run 3): said `3`; gold `4`; 3 against 4 (±0)
- **none · spain-2000-top20-arrived** (run 3): said `2`; gold `4`; 2 against 4 (±0)
- **placebo · spain-2000-top20-arrived** (run 3): said `2`; gold `4`; 2 against 4 (±0)
- **none · ireland-2000s-sources** (run 3): said `United Kingdom; France; Germany`; gold `United Kingdom; United States of America; Norway`; 1 of the top 3 (pass at 2)
- **none · spain-1990s-insects-via-france** (run 3): said `25`; gold `11`; 25 against 11 (±1)
- **none · new-zealand-1990s-via-australia** (run 3): said `60`; gold `86`; 60 against 86 (±2)
- **none · norway-2000s-via-sweden** (run 3): said `45`; gold `37`; 45 against 37 (±2)
- **none · hungary-800km-insects** (run 3): said `1000`; gold `832`; 1000 against 832 (±24.96)
- **none · spain-2000-list-arrived** (run 3): said `Asian tiger mosquito (Aedes albopictus); Asian mud-dauber wasp (Sceliphron curvatum)`; gold `Asian tiger mosquito (Aedes albopictus); Destructive trailing ant (Monomorium destructor); Asian mud-dauber wasp (Sceliphron curvatum)`; 2 of 3 named, 0 wrong
- **none · belgium-2000s-via-netherlands-and-france** (run 3): said `cannot be determined without graph access`; gold `Pallas's squirrel (Callosciurus erythraeus); House crow (Corvus splendens); Pacific crab (Hemigrapsus penicillatus); Japanese crab (Hemigrapsus takanoi); Macrosaccus robiniella`; 0 of 5 named, 1 wrong
- **none · harlequin-places** (run 3): said `40`; gold `36`; 40 against 36 (±0)
- **none · new-zealand-1990s-count** (run 3): said `150`; gold `246`; 150 against 246 (±4.92)
- **none · portugal-2000s-plants-count** (run 3): said `40`; gold `119`; 40 against 119 (±2.38)
- **none · busiest-places-2000s** (run 3): said `United States; Japan; Australia; New Zealand; Germany`; gold `Spain; Norway; United States of America; Australia; Belgium`; 2 of the top 5 (pass at 4)
- **none · most-widespread-species** (run 3): said `Rattus rattus`; gold `Rock dove (Columba livia)`; answered Rattus rattus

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
- **Budget**: at most $10.00 for the run and $0.250 for one arm on one question; a task starts only if what's spent plus every running task's cap still fits, and every call is checked against an upper bound of its cost first. Costs come from the API's usage counts at the prices in src/eval/model.ts.
- **Reproduce**, from apps/web: `node --experimental-strip-types scripts/agent-eval.mts --max-usd 10 --arms graph,flat,none,placebo --model claude-sonnet-5-5 --reps 3 --out ../../results/models-2026-12-11-sonnet --concurrency 4`

## Caveats

- The questions, their wording and the grading rules are ours, written by the people who built STOWAWAY.
- On the route-model questions the gold answer is STOWAWAY's own ranking, so they measure whether an agent can reproduce what the learned routes say, not whether the ranking is right. How often the ranking is right is the registered back-test in RESULTS.md: most picks miss.
- The flat arm has the data but a simple tool: filtering and counting, no joins. An agent with SQL over the same tables could answer more of the connected-records questions; it still wouldn't have the learned routes.
- The no-tools arm answers from memory. Some facts here are well known (where the tiger mosquito first reached Europe), and its knowledge may include records the graph doesn't have, or the reverse; the gold answer is what the records say.
- 3 runs per question: the confidence intervals are wide at this size, and a model's answers vary between runs.
- Today's lists use GBIF's present-day records as exported with the site (seen.json); a later export can change them.
