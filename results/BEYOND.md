# Beyond the obvious, and which groups the lists favour

**Exploratory and post-hoc.** This was defined after the registered test ran. It is not part of the pre-registration and changes nothing in it: the registered test, its settings, [`docs/PREREG.md`](../docs/PREREG.md) and every hashed file in `results/` are untouched.

It answers two points a reviewer raised after reading Germany's top five: that the species all have recent records in Germany (usually casual ones), that this is not surprising because they are already established in the surrounding countries, and that the algorithm seems to prefer plant pests.

## A. Beyond the obvious

**Method.** The registered back-test, unchanged: the graph as known at the end of 1990 and of 2000, the 30 places with the most records up to that year, graded on first records in the next ten years. For each place the graph's top k is split into picks the neighbour rule's top k also holds (**obvious**) and picks it does not (**graph only**). The neighbour rule's own picks that the graph's top k lacks are **neighbour only**. The neighbour rule is the registered one: the number of places in the same world region that already have the species. A cell is *hits per 100 picks (hits/picks)*; the counts are the number of picks and of those that were first recorded there in the next ten years. Intervals are 95% bootstrap intervals over places (10,000 resamples, seed 20261209; pooled rows resample place-years). The split adds back up to the registered result, and the run stops if it does not.

### Top 100

| Part | 1990 | 2000 | Pooled | Pooled 95% interval |
| --- | ---: | ---: | ---: | ---: |
| Obvious (both rules pick it) | 8.6 (58/673) | 4.8 (30/620) | 6.8 (88/1293) | 5.0 to 8.6 |
| Graph only | 8.0 (187/2327) | 5.7 (136/2380) | 6.9 (323/4707) | 5.3 to 8.4 |
| Neighbour only | 2.6 (60/2327) | 2.3 (55/2380) | 2.4 (115/4707) | 1.8 to 3.1 |
| All graph picks | 8.2 (245/3000) | 5.5 (166/3000) | 6.8 (411/6000) | 5.5 to 8.3 |
| All neighbour picks | 3.9 (118/3000) | 2.8 (85/3000) | 3.4 (203/6000) | 2.6 to 4.2 |

Graph only minus neighbour only, pooled: interval +2.9 to +6.0 hits per 100.

- 1990: graph only 95% interval 5.9 to 10.4; obvious 6.2 to 11.1; neighbour only 1.7 to 3.6.
- 2000: graph only 95% interval 3.8 to 7.8; obvious 2.7 to 7.0; neighbour only 1.5 to 3.2.

### Top 20

| Part | 1990 | 2000 | Pooled | Pooled 95% interval |
| --- | ---: | ---: | ---: | ---: |
| Obvious (both rules pick it) | 15.2 (14/92) | 5.3 (5/94) | 10.2 (19/186) | 6.1 to 15.0 |
| Graph only | 13.2 (67/508) | 6.1 (31/506) | 9.7 (98/1014) | 7.3 to 12.2 |
| Neighbour only | 3.3 (17/508) | 3.2 (16/506) | 3.3 (33/1014) | 2.2 to 4.4 |
| All graph picks | 13.5 (81/600) | 6.0 (36/600) | 9.8 (117/1200) | 7.6 to 12.1 |
| All neighbour picks | 5.2 (31/600) | 3.5 (21/600) | 4.3 (52/1200) | 3.1 to 5.8 |

Graph only minus neighbour only, pooled: interval +3.6 to +9.3 hits per 100.

- 1990: graph only 95% interval 9.5 to 17.2; obvious 8.6 to 22.2; neighbour only 1.8 to 5.1.
- 2000: graph only 95% interval 4.0 to 8.6; obvious 1.3 to 10.8; neighbour only 1.7 to 4.8.

### Some graph-only hits (top 20, 98 in all)

Best-ranked first. Each was in the graph's top 20 for the place, not in the neighbour rule's top 20, and was first recorded there within ten years of the list year.

