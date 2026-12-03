# Do routes need evidence from their own group? (exploratory)

Hits per 100 picks, the registered 30 places.

| Variant | 1990 | 2000 |
| --- | --- | --- |
| Registered model | 8.17 | 5.53 |
| Dropped: routes need 1+ species of their group | 8.13 | 5.53 |
| Re-pruned: routes need 1+ species of their group | 8.07 | 5.37 |
| Dropped: routes need 3+ species of their group | 8.03 | 5.47 |
| Re-pruned: routes need 3+ species of their group | 8.07 | 5.53 |
| Dropped: routes need 5+ species of their group | 8.00 | 5.50 |
| Re-pruned: routes need 5+ species of their group | 7.90 | 5.70 |
| Size rule | 3.47 | 2.07 |
| Neighbour rule | 3.93 | 2.83 |

## Reading it

Most kept routes have little evidence from their own species group; their strength comes from the all-species route between the same two places, by design (each group's routes are smoothed towards it). Requiring a group's own evidence, either by dropping thin routes or by choosing the 40 strongest among routes with evidence, moves hits per 100 by less than 0.3 either way. The registered model stands. The Routes page now hides routes learned from fewer than 3 species of their group, with a switch to show them, because a table of "strongest routes" should not lead with routes whose strength is mostly borrowed.

Reproduce: `python pipeline/scripts/evidence_check.py`.
