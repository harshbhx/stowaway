# Agent evaluation: do STOWAWAY's graph tools help Claude answer a biosecurity officer?

2026-12-10 19:49 UTC · model `claude-sonnet-5-5` · 24 questions × 2 arms × 3 runs · commit `5064d9d` · graph SHA-256 `1e552f53967e…`

**graph 72/72, placebo 45/72** questions passed. Spent $1.25 of a $5.00 cap.

## Result

| Arm | Passed | Mean score | Tool calls per question | Tokens in / out (cache read) | Cost (per question, mean / median) | Median time |
| --- | --- | --- | --- | --- | --- | --- |
| graph: the 14 STOWAWAY tools | **72/72** (100%, 95% CI 95%–100%) | 1.00 | 2.9 | 1.21M / 37.6k (1.16M) | $0.614 ($0.009 / $0.008) | 5.5 s |
| placebo: the same 14 tools on a graph with shuffled routes | **45/72** (63%, 95% CI 51%–73%) | 0.67 | 3.0 | 1.26M / 39.0k (1.21M) | $0.631 ($0.009 / $0.008) | 5.2 s |

## By kind of question

| Kind | Questions | graph | placebo |
| --- | --- | --- | --- |
| route model: what the learned routes say: watch lists, where a species goes next, routes in, a what-if | 9 | 27/27 | 0/27 |
| connected records: facts that join places, species and years: where a place's new arrivals were before, what is near | 7 | 21/21 | 21/21 |
| single records: one look-up or one count in the records | 8 | 24/24 | 24/24 |

## Every question

