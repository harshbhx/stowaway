// Route learning, pass 3 of 3: remove the working counts. Run once per capsule.
MATCH ()-[m:MOVED_ALL]->() DELETE m;

MATCH ()-[b:BOTH_ALL]->() DELETE b;

MATCH (a:Region) REMOVE a.n, a.nAll;
