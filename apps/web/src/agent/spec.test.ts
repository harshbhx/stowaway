// The site's server route sends Claude its own copy of the prompt and the tools (worker/agent-spec.json), never
// the caller's. This keeps that copy identical to the agent's source: change a tool or the prompt, then run
// `pnpm --filter @stowaway/web exec vitest run src/agent/spec.test.ts -u` to write the new copy.
import { describe, expect, it } from "vitest";
import { SITE_SYSTEM, toolSpecs } from "./claude";
import { TOOLS } from "./registry";

describe("the prompt and tools the site's key is used with", () => {
  it("match the agent's source", async () => {
    await expect(`${JSON.stringify({ system: SITE_SYSTEM, tools: toolSpecs }, null, 2)}\n`).toMatchFileSnapshot("../../worker/agent-spec.json");
  });

  it("are every tool the site has, and nothing else", () => {
    expect(toolSpecs.map((t) => t.name)).toEqual(TOOLS.map((t) => t.name));
    expect(toolSpecs).toHaveLength(13);
  });
});
