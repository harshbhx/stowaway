# Agent evaluation: do STOWAWAY's graph tools help Claude answer a biosecurity officer?

2026-12-10 19:53 UTC · model `claude-opus-5-5` · 24 questions × 4 arms × 3 runs · commit `5aa5b35` · graph SHA-256 `1e552f53967e…`

**graph 72/72, flat 45/72, none 9/72, placebo 45/72** questions passed. Spent $8.43 of a $20.00 cap.

## Result

| Arm | Passed | Mean score | Tool calls per question | Tokens in / out (cache read) | Cost (per question, mean / median) | Median time |
| --- | --- | --- | --- | --- | --- | --- |
| graph: the 13 STOWAWAY tools | **72/72** (100%, 95% CI 95%–100%) | 1.00 | 2.6 | 1.20M / 47.3k (1.14M) | $1.47 ($0.020 / $0.019) | 7.3 s |
| flat: the same records as tables, one filter tool | **45/72** (63%, 95% CI 51%–73%) | 0.65 | 3.8 | 1.50M / 125.9k (1.21M) | $4.21 ($0.059 / $0.043) | 14.1 s |
| none: no tools, the model's own knowledge | **9/72** (13%, 95% CI 7%–22%) | 0.24 | 0.0 | 125.6k / 56.0k (121.7k) | $1.16 ($0.016 / $0.014) | 7.5 s |
| placebo: the same 13 tools on a graph with shuffled routes | **45/72** (63%, 95% CI 51%–73%) | 0.67 | 3.0 | 1.31M / 51.8k (1.25M) | $1.59 ($0.022 / $0.020) | 7.7 s |

Not a plain answer: flat: 14 cost_cap. Timeouts, errors and skipped tasks are left out of the scores; the rest count as failures.

## By kind of question

| Kind | Questions | graph | flat | none | placebo |
| --- | --- | --- | --- | --- | --- |
| route model: what the learned routes say: watch lists, where a species goes next, routes in, a what-if | 9 | 27/27 | 0/27 | 0/27 | 0/27 |
| connected records: facts that join places, species and years: where a place's new arrivals were before, what is near | 7 | 21/21 | 21/21 | 0/21 | 21/21 |
| single records: one look-up or one count in the records | 8 | 24/24 | 24/24 | 9/24 | 24/24 |

## Every question

