// One graph per browser. Browser storage lets one tab at a time hold the kept graph, so the first tab to open
// STOWAWAY runs Relate and answers for the others: another tab sends its questions over a BroadcastChannel and
// gets the same answers, instead of building the whole graph again in memory. Which tab runs Relate is settled
// with a Web Lock; when that tab closes, the next one takes the lock, opens the kept graph itself and asks again
// whatever was still unanswered. Without BroadcastChannel or Web Locks, every tab runs its own worker, as before.
import type { Port } from "./client";
import type { FromWorker, ToWorker } from "./types";

type Wire =
  | { kind: "ask"; from: string; msg: ToWorker }
  | { kind: "answer"; to: string; msg: FromWorker }
  | { kind: "progress"; msg: FromWorker };

const LOCK = "stowaway-graph";

export function sharedPort(spawn: () => Port): Port {
  if (typeof BroadcastChannel !== "function" || typeof navigator === "undefined" || !navigator.locks) return spawn();
  const me = Math.random().toString(36).slice(2) + Date.now().toString(36);
  const channel = new BroadcastChannel(LOCK);
  /** this tab's questions not yet answered, by id */
  const waiting = new Map<number, ToWorker>();
  /** this tab's worker, once it runs Relate */
  let worker: Port | null = null;
  let decided = false;
  /** other tabs' questions out to this tab's worker, by the id they have there */
  const relayed = new Map<number, { from: string; id: number }>();
  let relayNext = 0;

  const port: Port = {
    onmessage: null,
    postMessage(m: ToWorker) {
      waiting.set(m.id, m);
      if (!decided) return;
      if (worker) worker.postMessage(m);
      else channel.postMessage({ kind: "ask", from: me, msg: m } satisfies Wire);
    },
  };

  const deliver = (m: FromWorker) => {
    if (m.type !== "progress") {
      if (!waiting.has(m.id)) return;
      waiting.delete(m.id);
    }
    port.onmessage?.({ data: m } as MessageEvent<FromWorker>);
  };

  const lead = (takeover: boolean) => {
    const w = spawn();
    w.onmessage = (e: MessageEvent<FromWorker>) => {
      const m = e.data;
      if (m.type === "progress") {
        channel.postMessage({ kind: "progress", msg: m } satisfies Wire);
        deliver(m);
        return;
      }
      const r = relayed.get(m.id);
      if (r) {
        relayed.delete(m.id);
        channel.postMessage({ kind: "answer", to: r.from, msg: { ...m, id: r.id } } satisfies Wire);
        return;
      }
      deliver(m);
    };
    worker = w;
    // taking over from a tab that closed: open the kept graph (waiting a moment for that tab to let go of it)
    if (takeover) w.postMessage({ id: -0.5, type: "init", kept: true });
    // and ask again whatever that tab hadn't answered
    for (const m of waiting.values()) w.postMessage(m);
  };

  channel.onmessage = (e: MessageEvent<Wire>) => {
    const msg = e.data;
    if (msg.kind === "ask") {
      if (!worker) return;
      const id = -++relayNext;
      relayed.set(id, { from: msg.from, id: msg.msg.id });
      worker.postMessage({ ...msg.msg, id });
    } else if (!worker && (msg.kind === "progress" || msg.to === me)) {
      deliver(msg.msg);
    }
  };

  // held for the life of the tab: the lock is let go when the tab closes
  const hold = () => new Promise<void>(() => {});
  void navigator.locks.request(LOCK, { ifAvailable: true }, (lock) => {
    decided = true;
    if (lock) {
      lead(false);
      return hold();
    }
    // another tab runs Relate: ask it, and be ready to take over when it goes
    for (const m of waiting.values()) channel.postMessage({ kind: "ask", from: me, msg: m } satisfies Wire);
    void navigator.locks.request(LOCK, () => {
      lead(true);
      return hold();
    });
    return undefined;
  });
  return port;
}
