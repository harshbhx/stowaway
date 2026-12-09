# Outside validation: STOWAWAY's lists against official watch lists

> **Exploratory.** Defined on 9 December 2026, after the registered test ran. It is not part of the pre-registration ([`docs/PREREG.md`](../docs/PREREG.md), unchanged), it changes no hashed file, and it reads only committed files. Reproduce every number with `stowaway validate` (under a minute; about 20 s on a laptop).

## In one sentence

Checked after the fact against official watch lists, STOWAWAY's lists match the EU's list of invasive alien species of Union concern less well than the simple “already in your neighbours” rule (from records up to 2000, their top 20 named 13 of the 100 species the EU listed from 2016 on for at least one member state, against 19 for the neighbour rule and 5 for the size rule), but match EPPO's A1, A2 and Alert lists of plant pests better than both (402 place-and-pest pairs on today's sealed lists for EPPO's member countries, against 297 and 304 for the same two rules).

## What it shows

- **EU, ahead of the listing (the main test).** From records up to 2000, STOWAWAY's top 20 named 13 of 100 later-listed Union species for at least one member state: fewer than the neighbour rule (19) and more than the size rule (5). From 2010: 17, fewer than the neighbour rule (18) and more than the size rule (5). In a top 100 (2000): 41, more than the neighbour rule (27) and the size rule (20).
- **They name different species.** Only the graph named 7 (*Orconectes limosus*, *Perccottus glenii*, *Threskiornis aethiopicus*, *Alopochen aegyptiacus*, *Pistia stratiotes*, *Pycnonotus cafer*, *Wasmannia auropunctata*); only the neighbour rule named 12 (*Eriocheir sinensis*, *Myocastor coypus*, *Oxyura jamaicensis*, *Trachemys scripta*, *Heracleum mantegazzianum*, *Impatiens glandulifera*, *Nyctereutes procyonoides*, *Ondatra zibethicus*, *Cervus nippon*, *Neogale vison*, *Reynoutria japonica*, *Reynoutria sachalinensis*). The neighbour rule's flags are mostly species already spread through Europe, flagged for the last few member states: in 2000 they were already recorded in a median of 14 of the 27, against 7 for the graph's (description, not a test).
- **EU, today.** The sealed lists hold 133 Union-list place-and-species pairs (42 species), fewer than the neighbour rule (147) and more than the size rule (116); random picks would give about 7. All three methods are far above chance; the graph is not closer to the Union list than the neighbour rule.
- **EPPO, today.** The sealed lists hold 402 place-and-pest pairs from EPPO's A1, A2 and Alert lists (56 distinct pests), more than the neighbour rule (297) and the size rule (304) (26 and 31 distinct pests); random picks would give about 39.
- **EPPO, ahead of the listing.** Few pests qualify and the counts are small: from 2000, 3 in a top 20 against 1 for the size rule and 0 for the neighbour rule; from 2010, 5 against 0 and 0.

## The question

Biosecurity agencies keep official lists of the species they most want to keep out. Two are public and used across Europe: the EU's **list of invasive alien species of Union concern** (Regulation (EU) No 1143/2014; 114 species, added in 2016, 2017, 2019, 2022 and 2025), binding on all 27 member states, and the **EPPO A1, A2 and Alert lists** of plant pests, which EPPO's 52 member countries in Europe, North Africa and Central Asia use to decide what to regulate. Neither was used to build STOWAWAY. Two questions:

1. **Today.** Of the species on STOWAWAY's sealed 2023 lists ([`forecasts-2023.json`](forecasts-2023.json): each place's top 20, for all species and per group), how many are on the official list for that place?
2. **Ahead of the authorities.** For each species the EU added to the Union list, was it already on STOWAWAY's list for at least one member state in the sealed capsule made from records up to 2000 (or 2010), years before the EU listed it? The same for EPPO's lists, by the year EPPO first listed each pest.

Each time, the two simple rules of the registered test (the **size rule**: species in the most places; the **neighbour rule**: species in the most places of the same world sub-region) are ranked on the same places, the same groups and the same list lengths, over the same candidates, and counted the same way. The main list length (20, the list the site shows and the sealed forecast holds), the main capsule (2000, a registered test year) and the bar (at least one member state) were fixed before any number was computed; the top 100 and the 2010 capsule are shown alongside.

## Part 1. Today's sealed lists

### EU member states and the Union list

27 places, 108 sealed lists, 2,160 picks. Each simple rule is ranked on the same place, group and list length, over the same candidates.

| Method | Picks on the Union list | Place-and-species pairs | Distinct species | Places with at least one |
| --- | --- | --- | --- | --- |
| STOWAWAY (graph) | 172 | **133** | 42 | 27 |
| Size rule | 186 | **116** | 23 | 27 |
| Neighbour rule | 203 | **147** | 32 | 27 |
| Random picks from the same candidates (expected) | 7.4 | | | |

A pick counts once per list; a species on a place's list for all species and on its group list is one place-and-species pair. Picks GBIF could not be asked about (no GBIF key): graph 10, size rule 0, neighbour rule 0.

Every Union-list species on a sealed list:

| Place | List | Rank | Species | Also on the size rule's list | Also on the neighbour rule's list |
| --- | --- | --- | --- | --- | --- |
| Austria | plants | 3 | *Eichhornia crassipes (Martius) Solms* | yes | yes |
| Austria | plants | 8 | *Prosopis juliflora (Sw.) DC.* | no | no |
| Austria | plants | 12 | *Hydrocotyle ranunculoides L. f.* | no | no |
| Austria | other | 1 | *Gambusia holbrooki Girard, 1859* | yes | yes |
| Austria | other | 2 | *Perccottus glenii Dybowski, 1877* | no | yes |
| Austria | other | 3 | *Gambusia affinis (Baird & Girard, 1853)* | yes | no |
| Austria | other | 4 | *Corvus splendens Viellot, 1817* | yes | no |
| Belgium | all | 9 | *Gambusia holbrooki Girard, 1859* | yes | yes |
| Belgium | other | 1 | *Gambusia holbrooki Girard, 1859* | yes | yes |
| Belgium | other | 6 | *Perccottus glenii Dybowski, 1877* | no | yes |
| Belgium | other | 8 | *Gambusia affinis (Baird & Girard, 1853)* | yes | yes |
| Belgium | other | 11 | *Pycnonotus cafer (Linnaeus, 1766)* | no | no |
| Bulgaria | plants | 3 | *Crassula helmsii (Kirk) Cockayne* | no | no |
| Bulgaria | plants | 4 | *Heracleum mantegazzianum Sommier & Levier* | no | yes |
| Bulgaria | plants | 15 | *Eichhornia crassipes (Martius) Solms* | yes | no |
| Bulgaria | other | 4 | *Procyon lotor Linnaeus, 1758* | yes | yes |
| Bulgaria | other | 6 | *Eriocheir sinensis H. Milne Edwards, 1854* | no | yes |
| Bulgaria | other | 9 | *Pacifastacus leniusculus Dana, 1852* | no | yes |
| Bulgaria | other | 10 | *Castor canadensis Kuhl, 1820* | no | no |
| Croatia | all | 6 | *Neogale vison (Schreber, 1777)* | no | yes |
| Croatia | all | 20 | *Procyon lotor Linnaeus, 1758* | no | yes |
| Croatia | insects | 17 | *Vespa velutina nigrithorax de Buysson, 1905* | no | no |
| Croatia | other | 4 | *Neogale vison (Schreber, 1777)* | yes | yes |
| Croatia | other | 13 | *Procyon lotor Linnaeus, 1758* | yes | yes |
| Croatia | other | 17 | *Gambusia affinis (Baird & Girard, 1853)* | yes | no |
| Cyprus | plants | 8 | *Prosopis juliflora (Sw.) DC.* | no | no |
| Cyprus | plants | 10 | *Eichhornia crassipes (Martius) Solms* | yes | yes |
| Cyprus | plants | 14 | *Hydrocotyle ranunculoides L. f.* | no | no |
| Czech Republic | plants | 2 | *Crassula helmsii (Kirk) Cockayne* | no | no |
| Czech Republic | plants | 7 | *Ludwigia grandiflora (Michx.) Greuter & Burdet* | no | no |
| Czech Republic | other | 4 | *Castor canadensis Kuhl, 1820* | no | no |
| Czech Republic | other | 13 | *Perccottus glenii Dybowski, 1877* | no | yes |
| Czech Republic | other | 15 | *Tamias sibiricus Laxmann, 1769* | no | yes |
| Czech Republic | other | 17 | *Procambarus clarkii Girard, 1852* | no | no |
| Denmark | all | 2 | *Perccottus glenii Dybowski, 1877* | no | no |
| Denmark | all | 4 | *Orconectes limosus Rafinesque, 1817* | no | no |
| Denmark | all | 11 | *Gambusia holbrooki Girard, 1859* | yes | no |
| Denmark | plants | 18 | *Ludwigia grandiflora (Michx.) Greuter & Burdet* | no | no |
| Denmark | other | 2 | *Perccottus glenii Dybowski, 1877* | no | yes |
| Denmark | other | 4 | *Orconectes limosus Rafinesque, 1817* | no | yes |
| Denmark | other | 9 | *Gambusia holbrooki Girard, 1859* | yes | yes |
| Denmark | other | 17 | *Gambusia affinis (Baird & Girard, 1853)* | yes | no |
| Estonia | all | 9 | *Orconectes limosus Rafinesque, 1817* | no | no |
| Estonia | all | 14 | *Procyon lotor Linnaeus, 1758* | no | yes |
| Estonia | all | 18 | *Trachemys scripta Schoepff, 1792* | no | yes |
| Estonia | all | 20 | *Gambusia holbrooki Girard, 1859* | yes | no |
| Estonia | plants | 11 | *Crassula helmsii (Kirk) Cockayne* | no | no |
| Estonia | other | 6 | *Orconectes limosus Rafinesque, 1817* | no | yes |
| Estonia | other | 10 | *Procyon lotor Linnaeus, 1758* | no | yes |
| Estonia | other | 13 | *Trachemys scripta Schoepff, 1792* | no | yes |
| Estonia | other | 14 | *Gambusia holbrooki Girard, 1859* | yes | no |
| Estonia | other | 15 | *Pseudorasbora parva Temminck & Schlegel, 1846* | no | yes |
| Finland | all | 8 | *Procyon lotor Linnaeus, 1758* | no | yes |
| Finland | all | 10 | *Gambusia holbrooki Girard, 1859* | yes | no |
| Finland | all | 14 | *Pseudorasbora parva Temminck & Schlegel, 1846* | no | no |
| Finland | all | 15 | *Orconectes limosus Rafinesque, 1817* | no | no |
| Finland | plants | 13 | *Crassula helmsii (Kirk) Cockayne* | no | no |
| Finland | other | 5 | *Procyon lotor Linnaeus, 1758* | no | yes |
| Finland | other | 6 | *Gambusia holbrooki Girard, 1859* | yes | yes |
| Finland | other | 7 | *Pseudorasbora parva Temminck & Schlegel, 1846* | no | yes |
| Finland | other | 8 | *Orconectes limosus Rafinesque, 1817* | no | yes |
| Finland | other | 11 | *Trachemys scripta Schoepff, 1792* | no | yes |
| Finland | other | 13 | *Gambusia affinis (Baird & Girard, 1853)* | yes | no |
| Finland | other | 17 | *Myocastor coypus Molina, 1782* | no | yes |
| France | all | 10 | *Perccottus glenii Dybowski, 1877* | no | no |
| France | other | 1 | *Perccottus glenii Dybowski, 1877* | no | yes |
| Germany | plants | 15 | *Prosopis juliflora (Sw.) DC.* | no | no |
| Germany | plants | 17 | *Baccharis halimifolia L.* | no | no |
| Germany | plants | 18 | *Ludwigia peploides (Kunth) P.H. Raven* | no | no |
| Germany | plants | 19 | *Salvinia molesta D.S. Mitch.* | no | no |
| Germany | other | 5 | *Gambusia affinis (Baird & Girard, 1853)* | yes | yes |
| Germany | other | 8 | *Orconectes virilis Hagen, 1870* | no | no |
| Germany | other | 16 | *Corvus splendens Viellot, 1817* | yes | yes |
| Greece | all | 14 | *Procambarus clarkii Girard, 1852* | no | no |
| Greece | other | 9 | *Procambarus clarkii Girard, 1852* | no | no |
| Hungary | all | 10 | *Pycnonotus cafer (Linnaeus, 1766)* | no | no |
| Hungary | all | 12 | *Pycnonotus jocosus (Linnaeus, 1758)* | no | no |
| Hungary | plants | 1 | *Crassula helmsii (Kirk) Cockayne* | no | no |
| Hungary | plants | 6 | *Prosopis juliflora (Sw.) DC.* | no | no |
| Hungary | plants | 15 | *Cardiospermum grandiflorum Sw.* | no | no |
| Hungary | other | 4 | *Pycnonotus cafer (Linnaeus, 1766)* | no | no |
| Hungary | other | 5 | *Pycnonotus jocosus (Linnaeus, 1758)* | no | no |
| Hungary | other | 16 | *Threskiornis aethiopicus Latham, 1790* | no | no |
| Ireland | all | 4 | *Pacifastacus leniusculus Dana, 1852* | no | yes |
| Ireland | all | 8 | *Nyctereutes procyonoides Gray, 1834 (*1)* | no | yes |
| Ireland | all | 14 | *Perccottus glenii Dybowski, 1877* | no | no |
| Ireland | plants | 2 | *Eichhornia crassipes (Martius) Solms* | yes | no |
| Ireland | plants | 6 | *Ailanthus altissima (Mill.) Swingle* | no | yes |
| Ireland | plants | 16 | *Asclepias syriaca L.* | no | no |
| Ireland | plants | 18 | *Cabomba caroliniana Gray* | no | no |
| Ireland | other | 4 | *Pacifastacus leniusculus Dana, 1852* | no | yes |
| Ireland | other | 8 | *Nyctereutes procyonoides Gray, 1834 (*1)* | yes | yes |
| Ireland | other | 13 | *Perccottus glenii Dybowski, 1877* | no | no |
| Italy | all | 2 | *Perccottus glenii Dybowski, 1877* | no | no |
| Italy | all | 20 | *Pycnonotus cafer (Linnaeus, 1766)* | no | no |
| Italy | plants | 5 | *Parthenium hysterophorus L.* | no | no |
| Italy | plants | 14 | *Cardiospermum grandiflorum Sw.* | no | no |
| Italy | other | 1 | *Perccottus glenii Dybowski, 1877* | no | yes |
| Italy | other | 13 | *Pycnonotus cafer (Linnaeus, 1766)* | no | no |
| Latvia | other | 6 | *Procyon lotor Linnaeus, 1758* | no | yes |
| Latvia | other | 7 | *Myocastor coypus Molina, 1782* | no | yes |
| Latvia | other | 12 | *Pseudorasbora parva Temminck & Schlegel, 1846* | no | yes |
| Latvia | other | 15 | *Lepomis gibbosus Linnaeus, 1758* | no | yes |
| Lithuania | all | 8 | *Procyon lotor Linnaeus, 1758* | no | yes |
| Lithuania | all | 17 | *Pseudorasbora parva Temminck & Schlegel, 1846* | no | yes |
| Lithuania | plants | 6 | *Crassula helmsii (Kirk) Cockayne* | no | no |
| Lithuania | plants | 17 | *Heracleum mantegazzianum Sommier & Levier* | no | yes |
| Lithuania | other | 2 | *Procyon lotor Linnaeus, 1758* | no | yes |
| Lithuania | other | 8 | *Pseudorasbora parva Temminck & Schlegel, 1846* | no | yes |
| Lithuania | other | 12 | *Castor canadensis Kuhl, 1820* | no | no |
| Lithuania | other | 13 | *Myocastor coypus Molina, 1782* | yes | yes |
| Lithuania | other | 15 | *Lepomis gibbosus Linnaeus, 1758* | no | yes |
| Luxembourg | plants | 11 | *Asclepias syriaca L.* | no | no |
| Luxembourg | plants | 19 | *Eichhornia crassipes (Martius) Solms* | yes | no |
| Luxembourg | plants | 20 | *Pistia stratiotes L.* | no | no |
| Luxembourg | other | 5 | *Perccottus glenii Dybowski, 1877* | no | no |
| Luxembourg | other | 9 | *Nyctereutes procyonoides Gray, 1834 (*1)* | no | yes |
| Luxembourg | other | 14 | *Oxyura jamaicensis Gmelin, 1789* | no | yes |
| Luxembourg | other | 20 | *Corvus splendens Viellot, 1817* | yes | no |
| Malta | plants | 7 | *Parthenium hysterophorus L.* | no | no |
| Malta | insects | 20 | *Vespa velutina nigrithorax de Buysson, 1905* | no | no |
| Malta | other | 17 | *Acridotheres tristis Linnaeus, 1766* | yes | no |
| Netherlands | all | 5 | *Castor canadensis Kuhl, 1820* | no | no |
| Netherlands | all | 7 | *Perccottus glenii Dybowski, 1877* | no | no |
| Netherlands | all | 20 | *Lithobates (Rana) catesbeianus Shaw, 1802* | no | no |
| Netherlands | plants | 14 | *Cardiospermum grandiflorum Sw.* | no | no |
| Netherlands | other | 3 | *Castor canadensis Kuhl, 1820* | no | yes |
| Netherlands | other | 5 | *Perccottus glenii Dybowski, 1877* | no | yes |
| Netherlands | other | 14 | *Lithobates (Rana) catesbeianus Shaw, 1802* | yes | yes |
| Netherlands | other | 17 | *Gambusia holbrooki Girard, 1859* | yes | yes |
| Poland | all | 8 | *Gambusia holbrooki Girard, 1859* | yes | no |
| Poland | plants | 2 | *Eichhornia crassipes (Martius) Solms* | yes | yes |
| Poland | other | 3 | *Gambusia holbrooki Girard, 1859* | yes | yes |
| Poland | other | 15 | *Pycnonotus cafer (Linnaeus, 1766)* | no | no |
| Poland | other | 17 | *Pycnonotus jocosus (Linnaeus, 1758)* | no | no |
| Portugal | all | 2 | *Corvus splendens Viellot, 1817* | yes | no |
| Portugal | all | 7 | *Pycnonotus cafer (Linnaeus, 1766)* | no | no |
| Portugal | plants | 5 | *Parthenium hysterophorus L.* | no | no |
| Portugal | plants | 12 | *Prosopis juliflora (Sw.) DC.* | no | no |
| Portugal | insects | 9 | *Wasmannia auropunctata (Roger, 1863)* | yes | no |
| Portugal | other | 2 | *Corvus splendens Viellot, 1817* | yes | no |
| Portugal | other | 7 | *Pycnonotus cafer (Linnaeus, 1766)* | no | no |
| Romania | plants | 7 | *Parthenium hysterophorus L.* | no | no |
| Romania | plants | 16 | *Prosopis juliflora (Sw.) DC.* | no | no |
| Slovakia | all | 6 | *Myriophyllum aquaticum (Vell.) Verdc.* | no | no |
| Slovakia | all | 18 | *Ludwigia grandiflora (Michx.) Greuter & Burdet* | no | no |
| Slovakia | plants | 5 | *Myriophyllum aquaticum (Vell.) Verdc.* | no | no |
| Slovakia | plants | 17 | *Ludwigia grandiflora (Michx.) Greuter & Burdet* | no | no |
| Slovakia | other | 5 | *Castor canadensis Kuhl, 1820* | no | no |
| Slovakia | other | 9 | *Eriocheir sinensis H. Milne Edwards, 1854* | no | yes |
| Slovakia | other | 12 | *Orconectes limosus Rafinesque, 1817* | no | yes |
| Slovakia | other | 17 | *Pacifastacus leniusculus Dana, 1852* | no | yes |
| Slovenia | all | 19 | *Perccottus glenii Dybowski, 1877* | no | no |
| Slovenia | plants | 5 | *Crassula helmsii (Kirk) Cockayne* | no | no |
| Slovenia | other | 2 | *Perccottus glenii Dybowski, 1877* | no | no |
| Slovenia | other | 6 | *Castor canadensis Kuhl, 1820* | no | no |
| Slovenia | other | 7 | *Neogale vison (Schreber, 1777)* | yes | yes |
| Slovenia | other | 11 | *Eriocheir sinensis H. Milne Edwards, 1854* | no | yes |
| Slovenia | other | 14 | *Orconectes limosus Rafinesque, 1817* | no | yes |
| Spain | all | 20 | *Perccottus glenii Dybowski, 1877* | no | no |
| Spain | other | 14 | *Perccottus glenii Dybowski, 1877* | no | yes |
| Spain | other | 16 | *Nyctereutes procyonoides Gray, 1834 (*1)* | yes | yes |
| Sweden | all | 14 | *Orconectes limosus Rafinesque, 1817* | no | no |
| Sweden | all | 15 | *Castor canadensis Kuhl, 1820* | no | no |
| Sweden | all | 16 | *Perccottus glenii Dybowski, 1877* | no | no |
| Sweden | all | 19 | *Pseudorasbora parva Temminck & Schlegel, 1846* | no | yes |
| Sweden | plants | 5 | *Myriophyllum aquaticum (Vell.) Verdc.* | no | no |
| Sweden | other | 5 | *Orconectes limosus Rafinesque, 1817* | no | yes |
| Sweden | other | 6 | *Castor canadensis Kuhl, 1820* | no | no |
| Sweden | other | 7 | *Perccottus glenii Dybowski, 1877* | no | yes |
| Sweden | other | 10 | *Pseudorasbora parva Temminck & Schlegel, 1846* | no | yes |
| Sweden | other | 16 | *Corvus splendens Viellot, 1817* | yes | no |