| Species | Group | Place | List year | First recorded | Graph rank |
| --- | --- | --- | ---: | ---: | ---: |
| *Dorypteryx domestica* | Insects | France | 1990 | 1998 | 1 |
| *Dorypteryx domestica* | Insects | Hungary | 1990 | 1993 | 1 |
| *Corythucha ciliata* | Insects | Portugal | 1990 | 1994 | 1 |
| *Oreochromis urolepis* | Fishes | China | 1990 | 2000 | 2 |
| *Liposcelis brunnea* | Insects | France | 1990 | 1998 | 2 |
| *Nematus tibialis* | Insects | Italy | 1990 | 1995 | 2 |
| *Molothrus bonariensis* | Birds | Mexico | 1990 | 1996 | 2 |
| *Melanoides tuberculata* | Molluscs | Ukraine | 1990 | 2000 | 2 |
| *Diabrotica virgifera virgifera* | Insects | Czech Republic | 2000 | 2002 | 2 |
| *Phyllonorycter issikii* | Insects | Estonia | 2000 | 2003 | 2 |
| *Melopsittacus undulatus* | Birds | Mexico | 2000 | 2007 | 2 |
| *Ectopsocus meridionalis* | Insects | Austria | 1990 | 1995 | 3 |

## B. Which groups do the lists favour?

FirstRecords gives each species a taxonomic group, not 'plant pest', so the data cannot tell a plant pest from any other insect, fungus or plant. Groups here are FirstRecords' own (fungi and oomycetes pooled: FirstRecords files the oomycetes under SAR, and species with no group but kingdom Fungi count as fungi). 'Arrivals' are all species first recorded in a scored place in the next ten years that could have been picked (the registered candidate set).

### Back-test: make-up of the picks and of what arrived (pooled over 1990 and 2000, 30 places each)

| Group | Graph picks | Neighbour picks | Arrivals | Candidates | Graph hits per 100 picks | Neighbour hits per 100 picks | Arrivals found by graph top 100 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Insects | 1,453 (24%) | 496 (8%) | 867 (19%) | 213,736 (18%) | 8.8 (128/1453) | 5.4 (27/496) | 15% (128/867) |
| Fungi and oomycetes | 141 (2%) | 31 (1%) | 111 (2%) | 38,107 (3%) | 5.7 (8/141) | 3.2 (1/31) | 7% (8/111) |
| Vascular plants | 1,339 (22%) | 4,146 (69%) | 2,424 (53%) | 699,339 (58%) | 6.5 (87/1339) | 2.6 (109/4146) | 4% (87/2424) |
| Mammals | 96 (2%) | 166 (3%) | 30 (1%) | 7,104 (1%) | 6.2 (6/96) | 6.6 (11/166) | 20% (6/30) |
| Birds | 1,099 (18%) | 350 (6%) | 363 (8%) | 43,740 (4%) | 8.4 (92/1099) | 4.6 (16/350) | 25% (92/363) |
| Fishes | 991 (17%) | 431 (7%) | 147 (3%) | 36,010 (3%) | 3.2 (32/991) | 2.6 (11/431) | 22% (32/147) |
| Molluscs | 249 (4%) | 99 (2%) | 112 (2%) | 27,433 (2%) | 6.0 (15/249) | 9.1 (9/99) | 13% (15/112) |
| Crustaceans | 240 (4%) | 125 (2%) | 158 (3%) | 27,982 (2%) | 8.3 (20/240) | 7.2 (9/125) | 13% (20/158) |
| Other aquatic animals and worms | 143 (2%) | 76 (1%) | 171 (4%) | 38,199 (3%) | 8.4 (12/143) | 5.3 (4/76) | 7% (12/171) |
| Algae | 75 (1%) | 12 (0%) | 66 (1%) | 10,329 (1%) | 2.7 (2/75) | 0.0 (0/12) | 3% (2/66) |
| Other | 174 (3%) | 68 (1%) | 82 (2%) | 56,798 (5%) | 5.2 (9/174) | 8.8 (6/68) | 11% (9/82) |
| All | 6,000 | 6,000 | 4,531 | 1,198,777 | 6.8 (411/6000) | 3.4 (203/6000) | 9% |

The same, for the scored places in Europe only (the region of Germany):

