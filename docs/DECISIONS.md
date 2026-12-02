# Decisions

Short records of choices that shape the project. Newest last.

| # | Date | Decision | Why | Alternatives rejected |
| --- | --- | --- | --- | --- |
| D1 | 2 Dec | Build an invasive-species arrival forecaster | Real data, a checkable forecast, a topic anyone understands, no similar entry | Career skill tree (duplicate exists), etymology graph (not useful enough) |
| D2 | 3 Dec | Learn routes from the sighting history itself | Beats both baselines without trade data; removes a 2.3 GB dependency | CEPII BACI trade flows |
| D3 | 3 Dec | Single-file Relate bundle plus sealed capsules, committed | Judges and agents open the exact file; a capsule can't leak the future | Directory store; in-memory only |
| D4 | 3 Dec | Rebuild the graph in the browser from an export | Relate's WebAssembly build can't open a .rl bundle | A server; a smaller demo graph |
| D5 | 3 Dec | Pre-register the test and tune only on 1980 | So the result can't be bent afterwards | Report the prototype numbers |
| D6 | 3 Dec | Keep flagged "possibly native" species visible, greyed | Hiding them would hide the method's weakness | Silent removal |
| D7 | 3 Dec | Learn routes with Cypher inside Relate; keep numpy as a twin | The whole model then runs in Relate; the twin gives AUC and a cross-check | numpy as the source of truth |
| D8 | 3 Dec | Use GBIF occurrence counts for Today's lists only | Outside evidence of presence without touching the registered test | Apply to the back-test (would need year-bounded counts for every candidate) |
| D9 | 3 Dec | Adopt Astryx for interface components, themed with STOWAWAY tokens | Accessible components and one token layer instead of hand-rolled controls | Keep hand-written CSS components; shadcn/ui |
| D10 | 3 Dec | New features go issue → branch → pull request; small fixes go straight to main | Reviewable history that reads like a product team's | Everything on main |