### EPPO member countries and the A1, A2 and Alert lists

51 places, 204 sealed lists, 3,947 picks. Each simple rule is ranked on the same place, group and list length, over the same candidates.

| Method | Picks on an EPPO list | Place-and-species pairs | Distinct species | Places with at least one |
| --- | --- | --- | --- | --- |
| STOWAWAY (graph) | 595 | **402** | 56 | 51 |
| Size rule | 367 | **304** | 26 | 51 |
| Neighbour rule | 385 | **297** | 31 | 51 |
| Random picks from the same candidates (expected) | 38.6 | | | |

A pick counts once per list; a species on a place's list for all species and on its group list is one place-and-species pair. Picks GBIF could not be asked about (no GBIF key): graph 19, size rule 0, neighbour rule 0.

EPPO-listed organisms on the sealed lists (56): *'Candidatus Liberibacter solanacearum'*, *Aleurocanthus spiniferus*, *Ambrosia confertiflora*, *Anastrepha ludens*, *Anoplophora chinensis*, *Anoplophora glabripennis*, *Anthonomus eugenii*, *Anthonomus grandis*, *Baccharis halimifolia*, *Bactrocera tryoni*, *Bactrocera zonata*, *Bemisia tabaci*, *Cacyreus marshalli*, *Cardiospermum grandiflorum*, *Ceratitis capitata*, *Ceratitis rosa*, *Crassula helmsii*, *Daktulosphaira vitifoliae*, *Diabrotica virgifera virgifera*, *Diaphorina citri*, *Drosophila suzukii*, *Dryocosmus kuriphilus*, *Erwinia amylovora*, *Frankliniella occidentalis*, *Globodera pallida*, *Globodera rostochiensis*, *Homalodisca vitripennis*, *Hydrocotyle ranunculoides*, *Lecanosticta acicola*, *Leptinotarsa decemlineata*, *Liriomyza huidobrensis*, *Lopholeucaspis japonica*, *Ludwigia grandiflora*, *Ludwigia peploides*, *Maconellicoccus hirsutus*, *Neltuma juliflora*, *Parthenium hysterophorus*, *Paulownia tomentosa*, *Paysandisia archon*, *Phthorimaea absoluta*, *Phytophthora ramorum*, *Pistia stratiotes*, *Pomacea canaliculata*, *Pontederia crassipes*, *Potyvirus plumpoxi*, *Rhagoletis cingulata*, *Rhynchophorus ferrugineus*, *Salvinia molesta*, *Scirtothrips dorsalis*, *Senecio angulatus*, *Solanum elaeagnifolium*, *Sporobolus vaginiflorus*, *Thrips palmi*, *Trachymela sloanei*, *Trichoferus campestris*, *Trogoderma granarium*.

