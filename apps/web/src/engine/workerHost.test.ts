// The graph in a worker thread: a call that runs over its time limit is stopped and the graph restarts, so the
// next call works instead of waiting behind it for good.
import { describe, expect, it } from "vitest";
import { HostTimeout, workerHost } from "./workerHost";

const make = (restarts: string[] = []) =>
  workerHost({ file: new URL("./workerHost.fixture.mjs", import.meta.url), workerData: {}, queryTimeoutMs: 400, loadTimeoutMs: 5000, onRestart: (w) => restarts.push(w) });

describe("workerHost", () => {
  it("answers calls from the worker", async () => {
    const host = make();
    await expect(host.cypher("MATCH (n) RETURN n", { a: 1 })).resolves.toEqual({ method: "cypher", args: ["MATCH (n) RETURN n", { a: 1 }] });
  });

  it("stops a call that runs too long, says how to narrow it, and answers the next call", async () => {
    const restarts: string[] = [];
    const host = make(restarts);
    const t0 = performance.now();
    const hung = host.cypher("hang");
    await expect(hung).rejects.toBeInstanceOf(HostTimeout);
    await expect(hung).rejects.toThrow(/Stopped after .*Narrow the query/);
    expect(performance.now() - t0).toBeLessThan(3000);
    expect(restarts).toEqual(["a cypher call ran longer than 400 ms"]);
    await expect(host.query("watchlist", { place: 80 })).resolves.toEqual({ method: "query", args: ["watchlist", { place: 80 }] });
  });

  it("fails the calls waiting behind a stopped one, so none waits for good", async () => {
    const host = make();
    const hung = host.cypher("hang");
    const queued = host.cypher("MATCH (n) RETURN n");
    await expect(hung).rejects.toBeInstanceOf(HostTimeout);
    await expect(queued).rejects.toThrow(/restarted/);
    await expect(host.cypher("again")).resolves.toEqual({ method: "cypher", args: ["again", {}] });
  });

  it("times a call from when the worker starts it, not while it waits behind the graph loading", async () => {
    const restarts: string[] = [];
    const host = make(restarts);
    const loading = host.ready();
    await expect(host.query("watchlist", { place: 80 })).resolves.toEqual({ method: "query", args: ["watchlist", { place: 80 }] });
    await expect(loading).resolves.toEqual({ method: "ready", args: [] });
    expect(restarts).toEqual([]);
  });

  it("passes a query's own error through without restarting", async () => {
    const restarts: string[] = [];
    const host = make(restarts);
    await expect(host.cypher("fail")).rejects.toThrow("bad query");
    expect(restarts).toEqual([]);
  });
});
