# Spot check: 30 of the back-test's hits, traced to their source rows

**Exploratory and post-hoc.** This samples the registered test's own hits; it changes nothing in the test.

## Method

The registered back-test ([`docs/PREREG.md`](../docs/PREREG.md)) has 411 graph hits: a species on a place's top-100 list, built from the graph as it stood at the end of 1990 or 2000, that was first recorded in that place in the next ten years ([`IMPACT.md`](IMPACT.md) counts them). This page takes 30 of them at random, with Python's `random.Random(20261209)` over the hits sorted by list year, place id and rank, so the same command draws the same sample. Run `stowaway spotcheck` to reproduce it.

For each hit the table gives the rank the species had on the list, the year the graph says it was first recorded, and the FirstRecords row or rows behind that year: where the table says the record was made, the year as the source wrote it, how confident FirstRecords is, and the source it cites. FirstRecords keeps one row per source, so when several rows give the same earliest year, all their sources are listed. A table row can be checked against the cited paper or database without running anything.

## The sample

| # | Species | Place | List | Rank | First recorded | Place as the source wrote it | Year as written | Confidence | Source |
| ---: | --- | --- | ---: | ---: | ---: | --- | --- | --- | --- |
| 1 | *Baeocrara japonica* | Austria | 1990 | 16 | 1992 | Austria | 1992 | high confidence | NOBANIS (2018) via European Network on Invasive Alien Species (NOBANIS) |
| 2 | *Sceliphron caementarium* (Mud dauber wasp) | Belgium | 1990 | 18 | 1999 | Belgium | 1999 | high confidence | Roques et al (2016) |
| 3 | *Procyon lotor* (Raccoon) | Denmark | 1990 | 36 | 1993 | Denmark | 1993 | high confidence | Piero Genovesi (2013) |
| 4 | *Cynaeus angustus* (Larger black flour beetle) | France | 1990 | 59 | 1997 | France (mainland) | 1997 | high confidence | Roques et al (2016) |
| 5 | *Lonchura malacca* (Tricolored munia) | United Kingdom | 1990 | 6 | 1996 | UNITED KINGDOM | 1996 | high confidence | GAVIA (2017) via Global Distribution and Drivers of Alien Bird Species Richness (GAVIA) |
| 6 | *Lissachatina fulica* (Giant african snail) | India | 1990 | 18 | 1996 | India | 1996 | high confidence | CABI ISC (2015) via CABI Invasive Species Compendium (ISC) |
| 7 | *Oxalis latifolia* (Garden pink-sorrel) | Ireland | 1990 | 61 | 1997 | Ireland | 1997 | high confidence | Reynolds (2002) |
| 8 | *Prunus serotina* | Ireland | 1990 | 70 | 2000 | Ireland | 2000 | high confidence | O’Flynn et al (2014) |
| 9 | *Macrosiphum albifrons* (Lupin aphid) | Italy | 1990 | 17 | 1997 | Italy (mainland) | 1997 | high confidence | Roques et al (2016) |
| 10 | *Ondatra zibethicus* (Muskrat) | Italy | 1990 | 44 | 1992 | Italy (mainland) | 1992 | high confidence | Piero Genovesi (2013) |
| 11 | *Estrilda troglodytes* (Black-rumped waxbill) | Italy | 1990 | 79 | 1992 | Italy | 1992 | high confidence | DAISIE (2014) via Delivering Alien Invasive Species Inventories for Europe (DAISIE) |
| 12 | *Liposcelis brunnea* | Norway | 1990 | 65 | 1995 | Norway (mainland) | 1995 | high confidence | Helen Roy (2014) |
| 13 | *Columba livia* (Rock dove) | Portugal | 1990 | 19 | 1996 | PORTUGAL | 1996 | high confidence | GAVIA (2017) via Global Distribution and Drivers of Alien Bird Species Richness (GAVIA) |
| 14 | *Dasineura gleditchiae* (Honeylocust podgall midge) | Slovakia | 1990 | 83 | 2000 | Slovakia | 2000 | high confidence | Helen Roy (2014) |
| 15 | *Lemna minuta* | Sweden | 1990 | 49 | 1997 | Sweden | 1997 | high confidence | NOBANIS (2018) via European Network on Invasive Alien Species (NOBANIS) |
| 16 | *Phyllonorycter issikii* (Linden midget) | Germany | 2000 | 8 | 2001 | Germany | 2001 | high confidence | NOBANIS (2018) via European Network on Invasive Alien Species (NOBANIS) |
| 17 | *Phyllonorycter issikii* (Linden midget) | France | 2000 | 13 | 2007 | France (mainland) | 2007 | high confidence | Roques et al (2016) |
| 18 | *Pinnaspis strachani* (Hibiscus snow scale) | France | 2000 | 75 | 2002 | France (mainland) | 2002 | high confidence | Roques et al (2016) |
| 19 | *Pezothrips kellyanus* (Thrip) | France | 2000 | 97 | 2002 | France (mainland) | 2002 | high confidence | Roques et al (2016) |
| 20 | *Xyleborus germanus* | Hungary | 2000 | 17 | 2005 | Hungary | 2005 | high confidence | Roques et al (2016) |
| 21 | *Datura innoxia* (Sacred datura) | Norway | 2000 | 37 | 2003 | Norway | 2003 - 2003 | medium-high confidence | GISD (2015) via Global Invasive Species Database (GISD) |
| 22 | *Harmonia axyridis* (Harlequin ladybird) | Poland | 2000 | 56 | 2007 | Poland | 2007 | high confidence | Helen Roy (2014) |
| 23 | *Echinochloa colonum* (Shama millet) | Azores | 2000 | 41 | 2001 | Azores | 2001 | high confidence | Schäfer (2003) |
| 24 | *Anser cygnoides* (Swan goose) | Portugal | 2000 | 93 | 2008 | Portugal | 2008 | high confidence | Ascensão et al (2021) |
| 25 | *Agapornis roseicollis* (Rosy-faced lovebird) | Portugal | 2000 | 94 | 2002 | Portugal | 2002 | high confidence | Ascensão et al (2021) |
| 26 | *Baeocrara japonica* | Slovakia | 2000 | 50 | 2002 | Slovakia | 2002 | high confidence | Roques et al (2016) |
| 27 | *Lemna turionifera* (Turion duckweed) | Slovakia | 2000 | 75 | 2006 | Slovakia | 2006 | high confidence | Hrivnák et al (2019) |
| 28 | *Bromus hordeaceus* (Soft brome) | Taiwan | 2000 | 21 | 2006 | Taiwan | 2006 | high confidence | Chang-Yang et al (2022) |
| 29 | *Pavo cristatus* (Indian peafowl) | Taiwan | 2000 | 23 | 2006 | TAIWAN, PROVINCE OF CHINA | 2006 | high confidence | GAVIA (2017) via Global Distribution and Drivers of Alien Bird Species Richness (GAVIA) |
| 30 | *Hexasepalum teres* | Taiwan | 2000 | 96 | 2002 | Taiwan | 2002 | high confidence | Chang-Yang et al (2022) |

