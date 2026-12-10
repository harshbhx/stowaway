# What we reported to Relate, and what the Relate team fixed

The README's account of the issues we found in Relate, in full. [Back to the README](../README.md).

**In short.** Building the sealed forecasts, we found and traced a hang in Relate itself and reported it with the cause and a diff ([relatedb/relate#1227](https://github.com/relatedb/relate/issues/1227)); the Relate team merged the fix, with a regression test, as [relatedb/relate#1410](https://github.com/relatedb/relate/pull/1410) on 8 December ([the story](#a-bug-we-found-and-fixed-in-relate)). In all we reported seven issues, and the Relate team fixed every one on `main` (six are closed; #1449's fix, [#1511](https://github.com/relatedb/relate/pull/1511), is merged while the issue stays open): the four after #1227 each came with a reproduction run on GitHub Actions and the line in Relate's source it comes from, and two of the fixes credit Harsh Bhanushali as co-author ([all seven](#everything-we-reported-to-relate)).

## A bug we found and fixed in Relate

Building the sealed forecasts in parallel, every worker process hung forever at 0% CPU, with no error. We traced it to Relate's load pool: after a process has loaded a store on several threads, a child made with `fork()` inherits the channels to those threads but not the threads, so the child's own `connect` waits for workers that don't exist. It affects Python's `multiprocessing` and `ProcessPoolExecutor` on Linux.

We reported it with the cause and a diff as [relatedb/relate#1227](https://github.com/relatedb/relate/issues/1227), and the Relate team merged the fix as [relatedb/relate#1410](https://github.com/relatedb/relate/pull/1410) on 8 December 2026.

| | |
| --- | --- |
| **Found** | Reduced to a 15-line script; `gdb` on the stuck child pointed into `relate_core::load_pool` |
| **Fixed** | The pool remembers which process spawned its workers and starts fresh ones after a fork, with a regression test that fails without the fix |
| **Reported** | [relatedb/relate#1227](https://github.com/relatedb/relate/issues/1227), with the cause, a workaround and the diff |
| **Merged upstream** | [relatedb/relate#1410](https://github.com/relatedb/relate/pull/1410), merged by the Relate team on 8 December 2026: the pool records which process spawned its workers and starts fresh ones after a fork, with the regression test `load_pool_runs_in_a_forked_child`. Our issue #1227 is closed as completed. Our branch [`fix/load-pool-after-fork`](https://github.com/harshbhx/relate/tree/fix/load-pool-after-fork) and the [fork's README](https://github.com/harshbhx/relate#relate-with-a-fix-for-hangs-after-fork) tell the whole story |
| **Workaround** | Set `RELATE_LOAD_THREADS=1` in the child before it connects, or use the `spawn` start method. STOWAWAY builds with `spawn`. Notes and the diff in [`docs/upstream/`](upstream) |

## Everything we reported to Relate

Each report has a script that reproduces it on GitHub Actions, the line in Relate's source it comes from, and a search for duplicates first.

| Issue | What we found | Where it stands |
| --- | --- | --- |
| [#1227](https://github.com/relatedb/relate/issues/1227) | A process forked after a store has loaded hangs forever in its first `connect` | Fixed: the Relate team merged [#1410](https://github.com/relatedb/relate/pull/1410) on 8 December |
| [#1449](https://github.com/relatedb/relate/issues/1449) | `EXPLAIN` and `PROFILE` show a POINT index seek as a `NodeByLabelScan`, with notices that don't apply | Fixed on Relate's `main` by [#1511](https://github.com/relatedb/relate/pull/1511) on 9 December, not yet in a release; we re-ran the reproduction on `main` to confirm it, which turned up #1580 |
| [#1567](https://github.com/relatedb/relate/issues/1567) | Relate 1.6 converts a 1.5.0 store on a writable open that commits nothing, so 1.5.0 can no longer read it | Fixed on `main`: the Relate team merged [#1592](https://github.com/relatedb/relate/pull/1592) on 9 December, so a store from an older version now converts at its first published write, not when it is opened. The fix credits Harsh Bhanushali as co-author. STOWAWAY still opens its stores read-only, and `stowaway verify` explains a converted store |
| [#1580](https://github.com/relatedb/relate/issues/1580) | Since 1.6.0, `PROFILE` of a `count()` over an index seek reports the seek's rows as 1, with an estimation-miss notice that doesn't apply | Fixed on `main`: the Relate team merged [#1601](https://github.com/relatedb/relate/pull/1601) on 9 December, with a follow-up in [#1609](https://github.com/relatedb/relate/pull/1609). The fix credits Harsh Bhanushali as co-author |
| [#1581](https://github.com/relatedb/relate/issues/1581) | The CLI's `--param` turns an integer below the 64-bit minimum into a FLOAT, while one above the maximum is refused | Fixed on `main`: the Relate team merged [#1590](https://github.com/relatedb/relate/pull/1590) on 10 December, so an integer parameter outside the 64-bit range is now an error on every surface that reads JSON parameters |

Earlier in the hackathon, on 15 November (four days into the contest), while learning Relate, we also reported [#437](https://github.com/relatedb/relate/issues/437), a guide that used a search score without declaring it (fixed in [#510](https://github.com/relatedb/relate/pull/510)), and [#438](https://github.com/relatedb/relate/issues/438), `SHORTEST k` with `->+` never returning (fixed in [#401](https://github.com/relatedb/relate/pull/401) and [#439](https://github.com/relatedb/relate/pull/439)). That makes seven reports, and the Relate team has fixed all seven; two of the fixes ([#1592](https://github.com/relatedb/relate/pull/1592) and [#1601](https://github.com/relatedb/relate/pull/1601)) credit Harsh Bhanushali as co-author.