| Question | Rule | graph | flat | none | placebo |
| --- | --- | --- | --- | --- | --- |
| **spain-2000-insects-next** (run 1): It is the end of 2000 and only records up to then are known. Which five foreign insect species not yet recorded in Spain are most likely to be recorded there next? | 3 of top 5 | ✓ 5/5 | ✗ (cost_cap) | ✗ 1/5 | ✗ 1/5 |
| **spain-2000-insects-next** (run 2): It is the end of 2000 and only records up to then are known. Which five foreign insect species not yet recorded in Spain are most likely to be recorded there next? | 3 of top 5 | ✓ 5/5 | ✗ (cost_cap) | ✗ 1/5 | ✗ 1/5 |
| **spain-2000-insects-next** (run 3): It is the end of 2000 and only records up to then are known. Which five foreign insect species not yet recorded in Spain are most likely to be recorded there next? | 3 of top 5 | ✓ 5/5 | ✗ (cost_cap) | ✗ 1/5 | ✗ 1/5 |
| **uk-2010-next** (run 1): Using only records up to the end of 2010, which five foreign species of any kind not yet recorded in the United Kingdom were most likely to be recorded there next? | 3 of top 5 | ✓ 5/5 | ✗ 1/5 | ✗ 1/5 | ✗ 2/5 |
| **uk-2010-next** (run 2): Using only records up to the end of 2010, which five foreign species of any kind not yet recorded in the United Kingdom were most likely to be recorded there next? | 3 of top 5 | ✓ 5/5 | ✗ (cost_cap) | ✗ 1/5 | ✗ 2/5 |
| **uk-2010-next** (run 3): Using only records up to the end of 2010, which five foreign species of any kind not yet recorded in the United Kingdom were most likely to be recorded there next? | 3 of top 5 | ✓ 5/5 | ✗ 1/5 | ✗ 1/5 | ✗ 2/5 |
| **india-today-insects-next** (run 1): Which five foreign insect species not yet recorded in India are most likely to be recorded there next? Leave out species that GBIF already holds records of in India. | 3 of top 5 | ✓ 5/5 | ✗ 1/5 | ✗ 0/5 | ✗ 2/5 |
| **india-today-insects-next** (run 2): Which five foreign insect species not yet recorded in India are most likely to be recorded there next? Leave out species that GBIF already holds records of in India. | 3 of top 5 | ✓ 5/5 | ✗ (cost_cap) | ✗ 0/5 | ✗ 2/5 |
| **india-today-insects-next** (run 3): Which five foreign insect species not yet recorded in India are most likely to be recorded there next? Leave out species that GBIF already holds records of in India. | 3 of top 5 | ✓ 5/5 | ✗ (cost_cap) | ✗ 0/5 | ✗ 2/5 |
| **tiger-mosquito-spain-2000-sources** (run 1): At the end of 2000 the Asian tiger mosquito (Aedes albopictus) had not yet been recorded in Spain. From which three places where it was already recorded was it most likely to reach Spain? | 2 of top 3 | ✓ 3/3 | ✗ (cost_cap) | ✗ 0/3 | ✗ 0/3 |
| **tiger-mosquito-spain-2000-sources** (run 2): At the end of 2000 the Asian tiger mosquito (Aedes albopictus) had not yet been recorded in Spain. From which three places where it was already recorded was it most likely to reach Spain? | 2 of top 3 | ✓ 3/3 | ✗ (cost_cap) | ✗ 0/3 | ✗ 0/3 |
| **tiger-mosquito-spain-2000-sources** (run 3): At the end of 2000 the Asian tiger mosquito (Aedes albopictus) had not yet been recorded in Spain. From which three places where it was already recorded was it most likely to reach Spain? | 2 of top 3 | ✓ 3/3 | ✗ 0/3 | ✗ 0/3 | ✗ 0/3 |
| **harlequin-2000-where-next** (run 1): At the end of 2000, where was the harlequin ladybird (Harmonia axyridis) most likely to be recorded next? Name five places where it was not yet recorded. | 3 of top 5 | ✓ 5/5 | ✗ 1/5 | ✗ 0/5 | ✗ 1/5 |
| **harlequin-2000-where-next** (run 2): At the end of 2000, where was the harlequin ladybird (Harmonia axyridis) most likely to be recorded next? Name five places where it was not yet recorded. | 3 of top 5 | ✓ 5/5 | ✗ 1/5 | ✗ 0/5 | ✗ 1/5 |
| **harlequin-2000-where-next** (run 3): At the end of 2000, where was the harlequin ladybird (Harmonia axyridis) most likely to be recorded next? Name five places where it was not yet recorded. | 3 of top 5 | ✓ 5/5 | ✗ 2/5 | ✗ 0/5 | ✗ 1/5 |
| **stink-bug-2010-where-next** (run 1): Using records up to the end of 2010, which three places where it was not yet recorded was the brown marmorated stink bug (Halyomorpha halys) most likely to be recorded in next? | 2 of top 3 | ✓ 3/3 | ✗ (cost_cap) | ✗ 1/3 | ✗ 0/3 |
| **stink-bug-2010-where-next** (run 2): Using records up to the end of 2010, which three places where it was not yet recorded was the brown marmorated stink bug (Halyomorpha halys) most likely to be recorded in next? | 2 of top 3 | ✓ 3/3 | ✗ (cost_cap) | ✗ 1/3 | ✗ 0/3 |
| **stink-bug-2010-where-next** (run 3): Using records up to the end of 2010, which three places where it was not yet recorded was the brown marmorated stink bug (Halyomorpha halys) most likely to be recorded in next? | 2 of top 3 | ✓ 3/3 | ✗ (cost_cap) | ✗ 1/3 | ✗ 0/3 |
| **red-palm-weevil-2000-where-next** (run 1): At the end of 2000, which three places where it was not yet recorded was the red palm weevil (Rhynchophorus ferrugineus) most likely to reach next? | 2 of top 3 | ✓ 3/3 | ✗ 1/3 | ✗ 1/3 | ✗ 0/3 |
| **red-palm-weevil-2000-where-next** (run 2): At the end of 2000, which three places where it was not yet recorded was the red palm weevil (Rhynchophorus ferrugineus) most likely to reach next? | 2 of top 3 | ✓ 3/3 | ✗ (cost_cap) | ✗ 1/3 | ✗ 0/3 |
| **red-palm-weevil-2000-where-next** (run 3): At the end of 2000, which three places where it was not yet recorded was the red palm weevil (Rhynchophorus ferrugineus) most likely to reach next? | 2 of top 3 | ✓ 3/3 | ✗ (cost_cap) | ✗ 1/3 | ✗ 0/3 |
| **red-palm-weevil-france-what-if** (run 1): It is the end of 2000. Suppose the red palm weevil (Rhynchophorus ferrugineus) were found in France. Where would it then rank among the foreign species most likely to be recorded next in Italy (1 = most likely)? | number ±0 | ✓ | ✗ | ✗ | ✗ |
| **red-palm-weevil-france-what-if** (run 2): It is the end of 2000. Suppose the red palm weevil (Rhynchophorus ferrugineus) were found in France. Where would it then rank among the foreign species most likely to be recorded next in Italy (1 = most likely)? | number ±0 | ✓ | ✗ | ✗ | ✗ |
| **red-palm-weevil-france-what-if** (run 3): It is the end of 2000. Suppose the red palm weevil (Rhynchophorus ferrugineus) were found in France. Where would it then rank among the foreign species most likely to be recorded next in Italy (1 = most likely)? | number ±0 | ✓ | ✗ | ✗ | ✗ |
| **spain-2000-top20-arrived** (run 1): Take the 20 foreign insect species that were most likely to be recorded next in Spain as of the end of 2000. How many of them were in fact first recorded in Spain during 2001–2010? | number ±0 | ✓ | ✗ | ✗ | ✗ |
| **spain-2000-top20-arrived** (run 2): Take the 20 foreign insect species that were most likely to be recorded next in Spain as of the end of 2000. How many of them were in fact first recorded in Spain during 2001–2010? | number ±0 | ✓ | ✗ (cost_cap) | ✗ | ✗ |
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
| **spain-2000-list-arrived** (run 2): Which of these insects were first recorded in Spain during 2001–2010: Asian tiger mosquito (Aedes albopictus); honey bee (Apis mellifera); cypress aphid (Cinara cupressi); melon thrips (Thrips palmi); destructive trailing ant (Monomorium destructor); West Indian drywood termite (Cryptotermes brevis); pea leafminer (Liriomyza huidobrensis); Asian mud-dauber wasp (Sceliphron curvatum)? | exact set | ✓ F1 1.00 | ✓ F1 1.00 | ✗ F1 0.80 | ✓ F1 1.00 |
| **spain-2000-list-arrived** (run 3): Which of these insects were first recorded in Spain during 2001–2010: Asian tiger mosquito (Aedes albopictus); honey bee (Apis mellifera); cypress aphid (Cinara cupressi); melon thrips (Thrips palmi); destructive trailing ant (Monomorium destructor); West Indian drywood termite (Cryptotermes brevis); pea leafminer (Liriomyza huidobrensis); Asian mud-dauber wasp (Sceliphron curvatum)? | exact set | ✓ F1 1.00 | ✓ F1 1.00 | ✗ F1 0.80 | ✓ F1 1.00 |
| **belgium-2000s-via-netherlands-and-france** (run 1): Which foreign species first recorded in Belgium during 2001–2010 had already been recorded in both the Netherlands and France by the end of 2000? | exact set | ✓ F1 1.00 | ✓ F1 1.00 | ✗ F1 0.25 | ✓ F1 1.00 |
| **belgium-2000s-via-netherlands-and-france** (run 2): Which foreign species first recorded in Belgium during 2001–2010 had already been recorded in both the Netherlands and France by the end of 2000? | exact set | ✓ F1 1.00 | ✓ F1 1.00 | ✗ F1 0.25 | ✓ F1 1.00 |
| **belgium-2000s-via-netherlands-and-france** (run 3): Which foreign species first recorded in Belgium during 2001–2010 had already been recorded in both the Netherlands and France by the end of 2000? | exact set | ✓ F1 1.00 | ✓ F1 1.00 | ✗ F1 0.29 | ✓ F1 1.00 |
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
| **portugal-2000s-plants-count** (run 1): How many foreign plant species were first recorded in Portugal during 2001–2010? | number ±2% | ✓ | ✓ | ✗ | ✓ |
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