EPPO-listed organisms on the size rule lists (26): *Anoplophora glabripennis*, *Bemisia tabaci*, *Cacyreus marshalli*, *Daktulosphaira vitifoliae*, *Diabrotica virgifera virgifera*, *Drosophila suzukii*, *Dryocosmus kuriphilus*, *Erwinia amylovora*, *Frankliniella occidentalis*, *Globodera pallida*, *Globodera rostochiensis*, *Leptinotarsa decemlineata*, *Liriomyza huidobrensis*, *Liriomyza trifolii*, *Maconellicoccus hirsutus*, *Opogona sacchari*, *Paysandisia archon*, *Phthorimaea absoluta*, *Pistia stratiotes*, *Pomacea canaliculata*, *Pontederia crassipes*, *Potyvirus plumpoxi*, *Rhagoletis cingulata*, *Rhynchophorus ferrugineus*, *Thrips palmi*, *Trogoderma granarium*.

EPPO-listed organisms on the neighbour rule lists (31): *Ambrosia trifida*, *Anoplophora glabripennis*, *Bactrocera zonata*, *Bemisia tabaci*, *Cacyreus marshalli*, *Daktulosphaira vitifoliae*, *Diabrotica virgifera virgifera*, *Drosophila suzukii*, *Dryocosmus kuriphilus*, *Erwinia amylovora*, *Frankliniella occidentalis*, *Globodera pallida*, *Globodera rostochiensis*, *Leptinotarsa decemlineata*, *Liriomyza huidobrensis*, *Liriomyza trifolii*, *Maconellicoccus hirsutus*, *Microstegium vimineum*, *Neltuma juliflora*, *Opogona sacchari*, *Paysandisia archon*, *Phthorimaea absoluta*, *Phytophthora ramorum*, *Pontederia crassipes*, *Potyvirus plumpoxi*, *Rhagoletis cingulata*, *Rhynchophorus ferrugineus*, *Solanum elaeagnifolium*, *Thrips palmi*, *Trichoferus campestris*, *Trogoderma granarium*.

## Part 2. Ahead of the authorities

### The EU's Union list

A species counts as flagged when one of its STOWAWAY taxa is in a method's top list, in the sealed capsule, for at least one EU member state where it had not yet been recorded under any of its names. Every Union species was listed in 2016 or later, so every flag here came at least six years before the listing.

| Capsule | Listed after it | Matched to a STOWAWAY species | Recorded somewhere by then | Could be flagged (EU-27) | Graph, top 20 | Size rule, top 20 | Neighbour rule, top 20 | Graph, top 100 | Size, top 100 | Neighbour, top 100 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2000 | 114 | 110 | 103 | 100 | **13** | 5 | 19 | 41 | 20 | 27 |
| 2010 | 114 | 110 | 109 | 107 | **17** | 5 | 18 | 39 | 20 | 30 |

Every Union-list species the 2000 capsule's top 20 named for at least one member state:

