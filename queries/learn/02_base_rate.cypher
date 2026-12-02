// Route learning: the global base rate, used to smooth small samples.
// base = all moves / all chances to move, over every ordered pair of places.
MATCH (a:Region)
WITH sum(a.nAll) AS held, count(a) AS places
OPTIONAL MATCH ()-[m:MOVED_ALL]->()
WITH held, places, coalesce(sum(m.v), 0) AS moved
OPTIONAL MATCH ()-[b:BOTH_ALL]->()
WITH held, places, moved, coalesce(sum(b.v), 0) AS both
RETURN moved AS moved, held * (places - 1) - both AS eligible,
       toFloat(moved) / (held * (places - 1) - both) AS base