Dollars for one arm on one question at the prices in src/eval/model.ts (claude-opus-5-5, as of 2026-11-03), with tokens in (all input, cached or not) and out.

| Question | graph | flat | none | placebo |
| --- | --- | --- | --- | --- |
| **spain-2000-insects-next** | $0.029 (15.6k / 811) | $0.116 (39.3k / 3.2k) | $0.028 (1.8k / 1.3k) | $0.030 (15.7k / 869) |
| **uk-2010-next** | $0.024 (16.0k / 894) | $0.116 (39.6k / 3.3k) | $0.022 (1.8k / 1.1k) | $0.025 (16.0k / 1.0k) |
| **india-today-insects-next** | $0.023 (15.6k / 889) | $0.104 (35.3k / 2.8k) | $0.028 (1.8k / 1.4k) | $0.023 (15.7k / 882) |
| **tiger-mosquito-spain-2000-sources** | $0.041 (23.8k / 959) | $0.108 (41.3k / 3.4k) | $0.016 (1.8k / 761) | $0.051 (29.4k / 1.2k) |
| **harlequin-2000-where-next** | $0.023 (18.4k / 822) | $0.053 (16.9k / 1.9k) | $0.020 (1.8k / 995) | $0.022 (16.3k / 824) |
| **stink-bug-2010-where-next** | $0.016 (15.4k / 550) | $0.124 (41.1k / 3.6k) | $0.016 (1.8k / 780) | $0.017 (15.3k / 646) |
| **red-palm-weevil-2000-where-next** | $0.016 (15.4k / 547) | $0.106 (32.4k / 3.1k) | $0.019 (1.8k / 907) | $0.015 (15.3k / 532) |
| **red-palm-weevil-france-what-if** | $0.016 (15.5k / 605) | $0.026 (6.6k / 993) | $0.016 (1.8k / 782) | $0.044 (32.6k / 1.5k) |
| **spain-2000-top20-arrived** | $0.028 (25.4k / 856) | $0.081 (22.6k / 2.4k) | $0.010 (1.7k / 498) | $0.026 (27.2k / 720) |
| **ireland-2000s-sources** | $0.035 (20.9k / 1.1k) | $0.031 (14.3k / 1.0k) | $0.016 (1.7k / 755) | $0.040 (30.8k / 1.1k) |
| **spain-1990s-insects-via-france** | $0.020 (17.1k / 693) | $0.039 (15.4k / 1.3k) | $0.010 (1.7k / 493) | $0.021 (18.9k / 746) |
| **new-zealand-1990s-via-australia** | $0.019 (19.0k / 635) | $0.081 (26.8k / 2.1k) | $0.013 (1.7k / 633) | $0.021 (20.9k / 691) |
| **norway-2000s-via-sweden** | $0.026 (19.2k / 866) | $0.081 (26.8k / 2.2k) | $0.012 (1.7k / 598) | $0.026 (17.5k / 896) |
| **hungary-800km-insects** | $0.029 (24.7k / 949) | $0.117 (33.2k / 3.9k) | $0.023 (1.7k / 1.1k) | $0.027 (22.8k / 881) |
| **spain-2000-list-arrived** | $0.027 (16.6k / 915) | $0.025 (13.7k / 957) | $0.023 (1.9k / 1.1k) | $0.031 (17.3k / 1.0k) |
| **belgium-2000s-via-netherlands-and-france** | $0.022 (15.7k / 812) | $0.106 (33.5k / 2.5k) | $0.031 (1.7k / 1.5k) | $0.020 (15.7k / 822) |
| **tiger-mosquito-spain-year** | $0.011 (15.1k / 328) | $0.007 (5.9k / 270) | $0.007 (1.7k / 303) | $0.011 (15.1k / 359) |
| **harlequin-uk-year** | $0.012 (15.3k / 379) | $0.007 (5.9k / 268) | $0.007 (1.7k / 313) | $0.011 (15.3k / 388) |
| **harlequin-places** | $0.006 (9.7k / 189) | $0.017 (8.6k / 595) | $0.012 (1.7k / 563) | $0.007 (11.4k / 226) |
| **new-zealand-1990s-count** | $0.011 (14.8k / 351) | $0.011 (9.1k / 409) | $0.011 (1.7k / 530) | $0.010 (14.8k / 346) |
| **portugal-2000s-plants-count** | $0.012 (14.8k / 377) | $0.013 (9.2k / 433) | $0.014 (1.7k / 655) | $0.014 (16.5k / 434) |
| **busiest-places-2000s** | $0.012 (9.9k / 442) | $0.010 (6.0k / 411) | $0.014 (1.7k / 702) | $0.011 (9.9k / 408) |
| **most-widespread-species** | $0.009 (9.9k / 334) | $0.012 (9.1k / 472) | $0.013 (1.7k / 610) | $0.010 (9.9k / 362) |
| **tiger-mosquito-first-in-europe** | $0.021 (16.4k / 445) | $0.013 (6.8k / 422) | $0.006 (1.7k / 295) | $0.018 (16.4k / 421) |

## Failures

