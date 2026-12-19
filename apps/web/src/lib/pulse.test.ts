// The pulse's privacy promises, as code: a visit counts an opened list at most once per place per day, sends only
// {kind, place}, and sends nothing at all under Global Privacy Control or Do Not Track, or when storage refuses.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { countList } from "./pulse";

const store = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), _m: m };
};

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-19T10:00:00Z"));
  fetchMock = vi.fn(() => Promise.resolve(new Response(null, { status: 204 })));
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal("localStorage", store());
  vi.stubGlobal("navigator", { doNotTrack: null, globalPrivacyControl: false });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("countList", () => {
  it("sends one POST with only the kind and the place", () => {
    countList(80);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/pulse");
    expect(init.method).toBe("POST");
    expect(JSON.parse(String(init.body))).toEqual({ kind: "list", place: 80 });
  });

  it("counts a place once a day, and each place on its own", () => {
    countList(80);
    countList(80);
    countList(67);
    countList(67);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("counts the same place again on the next day (UTC)", () => {
    countList(80);
    vi.setSystemTime(new Date("2026-12-20T00:00:01Z"));
    countList(80);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("keeps only today's places in storage", () => {
    countList(80);
    vi.setSystemTime(new Date("2026-12-20T09:00:00Z"));
    countList(67);
    const saved = JSON.parse((localStorage as unknown as ReturnType<typeof store>)._m.get("stowaway.pulse.sent") ?? "{}");
    expect(saved).toEqual({ day: "2026-12-20", places: [67] });
  });

  it("sends nothing under Global Privacy Control", () => {
    vi.stubGlobal("navigator", { doNotTrack: null, globalPrivacyControl: true });
    countList(80);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sends nothing under Do Not Track", () => {
    vi.stubGlobal("navigator", { doNotTrack: "1", globalPrivacyControl: false });
    countList(80);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sends nothing, and writes nothing, for a place that isn't a whole number", () => {
    countList(Number.NaN);
    countList(80.5);
    expect(fetchMock).not.toHaveBeenCalled();
    expect((localStorage as unknown as ReturnType<typeof store>)._m.size).toBe(0);
  });

  it("sends nothing when storage refuses, rather than risk counting twice", () => {
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new Error("SecurityError");
      },
      setItem: () => {},
    });
    countList(80);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
