// The small helpers every page uses to write a date, a year, a number or a map position.
import { describe, expect, it } from "vitest";
import { fmt, GROUP_LABEL, longDate, project, YEARS, yearLabel } from "./data";

describe("longDate", () => {
  it("writes a date out as people say it", () => {
    expect(longDate("2026-12-03")).toBe("3 December 2026");
    expect(longDate("2004-01-31")).toBe("31 January 2004");
  });

  it("keeps the calendar date of a timestamp, whatever the zone or the runner's clock", () => {
    expect(longDate("2026-12-03T23:30:00+05:30")).toBe("3 December 2026");
    expect(longDate("2026-12-11T04:47:00Z")).toBe("11 December 2026");
  });
});

describe("yearLabel", () => {
  it("calls the 2023 graph today and every sealed year by its number", () => {
    expect(yearLabel(2023)).toBe("Today");
    for (const y of YEARS.filter((y) => y !== 2023)) expect(yearLabel(y)).toBe(String(y));
  });

  it("lists the capsule years in order, ending with today's graph", () => {
    expect([...YEARS]).toEqual([...YEARS].sort((a, b) => a - b));
    expect(YEARS[YEARS.length - 1]).toBe(2023);
  });
});

describe("project", () => {
  it("maps the corners and the centre of the world onto the 1000 x 500 map", () => {
    expect(project(90, -180)).toEqual([0, 0]);
    expect(project(-90, 180)).toEqual([1000, 500]);
    expect(project(0, 0)).toEqual([500, 250]);
  });

  it("puts places east of Greenwich to the right and north of the equator above", () => {
    const [x, y] = project(51.5, 10);
    expect(x).toBeGreaterThan(500);
    expect(y).toBeLessThan(250);
  });
});

describe("fmt", () => {
  it("rounds to one decimal by default, with thousands separators", () => {
    expect(fmt(1234.56)).toBe("1,234.6");
    expect(fmt(8.17)).toBe("8.2");
  });

  it("takes the number of decimals", () => {
    expect(fmt(2.355, 2)).toBe("2.36");
    expect(fmt(79621, 0)).toBe("79,621");
  });
});

describe("GROUP_LABEL", () => {
  it("names the three groups a list can be narrowed to", () => {
    expect(Object.keys(GROUP_LABEL).sort()).toEqual(["insects", "other", "plants"]);
  });
});