| Group | Graph picks | Neighbour picks | Arrivals | Candidates | Graph hits per 100 picks | Neighbour hits per 100 picks | Arrivals found by graph top 100 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Insects | 1,182 (35%) | 370 (11%) | 646 (22%) | 124,804 (18%) | 10.2 (120/1182) | 5.1 (19/370) | 19% (120/646) |
| Fungi and oomycetes | 91 (3%) | 6 (0%) | 83 (3%) | 21,571 (3%) | 5.5 (5/91) | 0.0 (0/6) | 6% (5/83) |
| Vascular plants | 518 (15%) | 2,377 (70%) | 1,396 (48%) | 418,732 (59%) | 9.7 (50/518) | 2.2 (52/2377) | 4% (50/1396) |
| Mammals | 59 (2%) | 97 (3%) | 27 (1%) | 4,195 (1%) | 10.2 (6/59) | 11.3 (11/97) | 22% (6/27) |
| Birds | 565 (17%) | 123 (4%) | 244 (8%) | 25,691 (4%) | 11.0 (62/565) | 8.9 (11/123) | 25% (62/244) |
| Fishes | 468 (14%) | 191 (6%) | 92 (3%) | 21,324 (3%) | 3.0 (14/468) | 3.1 (6/191) | 15% (14/92) |
| Molluscs | 147 (4%) | 52 (2%) | 84 (3%) | 15,974 (2%) | 6.8 (10/147) | 9.6 (5/52) | 12% (10/84) |
| Crustaceans | 145 (4%) | 79 (2%) | 132 (4%) | 16,187 (2%) | 12.4 (18/145) | 10.1 (8/79) | 14% (18/132) |
| Other aquatic animals and worms | 88 (3%) | 50 (1%) | 130 (4%) | 21,905 (3%) | 12.5 (11/88) | 4.0 (2/50) | 8% (11/130) |
| Algae | 50 (1%) | 3 (0%) | 58 (2%) | 5,920 (1%) | 4.0 (2/50) | 0.0 (0/3) | 3% (2/58) |
| Other | 87 (3%) | 52 (2%) | 46 (2%) | 32,322 (5%) | 6.9 (6/87) | 11.5 (6/52) | 13% (6/46) |
| All | 3,400 | 3,400 | 2,938 | 708,625 | 8.9 (304/3400) | 3.5 (120/3400) | 10% |

Per year, all places:

- 1990: Insects picks 25% vs arrivals 18%; Fungi and oomycetes picks 3% vs arrivals 2%; Vascular plants picks 22% vs arrivals 55%; Mammals picks 2% vs arrivals 0%; Birds picks 13% vs arrivals 8%; Fishes picks 21% vs arrivals 4%; Molluscs picks 4% vs arrivals 2%; Crustaceans picks 4% vs arrivals 4%; Other aquatic animals and worms picks 3% vs arrivals 4%; Algae picks 1% vs arrivals 2%; Other picks 3% vs arrivals 2%
- 2000: Insects picks 24% vs arrivals 21%; Fungi and oomycetes picks 2% vs arrivals 3%; Vascular plants picks 23% vs arrivals 51%; Mammals picks 1% vs arrivals 1%; Birds picks 24% vs arrivals 8%; Fishes picks 12% vs arrivals 3%; Molluscs picks 4% vs arrivals 3%; Crustaceans picks 4% vs arrivals 3%; Other aquatic animals and worms picks 2% vs arrivals 4%; Algae picks 2% vs arrivals 1%; Other picks 3% vs arrivals 2%

### Today's sealed lists: Germany

Germany's top 20 (the 'all groups' list in [`forecasts-2023.json`](forecasts-2023.json)):

| # | Species | FirstRecords group |
| ---: | --- | --- |
| 1 | *Scaphoideus titanus* | Insects |
| 2 | *Acizzia jamatonica* | Insects |
| 3 | *Mycosphaerella pini* | Fungi |
| 4 | *Paysandisia archon* | Insects |
| 5 | *Platygaster robiniae* | Insects |
| 6 | *Prociphilus fraxinifolii* | Insects |
| 7 | *Vryburgia brevicruris* | Insects |
| 8 | *Hyphantria cunea* | Insects |
| 9 | *Stephanitis pyrioides* | Insects |
| 10 | *Rapana venosa* | Molluscs |
| 11 | *Drepanaphis acerifoliae* | Insects |
| 12 | *Melanaphis bambusae* | Insects |
| 13 | *Myzocallis walshii* | Insects |
| 14 | *Daktulosphaira vitifoliae* | Insects |
| 15 | *Acharia stimulea* | Insects |
| 16 | *Callidiellum rufipennis* | Insects |
| 17 | *Aleurocanthus spiniferus* | Insects |
| 18 | *Phyllocnistis vitegenella* | Insects |
| 19 | *Carpophilus pilosellus* | Insects |
| 20 | *Pentarthrum huttoni* | Insects |

