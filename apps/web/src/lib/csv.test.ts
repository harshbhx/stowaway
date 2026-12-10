import { describe, expect, it } from "vitest";
import { BOM, shortlistCsv, withBom } from "./csv";

describe("CSV download", () => {
  it("starts a downloaded CSV with a byte order mark so Excel reads UTF-8", () => {
    const text = shortlistCsv([{ name: "Aedes albopictus (Skuse, 1894)", common: null, place: "Côte d'Ivoire", as_of: 2023, note: null, added: "2026-12-10T00:00:00Z" }]);
    const out = withBom(text, "text/csv;charset=utf-8");
    expect(out.startsWith(BOM)).toBe(true);
    expect(out.slice(1)).toBe(text);
    expect(out).toContain("Côte d'Ivoire");
  });

  it("does not add it twice, or to other file types", () => {
    expect(withBom(BOM + "a", "text/csv;charset=utf-8")).toBe(BOM + "a");
    expect(withBom("{}", "application/json")).toBe("{}");
  });

  it("keeps the provenance lines the file opens with", () => {
    expect(shortlistCsv([]).split("\n")[0]).toMatch(/^# STOWAWAY shortlist/);
  });
});