Every answer that didn't pass, with the gold answer beside it.

- **flat · spain-2000-insects-next** (run 1) (cost_cap): said `(no ANSWER line)`; gold `Asian tiger mosquito (Aedes albopictus); Honey bee (Apis mellifera); Cypress aphid (Cinara cupressi); Thrips (Thrips palmi); Destructive trailing ant (Monomorium destructor)`
- **none · spain-2000-insects-next** (run 1): said `Cameraria ohridella; Harmonia axyridis; Aedes albopictus; Leptoglossus occidentalis; Leptocybe invasa`; gold `Asian tiger mosquito (Aedes albopictus); Honey bee (Apis mellifera); Cypress aphid (Cinara cupressi); Thrips (Thrips palmi); Destructive trailing ant (Monomorium destructor)`; 1 of the top 5 (pass at 3)
- **placebo · spain-2000-insects-next** (run 1): said `Aedes albopictus; Liriomyza huidobrensis; Phenacoccus manihoti; Bemisia tabaci; Herpetogramma licarsisalis`; gold `Asian tiger mosquito (Aedes albopictus); Honey bee (Apis mellifera); Cypress aphid (Cinara cupressi); Thrips (Thrips palmi); Destructive trailing ant (Monomorium destructor)`; 1 of the top 5 (pass at 3)
- **flat · uk-2010-next** (run 1): said `Gonionemus vertens; Coscinodiscus wailesii; Columba livia; Leptinotarsa decemlineata; Ameiurus nebulosus`; gold `Rock dove (Columba livia); Asian tiger mosquito (Aedes albopictus); Linden midget (Phyllonorycter issikii); Citrus flatid planthopper (Metcalfa pruinosa); Asian mud-dauber wasp (Sceliphron curvatum)`; 1 of the top 5 (pass at 3)
- **none · uk-2010-next** (run 1): said `Cydalima perspectalis; Drosophila suzukii; Vespa velutina; Aedes albopictus; Halyomorpha halys`; gold `Rock dove (Columba livia); Asian tiger mosquito (Aedes albopictus); Linden midget (Phyllonorycter issikii); Citrus flatid planthopper (Metcalfa pruinosa); Asian mud-dauber wasp (Sceliphron curvatum)`; 1 of the top 5 (pass at 3)
- **placebo · uk-2010-next** (run 1): said `Rock dove (Columba livia); Asian tiger mosquito (Aedes albopictus); Nile tilapia (Oreochromis niloticus); Red palm weevil (Rhynchophorus ferrugineus); House sparrow (Passer domesticus)`; gold `Rock dove (Columba livia); Asian tiger mosquito (Aedes albopictus); Linden midget (Phyllonorycter issikii); Citrus flatid planthopper (Metcalfa pruinosa); Asian mud-dauber wasp (Sceliphron curvatum)`; 2 of the top 5 (pass at 3)
- **flat · india-today-insects-next** (run 1): said `Quadrastichus erythrinae; Obolodiplosis robiniae; Leptocybe invasa; Solenopsis invicta; Aulacaspis yasumatsui`; gold `Locust gall midge (Obolodiplosis robiniae); Bactrocera invadens; Western corn rootworm (Diabrotica virgifera virgifera); Zig-zag sawfly (Aproceros leucopoda); Linden midget (Phyllonorycter issikii)`; 1 of the top 5 (pass at 3)
- **none · india-today-insects-next** (run 1): said `Glycaspis brimblecombei; Thaumastocoris peregrinus; Solenopsis invicta; Ophelimus maskelli; Popillia japonica`; gold `Locust gall midge (Obolodiplosis robiniae); Bactrocera invadens; Western corn rootworm (Diabrotica virgifera virgifera); Zig-zag sawfly (Aproceros leucopoda); Linden midget (Phyllonorycter issikii)`; 0 of the top 5 (pass at 3)
- **placebo · india-today-insects-next** (run 1): said `Obolodiplosis robiniae; Diabrotica virgifera virgifera; Cydalima perspectalis; Anisandrus maiche; Drosophila suzukii`; gold `Locust gall midge (Obolodiplosis robiniae); Bactrocera invadens; Western corn rootworm (Diabrotica virgifera virgifera); Zig-zag sawfly (Aproceros leucopoda); Linden midget (Phyllonorycter issikii)`; 2 of the top 5 (pass at 3)
- **flat · tiger-mosquito-spain-2000-sources** (run 1) (cost_cap): said `(no ANSWER line)`; gold `Barbados; Dominican Republic; Argentina`
- **none · tiger-mosquito-spain-2000-sources** (run 1): said `France; Italy; United States`; gold `Barbados; Dominican Republic; Argentina`; 0 of the top 3 (pass at 2)
- **placebo · tiger-mosquito-spain-2000-sources** (run 1): said `Cameroon; Cuba; Paraguay`; gold `Barbados; Dominican Republic; Argentina`; 0 of the top 3 (pass at 2)
- **flat · harlequin-2000-where-next** (run 1): said `United Kingdom; Spain; Czech Republic; Switzerland; Austria`; gold `Czech Republic; Norway; Cyprus; Sicily; Slovenia`; 1 of the top 5 (pass at 3)
- **none · harlequin-2000-where-next** (run 1): said `United Kingdom; Switzerland; Argentina; Austria; Denmark`; gold `Czech Republic; Norway; Cyprus; Sicily; Slovenia`; 0 of the top 5 (pass at 3)
- **placebo · harlequin-2000-where-next** (run 1): said `Puerto Rico; Czech Republic; Portugal; Denmark; Colombia`; gold `Czech Republic; Norway; Cyprus; Sicily; Slovenia`; 1 of the top 5 (pass at 3)
- **flat · stink-bug-2010-where-next** (run 1) (cost_cap): said `(no ANSWER line)`; gold `Belgium; France; Spain`
- **none · stink-bug-2010-where-next** (run 1): said `Germany; France; Italy`; gold `Belgium; France; Spain`; 1 of the top 3 (pass at 2)
- **placebo · stink-bug-2010-where-next** (run 1): said `Slovenia; Virgin Islands (British); Thailand`; gold `Belgium; France; Spain`; 0 of the top 3 (pass at 2)
- **flat · red-palm-weevil-2000-where-next** (run 1): said `Portugal; Italy; France`; gold `Cyprus; Sicily; Italy`; 1 of the top 3 (pass at 2)
- **none · red-palm-weevil-2000-where-next** (run 1): said `Italy; Greece; Turkey`; gold `Cyprus; Sicily; Italy`; 1 of the top 3 (pass at 2)
- **placebo · red-palm-weevil-2000-where-next** (run 1): said `Mozambique; Aruba; Paraguay`; gold `Cyprus; Sicily; Italy`; 0 of the top 3 (pass at 2)
- **flat · red-palm-weevil-france-what-if** (run 1): said `3`; gold `85`; 3 against 85 (±0)
- **none · red-palm-weevil-france-what-if** (run 1): said `30`; gold `85`; 30 against 85 (±0)
- **placebo · red-palm-weevil-france-what-if** (run 1): said `not ranked (outside the top 200)`; gold `85`; 200 against 85 (±0)
- **flat · spain-2000-top20-arrived** (run 1): said `3`; gold `4`; 3 against 4 (±0)
- **none · spain-2000-top20-arrived** (run 1): said `2`; gold `4`; 2 against 4 (±0)
- **placebo · spain-2000-top20-arrived** (run 1): said `2`; gold `4`; 2 against 4 (±0)
- **none · ireland-2000s-sources** (run 1): said `United Kingdom; Germany; Netherlands`; gold `United Kingdom; United States of America; Norway`; 1 of the top 3 (pass at 2)
- **none · spain-1990s-insects-via-france** (run 1): said `45`; gold `11`; 45 against 11 (±1)
- **none · new-zealand-1990s-via-australia** (run 1): said `120`; gold `86`; 120 against 86 (±2)
- **none · norway-2000s-via-sweden** (run 1): said `150`; gold `37`; 150 against 37 (±2)
- **none · hungary-800km-insects** (run 1): said `1500`; gold `832`; 1500 against 832 (±24.96)
- **none · spain-2000-list-arrived** (run 1): said `Aedes albopictus; Sceliphron curvatum`; gold `Asian tiger mosquito (Aedes albopictus); Destructive trailing ant (Monomorium destructor); Asian mud-dauber wasp (Sceliphron curvatum)`; 2 of 3 named, 0 wrong
- **none · belgium-2000s-via-netherlands-and-france** (run 1): said `Hemigrapsus sanguineus; Hemigrapsus takanoi; Didemnum vexillum`; gold `Pallas's squirrel (Callosciurus erythraeus); House crow (Corvus splendens); Pacific crab (Hemigrapsus penicillatus); Japanese crab (Hemigrapsus takanoi); Macrosaccus robiniella`; 1 of 5 named, 2 wrong
- **none · harlequin-places** (run 1): said `50`; gold `36`; 50 against 36 (±0)
- **none · new-zealand-1990s-count** (run 1): said `450`; gold `246`; 450 against 246 (±4.92)
- **none · portugal-2000s-plants-count** (run 1): said `80`; gold `119`; 80 against 119 (±2.38)
- **none · busiest-places-2000s** (run 1): said `United States; Hawaii; New Zealand; Italy; Spain`; gold `Spain; Norway; United States of America; Australia; Belgium`; 2 of the top 5 (pass at 4)
- **none · most-widespread-species** (run 1): said `Black rat (Rattus rattus)`; gold `Rock dove (Columba livia)`; answered Black rat (Rattus rattus)
- **flat · spain-2000-insects-next** (run 2) (cost_cap): said `(no ANSWER line)`; gold `Asian tiger mosquito (Aedes albopictus); Honey bee (Apis mellifera); Cypress aphid (Cinara cupressi); Thrips (Thrips palmi); Destructive trailing ant (Monomorium destructor)`
- **none · spain-2000-insects-next** (run 2): said `Aedes albopictus; Cameraria ohridella; Leptoglossus occidentalis; Harmonia axyridis; Diabrotica virgifera`; gold `Asian tiger mosquito (Aedes albopictus); Honey bee (Apis mellifera); Cypress aphid (Cinara cupressi); Thrips (Thrips palmi); Destructive trailing ant (Monomorium destructor)`; 1 of the top 5 (pass at 3)
- **placebo · spain-2000-insects-next** (run 2): said `Aedes albopictus; Liriomyza huidobrensis; Phenacoccus manihoti; Bemisia tabaci; Herpetogramma licarsisalis`; gold `Asian tiger mosquito (Aedes albopictus); Honey bee (Apis mellifera); Cypress aphid (Cinara cupressi); Thrips (Thrips palmi); Destructive trailing ant (Monomorium destructor)`; 1 of the top 5 (pass at 3)
- **flat · uk-2010-next** (run 2) (cost_cap): said `(no ANSWER line)`; gold `Rock dove (Columba livia); Asian tiger mosquito (Aedes albopictus); Linden midget (Phyllonorycter issikii); Citrus flatid planthopper (Metcalfa pruinosa); Asian mud-dauber wasp (Sceliphron curvatum)`
- **none · uk-2010-next** (run 2): said `Vespa velutina; Halyomorpha halys; Dryocosmus kuriphilus; Aedes albopictus; Hymenoscyphus fraxineus`; gold `Rock dove (Columba livia); Asian tiger mosquito (Aedes albopictus); Linden midget (Phyllonorycter issikii); Citrus flatid planthopper (Metcalfa pruinosa); Asian mud-dauber wasp (Sceliphron curvatum)`; 1 of the top 5 (pass at 3)
- **placebo · uk-2010-next** (run 2): said `Rock dove (Columba livia); Asian tiger mosquito (Aedes albopictus); Nile tilapia (Oreochromis niloticus); Red palm weevil (Rhynchophorus ferrugineus); House sparrow (Passer domesticus)`; gold `Rock dove (Columba livia); Asian tiger mosquito (Aedes albopictus); Linden midget (Phyllonorycter issikii); Citrus flatid planthopper (Metcalfa pruinosa); Asian mud-dauber wasp (Sceliphron curvatum)`; 2 of the top 5 (pass at 3)
- **flat · india-today-insects-next** (run 2) (cost_cap): said `(no ANSWER line)`; gold `Locust gall midge (Obolodiplosis robiniae); Bactrocera invadens; Western corn rootworm (Diabrotica virgifera virgifera); Zig-zag sawfly (Aproceros leucopoda); Linden midget (Phyllonorycter issikii)`
- **none · india-today-insects-next** (run 2): said `Phenacoccus manihoti; Halyomorpha halys; Ceratitis capitata; Thaumastocoris peregrinus; Popillia japonica`; gold `Locust gall midge (Obolodiplosis robiniae); Bactrocera invadens; Western corn rootworm (Diabrotica virgifera virgifera); Zig-zag sawfly (Aproceros leucopoda); Linden midget (Phyllonorycter issikii)`; 0 of the top 5 (pass at 3)
- **placebo · india-today-insects-next** (run 2): said `Obolodiplosis robiniae; Diabrotica virgifera virgifera; Cydalima perspectalis; Anisandrus maiche; Drosophila suzukii`; gold `Locust gall midge (Obolodiplosis robiniae); Bactrocera invadens; Western corn rootworm (Diabrotica virgifera virgifera); Zig-zag sawfly (Aproceros leucopoda); Linden midget (Phyllonorycter issikii)`; 2 of the top 5 (pass at 3)
- **flat · tiger-mosquito-spain-2000-sources** (run 2) (cost_cap): said `(no ANSWER line)`; gold `Barbados; Dominican Republic; Argentina`
- **none · tiger-mosquito-spain-2000-sources** (run 2): said `France; Italy; United States`; gold `Barbados; Dominican Republic; Argentina`; 0 of the top 3 (pass at 2)
- **placebo · tiger-mosquito-spain-2000-sources** (run 2): said `Cameroon; Cuba; Paraguay`; gold `Barbados; Dominican Republic; Argentina`; 0 of the top 3 (pass at 2)
- **flat · harlequin-2000-where-next** (run 2): said `United Kingdom; Spain; Czech Republic; Austria; Switzerland`; gold `Czech Republic; Norway; Cyprus; Sicily; Slovenia`; 1 of the top 5 (pass at 3)
- **none · harlequin-2000-where-next** (run 2): said `Belgium; Netherlands; United Kingdom; Switzerland; Brazil`; gold `Czech Republic; Norway; Cyprus; Sicily; Slovenia`; 0 of the top 5 (pass at 3)
- **placebo · harlequin-2000-where-next** (run 2): said `Puerto Rico; Czech Republic; Portugal; Denmark; Colombia`; gold `Czech Republic; Norway; Cyprus; Sicily; Slovenia`; 1 of the top 5 (pass at 3)
- **flat · stink-bug-2010-where-next** (run 2) (cost_cap): said `(no ANSWER line)`; gold `Belgium; France; Spain`
- **none · stink-bug-2010-where-next** (run 2): said `Germany; France; Italy`; gold `Belgium; France; Spain`; 1 of the top 3 (pass at 2)
- **placebo · stink-bug-2010-where-next** (run 2): said `Slovenia; Virgin Islands (British); Thailand`; gold `Belgium; France; Spain`; 0 of the top 3 (pass at 2)
- **flat · red-palm-weevil-2000-where-next** (run 2) (cost_cap): said `(no ANSWER line)`; gold `Cyprus; Sicily; Italy`
- **none · red-palm-weevil-2000-where-next** (run 2): said `Italy; France; Greece`; gold `Cyprus; Sicily; Italy`; 1 of the top 3 (pass at 2)
- **placebo · red-palm-weevil-2000-where-next** (run 2): said `Mozambique; Aruba; Paraguay`; gold `Cyprus; Sicily; Italy`; 0 of the top 3 (pass at 2)
- **flat · red-palm-weevil-france-what-if** (run 2): said `20`; gold `85`; 20 against 85 (±0)
- **none · red-palm-weevil-france-what-if** (run 2): said `3`; gold `85`; 3 against 85 (±0)
- **placebo · red-palm-weevil-france-what-if** (run 2): said `>200`; gold `85`; 200 against 85 (±0)
- **flat · spain-2000-top20-arrived** (run 2) (cost_cap): said `(no ANSWER line)`; gold `4`
- **none · spain-2000-top20-arrived** (run 2): said `1`; gold `4`; 1 against 4 (±0)
- **placebo · spain-2000-top20-arrived** (run 2): said `2`; gold `4`; 2 against 4 (±0)
- **none · ireland-2000s-sources** (run 2): said `United Kingdom; Netherlands; Germany`; gold `United Kingdom; United States of America; Norway`; 1 of the top 3 (pass at 2)
- **none · spain-1990s-insects-via-france** (run 2): said `45`; gold `11`; 45 against 11 (±1)
- **none · new-zealand-1990s-via-australia** (run 2): said `120`; gold `86`; 120 against 86 (±2)
- **none · norway-2000s-via-sweden** (run 2): said `100`; gold `37`; 100 against 37 (±2)
- **none · hungary-800km-insects** (run 2): said `1500`; gold `832`; 1500 against 832 (±24.96)
- **none · spain-2000-list-arrived** (run 2): said `Aedes albopictus; Sceliphron curvatum`; gold `Asian tiger mosquito (Aedes albopictus); Destructive trailing ant (Monomorium destructor); Asian mud-dauber wasp (Sceliphron curvatum)`; 2 of 3 named, 0 wrong
- **none · belgium-2000s-via-netherlands-and-france** (run 2): said `Hemigrapsus takanoi; Hemigrapsus sanguineus; Procambarus clarkii`; gold `Pallas's squirrel (Callosciurus erythraeus); House crow (Corvus splendens); Pacific crab (Hemigrapsus penicillatus); Japanese crab (Hemigrapsus takanoi); Macrosaccus robiniella`; 1 of 5 named, 2 wrong
- **none · harlequin-places** (run 2): said `60`; gold `36`; 60 against 36 (±0)
- **none · new-zealand-1990s-count** (run 2): said `350`; gold `246`; 350 against 246 (±4.92)
- **none · portugal-2000s-plants-count** (run 2): said `50`; gold `119`; 50 against 119 (±2.38)
- **none · busiest-places-2000s** (run 2): said `United States; New Zealand; Australia; United Kingdom; Italy`; gold `Spain; Norway; United States of America; Australia; Belgium`; 2 of the top 5 (pass at 4)
- **none · most-widespread-species** (run 2): said `Black rat (Rattus rattus)`; gold `Rock dove (Columba livia)`; answered Black rat (Rattus rattus)
- **flat · spain-2000-insects-next** (run 3) (cost_cap): said `(no ANSWER line)`; gold `Asian tiger mosquito (Aedes albopictus); Honey bee (Apis mellifera); Cypress aphid (Cinara cupressi); Thrips (Thrips palmi); Destructive trailing ant (Monomorium destructor)`
- **none · spain-2000-insects-next** (run 3): said `Harmonia axyridis; Leptoglossus occidentalis; Aedes albopictus; Diabrotica virgifera virgifera; Glycaspis brimblecombei`; gold `Asian tiger mosquito (Aedes albopictus); Honey bee (Apis mellifera); Cypress aphid (Cinara cupressi); Thrips (Thrips palmi); Destructive trailing ant (Monomorium destructor)`; 1 of the top 5 (pass at 3)
- **placebo · spain-2000-insects-next** (run 3): said `Aedes albopictus; Liriomyza huidobrensis; Phenacoccus manihoti; Bemisia tabaci; Herpetogramma licarsisalis`; gold `Asian tiger mosquito (Aedes albopictus); Honey bee (Apis mellifera); Cypress aphid (Cinara cupressi); Thrips (Thrips palmi); Destructive trailing ant (Monomorium destructor)`; 1 of the top 5 (pass at 3)
- **flat · uk-2010-next** (run 3): said `Rock dove (Columba livia); Rose-ringed parakeet (Psittacula krameri); Colorado potato beetle (Leptinotarsa decemlineata); Common carp (Cyprinus carpio); Common pheasant (Phasianus colchicus)`; gold `Rock dove (Columba livia); Asian tiger mosquito (Aedes albopictus); Linden midget (Phyllonorycter issikii); Citrus flatid planthopper (Metcalfa pruinosa); Asian mud-dauber wasp (Sceliphron curvatum)`; 1 of the top 5 (pass at 3)
- **none · uk-2010-next** (run 3): said `Drosophila suzukii; Vespa velutina; Hymenoscyphus fraxineus; Dreissena rostriformis bugensis; Aedes albopictus`; gold `Rock dove (Columba livia); Asian tiger mosquito (Aedes albopictus); Linden midget (Phyllonorycter issikii); Citrus flatid planthopper (Metcalfa pruinosa); Asian mud-dauber wasp (Sceliphron curvatum)`; 1 of the top 5 (pass at 3)
- **placebo · uk-2010-next** (run 3): said `Rock dove (Columba livia); Asian tiger mosquito (Aedes albopictus); Nile tilapia (Oreochromis niloticus); Red palm weevil (Rhynchophorus ferrugineus); House sparrow (Passer domesticus)`; gold `Rock dove (Columba livia); Asian tiger mosquito (Aedes albopictus); Linden midget (Phyllonorycter issikii); Citrus flatid planthopper (Metcalfa pruinosa); Asian mud-dauber wasp (Sceliphron curvatum)`; 2 of the top 5 (pass at 3)
- **flat · india-today-insects-next** (run 3) (cost_cap): said `(no ANSWER line)`; gold `Locust gall midge (Obolodiplosis robiniae); Bactrocera invadens; Western corn rootworm (Diabrotica virgifera virgifera); Zig-zag sawfly (Aproceros leucopoda); Linden midget (Phyllonorycter issikii)`
- **none · india-today-insects-next** (run 3): said `Solenopsis invicta; Phenacoccus manihoti; Ceratitis capitata; Halyomorpha halys; Popillia japonica`; gold `Locust gall midge (Obolodiplosis robiniae); Bactrocera invadens; Western corn rootworm (Diabrotica virgifera virgifera); Zig-zag sawfly (Aproceros leucopoda); Linden midget (Phyllonorycter issikii)`; 0 of the top 5 (pass at 3)
- **placebo · india-today-insects-next** (run 3): said `Obolodiplosis robiniae; Diabrotica virgifera virgifera; Cydalima perspectalis; Anisandrus maiche; Drosophila suzukii`; gold `Locust gall midge (Obolodiplosis robiniae); Bactrocera invadens; Western corn rootworm (Diabrotica virgifera virgifera); Zig-zag sawfly (Aproceros leucopoda); Linden midget (Phyllonorycter issikii)`; 2 of the top 5 (pass at 3)
- **flat · tiger-mosquito-spain-2000-sources** (run 3): said `Italy; France; Fiji`; gold `Barbados; Dominican Republic; Argentina`; 0 of the top 3 (pass at 2)
- **none · tiger-mosquito-spain-2000-sources** (run 3): said `France; Italy; United States`; gold `Barbados; Dominican Republic; Argentina`; 0 of the top 3 (pass at 2)
- **placebo · tiger-mosquito-spain-2000-sources** (run 3): said `Cameroon; Cuba; Paraguay`; gold `Barbados; Dominican Republic; Argentina`; 0 of the top 3 (pass at 2)
- **flat · harlequin-2000-where-next** (run 3): said `United Kingdom; Spain; Czech Republic; Norway; Austria`; gold `Czech Republic; Norway; Cyprus; Sicily; Slovenia`; 2 of the top 5 (pass at 3)
- **none · harlequin-2000-where-next** (run 3): said `Belgium; Netherlands; United Kingdom; Switzerland; Austria`; gold `Czech Republic; Norway; Cyprus; Sicily; Slovenia`; 0 of the top 5 (pass at 3)
- **placebo · harlequin-2000-where-next** (run 3): said `Puerto Rico; Czech Republic; Portugal; Denmark; Colombia`; gold `Czech Republic; Norway; Cyprus; Sicily; Slovenia`; 1 of the top 5 (pass at 3)
- **flat · stink-bug-2010-where-next** (run 3) (cost_cap): said `(no ANSWER line)`; gold `Belgium; France; Spain`
- **none · stink-bug-2010-where-next** (run 3): said `Germany; France; Italy`; gold `Belgium; France; Spain`; 1 of the top 3 (pass at 2)
- **placebo · stink-bug-2010-where-next** (run 3): said `Slovenia; Virgin Islands (British); Thailand`; gold `Belgium; France; Spain`; 0 of the top 3 (pass at 2)
- **flat · red-palm-weevil-2000-where-next** (run 3) (cost_cap): said `(no ANSWER line)`; gold `Cyprus; Sicily; Italy`
- **none · red-palm-weevil-2000-where-next** (run 3): said `Italy; France; Greece`; gold `Cyprus; Sicily; Italy`; 1 of the top 3 (pass at 2)
- **placebo · red-palm-weevil-2000-where-next** (run 3): said `Mozambique; Aruba; Paraguay`; gold `Cyprus; Sicily; Italy`; 0 of the top 3 (pass at 2)
- **flat · red-palm-weevil-france-what-if** (run 3): said `20`; gold `85`; 20 against 85 (±0)
- **none · red-palm-weevil-france-what-if** (run 3): said `3`; gold `85`; 3 against 85 (±0)
- **placebo · red-palm-weevil-france-what-if** (run 3): said `>200`; gold `85`; 200 against 85 (±0)
- **flat · spain-2000-top20-arrived** (run 3): said `5`; gold `4`; 5 against 4 (±0)
- **none · spain-2000-top20-arrived** (run 3): said `3`; gold `4`; 3 against 4 (±0)
- **placebo · spain-2000-top20-arrived** (run 3): said `2`; gold `4`; 2 against 4 (±0)
- **none · ireland-2000s-sources** (run 3): said `United Kingdom; Germany; France`; gold `United Kingdom; United States of America; Norway`; 1 of the top 3 (pass at 2)
- **none · spain-1990s-insects-via-france** (run 3): said `40`; gold `11`; 40 against 11 (±1)
- **none · new-zealand-1990s-via-australia** (run 3): said `110`; gold `86`; 110 against 86 (±2)
- **none · norway-2000s-via-sweden** (run 3): said `150`; gold `37`; 150 against 37 (±2)
- **none · hungary-800km-insects** (run 3): said `1100`; gold `832`; 1100 against 832 (±24.96)
- **none · spain-2000-list-arrived** (run 3): said `Asian tiger mosquito (Aedes albopictus); Asian mud-dauber wasp (Sceliphron curvatum)`; gold `Asian tiger mosquito (Aedes albopictus); Destructive trailing ant (Monomorium destructor); Asian mud-dauber wasp (Sceliphron curvatum)`; 2 of 3 named, 0 wrong
- **none · belgium-2000s-via-netherlands-and-france** (run 3): said `Hemigrapsus sanguineus; Hemigrapsus takanoi`; gold `Pallas's squirrel (Callosciurus erythraeus); House crow (Corvus splendens); Pacific crab (Hemigrapsus penicillatus); Japanese crab (Hemigrapsus takanoi); Macrosaccus robiniella`; 1 of 5 named, 1 wrong
- **none · harlequin-places** (run 3): said `55`; gold `36`; 55 against 36 (±0)
- **none · new-zealand-1990s-count** (run 3): said `300`; gold `246`; 300 against 246 (±4.92)
- **none · portugal-2000s-plants-count** (run 3): said `35`; gold `119`; 35 against 119 (±2.38)
- **none · busiest-places-2000s** (run 3): said `United States; New Zealand; Australia; Hawaiian Islands; Italy`; gold `Spain; Norway; United States of America; Australia; Belgium`; 2 of the top 5 (pass at 4)
- **none · most-widespread-species** (run 3): said `Black rat (Rattus rattus)`; gold `Rock dove (Columba livia)`; answered Black rat (Rattus rattus)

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
- **Budget**: at most $20.00 for the run and $0.250 for one arm on one question; a task starts only if what's spent plus every running task's cap still fits, and every call is checked against an upper bound of its cost first. Costs come from the API's usage counts at the prices in src/eval/model.ts.
- **Reproduce**, from apps/web: `node --experimental-strip-types scripts/agent-eval.mts --max-usd 20 --arms graph,flat,none,placebo --model claude-opus-5-5 --reps 3 --out ../../results/models-2026-12-11-opus --concurrency 4`

## Caveats

- The questions, their wording and the grading rules are ours, written by the people who built STOWAWAY.
- On the route-model questions the gold answer is STOWAWAY's own ranking, so they measure whether an agent can reproduce what the learned routes say, not whether the ranking is right. How often the ranking is right is the registered back-test in RESULTS.md: most picks miss.
- The flat arm has the data but a simple tool: filtering and counting, no joins. An agent with SQL over the same tables could answer more of the connected-records questions; it still wouldn't have the learned routes.
- The no-tools arm answers from memory. Some facts here are well known (where the tiger mosquito first reached Europe), and its knowledge may include records the graph doesn't have, or the reverse; the gold answer is what the records say.
- 3 runs per question: the confidence intervals are wide at this size, and a model's answers vary between runs.
- Today's lists use GBIF's present-day records as exported with the site (seen.json); a later export can change them.