Group make-up of Germany's top 20, of first records in Germany and in its world region by decade (place-species pairs; the region has 55 places), and of every sealed top-20 list (all groups, every place):

| Group | Germany top 20 (n=20) | Germany 1994-2003 | Germany 2004-2013 | Germany 2014-2023 | Europe 1994-2003 | Europe 2004-2013 | Europe 2014-2023 | All sealed top-20 lists (n=5,340) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Insects | 18 (90%) | 43 (28%) | 29 (35%) | 0 (0%) | 926 (26%) | 681 (27%) | 44 (11%) | 1,011 (19%) |
| Fungi and oomycetes | 1 (5%) | 9 (6%) | 3 (4%) | 1 (4%) | 179 (5%) | 142 (6%) | 9 (2%) | 204 (4%) |
| Vascular plants | 0 (0%) | 12 (8%) | 10 (12%) | 1 (4%) | 1313 (37%) | 856 (34%) | 96 (25%) | 639 (12%) |
| Mammals | 0 (0%) | 3 (2%) | 0 (0%) | 0 (0%) | 34 (1%) | 24 (1%) | 3 (1%) | 122 (2%) |
| Birds | 0 (0%) | 41 (26%) | 0 (0%) | 0 (0%) | 320 (9%) | 120 (5%) | 10 (3%) | 1,892 (35%) |
| Fishes | 0 (0%) | 9 (6%) | 2 (2%) | 0 (0%) | 126 (4%) | 111 (4%) | 39 (10%) | 823 (15%) |
| Molluscs | 1 (5%) | 5 (3%) | 1 (1%) | 3 (12%) | 105 (3%) | 86 (3%) | 38 (10%) | 118 (2%) |
| Crustaceans | 0 (0%) | 13 (8%) | 18 (21%) | 5 (20%) | 178 (5%) | 158 (6%) | 53 (14%) | 185 (3%) |
| Other aquatic animals and worms | 0 (0%) | 5 (3%) | 11 (13%) | 10 (40%) | 156 (4%) | 160 (6%) | 59 (15%) | 130 (2%) |
| Algae | 0 (0%) | 2 (1%) | 3 (4%) | 4 (16%) | 56 (2%) | 56 (2%) | 18 (5%) | 21 (0%) |
| Other | 0 (0%) | 13 (8%) | 7 (8%) | 1 (4%) | 153 (4%) | 98 (4%) | 16 (4%) | 195 (4%) |
| n | 20 | 155 | 84 | 25 | 3546 | 2492 | 385 | |

Records from the last decade are few (the registered test already treats post-2010 records as thin) and, in Germany, mostly marine invertebrates and algae. Whether that is what arrives or what gets reported and compiled first, the data cannot say. So 2014 to 2023 says little about insects or plants; the two earlier decades are the better guide to what arrives on land.


## C. Routes within and between continents

**Exploratory and post-hoc, like the rest of this file.** Prompted by Dr Hanno Seebens (Ecological Informatics Group, Justus-Liebig University Giessen; co-author of FirstRecords), who said that predicting routes between continents likely needs more information than first records only, and that the approach can only be judged against held-out data. This is that check.

**Method.** The registered back-test, unchanged: the same graph top 100 for each of the 30 places and both test years, graded the same way. Each pick is split by its strongest route: the source region contributing most to the pick's score (the source's weight times the route's learned chance, as the score adds them up). *Same continent* means that source is on the place's continent. The same picks are also split by the great-circle distance from the source to the place, and by whether most of the score comes from same-continent sources. Cells are *hits per 100 picks (hits/picks)*. The parts add back up to the registered result, and the run stops if they do not.

