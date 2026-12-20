// The Worker's router (worker/index.ts): which handler each address reaches, and what /mcp answers a person and an agent.
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import worker from "../../worker/index";

const SITE = "https://stowaway.byharsh.cv";
const snapshot = readFileSync(new URL("../../public/live-snapshot.json", import.meta.url), "utf8");

function env(over: Record<string, unknown> = {}) {
  const assets = vi.fn(async (req: Request) => {
    const path = new URL(req.url).pathname;
    if (path === "/live-snapshot.json") return new Response(snapshot, { headers: { "content-type": "application/json" } });
    return new Response(`asset ${path}`);
  });
  return { ASSETS: { fetch: assets }, ...over } as unknown as Parameters<typeof worker.fetch>[1] & { ASSETS: { fetch: typeof assets } };
}
const ctx = { waitUntil: () => {} };
const call = (path: string, init: RequestInit = {}, e = env()) => worker.fetch(new Request(SITE + path, init), e, ctx);

describe("/mcp", () => {
  it("shows a person in a browser how to add the server", async () => {
    const r = await call("/mcp", { headers: { accept: "text/html,application/xhtml+xml" } });
    expect(r.status).toBe(200);
    expect(r.headers.get("content-type")).toContain("text/html");
    expect(await r.text()).toContain("claude mcp add --transport http stowaway https://stowaway.byharsh.cv/mcp");
  });

  it("passes an agent's request to the MCP Worker unchanged", async () => {
    const mcp = vi.fn(async (req: Request) => new Response(`mcp ${req.method}`));
    const e = env({ MCP: { fetch: mcp } });
    const r = await call("/mcp", { method: "POST", headers: { accept: "application/json, text/event-stream" }, body: "{}" }, e);
    expect(await r.text()).toBe("mcp POST");
    // an agent's GET (the SSE stream) is not a browser asking for the page
    expect(await (await call("/mcp", { headers: { accept: "text/event-stream" } }, e)).text()).toBe("mcp GET");
    expect(mcp).toHaveBeenCalledTimes(2);
  });

  it("says plainly when the MCP Worker isn't bound, as a JSON-RPC error", async () => {
    const r = await call("/mcp", { method: "POST", body: "{}" });
    expect(r.status).toBe(503);
    expect((await r.json()).error.code).toBe(-32000);
  });
});

describe("the other routes", () => {
  it("serves every other address from the static files", async () => {
    const e = env();
    expect(await (await call("/scorecard", {}, e)).text()).toBe("asset /scorecard");
    expect(await (await call("/api/other", {}, e)).text()).toBe("asset /api/other");
    expect(e.ASSETS.fetch).toHaveBeenCalledTimes(2);
  });

  it("answers the live score from the shipped snapshot when KV has nothing", async () => {
    const r = await call("/api/live-score");
    expect(r.status).toBe(200);
    const body = await r.json();
    expect(body.available).toBe(true);
    expect(body.source).toBe("snapshot");
  });

  it("refuses an address under /feeds/ that names no feed, without reading the places", async () => {
    const e = env();
    const r = await call("/feeds/not-a-place.xml", {}, e);
    expect(r.status).toBe(404);
    expect(e.ASSETS.fetch).not.toHaveBeenCalled();
  });

  it("reaches the pulse and Claude, which refuse a POST from another site", async () => {
    expect((await call("/api/claude")).status).toBe(200);
    expect((await (await call("/api/claude")).json()).available).toBe(false); // no key in this test
    expect((await call("/api/pulse")).status).toBe(200);
    const elsewhere = { method: "POST", headers: { origin: "https://example.org" }, body: "{}" };
    expect((await call("/api/claude", elsewhere)).status).toBe(403);
    expect((await call("/api/pulse", elsewhere)).status).toBe(403);
  });
});
