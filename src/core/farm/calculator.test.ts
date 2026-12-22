import { describe, it, expect } from "vitest";
import {
  aggregateStrategyPerformance,
  convertCurrencyAmount,
  evaluateRunLog,
  type ItemPriceInfo,
} from "./calculator";

const rates = { exaltedPerDivine: 280, chaosPerDivine: 20 };

const priceMap = new Map<string, ItemPriceInfo>([
  [
    "currency:divine-orb",
    { nameEn: "Divine Orb", priceDivine: 1, priceExalted: 280, priceChaos: 20 },
  ],
  [
    "currency:exalted-orb",
    {
      nameEn: "Exalted Orb",
      priceDivine: 1 / 280,
      priceExalted: 1,
      priceChaos: 20 / 280,
    },
  ],
  [
    "currency:chaos-orb",
    { nameEn: "Chaos Orb", priceDivine: 0.05, priceExalted: 14, priceChaos: 1 },
  ],
]);

describe("farm calculator", () => {
  it("converts manual currency across divine, exalted, and chaos", () => {
    expect(convertCurrencyAmount(280, "exalted", "divine", rates)).toBe(1);
    expect(convertCurrencyAmount(2, "divine", "chaos", rates)).toBe(40);
    expect(convertCurrencyAmount(10, "chaos", "exalted", rates)).toBe(140);
  });

  it("evaluates a single run log mixing market items and manual items", () => {
    const result = evaluateRunLog(
      {
        runCount: 5,
        durationMinutes: 30,
        costs: [
          { itemId: "currency:exalted-orb", qty: 70 },
          { label: "Breach Tablet", qty: 1, manualPrice: 0.25, manualCurrency: "divine" },
        ],
        drops: [
          { itemId: "currency:divine-orb", qty: 1 },
          { itemId: "currency:chaos-orb", qty: 10 },
        ],
      },
      "divine",
      priceMap,
      rates
    );

    expect(result.totalCost).toBeCloseTo(0.5, 4);
    expect(result.totalRevenue).toBeCloseTo(1.5, 4);
    expect(result.netProfit).toBeCloseTo(1.0, 4);
    expect(result.profitPerRun).toBeCloseTo(0.2, 4);
    expect(result.profitPerHour).toBeCloseTo(2.0, 4);
    expect(result.roiPercent).toBeCloseTo(200, 2);
    expect(result.unpricedCount).toBe(0);
  });

  it("aggregates multiple logs and builds drop breakdown", () => {
    const perf = aggregateStrategyPerformance(
      [
        {
          runCount: 3,
          durationMinutes: 30,
          costs: [{ itemId: "currency:chaos-orb", qty: 4 }],
          drops: [{ itemId: "currency:divine-orb", qty: 1 }],
        },
        {
          runCount: 3,
          durationMinutes: 30,
          costs: [{ itemId: "currency:chaos-orb", qty: 4 }],
          drops: [
            { itemId: "currency:divine-orb", qty: 1 },
            { itemId: "currency:chaos-orb", qty: 10 },
          ],
        },
      ],
      "divine",
      priceMap,
      rates
    );

    expect(perf.totalRuns).toBe(6);
    expect(perf.lowSample).toBe(false);
    expect(perf.totalCost).toBeCloseTo(0.4, 4);
    expect(perf.totalRevenue).toBeCloseTo(2.5, 4);
    expect(perf.profitPerHour).toBeCloseTo(2.1, 4);
    expect(perf.dropBreakdown[0].label).toBe("Divine Orb");
    expect(perf.dropBreakdown[0].sharePercent).toBe(80);
  });
});