- *Orconectes limosus Rafinesque, 1817*, listed 2016 (Implementing Regulation 2016/1141), already recorded in 9 of 27 member states by 2000: Finland (#3, no first record there yet). Neither simple rule flagged it.
- *Perccottus glenii Dybowski, 1877*, listed 2016 (Implementing Regulation 2016/1141), already recorded in 5 of 27 member states by 2000: Germany (#12, no first record there yet); Finland (#14, no first record there yet); Romania (#19, no first record there yet). Neither simple rule flagged it.
- *Threskiornis aethiopicus Latham, 1790*, listed 2016 (Implementing Regulation 2016/1141), already recorded in 7 of 27 member states by 2000: Poland (#4, no first record there yet); Malta (#6, no first record there yet). Neither simple rule flagged it.
- *Alopochen aegyptiacus Linnaeus, 1766*, listed 2017 (Implementing Regulation 2017/1263), already recorded in 9 of 27 member states by 2000: Poland (#17, no first record there yet). Neither simple rule flagged it.
- *Pistia stratiotes L.*, listed 2022 (Implementing Regulation 2022/1203), already recorded in 6 of 27 member states by 2000: Ireland (#12, no first record there yet). Neither simple rule flagged it.
- *Pycnonotus cafer (Linnaeus, 1766)*, listed 2022 (Implementing Regulation 2022/1203), already recorded in 1 of 27 member states by 2000: Portugal (#2, no first record there yet); Netherlands (#3, no first record there yet); Belgium (#6, no first record there yet); Poland (#10, no first record there yet). Neither simple rule flagged it.
- *Wasmannia auropunctata (Roger, 1863)*, listed 2022 (Implementing Regulation 2022/1203), already recorded in 0 of 27 member states by 2000: Denmark (#13, no first record there yet). Neither simple rule flagged it.
- *Corvus splendens Viellot, 1817*, listed 2016 (Implementing Regulation 2016/1141), already recorded in 5 of 27 member states by 2000: Belgium (#3, first recorded there 2004); Germany (#6, no first record there yet); Poland (#7, first recorded there 2002); Portugal (#13, no first record there yet); and 1 more. The size rule and neighbour rule also flagged it.
- *Eichhornia crassipes (Martius) Solms*, listed 2016 (Implementing Regulation 2016/1141), already recorded in 10 of 27 member states by 2000: Ireland (#8, no first record there yet). The size rule also flagged it.
- *Procyon lotor Linnaeus, 1758*, listed 2016 (Implementing Regulation 2016/1141), already recorded in 13 of 27 member states by 2000: Romania (#3, no first record there yet); Lithuania (#11, no first record there yet). The neighbour rule also flagged it.
- *Pseudorasbora parva Temminck & Schlegel, 1846*, listed 2016 (Implementing Regulation 2016/1141), already recorded in 15 of 27 member states by 2000: Latvia (#14, no first record there yet). The neighbour rule also flagged it.
- *Acridotheres tristis Linnaeus, 1766*, listed 2019 (Implementing Regulation 2019/1262), already recorded in 4 of 27 member states by 2000: Cyprus (#1, no first record there yet); Belgium (#2, no first record there yet); France (#2, no first record there yet); Greece (#2, no first record there yet); and 11 more. The size rule and neighbour rule also flagged it.
- *Ailanthus altissima (Mill.) Swingle*, listed 2019 (Implementing Regulation 2019/1262), already recorded in 13 of 27 member states by 2000: Ireland (#5, no first record there yet). The neighbour rule also flagged it.

Every Union-list species the 2000 capsule could have flagged, with the number of member states where each method had it in its top 20:

| Species (as listed) | Listed | Already recorded in (of 27) | Graph | Size | Neighbour | Where the graph had it (rank) |
| --- | --- | --- | --- | --- | --- | --- |
| *Baccharis halimifolia L.* | 2016 | 3 | 0 | 0 | 0 |  |
| *Cabomba caroliniana Gray* | 2016 | 5 | 0 | 0 | 0 |  |
| *Callosciurus erythraeus Pallas, 1779* | 2016 | 2 | 0 | 0 | 0 |  |
| *Corvus splendens Viellot, 1817* | 2016 | 5 | 5 | 17 | 1 | Belgium (#3, first recorded there 2004); Germany (#6, no first record there yet); Poland (#7, first recorded there 2002); Portugal (#13, no first record there yet); and 1 more |
| *Eichhornia crassipes (Martius) Solms* | 2016 | 10 | 1 | 11 | 0 | Ireland (#8, no first record there yet) |
| *Eriocheir sinensis H. Milne Edwards, 1854* | 2016 | 17 | 0 | 0 | 5 |  |
| *Heracleum persicum Fischer* | 2016 | 3 | 0 | 0 | 0 |  |
| *Heracleum sosnowskyi Mandenova* | 2016 | 5 | 0 | 0 | 0 |  |
| *Herpestes javanicus É. Geoffroy Saint-Hilaire, 1818* | 2016 | 1 | 0 | 0 | 0 |  |
| *Hydrocotyle ranunculoides L. f.* | 2016 | 3 | 0 | 0 | 0 |  |
| *Lagarosiphon major (Ridley) Moss* | 2016 | 5 | 0 | 0 | 0 |  |
| *Lithobates (Rana) catesbeianus Shaw, 1802* | 2016 | 7 | 0 | 0 | 0 |  |
| *Ludwigia grandiflora (Michx.) Greuter & Burdet* | 2016 | 3 | 0 | 0 | 0 |  |
| *Ludwigia peploides (Kunth) P.H. Raven* | 2016 | 2 | 0 | 0 | 0 |  |
| *Lysichiton americanus Hultén and St. John* | 2016 | 2 | 0 | 0 | 0 |  |
| *Muntiacus reevesi Ogilby, 1839* | 2016 | 3 | 0 | 0 | 0 |  |
| *Myocastor coypus Molina, 1782* | 2016 | 10 | 0 | 0 | 2 |  |
| *Myriophyllum aquaticum (Vell.) Verdc.* | 2016 | 9 | 0 | 0 | 0 |  |
| *Nasua nasua Linnaeus, 1766* | 2016 | 0 | 0 | 0 | 0 |  |
| *Orconectes limosus Rafinesque, 1817* | 2016 | 9 | 1 | 0 | 0 | Finland (#3, no first record there yet) |
| *Orconectes virilis Hagen, 1870* | 2016 | 2 | 0 | 0 | 0 |  |
| *Oxyura jamaicensis Gmelin, 1789* | 2016 | 13 | 0 | 0 | 4 |  |
| *Pacifastacus leniusculus Dana, 1852* | 2016 | 16 | 0 | 0 | 0 |  |
| *Parthenium hysterophorus L.* | 2016 | 2 | 0 | 0 | 0 |  |
| *Perccottus glenii Dybowski, 1877* | 2016 | 5 | 3 | 0 | 0 | Germany (#12, no first record there yet); Finland (#14, no first record there yet); Romania (#19, no first record there yet) |
| *Persicaria perfoliata (L.) H. Gross* | 2016 | 0 | 0 | 0 | 0 |  |
| *Procambarus clarkii Girard, 1852* | 2016 | 7 | 0 | 0 | 0 |  |
| *Procyon lotor Linnaeus, 1758* | 2016 | 13 | 2 | 0 | 5 | Romania (#3, no first record there yet); Lithuania (#11, no first record there yet) |
| *Pseudorasbora parva Temminck & Schlegel, 1846* | 2016 | 15 | 1 | 0 | 3 | Latvia (#14, no first record there yet) |
| *Pueraria montana (Lour.) Merr. var. lobata (Willd.)* | 2016 | 1 | 0 | 0 | 0 |  |
| *Sciurus carolinensis Gmelin, 1788* | 2016 | 3 | 0 | 0 | 0 |  |
| *Sciurus niger Linnaeus, 1758* | 2016 | 0 | 0 | 0 | 0 |  |
| *Tamias sibiricus Laxmann, 1769* | 2016 | 7 | 0 | 0 | 0 |  |
| *Threskiornis aethiopicus Latham, 1790* | 2016 | 7 | 2 | 0 | 0 | Poland (#4, no first record there yet); Malta (#6, no first record there yet) |
| *Trachemys scripta Schoepff, 1792* | 2016 | 14 | 0 | 0 | 3 |  |
| *Alopochen aegyptiacus Linnaeus, 1766* | 2017 | 9 | 1 | 0 | 0 | Poland (#17, no first record there yet) |
| *Alternanthera philoxeroides (Mart.) Griseb.* | 2017 | 1 | 0 | 0 | 0 |  |
| *Asclepias syriaca L.* | 2017 | 11 | 0 | 0 | 0 |  |
| *Elodea nuttallii (Planch.) St. John* | 2017 | 14 | 0 | 0 | 0 |  |
| *Gunnera tinctoria (Molina) Mirbel* | 2017 | 1 | 0 | 0 | 0 |  |
| *Heracleum mantegazzianum Sommier & Levier* | 2017 | 14 | 0 | 0 | 4 |  |
| *Impatiens glandulifera Royle* | 2017 | 19 | 0 | 0 | 7 |  |
| *Microstegium vimineum (Trin.) A. Camus* | 2017 | 0 | 0 | 0 | 0 |  |
| *Myriophyllum heterophyllum Michaux* | 2017 | 3 | 0 | 0 | 0 |  |
| *Nyctereutes procyonoides Gray, 1834 (*1)* | 2017 | 20 | 0 | 0 | 6 |  |
| *Ondatra zibethicus Linnaeus, 1766* | 2017 | 22 | 0 | 0 | 4 |  |
| *Pennisetum setaceum (Forssk.) Chiov.* | 2017 | 1 | 0 | 0 | 0 |  |
| *Acacia saligna (Labill.) H.L.Wendl.* | 2019 | 3 | 0 | 0 | 0 |  |
| *Acridotheres tristis Linnaeus, 1766* | 2019 | 4 | 15 | 23 | 1 | Cyprus (#1, no first record there yet); Belgium (#2, no first record there yet); France (#2, no first record there yet); Greece (#2, no first record there yet); and 11 more |
| *Ailanthus altissima (Mill.) Swingle* | 2019 | 13 | 1 | 0 | 7 | Ireland (#5, no first record there yet) |
| *Andropogon virginicus L.* | 2019 | 0 | 0 | 0 | 0 |  |
| *Arthurdendyus triangulatus (Dendy, 1894) Jones & Gerard (1999)* | 2019 | 1 | 0 | 0 | 0 |  |
| *Cardiospermum grandiflorum Sw.* | 2019 | 1 | 0 | 0 | 0 |  |
| *Cortaderia jubata (Lemoine ex Carrière) Stapf* | 2019 | 1 | 0 | 0 | 0 |  |
| *Ehrharta calycina Sm.* | 2019 | 2 | 0 | 0 | 0 |  |
| *Gymnocoronis spilanthoides (D.Don ex Hook. & Arn.) DC.* | 2019 | 1 | 0 | 0 | 0 |  |
| *Humulus scandens (Lour.) Merr.* | 2019 | 6 | 0 | 0 | 0 |  |
| *Lepomis gibbosus Linnaeus, 1758* | 2019 | 14 | 0 | 0 | 0 |  |
| *Lespedeza cuneata (Dum.Cours.) G.Don* | 2019 | 0 | 0 | 0 | 0 |  |
| *Prosopis juliflora (Sw.) DC.* | 2019 | 0 | 0 | 0 | 0 |  |
| *Salvinia molesta D.S. Mitch.* | 2019 | 2 | 0 | 0 | 0 |  |
| *Ameiurus melas (Rafinesque, 1820)* | 2022 | 10 | 0 | 0 | 0 |  |
| *Axis axis (Erxleben, 1777)* | 2022 | 5 | 0 | 0 | 0 |  |
| *Callosciurus finlaysonii (Horsfield, 1823)* | 2022 | 1 | 0 | 0 | 0 |  |
| *Celastrus orbiculatus Thunb.* | 2022 | 2 | 0 | 0 | 0 |  |
| *Channa argus (Cantor, 1842)* | 2022 | 2 | 0 | 0 | 0 |  |
| *Fundulus heteroclitus (Linnaeus, 1766)* | 2022 | 2 | 0 | 0 | 0 |  |
| *Gambusia affinis (Baird & Girard, 1853)* | 2022 | 9 | 0 | 17 | 1 |  |
| *Gambusia holbrooki Girard, 1859* | 2022 | 11 | 0 | 16 | 1 |  |
| *Hakea sericea Schrad. & J.C.Wendl.* | 2022 | 2 | 0 | 0 | 0 |  |
| *Koenigia polystachya (Wall. ex Meisn.) T.M.Schust. & Reveal* | 2022 | 4 | 0 | 0 | 0 |  |
| *Lampropeltis getula (Linnaeus, 1766)* | 2022 | 0 | 0 | 0 | 0 |  |
| *Limnoperna fortunei (Dunker, 1857)* | 2022 | 0 | 0 | 0 | 0 |  |
| *Morone americana (Gmelin, 1789)* | 2022 | 0 | 0 | 0 | 0 |  |
| *Pistia stratiotes L.* | 2022 | 6 | 1 | 0 | 0 | Ireland (#12, no first record there yet) |
| *Pycnonotus cafer (Linnaeus, 1766)* | 2022 | 1 | 4 | 0 | 0 | Portugal (#2, no first record there yet); Netherlands (#3, no first record there yet); Belgium (#6, no first record there yet); Poland (#10, no first record there yet) |
| *Solenopsis geminata (Fabricius, 1804)* | 2022 | 0 | 0 | 0 | 0 |  |
| *Solenopsis richteri Forel, 1909* | 2022 | 0 | 0 | 0 | 0 |  |
| *Wasmannia auropunctata (Roger, 1863)* | 2022 | 0 | 1 | 0 | 0 | Denmark (#13, no first record there yet) |
| *Xenopus laevis (Daudin, 1802)* | 2022 | 3 | 0 | 0 | 0 |  |
| *Acacia mearnsii [as ‘mearnsi’] De Wild., Pl. Bequaert. 3: 61 (1925)* | 2025 | 2 | 0 | 0 | 0 |  |
| *Acridotheres cristatellus (Linnaeus, 1758)* | 2025 | 3 | 0 | 0 | 0 |  |
| *Asterias amurensis Lutken, 1871* | 2025 | 0 | 0 | 0 | 0 |  |
| *Bipalium kewense Moseley, 1868* | 2025 | 2 | 0 | 0 | 0 |  |
| *Broussonetia papyrifera (L.) L'Hér ex Vent.* | 2025 | 5 | 0 | 0 | 0 |  |
| *Castor canadensis Kuhl, 1820* | 2025 | 6 | 0 | 0 | 0 |  |
| *Cervus nippon Temminck, 1838* | 2025 | 10 | 0 | 0 | 1 |  |
| *Cherax destructor Clark, 1936* | 2025 | 2 | 0 | 0 | 0 |  |
| *Cipangopaludina chinensis (Gray 1834)* | 2025 | 0 | 0 | 0 | 0 |  |
| *Crassula helmsii (Kirk) Cockayne* | 2025 | 4 | 0 | 0 | 0 |  |
| *Delairea odorata Lem.* | 2025 | 2 | 0 | 0 | 0 |  |
| *Faxonius immunis (Hagen, 1870)* | 2025 | 1 | 0 | 0 | 0 |  |
| *Marisa cornuarietis (Linnaeus 1758)* | 2025 | 0 | 0 | 0 | 0 |  |
| *Misgurnus anguillicaudatus (Cantor, 1842)* | 2025 | 4 | 0 | 0 | 0 |  |
| *Nanozostera japonica (Ascherson & Graebner) Tomlinson & Posluszny, 2001* | 2025 | 0 | 0 | 0 | 0 |  |
| *Neogale vison (Schreber, 1777)* | 2025 | 23 | 0 | 0 | 3 |  |
| *Platydemus manokwari de Beauchamp, 1963* | 2025 | 0 | 0 | 0 | 0 |  |
| *Reynoutria japonica Houtt.* | 2025 | 18 | 0 | 0 | 2 |  |
| *Reynoutria sachalinensis (F. Schmidt) Nakai* | 2025 | 16 | 0 | 0 | 3 |  |
| *Reynoutria × bohemica Chrtek & Chrtková* | 2025 | 12 | 0 | 0 | 0 |  |

### EPPO's lists

The same question for every pest EPPO first put on its A1, A2 or Alert list after the capsule year (whether still listed or since removed), over EPPO's member countries.

| Capsule | Listed after it | Matched to a STOWAWAY species | Recorded somewhere by then | Could be flagged (EPPO members) | Graph, top 20 | Size rule, top 20 | Neighbour rule, top 20 | Graph, top 100 | Size, top 100 | Neighbour, top 100 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2000 | 351 | 198 | 158 | 154 | **3** | 1 | 0 | 18 | 5 | 10 |
| 2010 | 216 | 120 | 107 | 105 | **5** | 0 | 0 | 15 | 1 | 5 |

Named by the 2000 capsule's top 20: *Phyllonorycter issikii* (EPPO 2003): Estonia (#2, first recorded there 2003); Germany (#8, first recorded there 2001); Belgium (#12, no first record there yet); and 4 more; *Pontederia crassipes* (EPPO 2008): Ireland (#8, no first record there yet); *Pistia stratiotes* (EPPO 2017): Ireland (#12, no first record there yet).

Named by the 2010 capsule's top 20: *Aproceros leucopoda* (EPPO 2011): France (#1, no first record there yet); Bulgaria (#2, no first record there yet); Switzerland (#3, no first record there yet); and 13 more; *Ludwigia grandiflora* (EPPO 2011): Slovakia (#17, no first record there yet); *Thaumastocoris peregrinus* (EPPO 2012): Italy (#20, first recorded there 2011); Switzerland (#20, no first record there yet); *Phytophthora ramorum* (EPPO 2013): Netherlands (#7, no first record there yet); Denmark (#9, no first record there yet); Estonia (#18, no first record there yet); and 3 more; *Pomacea canaliculata* (EPPO 2018): Romania (#13, no first record there yet).

## Matching names

Species are matched by scientific name, normalised: case, accents, quotes and authors dropped, subgenus brackets dropped. A species listed below species rank (a subspecies or variety) also matches a record of the bare species; a forma, pathovar or lineage never does. Each official entry is matched, in this order, on the name as listed; failing that, on synonyms the source itself gives (the regulation's brackets and later renamings, EASIN's synonyms, EPPO's other scientific names); failing that, on GBIF's backbone (the same key, the accepted name, or a synonym GBIF gives). The first step that finds a STOWAWAY species wins. A STOWAWAY species named by two entries goes to one of them (the exact name first), so no pick counts twice.

| List | Entries | Matched | On the name as listed | On a synonym the source gives | Through GBIF | Not in STOWAWAY's data |
| --- | --- | --- | --- | --- | --- | --- |
| EU Union list | 114 | 110 | 102 | 8 | 0 | 4 |
| EPPO A1, A2 and Alert lists (current) | 504 | 214 | 196 | 17 | 1 | 290 |

Union-list species not found in STOWAWAY's data (4): *Brachyponera chinensis (Emery, 1895)*, *Misgurnus bipartitus (Sauvage & Dabry de Thiersant, 1874)*, *Obama nungara Carbayo, Álvarez-Presas, Jones & Riutort, 2016*, *Vespa mandarinia Smith, 1852*.

EPPO-listed organisms not found (290), most of them viruses, bacteria, fungi and North American forest pests that FirstRecords has no foreign record of: *'Candidatus Liberibacter africanus'*, *'Candidatus Liberibacter americanus'*, *'Candidatus Liberibacter asiaticus'*, *'Candidatus Phytoplasma americanum'*, *'Candidatus Phytoplasma cocostanzaniae’*, *'Candidatus Phytoplasma phoenicium'*, *Acleris gloverana*, *Acleris variana*, *Acrobasis pirivorella*, *Agrilus anxius*, *Agrilus bilineatus*, *Agrilus fleischeri*, *Alphanucleorhabdovirus tuberosum*, *Alternaria mali*, *Amrasca biguttula*, *Anastrepha fraterculus*, *Anisogramma anomala*, *Anoplophora horsfieldii*, *Anthonomus bisignifer*, *Anthonomus signatus*, *Apiosporina morbosa*, *Apriona cinerea*, *Apriona germari*, *Apriona rugicollis*, *Arceuthobium abietinum*, *Arceuthobium americanum*, *Arceuthobium campylopodum*, *Arceuthobium douglasii*, *Arceuthobium laricis*, *Arceuthobium occidentale*, *Arceuthobium pusillum*, *Arceuthobium tsugense*, *Arceuthobium vaginatum*, *Arceuthobium vaginatum subsp. cryptopodum*, *Atropellis pinicola*, *Atropellis piniphila*, *Bactrocera carambolae*, *Bactrocera caryeae*, *Bactrocera kandiensis*, *Bactrocera minax*, *Bactrocera occipitalis*, *Bactrocera pyrifoliae*, *Badnavirus tessellocitri*, *Beet leaf curl virus*, *Begomovirus birdi*, *Begomovirus coheni*, *Begomovirus costai*, *Begomovirus cucurbitapeponis*, *Begomovirus solanumflavusardiniaense*, *Begomovirus solanumvariati*, *Biscogniauxia rosacearum*, *Blunervirus solani*, *Carlavirus vaccinii*, *Caulimovirus venafragariae*, *Ceratocystis ficicola*, *Ceratothripoides brunneus*, *Ceratothripoides claratris*, *Cercospora janseana*, *Cheravirus avii*, *Chionaspis pinifoliae*, *Chloridea virescens*, *Choristoneura conflictana*, *Choristoneura fumiferana*, *Choristoneura occidentalis occidentalis*, *Choristoneura rosaceana*, *Chrysobothris femorata*, *Chrysobothris mali*, *Chrysomyxa arctostaphyli*, *Citrus blight agent*, *Citrus leprosis disease*, *Clavibacter nebraskensis*, *Cocadviroid cadangi*, *Cocadviroid rimocitri*, *Coguvirus citrulli*, *Coguvirus henanense*, *Colletotrichum gossypii*, *Comovirus andesense*, *Coniferiporia weirii*, *Conotrachelus nenuphar*, *Crinivirus contagichlorosis*, *Crinivirus cucurbitae*, *Crinivirus lactucaflavi*, *Crinivirus tomatichlorosis*, *Cronartium coleosporioides*, *Cronartium comandrae*, *Cronartium comptoniae*, *Cronartium fusiforme*, *Cronartium himalayense*, *Cronartium kamtschaticum*, *Cronartium quercuum*, *Cryphonectria carpinicola*, *Curtobacterium flaccumfaciens pv. flaccumfaciens*, *Cylas puncticollis*, *Dendroctonus adjunctus*, *Dendroctonus brevicomis*, *Dendroctonus frontalis*, *Dendroctonus ponderosae*, *Dendroctonus pseudotsugae*, *Dendroctonus rufipennis*, *Dendrolimus sibiricus*, *Dendrolimus superans*, *Diabrotica barberi*, *Diabrotica speciosa*, *Diabrotica undecimpunctata howardi*, *Diabrotica undecimpunctata undecimpunctata*, *Diabrotica virgifera zeae*, *Diplodia bulgarica*, *Dryocoetes confusus*, *Emaravirus rosae*, *Epitrix papa*, *Epitrix subcrinita*, *Epitrix tuberis*, *Erthesina fullo*, *Euphranta canadensis*, *Euphranta japonica*, *Eutetranychus banksi*, *Euzophera semifuneralis*, *Fusarium circinatum*, *Fusarium euwallaceae*, *Fusarium foetens*, *Fusarium oxysporum f. sp. albedinis*, *Geosmithia morbida*, *Gnathotrichus sulcatus*, *Gonipterus gibberus*, *Gonipterus scutellatus species complex*, *Grablovirus vitis*, *Grapholita packardi*, *Grapholita prunivora*, *Gymnandrosoma aurantianum*, *Gymnosporangium asiaticum*, *Gymnosporangium clavipes*, *Gymnosporangium globosum*, *Gymnosporangium juniperi-virginianae*, *Gymnosporangium yamadae*, *Helicoverpa zea*, *Heterobasidion irregulare*, *Ilarvirus APLPV*, *Ipomovirus cucumisvenaflavi*, *Ips calligraphus*, *Ips confusus*, *Ips hauseri*, *Ips lecontei*, *Ips pini*, *Ips plastographus*, *Ips subelongatus*, *Lagria villosa*, *Lepidosaphes ussuriensis*, *Leucinodes africensis*, *Leucinodes pseudorbonalis*, *Leucinodes rimavallis*, *Limonius californicus*, *Litylenchus crenatae*, *Lymantria mathura*, *Malacosoma americanum*, *Malacosoma disstria*, *Malacosoma parallela*, *Margarodes prieskaensis*, *Margarodes vitis*, *Margarodes vredendalensis*, *Melampsora farlowii*, *Melanotus communis*, *Meloidogyne enterolobii*, *Meloidogyne ethiopica*, *Meloidogyne graminicola*, *Meloidogyne luci*, *Meloidogyne mali*, *Monilinia fructicola*, *Monochamus carolinensis*, *Monochamus maculosus*, *Monochamus marmorator*, *Monochamus nitens*, *Monochamus notatus*, *Monochamus obtusus*, *Monochamus scutellatus*, *Monochamus titillator*, *Mycodiella laricis-leptolepidis*, *Myriophyllum rubricaule*, *Nacobbus aberrans sensu lato*, *Naupactus xanthographus*, *Nemorimyza maculosa*, *Neoleucinodes elegantalis*, *Nepovirus myrtilli*, *Nepovirus nicotianae*, *Nepovirus persicae*, *Nepovirus rubi*, *Nepovirus solani*, *Oemona hirta*, *Oligonychus perditus*, *Orgyia leucostigma*, *Orgyia pseudotsugata*, *Orthotospovirus chrysanthinecrocaulis*, *Orthotospovirus citrullomaculosi*, *Orthotospovirus tomatomaculae*, *Palm lethal yellowing type syndromes*, *Peach rosette phytoplasma*, *Peach yellows phytoplasma*, *Phialophora cinerescens*, *Phyllocoptes fructiphilus*, *Phyllosticta citricarpa*, *Phyllosticta solitaria*, *Phymatotrichopsis omnivora*, *Pissodes nemorensis*, *Pissodes strobi*, *Pissodes terminalis*, *Platynota stultana*, *Plenodomus tracheiphilus*, *Pospiviroid fusituberis*, *Pospiviroid impedichrysanthemi*, *Potato deforming mosaic virus (Argentina)*, *Potato yellowing virus*, *Potexvirus pepini*, *Premnotrypes latithorax*, *Premnotrypes suturicallus*, *Premnotrypes vorax*, *Prodiplosis longifila*, *Pseudocercospora angolensis*, *Pseudocercospora pini-densiflorae*, *Pseudomonas syringae pv. actinidiae*, *Pseudomonas syringae pv. persicae*, *Pseudopityophthorus minutissimus*, *Pseudopityophthorus pruinosus*, *Puccinia hemerocallidis*, *Puccinia pittieriana*, *Pyricularia oryzae Triticum lineage*, *Radopholus similis*, *Radopholus similis citrus race*, *Ralstonia pseudosolanacearum*, *Ralstonia solanacearum species complex*, *Ralstonia syzygii*, *Raspberry leaf curl virus*, *Resseliella citrifrugis*, *Rhagoletis fausta*, *Rhagoletis indifferens*, *Rhagoletis mendax*, *Rhynchophorus palmarum*, *Sadwavirus citri*, *Scirtothrips aurantii*, *Scirtothrips citri*, *Scolytus morawitzi*, *Senecio brasiliensis*, *Septoria malagutii*, *Sirex ermak*, *Sphaerulina musiva*, *Spodoptera eridania*, *Spodoptera frugiperda*, *Spodoptera ornithogalli*, *Spodoptera praefica*, *Stagonosporopsis andigena*, *Stagonosporopsis chrysanthemi*, *Stagonosporopsis crystalliniformis*, *Stegophora ulmea*, *Stenocarpella macrospora*, *Stenocarpella maydis*, *Strobilomyia viaria*, *Tepovirus tafsolani*, *Tetranychus evansi*, *Tetranychus mexicanus*, *Thecaphora solani*, *Tobacco streak ilarvirus potato strain*, *Tobamovirus fructirugosum*, *Toumeyella parvicornis*, *Trichoderma afroharzianum*, *Trichovirus persicae*, *Trirachys sartus*, *Tymovirus latandigenum*, *Tymovirus mosandigenum*, *Vascular streak dieback agent*, *Verticillium nonalfalfae hop strains*, *Xanthomonas arboricola pv. corylina*, *Xanthomonas arboricola pv. pruni*, *Xanthomonas axonopodis pv. poinsettiicola*, *Xanthomonas citri pv. aurantifolii*, *Xanthomonas citri pv. citri*, *Xanthomonas citri pv. fuscans*, *Xanthomonas euvesicatoria pv. allii*, *Xanthomonas euvesicatoria pv. euvesicatoria*, *Xanthomonas hortorum pv. gardneri*, *Xanthomonas oryzae pv. oryzae*, *Xanthomonas oryzae pv. oryzicola*, *Xanthomonas phaseoli pv. dieffenbachiae*, *Xanthomonas phaseoli pv. phaseoli*, *Xanthomonas translucens pv. translucens*, *Xiphinema americanum sensu stricto*, *Xiphinema bricolense*, *Xiphinema californicum*, *Xylotrechus altaicus*, *Xylotrechus namanganensis*, *Xylotrechus pyrrhoderus*, *Zeugodacus cucumis*, *‘Candidatus Phytoplasma palmicola’*.

## Places

EU: the 27 member states, all places in FirstRecords (Austria, Belgium, Bulgaria, Croatia, Cyprus, Czech Republic, Denmark, Estonia, Finland, France, Germany, Greece, Hungary, Ireland, Italy, Latvia, Lithuania, Luxembourg, Malta, Netherlands, Poland, Portugal, Romania, Slovakia, Slovenia, Spain, Sweden). Islands and outermost regions that FirstRecords keeps as separate places are left out.

EPPO: 51 of its 52 member countries are places in FirstRecords; not found: Guernsey.

## Read this with care

- **A first record is a detection, not an arrival.** A species can live somewhere for years before anyone records it, and FirstRecords' coverage after 2010 is thin.
- **Official lists cover only some groups and regions.** The Union list holds 114 species, chosen for their impact and for whether EU-wide action is feasible, not for how likely they are to arrive next, and many were listed because they were already widespread. EPPO's lists are plant pests. Most of STOWAWAY's picks are insects, plants and other organisms no official list tries to cover, so most picks cannot match, for any method.
- **The bar is lenient and the same for every method.** "At least one member state" over 27 states and a top 20 is easy to meet for a species already spreading in Europe; that is why the simple rules are scored on exactly the same bar, and why the neighbour rule does well on it.
- **Set-asides.** Every list leaves out species already recorded in the place, flagged as possibly native there, or with 10 or more GBIF records in that country by the GBIF key FirstRecords gives (the sealed lists' own rule). The site had checked GBIF only for species near the top of its own lists, so GBIF was asked about every species near the top of a simple rule's list too. On top of that, an official species is not counted in a place where GBIF holds 10 or more records of its accepted species, for any method: FirstRecords sometimes carries a GBIF key with no records (the common myna's), and a species already established there is not a forecast.
- **Membership changes.** The United Kingdom helped adopt the 2016, 2017 and 2019 lists but is not counted; EPPO members are today's.
- **Parity.** The capsule lists here are computed as arrays from each capsule's own routes, the formula of `queries/watchlist.cypher`. Checked against Relate on France, Spain and Germany: 2000: 3 of 3 top 20 lists identical, 2010: 3 of 3 top 20 lists identical (the tests check more places).
- **After the fact.** This check was designed after the registered test passed, by the same team, and is reported whatever it shows. The files it reads are hashed in [`validation.json`](validation.json).

## Sources

| Source | Where | Fetched (UTC) | SHA-256 of what was fetched | Reuse |
| --- | --- | --- | --- | --- |
| Implementing Regulation, CELEX 32016R1141 | [eur-lex.europa.eu/legal-content/EN/TXT/](https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:32016R1141) | 2026-12-08 20:25 | `b7da48d3f6fd7cd8…` | EU legal acts and EASIN content: reuse authorised with acknowledgement under Commission Decision 2011/833/EU |
| Implementing Regulation, CELEX 32017R1263 | [eur-lex.europa.eu/legal-content/EN/TXT/](https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:32017R1263) | 2026-12-08 20:25 | `8aeb84789cb98edd…` | EU legal acts and EASIN content: reuse authorised with acknowledgement under Commission Decision 2011/833/EU |
| Implementing Regulation, CELEX 32019R1262 | [eur-lex.europa.eu/legal-content/EN/TXT/](https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:32019R1262) | 2026-12-08 20:25 | `6de9894322d03c2e…` | EU legal acts and EASIN content: reuse authorised with acknowledgement under Commission Decision 2011/833/EU |
| Implementing Regulation, CELEX 32022R1203 | [eur-lex.europa.eu/legal-content/EN/TXT/](https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:32022R1203) | 2026-12-08 20:25 | `4d540aea57e3e141…` | EU legal acts and EASIN content: reuse authorised with acknowledgement under Commission Decision 2011/833/EU |
| Implementing Regulation, CELEX 32025R1422 | [eur-lex.europa.eu/legal-content/EN/TXT/](https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:32025R1422) | 2026-12-08 20:25 | `a37e032afaa63af9…` | EU legal acts and EASIN content: reuse authorised with acknowledgement under Commission Decision 2011/833/EU |
| EASIN catalogue: species of Union concern | [easin.jrc.ec.europa.eu/apixg/catxg/euconcern](https://easin.jrc.ec.europa.eu/apixg/catxg/euconcern) | 2026-12-08 20:25 | `32ee7db51cbe8259…` | EU legal acts and EASIN content: reuse authorised with acknowledgement under Commission Decision 2011/833/EU |
| EU member states | [european-union.europa.eu/principles-countries-history/eu-cou](https://european-union.europa.eu/principles-countries-history/eu-countries_en) | 2026-12-08 20:25 | `58eb839f7afa1895…` | EU legal acts and EASIN content: reuse authorised with acknowledgement under Commission Decision 2011/833/EU |
| EU member states | [european-union.europa.eu/principles-countries-history/eu-cou](https://european-union.europa.eu/principles-countries-history/eu-countries_en?page=1) | 2026-12-08 20:25 | `090db5f2bbfa0db3…` | EU legal acts and EASIN content: reuse authorised with acknowledgement under Commission Decision 2011/833/EU |
| EPPO categorization (A1, A2, Alert lists) | [gd.eppo.int/rppo/EPPO/categorization](https://gd.eppo.int/rppo/EPPO/categorization) | 2026-12-08 20:25 | `3b5ac62c8a99438e…` | EPPO Global Database, (c) EPPO, all rights reserved |
| EPPO member countries | [www.eppo.int/ABOUT_EPPO/eppo_members](https://www.eppo.int/ABOUT_EPPO/eppo_members) | 2026-12-08 20:25 | `5ec263bcd05c9d8b…` | EPPO Global Database, (c) EPPO, all rights reserved |
| EPPO Global Database taxon pages (757): other scientific names | [gd.eppo.int](https://gd.eppo.int) | 2026-12-08 20:32 | `485c22c466e379b1…` | EPPO Global Database, (c) EPPO, all rights reserved |
| GBIF species match and synonyms for 955 official names | [www.gbif.org/species/search](https://www.gbif.org/species/search) | 2026-12-08 20:40 | `e3d8fc793d7aed41…` | GBIF Backbone Taxonomy, GBIF Secretariat, CC BY 4.0 (https://doi.org/10.15468/39omei), via api.gbif.org. |
| GBIF occurrence records by country for 663 taxa, by FirstRecords' GBIF key | [www.gbif.org/occurrence/search](https://www.gbif.org/occurrence/search) | 2026-12-08 21:02 | `3631bc6fdf2385c4…` | GBIF.org occurrence data, counts only |
| GBIF occurrence records by country for the accepted species of 446 taxa an official list names | [www.gbif.org/occurrence/search](https://www.gbif.org/occurrence/search) | 2026-12-08 21:02 | `4f3693d82e3ce111…` | GBIF.org occurrence data, counts only |

How each file was parsed is in [`data/external/README.md`](../data/external/README.md). Refresh with `stowaway validate --fetch` (network, about 15 minutes; official pages change, so numbers can move).