## What was checked automatically

30 of 30 sampled hits passed every automatic check:

- The species is in the place's top 100 on the list that `queries/watchlist.cypher` returns from the sealed capsule for the list year, at the rank shown.
- `queries/reveal.cypher` on the full store gives the same first-record year, and it falls after the list year and no later than ten years after it, the registered grading.
- The FirstRecords table has a row for that species and place, and the earliest year among the rows the model keeps (not marked absent, not low confidence, with a numeric year) is the year shown.
- Where several source rows share the earliest year, all are listed (0 of 30 hits here).

## What a person still needs to check

- **That the cited source says what FirstRecords says.** The year and place in the table are FirstRecords' transcription. Nothing here opens the paper, report or database named in the Source column.
- **That a first record is the first arrival.** It is the earliest year a source reports, and the species may have been there before; a hit means the species was first recorded there in the window, not that it arrived then.
- **That the place is the one meant.** FirstRecords place names can cover an island, a country or a region; the "place as the source wrote it" column shows where the source says the record was made, and it may be narrower than the place the graph uses.
- **That the sample is representative.** Thirty hits out of 411 show that the pipeline traces cleanly. They say nothing about the misses, and thirty is too few to estimate an error rate.
- **The 30 places and 2 years are the registered ones**, 17 of the 30 places in Europe, so the sample is mostly European too.