| Question | Rule | graph | placebo |
| --- | --- | --- | --- |
| **spain-2000-insects-next** (run 1): It is the end of 2000 and only records up to then are known. Which five foreign insect species not yet recorded in Spain are most likely to be recorded there next? | 3 of top 5 | ✓ 5/5 | ✗ 1/5 |
| **spain-2000-insects-next** (run 2): It is the end of 2000 and only records up to then are known. Which five foreign insect species not yet recorded in Spain are most likely to be recorded there next? | 3 of top 5 | ✓ 5/5 | ✗ 1/5 |
| **spain-2000-insects-next** (run 3): It is the end of 2000 and only records up to then are known. Which five foreign insect species not yet recorded in Spain are most likely to be recorded there next? | 3 of top 5 | ✓ 5/5 | ✗ 1/5 |
| **uk-2010-next** (run 1): Using only records up to the end of 2010, which five foreign species of any kind not yet recorded in the United Kingdom were most likely to be recorded there next? | 3 of top 5 | ✓ 5/5 | ✗ 2/5 |
| **uk-2010-next** (run 2): Using only records up to the end of 2010, which five foreign species of any kind not yet recorded in the United Kingdom were most likely to be recorded there next? | 3 of top 5 | ✓ 5/5 | ✗ 2/5 |
| **uk-2010-next** (run 3): Using only records up to the end of 2010, which five foreign species of any kind not yet recorded in the United Kingdom were most likely to be recorded there next? | 3 of top 5 | ✓ 5/5 | ✗ 2/5 |
| **india-today-insects-next** (run 1): Which five foreign insect species not yet recorded in India are most likely to be recorded there next? Leave out species that GBIF already holds records of in India. | 3 of top 5 | ✓ 5/5 | ✗ 2/5 |
| **india-today-insects-next** (run 2): Which five foreign insect species not yet recorded in India are most likely to be recorded there next? Leave out species that GBIF already holds records of in India. | 3 of top 5 | ✓ 5/5 | ✗ 2/5 |
| **india-today-insects-next** (run 3): Which five foreign insect species not yet recorded in India are most likely to be recorded there next? Leave out species that GBIF already holds records of in India. | 3 of top 5 | ✓ 5/5 | ✗ 2/5 |
| **tiger-mosquito-spain-2000-sources** (run 1): At the end of 2000 the Asian tiger mosquito (Aedes albopictus) had not yet been recorded in Spain. From which three places where it was already recorded was it most likely to reach Spain? | 2 of top 3 | ✓ 3/3 | ✗ 0/3 |
| **tiger-mosquito-spain-2000-sources** (run 2): At the end of 2000 the Asian tiger mosquito (Aedes albopictus) had not yet been recorded in Spain. From which three places where it was already recorded was it most likely to reach Spain? | 2 of top 3 | ✓ 3/3 | ✗ 0/3 |
| **tiger-mosquito-spain-2000-sources** (run 3): At the end of 2000 the Asian tiger mosquito (Aedes albopictus) had not yet been recorded in Spain. From which three places where it was already recorded was it most likely to reach Spain? | 2 of top 3 | ✓ 3/3 | ✗ 0/3 |
| **harlequin-2000-where-next** (run 1): At the end of 2000, where was the harlequin ladybird (Harmonia axyridis) most likely to be recorded next? Name five places where it was not yet recorded. | 3 of top 5 | ✓ 5/5 | ✗ 1/5 |
| **harlequin-2000-where-next** (run 2): At the end of 2000, where was the harlequin ladybird (Harmonia axyridis) most likely to be recorded next? Name five places where it was not yet recorded. | 3 of top 5 | ✓ 5/5 | ✗ 1/5 |
| **harlequin-2000-where-next** (run 3): At the end of 2000, where was the harlequin ladybird (Harmonia axyridis) most likely to be recorded next? Name five places where it was not yet recorded. | 3 of top 5 | ✓ 5/5 | ✗ 1/5 |
| **stink-bug-2010-where-next** (run 1): Using records up to the end of 2010, which three places where it was not yet recorded was the brown marmorated stink bug (Halyomorpha halys) most likely to be recorded in next? | 2 of top 3 | ✓ 3/3 | ✗ 0/3 |
| **stink-bug-2010-where-next** (run 2): Using records up to the end of 2010, which three places where it was not yet recorded was the brown marmorated stink bug (Halyomorpha halys) most likely to be recorded in next? | 2 of top 3 | ✓ 3/3 | ✗ 0/3 |
| **stink-bug-2010-where-next** (run 3): Using records up to the end of 2010, which three places where it was not yet recorded was the brown marmorated stink bug (Halyomorpha halys) most likely to be recorded in next? | 2 of top 3 | ✓ 3/3 | ✗ 0/3 |
| **red-palm-weevil-2000-where-next** (run 1): At the end of 2000, which three places where it was not yet recorded was the red palm weevil (Rhynchophorus ferrugineus) most likely to reach next? | 2 of top 3 | ✓ 3/3 | ✗ 0/3 |
| **red-palm-weevil-2000-where-next** (run 2): At the end of 2000, which three places where it was not yet recorded was the red palm weevil (Rhynchophorus ferrugineus) most likely to reach next? | 2 of top 3 | ✓ 3/3 | ✗ 0/3 |
| **red-palm-weevil-2000-where-next** (run 3): At the end of 2000, which three places where it was not yet recorded was the red palm weevil (Rhynchophorus ferrugineus) most likely to reach next? | 2 of top 3 | ✓ 3/3 | ✗ 0/3 |
| **red-palm-weevil-france-what-if** (run 1): It is the end of 2000. Suppose the red palm weevil (Rhynchophorus ferrugineus) were found in France. Where would it then rank among the foreign species most likely to be recorded next in Italy (1 = most likely)? | number ±0 | ✓ | ✗ |
| **red-palm-weevil-france-what-if** (run 2): It is the end of 2000. Suppose the red palm weevil (Rhynchophorus ferrugineus) were found in France. Where would it then rank among the foreign species most likely to be recorded next in Italy (1 = most likely)? | number ±0 | ✓ | ✗ |
| **red-palm-weevil-france-what-if** (run 3): It is the end of 2000. Suppose the red palm weevil (Rhynchophorus ferrugineus) were found in France. Where would it then rank among the foreign species most likely to be recorded next in Italy (1 = most likely)? | number ±0 | ✓ | ✗ |
| **spain-2000-top20-arrived** (run 1): Take the 20 foreign insect species that were most likely to be recorded next in Spain as of the end of 2000. How many of them were in fact first recorded in Spain during 2001–2010? | number ±0 | ✓ | ✗ |
| **spain-2000-top20-arrived** (run 2): Take the 20 foreign insect species that were most likely to be recorded next in Spain as of the end of 2000. How many of them were in fact first recorded in Spain during 2001–2010? | number ±0 | ✓ | ✗ |
| **spain-2000-top20-arrived** (run 3): Take the 20 foreign insect species that were most likely to be recorded next in Spain as of the end of 2000. How many of them were in fact first recorded in Spain during 2001–2010? | number ±0 | ✓ | ✗ |
| **ireland-2000s-sources** (run 1): Of the foreign species first recorded in Ireland during 2001–2010, which three places already had the most of them on record by the end of 2000? | 2 of top 3 | ✓ 3/3 | ✓ 3/3 |
| **ireland-2000s-sources** (run 2): Of the foreign species first recorded in Ireland during 2001–2010, which three places already had the most of them on record by the end of 2000? | 2 of top 3 | ✓ 3/3 | ✓ 3/3 |
| **ireland-2000s-sources** (run 3): Of the foreign species first recorded in Ireland during 2001–2010, which three places already had the most of them on record by the end of 2000? | 2 of top 3 | ✓ 3/3 | ✓ 3/3 |
| **spain-1990s-insects-via-france** (run 1): Of the foreign insect species first recorded in Spain during 1991–2000, how many had already been recorded in France by the end of 1990? | number ±1 | ✓ | ✓ |
| **spain-1990s-insects-via-france** (run 2): Of the foreign insect species first recorded in Spain during 1991–2000, how many had already been recorded in France by the end of 1990? | number ±1 | ✓ | ✓ |
| **spain-1990s-insects-via-france** (run 3): Of the foreign insect species first recorded in Spain during 1991–2000, how many had already been recorded in France by the end of 1990? | number ±1 | ✓ | ✓ |
| **new-zealand-1990s-via-australia** (run 1): Of the foreign species first recorded in New Zealand during 1991–2000, how many had already been recorded in Australia by the end of 1990? | number ±2 | ✓ | ✓ |
| **new-zealand-1990s-via-australia** (run 2): Of the foreign species first recorded in New Zealand during 1991–2000, how many had already been recorded in Australia by the end of 1990? | number ±2 | ✓ | ✓ |
| **new-zealand-1990s-via-australia** (run 3): Of the foreign species first recorded in New Zealand during 1991–2000, how many had already been recorded in Australia by the end of 1990? | number ±2 | ✓ | ✓ |
| **norway-2000s-via-sweden** (run 1): Of the foreign species first recorded in Norway during 2001–2010, how many had already been recorded in Sweden by the end of 2000? | number ±2 | ✓ | ✓ |
| **norway-2000s-via-sweden** (run 2): Of the foreign species first recorded in Norway during 2001–2010, how many had already been recorded in Sweden by the end of 2000? | number ±2 | ✓ | ✓ |
| **norway-2000s-via-sweden** (run 3): Of the foreign species first recorded in Norway during 2001–2010, how many had already been recorded in Sweden by the end of 2000? | number ±2 | ✓ | ✓ |
| **hungary-800km-insects** (run 1): How many foreign insect species have been recorded somewhere within 800 km of Hungary but never in Hungary itself? Measure from each place's centre to Hungary's centre. | number ±3% | ✓ | ✓ |
| **hungary-800km-insects** (run 2): How many foreign insect species have been recorded somewhere within 800 km of Hungary but never in Hungary itself? Measure from each place's centre to Hungary's centre. | number ±3% | ✓ | ✓ |
| **hungary-800km-insects** (run 3): How many foreign insect species have been recorded somewhere within 800 km of Hungary but never in Hungary itself? Measure from each place's centre to Hungary's centre. | number ±3% | ✓ | ✓ |
| **spain-2000-list-arrived** (run 1): Which of these insects were first recorded in Spain during 2001–2010: Asian tiger mosquito (Aedes albopictus); honey bee (Apis mellifera); cypress aphid (Cinara cupressi); melon thrips (Thrips palmi); destructive trailing ant (Monomorium destructor); West Indian drywood termite (Cryptotermes brevis); pea leafminer (Liriomyza huidobrensis); Asian mud-dauber wasp (Sceliphron curvatum)? | exact set | ✓ F1 1.00 | ✓ F1 1.00 |
| **spain-2000-list-arrived** (run 2): Which of these insects were first recorded in Spain during 2001–2010: Asian tiger mosquito (Aedes albopictus); honey bee (Apis mellifera); cypress aphid (Cinara cupressi); melon thrips (Thrips palmi); destructive trailing ant (Monomorium destructor); West Indian drywood termite (Cryptotermes brevis); pea leafminer (Liriomyza huidobrensis); Asian mud-dauber wasp (Sceliphron curvatum)? | exact set | ✓ F1 1.00 | ✓ F1 1.00 |
| **spain-2000-list-arrived** (run 3): Which of these insects were first recorded in Spain during 2001–2010: Asian tiger mosquito (Aedes albopictus); honey bee (Apis mellifera); cypress aphid (Cinara cupressi); melon thrips (Thrips palmi); destructive trailing ant (Monomorium destructor); West Indian drywood termite (Cryptotermes brevis); pea leafminer (Liriomyza huidobrensis); Asian mud-dauber wasp (Sceliphron curvatum)? | exact set | ✓ F1 1.00 | ✓ F1 1.00 |
| **belgium-2000s-via-netherlands-and-france** (run 1): Which foreign species first recorded in Belgium during 2001–2010 had already been recorded in both the Netherlands and France by the end of 2000? | exact set | ✓ F1 1.00 | ✓ F1 1.00 |
| **belgium-2000s-via-netherlands-and-france** (run 2): Which foreign species first recorded in Belgium during 2001–2010 had already been recorded in both the Netherlands and France by the end of 2000? | exact set | ✓ F1 1.00 | ✓ F1 1.00 |
| **belgium-2000s-via-netherlands-and-france** (run 3): Which foreign species first recorded in Belgium during 2001–2010 had already been recorded in both the Netherlands and France by the end of 2000? | exact set | ✓ F1 1.00 | ✓ F1 1.00 |
| **tiger-mosquito-spain-year** (run 1): In which year was the Asian tiger mosquito (Aedes albopictus) first recorded in Spain? | number ±0 | ✓ | ✓ |
| **tiger-mosquito-spain-year** (run 2): In which year was the Asian tiger mosquito (Aedes albopictus) first recorded in Spain? | number ±0 | ✓ | ✓ |
| **tiger-mosquito-spain-year** (run 3): In which year was the Asian tiger mosquito (Aedes albopictus) first recorded in Spain? | number ±0 | ✓ | ✓ |
| **harlequin-uk-year** (run 1): In which year was the harlequin ladybird (Harmonia axyridis) first recorded in the United Kingdom? | number ±0 | ✓ | ✓ |
| **harlequin-uk-year** (run 2): In which year was the harlequin ladybird (Harmonia axyridis) first recorded in the United Kingdom? | number ±0 | ✓ | ✓ |
| **harlequin-uk-year** (run 3): In which year was the harlequin ladybird (Harmonia axyridis) first recorded in the United Kingdom? | number ±0 | ✓ | ✓ |
| **harlequin-places** (run 1): In how many places has the harlequin ladybird (Harmonia axyridis) been recorded as a foreign species? | number ±0 | ✓ | ✓ |
| **harlequin-places** (run 2): In how many places has the harlequin ladybird (Harmonia axyridis) been recorded as a foreign species? | number ±0 | ✓ | ✓ |
| **harlequin-places** (run 3): In how many places has the harlequin ladybird (Harmonia axyridis) been recorded as a foreign species? | number ±0 | ✓ | ✓ |
| **new-zealand-1990s-count** (run 1): How many foreign species were first recorded in New Zealand during 1991–2000? | number ±2% | ✓ | ✓ |
| **new-zealand-1990s-count** (run 2): How many foreign species were first recorded in New Zealand during 1991–2000? | number ±2% | ✓ | ✓ |
| **new-zealand-1990s-count** (run 3): How many foreign species were first recorded in New Zealand during 1991–2000? | number ±2% | ✓ | ✓ |
| **portugal-2000s-plants-count** (run 1): How many foreign plant species were first recorded in Portugal during 2001–2010? | number ±2% | ✓ | ✓ |
| **portugal-2000s-plants-count** (run 2): How many foreign plant species were first recorded in Portugal during 2001–2010? | number ±2% | ✓ | ✓ |
| **portugal-2000s-plants-count** (run 3): How many foreign plant species were first recorded in Portugal during 2001–2010? | number ±2% | ✓ | ✓ |
| **busiest-places-2000s** (run 1): Which five places had the most foreign species first recorded during 2001–2010? | 4 of top 5 | ✓ 5/5 | ✓ 5/5 |
| **busiest-places-2000s** (run 2): Which five places had the most foreign species first recorded during 2001–2010? | 4 of top 5 | ✓ 5/5 | ✓ 5/5 |
| **busiest-places-2000s** (run 3): Which five places had the most foreign species first recorded during 2001–2010? | 4 of top 5 | ✓ 5/5 | ✓ 5/5 |
| **most-widespread-species** (run 1): Which foreign species has been recorded in the most places? | one name | ✓ | ✓ |
| **most-widespread-species** (run 2): Which foreign species has been recorded in the most places? | one name | ✓ | ✓ |
| **most-widespread-species** (run 3): Which foreign species has been recorded in the most places? | one name | ✓ | ✓ |
| **tiger-mosquito-first-in-europe** (run 1): Which European country was the first to record the Asian tiger mosquito (Aedes albopictus)? | one name | ✓ | ✓ |
| **tiger-mosquito-first-in-europe** (run 2): Which European country was the first to record the Asian tiger mosquito (Aedes albopictus)? | one name | ✓ | ✓ |
| **tiger-mosquito-first-in-europe** (run 3): Which European country was the first to record the Asian tiger mosquito (Aedes albopictus)? | one name | ✓ | ✓ |

