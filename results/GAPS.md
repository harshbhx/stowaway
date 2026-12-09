# What the data cannot tell

**Exploratory.** A reviewer's list of what FirstRecords v4.0 and the learned routes cannot support, with the count behind each. Every number is computed from the data by `stowaway gaps`; nothing here changes the registered test. "First records" below are the cleaned ones the model uses: one per species and place, the earliest year, 79,621 in all.

## 1. Places with very few first records

267 places have a record. The median place has 32 first records and the largest has 7,882. **55 places have fewer than 10** and **155 have fewer than 50**. A route into or out of such a place rests on a handful of species, and the registered test scores only the 30 best-recorded places, so nothing here says the lists work for the rest.

The 15 places with the fewest:

| Place | First records |
| --- | ---: |
| Sint Maarten | 1 |
| Bonaire | 1 |
| Western Sahara | 1 |
| Greenland | 1 |
| Isle of Man | 1 |
| Saint-Martin | 1 |
| Tajikistan | 1 |
| Timor-Leste | 1 |
| Burkina Faso | 2 |
| Jersey | 2 |
| Mali | 2 |
| Rodriguez Island | 2 |
| San Marino | 2 |
| Åland | 3 |
| Armenia | 3 |

## 2. First records thin out after 2010

The latest first-record year is 2023. Records per year (first records dated that year):

| Decade | First records |
| --- | ---: |
| 1900s | 3,976 |
| 1910s | 3,133 |
| 1920s | 3,581 |
| 1930s | 4,150 |
| 1940s | 3,280 |
| 1950s | 4,473 |
| 1960s | 5,230 |
| 1970s | 5,609 |
| 1980s | 6,317 |
| 1990s | 7,268 |
| 2000s | 6,527 |
| 2010s | 2,493 |
| 2020s | 65 |

Mean per year: 653 in 2000 to 2009, 249 in 2010 to 2019, 16 from 2020 on. From 2010 on there are 2,558 first records and from 2020 on 65. The data cannot separate fewer arrivals from slower recording and publishing, and a first record is often published years after the species arrived. The 2010 capsule and the 2023 lists lean on routes learned up to 2010 and cannot see what has been found since.

Records per year from 2000:

| Year | First records |
| --- | ---: |
| 2000 | 798 |
| 2001 | 691 |
| 2002 | 768 |
| 2003 | 755 |
| 2004 | 669 |
| 2005 | 699 |
| 2006 | 589 |
| 2007 | 554 |
| 2008 | 471 |
| 2009 | 533 |
| 2010 | 524 |
| 2011 | 417 |
| 2012 | 287 |
| 2013 | 322 |
| 2014 | 281 |
| 2015 | 230 |
| 2016 | 149 |
| 2017 | 117 |
| 2018 | 100 |
| 2019 | 66 |
| 2020 | 53 |
| 2021 | 7 |
| 2022 | 4 |
| 2023 | 1 |

## 3. Species without a taxonomic group

26,303 species have a first record. **555 have no taxonomic group** in the FirstRecords taxonomy table, and 6,863 fall in the model's "other" group (everything that is neither a vascular plant nor an insect), which shares one set of routes. 1,207 species have no GBIF match, so the GBIF check cannot see them. 15,377 species are recorded in one place only, so a forecast for them rests on that single source place.

| Model group | Species |
| --- | ---: |
| plants | 14,820 |
| insects | 4,620 |
| other | 6,863 |

## 4. Routes that rest on few observed moves

A route is kept if it is among the 40 strongest into a place for a species group. Its strength counts the species that were in the source place ten years before the learning end and were first recorded in the target place in the ten years up to it ("observed moves"), smoothed toward the average. A route with fewer than 3 moves is mostly that average. The 'today' lists (2023) use the routes learned up to 2010, so they are the 2010 row.

| As of | Kept routes | With no observed move | Under 3 moves | Share under 3 | Places with no incoming route | Places with no route that has a move | Places with no route of 3+ moves |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1980 | 32,040 | 24,925 | 30,529 | 95.3% | 0 | 77 | 153 |
| 1990 | 32,040 | 23,753 | 30,501 | 95.2% | 0 | 48 | 146 |
| 2000 | 32,040 | 22,626 | 30,860 | 96.3% | 0 | 34 | 154 |
| 2010 | 32,040 | 23,228 | 30,717 | 95.9% | 0 | 53 | 155 |

Counts are over kept routes in all three groups, so one pair of places can appear up to three times. No place has zero incoming routes because the smoothing gives every pair a small positive strength; the last two columns show how many places have no route backed by an observed move, or by three.

## 5. What the cleaning step does, and how the sources are spread

The raw table has 90,023 rows. 4,639 name no species or no place, 410 say the species is absent and 5,387 are marked low confidence; those are dropped. 79,621 rows are used. Of those, 4,001 have the status "uncertain" and 7,224 are not marked high confidence; both are kept, as the registered model does. 11 rows date a first record before the year 1500, which is a historical estimate, not a survey. The rows come from 160 cited sources, and the five largest supply 38.5% of them, so the picture of which places and groups are covered follows what a few compilations chose to include:

| Source (bibliographic citation) | Rows used |
| --- | ---: |
| DAISIE (2014) | 9,161 |
| Robeck et al (2024) | 8,990 |
| GISD (2015) | 5,787 |
| NOBANIS (2018) | 3,605 |
| GAVIA (2017) | 3,109 |

## What the data cannot support

- **A rate of arrival.** Records are first detections, so a fall in records is partly a fall in recording and in publishing, not only in arrivals (section 2).
- **Lists for places with few records.** The test scored the best-recorded places only (section 1).
- **Species with no earlier record elsewhere.** A species needs a foreign record to have routes (section 3).
- **Strong claims from single routes.** Many kept routes rest on few moves (section 4); the Routes page shows the counts behind each one.
- **A claim about every group.** Plants and insects have their own routes; everything else shares one set (section 3).
- **Anything about transport.** Nothing in FirstRecords records how a species travelled between two places, only where and when it was first recorded.
