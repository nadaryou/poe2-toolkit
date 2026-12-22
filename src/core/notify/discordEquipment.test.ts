import { describe, expect, it } from "vitest";
import {
  buildDigestPayload,
  buildHourlyAlertPayload,
  evaluateHourlyAlerts,
  type NotifyItemState,
} from "./discord";

function makeEquip(
  id: string,
  nameEn: string,
  latestDiv: number,
  baseDiv: number,
  listingCount = 20,
  spark7d: number | null = null
): NotifyItemState {
  return {
    itemId: `unique-accessories:${id}`,
    nameEn,
    nameJa: null,
    category: "unique-accessories",
    sparklineChange7d: spark7d,
    latest: {
      priceDivine: latestDiv,
      priceExalted: latestDiv * 280,
      priceChaos: latestDiv * 20,
      listingCount,
      lowConfidence: listingCount < 10,
      fetchedAt: "2026-12-22T12:00:00.000Z",
    },
    previous: null,
    snapshot24h: {
      priceDivine: baseDiv,
      priceExalted: baseDiv * 280,
      priceChaos: baseDiv * 20,
      listingCount,
      lowConfidence: false,
      fetchedAt: "2026-12-21T12:00:00.000Z",
    },
  };
}

describe("Discord equipment/high-value tier alerts", () => {
  it("filters by >=1 div, >=10 listings, >=15%, and >=0.2 div delta and separates from consumables", () => {
    const items: NotifyItemState[] = [
      makeEquip("valid-up", "Astramentis", 6.0, 5.0, 25),       // +20%, +1.0 div -> OK
      makeEquip("valid-down", "Ingenuity", 4.0, 5.0, 18),       // -20%, -1.0 div -> OK
      makeEquip("too-cheap", "Cheap Ring", 0.9, 0.5, 40),       // < 1.0 div -> NG
      makeEquip("tiny-delta", "Small Move", 1.16, 1.0, 30),     // +16%, +0.16 div (<0.2) -> NG
      makeEquip("low-list", "Rare Belt", 10.0, 5.0, 5),         // listing < 10 -> NG
      makeEquip("small-pct", "Stable Amulet", 10.5, 10.0, 30),  // +5% (<15%) -> NG
    ];

    const evaluation = evaluateHourlyAlerts({
      items,
      watchlist: [],
      recentLogs: new Map(),
      now: new Date("2026-12-22T12:00:00.000Z"),
    });

    expect(evaluation.gainers).toHaveLength(0);
    expect(evaluation.losers).toHaveLength(0);
    expect(evaluation.equipmentGainers?.map((e) => e.displayName)).toEqual(["Astramentis"]);
    expect(evaluation.equipmentLosers?.map((e) => e.displayName)).toEqual(["Ingenuity"]);

    const hourlyPayload = buildHourlyAlertPayload({
      leagueName: "Test League",
      evaluation,
    });
    expect(hourlyPayload?.embeds[0].fields?.map((f) => f.name)).toEqual([
      "⚔️ 装備・高額品 急騰 TOP3",
      "🛡️ 装備・高額品 急落 TOP3",
    ]);

    const digest = buildDigestPayload({
      leagueName: "Test League",
      items,
      topFarms: [],
    });
    const fieldNames = digest.embeds[0].fields?.map((f) => f.name) ?? [];
    expect(fieldNames).toContain("⚔️ 装備・高額品 値上がり TOP3");
    expect(fieldNames).toContain("🛡️ 装備・高額品 値下がり TOP3");
  });
});
