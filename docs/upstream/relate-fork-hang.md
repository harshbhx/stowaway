# Relate: a forked process hangs opening a store (upstream issue)

Status: **filed as [relatedb/relate#1227](https://github.com/relatedb/relate/issues/1227)** on 3 Dec 2026. Relate takes fixes from outside as issues with a diff, so the fix is one commit on [`fix/load-pool-after-fork`](https://github.com/harshbhx/relate/tree/fix/load-pool-after-fork) in our fork of Relate ([commit](https://github.com/harshbhx/relate/commit/d52db8809ff2d4d424dec7b476b2b5905571367b)), on top of Relate's `main` at `a86f0b1`. The issue below is the filed text.

How we hit it: STOWAWAY's sealed-forecast build (`pipeline/stowaway/forecasts.py`) ran Relate queries in the parent and then used a `ProcessPoolExecutor`. The workers sat at 0% CPU forever. We switched to the `spawn` start method; this note finds the cause.

---

**Title:** A process forked after a store has loaded hangs forever in its first `connect` (load pool senders survive `fork()`)

**Version and platform:** Relate 1.5.0 (`relate-db` wheel from PyPI, Python 3.13), Linux x86_64. Code read and patched at `relatedb/relate@a86f0b1` (current `main`).

**What happens**

After a process has opened a store large enough to load in parallel, any child it `fork()`s hangs inside its own first `relate.connect(...)`, even if the parent closed its connection first. Python's `multiprocessing` with the default `fork` start method (and `ProcessPoolExecutor`) hits this.

```python
# repro.py: python repro.py  ->  "child: HUNG"
import os, signal, relate
DB = "stowaway.rl"   # any store big enough to load in parallel; a 100-node store loads inline and won't show it
relate.connect(DB, read_only=True).execute("MATCH (n) RETURN count(n)").fetchall()   # parent: spawns load workers
pid = os.fork()
if pid == 0:
    signal.alarm(20)
    relate.connect(DB, read_only=True)      # never returns
    os._exit(0)
_, status = os.waitpid(pid, 0)
print("child:", "HUNG" if os.WIFSIGNALED(status) else "ok")
```

The child's stack:

```
#1 drop_glue::<relate_core::load_pool::native::WaitOnDrop<...>>
#2 relate_storage::codec::parquet::load::load_batches
#3 relate_storage::codec::parquet::load::load_nodes
#4 relate_storage::snapshot::native::load::load_kind
#5 relate_storage::open::load_snapshot_with_schema_guard
#6 relate::open::open_store_scoped
#7 relate::Database::open_with
```

**Why**

`relate_core::load_pool::native::POOL` is a process-wide `Mutex<Vec<mpsc::Sender<Job>>>`. The first parallel load spawns `relate-load-N` threads and keeps a sender to each. `fork()` copies the vector of senders into the child but not the threads. The child's load sends its jobs down those channels (the send succeeds: the receivers still exist in the copied memory), nobody runs them, and `WaitOnDrop` waits forever.

**Workaround**

Set `RELATE_LOAD_THREADS=1` in the child before it connects: `run_load_tasks` then runs inline and never touches the pool. Or use the `spawn` start method.

**Fix**

Remember which process spawned the workers; when the pid differs, forget the inherited senders (without dropping them, since that touches channel state the parent's threads own) and spawn fresh workers. A regression test forks a child that runs the pool, with an alarm so a regression fails instead of hanging the test run. It fails without the fix (`status 14`, the alarm) and passes with it; the other six load pool tests still pass (`cargo test -p relate-core --lib load_pool`).

The diff is [`relate-fork-hang.diff`](relate-fork-hang.diff) in this folder (`relate/relate-core/src/load_pool.rs` only), the same change as the [fork commit](https://github.com/harshbhx/relate/commit/d52db8809ff2d4d424dec7b476b2b5905571367b).

I found and fixed this with an AI coding assistant, and checked the reproduction, the stack and the diff myself.
