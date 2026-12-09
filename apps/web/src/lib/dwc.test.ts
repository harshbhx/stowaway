import { describe, expect, it } from "vitest";
import type { WatchRow } from "../engine/types";
import { DWC_BASIS, dwcChecklistCsv, dwcFilename } from "./dwc";

const row = (o: Partial<WatchRow> = {}): WatchRow => ({
  id: 6178, name: "Aedes albopictus", common: "Asian tiger mosquito", gbifKey: "1651430", group: "insects", fine: "Mosquitoes", score: 0.123456,
  spread: 40, firstSeen: 1979, possiblyNative: false, via: [], ...o,
});

describe("dwcChecklistCsv", () => {
  it("writes the Darwin Core header, one forecast row, and no taxonomy columns the data does not have", () => {
    const csv = dwcChecklistCsv({ place: "United Arab Emirates", iso2: "AE", year: 2023, group: "Insects", rows: [row()], url: "https://stowaway.byharsh.cv/watch?place=10&year=2023&group=insects" });
    const [header, line, end] = csv.split("\n");
    expect(header).toBe("taxonID,scientificName,vernacularName,taxonConceptID,locality,countryCode,occurrenceStatus,stowawayRank,stowawayScore,listYear,listGroup,possiblyNative,basis,references");
    expect(line).toBe(`stowaway:6178,Aedes albopictus,Asian tiger mosquito,https://www.gbif.org/species/1651430,United Arab Emirates,AE,absent,1,0.1235,2023,Insects,false,${DWC_BASIS},https://stowaway.byharsh.cv/watch?place=10&year=2023&group=insects`);
    expect(end).toBe("");
    for (const col of ["kingdom", "phylum", "class", "order", "family", "establishmentMeans"]) expect(header).not.toContain(col);
    expect(csv.startsWith("#")).toBe(false);
  });

  it("quotes commas, quotes and line breaks, and leaves out columns that have no data", () => {
    const csv = dwcChecklistCsv({ place: 'Bonaire, Sint "Eustatius"', year: 2000, group: "All species", rows: [row({ common: "Fly\nTrap, big", gbifKey: null, possiblyNative: true }), row({ id: 2, name: "B c", common: null, gbifKey: null, score: 0.5 })] });
    const lines = csv.split("\n");
    expect(lines[0]).toBe("taxonID,scientificName,vernacularName,locality,occurrenceStatus,stowawayRank,stowawayScore,listYear,listGroup,possiblyNative,basis");
    expect(csv).toContain('"Fly\nTrap, big","Bonaire, Sint ""Eustatius"""');
    expect(csv).toContain(",absent,2,0.5000,2000,All species,false,");
    expect(csv.split("\n").filter((l) => l.includes(",absent,")).length).toBe(2);
  });

  it("names the file after the place, year and group", () => {
    expect(dwcFilename("United Arab Emirates", 2023, "All species")).toBe("stowaway-united-arab-emirates-2023-all-species-darwin-core.csv");
  });
});
