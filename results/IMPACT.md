# Impact: what the watch lists would have caught

**Exploratory and post-hoc.** This counts the registered test's own hits; it changes nothing in the test.

## Method

For each of the 30 places the registered test scores, we take the top 100 species on the watch list built from the graph as it stood at the end of 1990 or of 2000 (a sealed capsule, so nothing after that year is known), and count the species on it that were first recorded in that place in the following ten years. Those are the test's hits. A place-and-species pair is one species caught for one place; a species caught for several places counts once in the distinct total. Run `stowaway impact` to reproduce.

## The count

| Capsule | Places | Picks | Hits (place-and-species pairs) | Distinct species | Hits per 100 picks | In RESULTS.md |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 1990 | 30 | 3,000 | 245 | 188 | 8.17 | 8.17 |
| 2000 | 30 | 3,000 | 166 | 133 | 5.53 | 5.53 |

Across both lists: **411 place-and-species pairs**, **288 distinct species**. The hits per 100 picks match results/RESULTS.md, and pairs equal that figure times the picks, rounded to a whole species (the published figure has two decimals).

In plain words: had these lists been drawn up at the time, 245 (1990) and 166 (2000) first arrivals were on them, out of 3,000 and 3,000 picks. Most picks still miss.

## Examples

Per test year, the two places with the most hits, and up to four of their best-ranked hits that GBIF gives an English name for. Rank is the species' position on that place's list of 100.

### Italy, list from 1990: 22 of 100 picks arrived

| Species | Scientific name | Rank on the list | List year | First recorded there |
| --- | --- | ---: | ---: | ---: |
| Nile tilapia | *Oreochromis niloticus* | 9 | 1990 | 1999 |
| Lupin aphid | *Macrosiphum albifrons* | 17 | 1990 | 1997 |
| Pea leafminer | *Liriomyza huidobrensis* | 20 | 1990 | 1991 |
| Large-winged psocid | *Ectopsocopsis cryptomeriae* | 21 | 1990 | 1993 |

### Portugal, list from 1990: 18 of 100 picks arrived

| Species | Scientific name | Rank on the list | List year | First recorded there |
| --- | --- | ---: | ---: | ---: |
| Sycamore lace bug | *Corythucha ciliata* | 1 | 1990 | 1994 |
| Rock dove | *Columba livia* | 19 | 1990 | 1996 |
| Scaly-breasted munia | *Lonchura punctulata* | 23 | 1990 | 1999 |
| Monk parakeet | *Myiopsitta monachus* | 24 | 1990 | 1996 |

### Spain, list from 2000: 18 of 100 picks arrived

| Species | Scientific name | Rank on the list | List year | First recorded there |
| --- | --- | ---: | ---: | ---: |
| Bank myna | *Acridotheres ginginianus* | 11 | 2000 | 2003 |
| Eurasian collared dove | *Streptopelia decaocto* | 13 | 2000 | 2004 |
| Grass carp | *Ctenopharyngodon idella* | 17 | 2000 | 2005 |
| Indian peafowl | *Pavo cristatus* | 19 | 2000 | 2005 |

### Taiwan, list from 2000: 18 of 100 picks arrived

| Species | Scientific name | Rank on the list | List year | First recorded there |
| --- | --- | ---: | ---: | ---: |
| Rose-ringed parakeet | *Psittacula krameri* | 7 | 2000 | 2009 |
| Sacred ibis | *Threskiornis aethiopicus* | 10 | 2000 | 2006 |
| Red avadavat | *Amandava amandava* | 12 | 2000 | 2005 |
| Soft brome | *Bromus hordeaceus* | 21 | 2000 | 2006 |

## Caveats

- A hit is a first record, not an invasion: it says the species was recorded there for the first time, as the registered test defines it.
- The lists were not acted on; this says what they would have pointed at, not what would have been prevented.
- The same 30 places as the test, 17 of them in Europe, where records are densest.
- Names are GBIF's English names where it has one; the examples were chosen by hits and rank, not for being striking.
