import { describe, it, expect } from "vitest";
import {
  buildDigestPayload,
  buildHourlyAlertPayload,
  evaluateHourlyAlerts,
  getJstDigestSlot,
  type NotifyItemState,
} from "./discord";

function makeItems(): NotifyItemState[] {
  return [
    {
      itemId: "currency:divine-orb",
      nameEn: "Divine Orb",
      nameJa: "神のオーブ",
      category: "currency",
      sparklineChange7d: 5,
      latest: {
        priceDivine: 1,
        priceExalted: 300,
        priceChaos: 20,
        listingCount: 1000,
        lowConfidence: false,
        fetchedAt: "2026-12-20T01:00:00.000Z",
      },
      previous: {
        priceDivine: 1,
        priceExalted: 285,
        priceChaos: 20,
        listingCount: 1000,
        lowConfidence: false,
        fetchedAt: "2026-12-20T00:00:00.000Z",
      },
      snapshot24h: {
        priceDivine: 1,
        priceExalted: 270,
        priceChaos: 19,
        listingCount: 1000,
        lowConfidence: false,
        fetchedAt: "2026-12-19T01:00:00.000Z",
      },
    },
    {
      itemId: "ritual:omen-of-whittling",
      nameEn: "Omen of Whittling",
      nameJa: "削り出しのお告げ",
      category: "ritual",
      sparklineChange7d: 18,
      latest: {
        priceDivine: 2.5,
        priceExalted: 750,
        priceChaos: 50,
        listingCount: 120,
        lowConfidence: false,
        fetchedAt: "2026-12-20T01:00:00.000Z",
      },
      previous: {
        priceDivine: 2.0,
        priceExalted: 570,
        priceChaos: 40,
        listingCount: 120,
        lowConfidence: false,
        fetchedAt: "2026-12-20T00:00:00.000Z",
      },
      snapshot24h: {
        priceDivine: 2.0,
        priceExalted: 540,
        priceChaos: 38,
        listingCount: 120,
        lowConfidence: false,
        fetchedAt: "2026-12-19T01:00:00.000Z",
      },
    },
    {
      itemId: "currency:low-vol-item",
      nameEn: "Low Vol Item",
      nameJa: null,
      category: "currency",
      sparklineChange7d: 80,
      latest: {
        priceDivine: 5.0,
        priceExalted: 1500,
        priceChaos: 100,
        listingCount: 2,
        lowConfidence: true,
        fetchedAt: "2026-12-20T01:00:00.000Z",
      },
      previous: {
        priceDivine: 2.0,
        priceExalted: 570,
        priceChaos: 40,
        listingCount: 2,
        lowConfidence: true,
        fetchedAt: "2026-12-20T00:00:00.000Z",
      },
      snapshot24h: null,
    },
  ];
}

describe("discord notification engine", () => {
  it("triggers major rate alert (>=3%), price mover (>=15%, excluding lowConfidence), and watchlist", () => {
    const now = new Date("2026-12-20T01:05:00.000Z");
    const evalResult = evaluateHourlyAlerts({
      items: makeItems(),
      watchlist: [
        {
          id: 1,
          itemId: "ritual:omen-of-whittling",
          axis: "divine",
          direction: "above",
          threshold: 2.4,
          note: "売り時チェック",
          enabled: true,
        },
      ],
      recentLogs: new Map(),
      now,
    });

    expect(evalResult.rateAlerts).toHaveLength(1);
    expect(evalResult.rateAlerts[0].dedupeKey).toBe("rate:divine-exalted");
    expect(evalResult.gainers).toHaveLength(1);
    expect(evalResult.gainers[0].itemId).toBe("ritual:omen-of-whittling");
    expect(evalResult.watchAlerts).toHaveLength(1);

    const payload = buildHourlyAlertPayload({
      leagueName: "Conquerors of Wraeclast",
      evaluation: evalResult,
      now,
    });
    expect(payload).not.toBeNull();
    expect(payload!.embeds).toHaveLength(3);
  });

  it("suppresses alerts that are still within cooldown", () => {
    const now = new Date("2026-12-20T02:00:00.000Z");
    const recentLogs = new Map<string, string>([
      ["rate:divine-exalted", "2026-12-20T01:00:00.000Z"],
      ["mover:ritual:omen-of-whittling:up", "2026-12-19T18:00:00.000Z"],
      ["watch:1", "2026-12-19T20:00:00.000Z"],
    ]);

    const evalResult = evaluateHourlyAlerts({
      items: makeItems(),
      watchlist: [
        {
          id: 1,
          itemId: "ritual:omen-of-whittling",
          axis: "divine",
          direction: "above",
          threshold: 2.4,
          note: null,
          enabled: true,
        },
      ],
      recentLogs,
      now,
    });

    expect(evalResult.rateAlerts).toHaveLength(0);
    expect(evalResult.gainers).toHaveLength(0);
    expect(evalResult.watchAlerts).toHaveLength(0);
    expect(
      buildHourlyAlertPayload({
        leagueName: "Test",
        evaluation: evalResult,
        now,
      })
    ).toBeNull();
  });

  it("builds comprehensive digest payload and computes JST digest slots accurately", () => {
    const jstMorning = new Date("2026-12-19T23:05:00.000Z"); // 2026-12-20 08:05 JST
    const slot = getJstDigestSlot(jstMorning, [8, 20]);
    expect(slot.isDigestHour).toBe(true);
    expect(slot.slotKey).toBe("digest:2026-12-20:08");

    const digest = buildDigestPayload({
      leagueName: "Conquerors of Wraeclast",
      items: makeItems(),
      topFarms: [
        {
          id: "t15-breach",
          name: "T15 Breach Mapping",
          profitPerHourDivine: 3.4,
          roiPercent: 420,
          totalRuns: 10,
          lowSample: false,
        },
      ],
      now: jstMorning,
    });

    expect(digest.embeds).toHaveLength(1);
    expect(digest.embeds[0].fields?.length).toBe(6);
  });
});
