import { describe, expect, it } from "vitest";
import { buildDigestPayload } from "../notify/discord";
import {
  buildMetaTrendSummary,
  selectLeagueBuildEntry,
  type MetaBuildSnapshotPoint,
} from "./tracker";

describe("meta build trend tracker", () => {
  it("selects softcore target league over HC/SSF variants", () => {
    const picked = selectLeagueBuildEntry(
      [
        {
          leagueName: "Conquerors of Wraeclast",
          leagueUrl: "conquerorsofwraeclasthc",
          total: 9000,
          hardcore: true,
          statistics: [{ class: "Titan", percentage: 20, trend: 1 }],
        },
        {
          leagueName: "Conquerors of Wraeclast",
          leagueUrl: "conquerorsofwraeclast",
          total: 124057,
          hardcore: false,
          statistics: [{ class: "Master at Arms", percentage: 23.5, trend: -1 }],
        },
      ],
      "Conquerors of Wraeclast"
    );
    expect(picked?.leagueUrl).toBe("conquerorsofwraeclast");
    expect(picked?.total).toBe(124057);
  });

  it("uses official trend on day 1 and switches to 24h point delta once history accumulates", () => {
    const day1: MetaBuildSnapshotPoint[] = [
      { entityName: "Master at Arms", percentage: 23.5, trend: -1, totalBuilds: 120000, fetchedAt: "2026-12-22T12:00:00.000Z" },
      { entityName: "Titan", percentage: 4.56, trend: 1, totalBuilds: 120000, fetchedAt: "2026-12-22T12:00:00.000Z" },
      { entityName: "Assassin", percentage: 4.33, trend: 1, totalBuilds: 120000, fetchedAt: "2026-12-22T12:00:00.000Z" },
    ];
    const s1 = buildMetaTrendSummary(day1);
    expect(s1?.rising.map((r) => r.name)).toEqual(["Titan", "Assassin"]);
    expect(s1?.rising[0].deltaPercentPoints).toBeNull();

    const with24h: MetaBuildSnapshotPoint[] = [
      { entityName: "Master at Arms", percentage: 23.0, trend: -1, totalBuilds: 125000, fetchedAt: "2026-12-23T12:00:00.000Z" },
      { entityName: "Titan", percentage: 5.1, trend: 1, totalBuilds: 125000, fetchedAt: "2026-12-23T12:00:00.000Z" },
      { entityName: "Assassin", percentage: 4.6, trend: 1, totalBuilds: 125000, fetchedAt: "2026-12-23T12:00:00.000Z" },
      ...day1,
    ];
    const s2 = buildMetaTrendSummary(with24h);
    expect(s2?.rising[0].name).toBe("Titan");
    expect(s2?.rising[0].deltaPercentPoints).toBeCloseTo(0.54, 2);
    expect(s2?.rising[0].basisLabel).toBe("24h");

    const digest = buildDigestPayload({
      leagueName: "Test League",
      items: [],
      topFarms: [],
      metaTrend: s2,
    });
    const metaField = digest.embeds[0].fields?.find((f) =>
      f.name.includes("メタビルド採用トレンド")
    );
    expect(metaField).toBeDefined();
    expect(metaField?.value).toContain("Titan");
    expect(metaField?.value).toContain("+0.54pt");
  });
});