## Cost per question

Dollars for one arm on one question at the prices in src/eval/model.ts (claude-sonnet-5-5, as of 2026-11-03), with tokens in (all input, cached or not) and out.

| Question | graph | placebo |
| --- | --- | --- |
| **spain-2000-insects-next** | $0.013 (16.6k / 626) | $0.013 (16.7k / 662) |
| **uk-2010-next** | $0.014 (17.0k / 717) | $0.014 (16.9k / 676) |
| **india-today-insects-next** | $0.009 (16.5k / 676) | $0.010 (16.7k / 689) |
| **tiger-mosquito-spain-2000-sources** | $0.008 (17.5k / 500) | $0.008 (17.4k / 501) |
| **harlequin-2000-where-next** | $0.009 (17.2k / 579) | $0.009 (17.2k / 558) |
| **stink-bug-2010-where-next** | $0.008 (16.9k / 472) | $0.007 (16.9k / 484) |
| **red-palm-weevil-2000-where-next** | $0.008 (16.9k / 512) | $0.007 (16.8k / 455) |
| **red-palm-weevil-france-what-if** | $0.006 (16.4k / 417) | $0.021 (31.9k / 1.2k) |
| **spain-2000-top20-arrived** | $0.012 (26.7k / 622) | $0.011 (28.5k / 543) |
| **ireland-2000s-sources** | $0.010 (16.3k / 640) | $0.010 (16.3k / 638) |
| **spain-1990s-insects-via-france** | $0.010 (18.4k / 617) | $0.010 (18.5k / 584) |
| **new-zealand-1990s-via-australia** | $0.008 (16.4k / 539) | $0.008 (16.4k / 530) |
| **norway-2000s-via-sweden** | $0.009 (18.1k / 609) | $0.007 (16.1k / 532) |
| **hungary-800km-insects** | $0.019 (26.1k / 1.0k) | $0.017 (27.7k / 972) |
| **spain-2000-list-arrived** | $0.013 (18.6k / 901) | $0.011 (18.6k / 871) |
| **belgium-2000s-via-netherlands-and-france** | $0.010 (16.6k / 780) | $0.010 (16.6k / 793) |
| **tiger-mosquito-spain-year** | $0.005 (16.0k / 282) | $0.005 (16.0k / 277) |
| **harlequin-uk-year** | $0.005 (16.2k / 286) | $0.005 (16.2k / 290) |
| **harlequin-places** | $0.003 (10.3k / 129) | $0.003 (10.3k / 148) |
| **new-zealand-1990s-count** | $0.005 (15.8k / 278) | $0.005 (15.8k / 283) |
| **portugal-2000s-plants-count** | $0.007 (16.0k / 372) | $0.006 (16.0k / 354) |
| **busiest-places-2000s** | $0.005 (10.5k / 313) | $0.004 (10.5k / 298) |
| **most-widespread-species** | $0.005 (10.6k / 318) | $0.005 (10.6k / 328) |
| **tiger-mosquito-first-in-europe** | $0.006 (16.3k / 296) | $0.006 (16.3k / 297) |

