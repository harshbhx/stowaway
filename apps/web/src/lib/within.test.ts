import { describe, expect, it } from "vitest";
import { closeRoute, type CloseHost } from "./closeRoute";
import { within } from "./within";

describe("within", () => {
  it("passes an answer that comes in time through", async () => {
    await expect(within(Promise.resolve(7), 50, "late")).resolves.toBe(7);
  });
  it("passes a failure that comes in time through", async () => {
    await expect(within(Promise.reject(new Error("no")), 50, "late")).rejects.toThrow("no");
  });
  it("gives up with the message when the answer is late", async () => {
    await expect(within(new Promise(() => {}), 10, "Relate is busy")).rejects.toThrow("Relate is busy");
  });
});

describe("closeRoute", () => {
  it("says plainly that it waited too long, rather than hanging", async () => {
    const stuck: CloseHost = { routes: () => Promise.resolve(), query: () => new Promise(() => {}) };
    await expect(closeRoute({ from: 1, place: 2, year: 2000, group: null }, stuck, 20)).rejects.toThrow(/didn't finish within 0.02 s.*Try again/);
  });
});