| Strongest route starts | 1990 | 2000 | Pooled |
| --- | ---: | ---: | ---: |
| same continent | 11.3 (177/1569) | 8.6 (118/1373) | 10.0 (295/2942) |
| other continent | 4.8 (68/1431) | 3.0 (48/1627) | 3.8 (116/3058) |

| Distance from that source | 1990 | 2000 | Pooled |
| --- | ---: | ---: | ---: |
| under 1,500 km | 13.8 (106/766) | 9.6 (73/764) | 11.7 (179/1530) |
| 1,500 to 5,000 km | 6.2 (46/746) | 5.4 (33/613) | 5.8 (79/1359) |
| over 5,000 km | 6.2 (93/1488) | 3.7 (60/1623) | 4.9 (153/3111) |

| Where most of the score comes from | 1990 | 2000 | Pooled |
| --- | ---: | ---: | ---: |
| mostly same continent | 10.8 (174/1605) | 8.5 (115/1357) | 9.8 (289/2962) |
| mostly other continents | 5.1 (71/1395) | 3.1 (51/1643) | 4.0 (122/3038) |

When the strongest route starts on the same continent as the place, 10.0 picks in 100 were first recorded there within ten years (295/2942); when it starts on another continent, 3.8 in 100 (116/3058). The neighbour rule, which has no routes at all, scores 3.4 in 100 pooled.

So routes between continents add little over the simple rule, and routes within a continent carry most of the graph's value. The data is first records only, which supports Dr Seebens' view that between continents it likely needs more information.


## D. A climate proxy: recorded at the place's latitudes?

**Exploratory and post-hoc, like the rest of this file.** An invasion ecologist said that two of Austria's top insect picks, the mimosa psyllid and the red palm weevil, are unlikely there: both are spreading in the Mediterranean countries next door, but Austria's climate does not suit them. The model has no climate input. This tests a crude, explainable proxy.

**Method.** The registered back-test, unchanged: the same graph top 100 for each of the 30 places and both test years, graded the same way. Each pick is flagged *recorded at these latitudes* when GBIF holds at least 5 occurrences of the species with coordinates and no geospatial issue, dated from 1500 up to the forecast's cutoff year (so nothing after the cutoff is counted; records with no year drop out), anywhere inside the band of latitudes the place spans, padded by 2 degrees each side. The band is counted in either hemisphere (a place at 47 degrees north also counts records between 45 and 49 degrees south), because climate is roughly symmetric. The place's band is the minimum and maximum latitude of its Natural Earth polygon (the one the pipeline already placed it with; a few countries use several named pieces, see `place_ranges` in `latitude.py`); the 16 places Natural Earth has no polygon for have only an approximate centroid, so their band is that centroid plus and minus the margin. The species is looked up by its accepted GBIF key (`results/gbif-accepted.json`, else GBIF's species API). The margin and the minimum count were fixed before any outcome was looked at, and the split is post-hoc anyway. Every answer is cached in `results/latitude-check.json` (6,019 counts, fetched 2026-12-10); this section reads only that file. Cells are *hits per 100 picks (hits/picks)*. The parts add back up to the registered result, and the run stops if they do not.

| Picks | 1990 | 2000 | Pooled |
| --- | ---: | ---: | ---: |
| recorded at these latitudes | 9.7 (190/1965) | 5.9 (123/2074) | 7.7 (313/4039) |
| not recorded at these latitudes | 5.4 (55/1023) | 4.7 (43/918) | 5.0 (98/1941) |
| no GBIF key | 0.0 (0/12) | 0.0 (0/8) | 0.0 (0/20) |
| Neighbour rule, for comparison | 3.9 | 2.8 | 3.4 |

When the species had been recorded at the place's latitudes before the cutoff, 7.7 picks in 100 were first recorded there within ten years (313/4039); when it had not, 5.0 in 100 (98/1941). The neighbour rule scores 3.4 in 100 pooled.

**Austria's live insect list** (39 species, cutoff 2023, band 44.4 to 51 degrees latitude): 3 are flagged *not recorded at these latitudes*.

| Rank | Species | GBIF records at these latitudes | Flag |
| ---: | --- | ---: | --- |
| 1 | Acizzia jamatonica | 28 | recorded at these latitudes |
| 3 | Rhynchophorus ferrugineus | 28 | recorded at these latitudes |