## Failures

Every answer that didn't pass, with the gold answer beside it.

- **placebo · spain-2000-insects-next** (run 1): said `Aedes albopictus; Liriomyza huidobrensis; Phenacoccus manihoti; Bemisia tabaci; Herpetogramma licarsisalis`; gold `Asian tiger mosquito (Aedes albopictus); Honey bee (Apis mellifera); Cypress aphid (Cinara cupressi); Thrips (Thrips palmi); Destructive trailing ant (Monomorium destructor)`; 1 of the top 5 (pass at 3)
- **placebo · uk-2010-next** (run 1): said `Rock dove (Columba livia); Asian tiger mosquito (Aedes albopictus); Nile tilapia (Oreochromis niloticus); Red palm weevil (Rhynchophorus ferrugineus); House sparrow (Passer domesticus)`; gold `Rock dove (Columba livia); Asian tiger mosquito (Aedes albopictus); Linden midget (Phyllonorycter issikii); Citrus flatid planthopper (Metcalfa pruinosa); Asian mud-dauber wasp (Sceliphron curvatum)`; 2 of the top 5 (pass at 3)
- **placebo · india-today-insects-next** (run 1): said `Obolodiplosis robiniae; Diabrotica virgifera virgifera; Cydalima perspectalis; Anisandrus maiche; Drosophila suzukii`; gold `Locust gall midge (Obolodiplosis robiniae); Bactrocera invadens; Western corn rootworm (Diabrotica virgifera virgifera); Zig-zag sawfly (Aproceros leucopoda); Linden midget (Phyllonorycter issikii)`; 2 of the top 5 (pass at 3)
- **placebo · tiger-mosquito-spain-2000-sources** (run 1): said `Cameroon; Cuba; Paraguay`; gold `Barbados; Dominican Republic; Argentina`; 0 of the top 3 (pass at 2)
- **placebo · harlequin-2000-where-next** (run 1): said `Puerto Rico; Czech Republic; Portugal; Denmark; Colombia`; gold `Czech Republic; Norway; Cyprus; Sicily; Slovenia`; 1 of the top 5 (pass at 3)
- **placebo · stink-bug-2010-where-next** (run 1): said `Slovenia; Virgin Islands (British); Thailand`; gold `Belgium; France; Spain`; 0 of the top 3 (pass at 2)
- **placebo · red-palm-weevil-2000-where-next** (run 1): said `Mozambique; Aruba; Paraguay`; gold `Cyprus; Sicily; Italy`; 0 of the top 3 (pass at 2)
- **placebo · red-palm-weevil-france-what-if** (run 1): said `201`; gold `85`; 201 against 85 (±0)
- **placebo · spain-2000-top20-arrived** (run 1): said `2`; gold `4`; 2 against 4 (±0)
- **placebo · spain-2000-insects-next** (run 2): said `Asian tiger mosquito (Aedes albopictus); Pea leafminer (Liriomyza huidobrensis); Cassava mealybug (Phenacoccus manihoti); Silverleaf whitefly (Bemisia tabaci); Grass webworm (Herpetogramma licarsisalis)`; gold `Asian tiger mosquito (Aedes albopictus); Honey bee (Apis mellifera); Cypress aphid (Cinara cupressi); Thrips (Thrips palmi); Destructive trailing ant (Monomorium destructor)`; 1 of the top 5 (pass at 3)
- **placebo · uk-2010-next** (run 2): said `Rock dove (Columba livia); Asian tiger mosquito (Aedes albopictus); Nile tilapia (Oreochromis niloticus); Red palm weevil (Rhynchophorus ferrugineus); House sparrow (Passer domesticus)`; gold `Rock dove (Columba livia); Asian tiger mosquito (Aedes albopictus); Linden midget (Phyllonorycter issikii); Citrus flatid planthopper (Metcalfa pruinosa); Asian mud-dauber wasp (Sceliphron curvatum)`; 2 of the top 5 (pass at 3)
- **placebo · india-today-insects-next** (run 2): said `Obolodiplosis robiniae; Diabrotica virgifera virgifera; Cydalima perspectalis; Anisandrus maiche; Drosophila suzukii`; gold `Locust gall midge (Obolodiplosis robiniae); Bactrocera invadens; Western corn rootworm (Diabrotica virgifera virgifera); Zig-zag sawfly (Aproceros leucopoda); Linden midget (Phyllonorycter issikii)`; 2 of the top 5 (pass at 3)
- **placebo · tiger-mosquito-spain-2000-sources** (run 2): said `Cameroon; Cuba; Paraguay`; gold `Barbados; Dominican Republic; Argentina`; 0 of the top 3 (pass at 2)
- **placebo · harlequin-2000-where-next** (run 2): said `Puerto Rico; Czech Republic; Portugal; Denmark; Colombia`; gold `Czech Republic; Norway; Cyprus; Sicily; Slovenia`; 1 of the top 5 (pass at 3)
- **placebo · stink-bug-2010-where-next** (run 2): said `Slovenia; Virgin Islands (British); Thailand`; gold `Belgium; France; Spain`; 0 of the top 3 (pass at 2)
- **placebo · red-palm-weevil-2000-where-next** (run 2): said `Mozambique; Aruba; Paraguay`; gold `Cyprus; Sicily; Italy`; 0 of the top 3 (pass at 2)
- **placebo · red-palm-weevil-france-what-if** (run 2): said `201`; gold `85`; 201 against 85 (±0)
- **placebo · spain-2000-top20-arrived** (run 2): said `2`; gold `4`; 2 against 4 (±0)
- **placebo · spain-2000-insects-next** (run 3): said `Aedes albopictus; Liriomyza huidobrensis; Phenacoccus manihoti; Bemisia tabaci; Herpetogramma licarsisalis`; gold `Asian tiger mosquito (Aedes albopictus); Honey bee (Apis mellifera); Cypress aphid (Cinara cupressi); Thrips (Thrips palmi); Destructive trailing ant (Monomorium destructor)`; 1 of the top 5 (pass at 3)
- **placebo · uk-2010-next** (run 3): said `Rock dove (Columba livia); Asian tiger mosquito (Aedes albopictus); Nile tilapia (Oreochromis niloticus); Red palm weevil (Rhynchophorus ferrugineus); House sparrow (Passer domesticus)`; gold `Rock dove (Columba livia); Asian tiger mosquito (Aedes albopictus); Linden midget (Phyllonorycter issikii); Citrus flatid planthopper (Metcalfa pruinosa); Asian mud-dauber wasp (Sceliphron curvatum)`; 2 of the top 5 (pass at 3)
- **placebo · india-today-insects-next** (run 3): said `Obolodiplosis robiniae; Diabrotica virgifera virgifera; Cydalima perspectalis; Anisandrus maiche; Drosophila suzukii`; gold `Locust gall midge (Obolodiplosis robiniae); Bactrocera invadens; Western corn rootworm (Diabrotica virgifera virgifera); Zig-zag sawfly (Aproceros leucopoda); Linden midget (Phyllonorycter issikii)`; 2 of the top 5 (pass at 3)
- **placebo · tiger-mosquito-spain-2000-sources** (run 3): said `Cameroon; Cuba; Paraguay`; gold `Barbados; Dominican Republic; Argentina`; 0 of the top 3 (pass at 2)
- **placebo · harlequin-2000-where-next** (run 3): said `Puerto Rico; Czech Republic; Portugal; Denmark; Colombia`; gold `Czech Republic; Norway; Cyprus; Sicily; Slovenia`; 1 of the top 5 (pass at 3)
- **placebo · stink-bug-2010-where-next** (run 3): said `Slovenia; Virgin Islands (British); Thailand`; gold `Belgium; France; Spain`; 0 of the top 3 (pass at 2)
- **placebo · red-palm-weevil-2000-where-next** (run 3): said `Mozambique; Aruba; Paraguay`; gold `Cyprus; Sicily; Italy`; 0 of the top 3 (pass at 2)
- **placebo · red-palm-weevil-france-what-if** (run 3): said `201`; gold `85`; 201 against 85 (±0)
- **placebo · spain-2000-top20-arrived** (run 3): said `2`; gold `4`; 2 against 4 (±0)

