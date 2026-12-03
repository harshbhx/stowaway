# Relate: a forked process hangs opening a store (draft upstream issue)

Status: **draft, not filed.** Relate takes fixes as issues with a diff, asks for a one-line disclosure when an AI tool helped, and asks that a person who hit the problem reviews the issue before it is filed ([CONTRIBUTING.md](https://github.com/relatedb/relate/blob/main/CONTRIBUTING.md)). Harsh files it.

How we hit it: STOWAWAY's sealed-forecast build (`pipeline/stowaway/forecasts.py`) ran Relate queries in the parent and then used a `ProcessPoolExecutor`. The workers sat at 0% CPU forever. We switched to the `spawn` start method; this note finds the cause.

---

**Title:** A process forked after a store has loaded hangs forever in its first `connect` (load pool senders survive `fork()`)

**Version and platform:** Relate 1.5.0 (`relate-db` wheel from PyPI, Python 3.13), Linux x86_64. Code read and patched at `relatedb/relate@1b90de7`.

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

The diff is [`relate-fork-hang.diff`](relate-fork-hang.diff) in this folder (93 lines, `relate/relate-core/src/load_pool.rs` only).

I found and fixed this with an AI coding assistant, and checked the reproduction, the stack and the diff myself.
