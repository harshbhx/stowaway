// A stand-in for the graph worker in workerHost.test.ts: "hang" never returns, "fail" fails, anything else echoes.
import { parentPort } from "node:worker_threads";

parentPort.on("message", (c) => {
  parentPort.postMessage({ started: c.id });
  if (c.method === "ready") {
    const until = Date.now() + 900; // a slow graph load: longer than a query's limit, shorter than a load's
    while (Date.now() < until);
  }
  if (c.method === "cypher" && c.args[0] === "hang") for (;;);
  if (c.method === "cypher" && c.args[0] === "fail") return parentPort.postMessage({ id: c.id, ok: false, error: "bad query" });
  parentPort.postMessage({ id: c.id, ok: true, value: { method: c.method, args: c.args } });
});