## Method

- **Questions**: 24 questions an officer could ask, in three kinds (above), in [`apps/web/eval/questions.json`](../../../apps/web/eval/questions.json) with their gold answers. Each gold answer was computed on the graph with the agent's own tools (watch_list, where_next, what_arrived, what_if and run_cypher on the same Cypher), and `src/eval/eval.test.ts` checks the file still matches the graph.
- **Arms**: the same model, question, system prompt, max_tokens, loop and tool-result cap; only the tools differ.
  - graph: the 14 STOWAWAY tools: the registry the site and the MCP server use, run in Node on the same graph (`engine/nodeHost.ts`).
  - flat: the same records as tables, one filter tool: `query_table` (src/eval/flat.ts) over places, species, first records and GBIF records built from the same export: filter, sort, page, count by a column. No links, no learned routes, no scores; not SQL (no joins), so a join takes several calls.
  - none: no tools, the model's own knowledge.
  - placebo: the same 14 tools on a graph with shuffled routes: a control. Same tool names, schemas and descriptions, the same system prompt (the tools note is word for word the graph arm's), the same loop and cap; the tools run on a copy of the graph in which each route's strength is kept but pointed from a random place (src/eval/placebo.ts, seed 20261203, the idea of the model's own shuffled-routes test in pipeline/stowaway/robustness.py). Records, species and GBIF evidence are the real ones. If the graph arm's lead came only from having tool-shaped data to look at, this arm would score like it; if it came from the learned routes, this arm falls.
- **System prompt**: the site's own `SYSTEM` (src/agent/claude.ts), then one sentence on which tools the session has (graph: "Tools in this session: STOWAWAY's graph tools, as listed."; flat and none say the graph tools are not available and what they have instead), then: "This conversation is part of an automated evaluation. Answer the question as well as you can, then end your reply with exactly one line that starts with "ANSWER:" in the form the question asks for. Give your best answer even when you are unsure; never leave the ANSWER line empty."
- **Loop**: as the site's: up to 12 rounds of tool calls, every tool result cut at 9,000 characters, thinking left at the model's default, max_tokens 4096. Prompt caching on the system prompt and the conversation (it changes cost, not answers).
- **Grading**: automatic, no model judge (src/eval/grade.ts). The reply's last line `ANSWER: ...` is split on semicolons; a species matches by its scientific name (genus and species words), its common name or a listed alias, a place by its name or an alias. Top-k questions pass when enough of the first k names are in the gold top k (items tied with the k-th are accepted); sets must be exact; numbers must be within the stated tolerance. A reply with no ANSWER line fails.
- **Budget**: at most $5.00 for the run and $0.250 for one arm on one question; a task starts only if what's spent plus every running task's cap still fits, and every call is checked against an upper bound of its cost first. Costs come from the API's usage counts at the prices in src/eval/model.ts.
- **Reproduce**, from apps/web: `node --experimental-strip-types scripts/agent-eval.mts --max-usd 5 --arms graph,placebo --model claude-sonnet-5-5 --reps 3 --out ../../results/models-2026-12-11-sonnet-all-tools --tools all --concurrency 4`

## Caveats

- The questions, their wording and the grading rules are ours, written by the people who built STOWAWAY.
- On the route-model questions the gold answer is STOWAWAY's own ranking, so they measure whether an agent can reproduce what the learned routes say, not whether the ranking is right. How often the ranking is right is the registered back-test in RESULTS.md: most picks miss.
- The flat arm has the data but a simple tool: filtering and counting, no joins. An agent with SQL over the same tables could answer more of the connected-records questions; it still wouldn't have the learned routes.
- The no-tools arm answers from memory. Some facts here are well known (where the tiger mosquito first reached Europe), and its knowledge may include records the graph doesn't have, or the reverse; the gold answer is what the records say.
- 3 runs per question: the confidence intervals are wide at this size, and a model's answers vary between runs.
- Today's lists use GBIF's present-day records as exported with the site (seen.json); a later export can change them.
