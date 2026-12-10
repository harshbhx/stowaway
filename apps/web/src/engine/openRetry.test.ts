import { describe, expect, it } from "vitest";
import { isLockError, LOCK_BACKOFF_MS, openWithRetry } from "./openRetry";

const locked = () => Object.assign(new Error("storage locked: opfs://x"), { name: "RelateLocked" });

describe("openWithRetry", () => {
  it("returns at once when the first open works", async () => {
    const waits: number[] = [];
    expect(await openWithRetry(async () => "db", LOCK_BACKOFF_MS, async (ms) => void waits.push(ms))).toBe("db");
    expect(waits).toEqual([]);
  });

  it("waits and tries again while the store is locked, then succeeds", async () => {
    let n = 0;
    const waits: number[] = [];
    const got = await openWithRetry(async () => { if (++n < 3) throw locked(); return "db"; }, LOCK_BACKOFF_MS, async (ms) => void waits.push(ms));
    expect(got).toBe("db");
    expect(n).toBe(3);
    expect(waits).toEqual([100, 200]);
  });

  it("throws the lock error after the last wait", async () => {
    let n = 0;
    const waits: number[] = [];
    await expect(openWithRetry(async () => { n++; throw locked(); }, LOCK_BACKOFF_MS, async (ms) => void waits.push(ms))).rejects.toThrow(/storage locked/);
    expect(n).toBe(LOCK_BACKOFF_MS.length + 1);
    expect(waits).toEqual(LOCK_BACKOFF_MS);
    expect(LOCK_BACKOFF_MS.reduce((a, b) => a + b, 0)).toBe(2500);
  });

  it("does not retry a real failure", async () => {
    let n = 0;
    await expect(openWithRetry(async () => { n++; throw new Error("OPFS is not available"); }, LOCK_BACKOFF_MS, async () => undefined)).rejects.toThrow(/not available/);
    expect(n).toBe(1);
  });

  it("recognises lock errors by name or message", () => {
    expect(isLockError(locked())).toBe(true);
    expect(isLockError(new Error("storage locked: opfs://y"))).toBe(true);
    expect(isLockError(new Error("nope"))).toBe(false);
    expect(isLockError(undefined)).toBe(false);
  });
});
