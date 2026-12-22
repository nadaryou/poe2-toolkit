import { describe, it, expect } from "vitest";
import { parseManualImportContent } from "./manualImport";

describe("parseManualImportContent", () => {
  it("parses CSV into normalized records", () => {
    const csv = [
      "name_en,category,price_divine,price_exalted,price_chaos,listing_count",
      "Divine Orb,currency,1,280,20,1000",
      "Rare Relic,unique,2.5,700,50,3",
    ].join("\n");

    const result = parseManualImportContent(
      csv,
      "csv",
      "Conquerors of Wraeclast",
      "2026-12-20T00:00:00.000Z"
    );

    expect(result.source).toBe("manual_csv");
    expect(result.league.id).toBe("conquerors-of-wraeclast");
    expect(result.records).toHaveLength(2);
    expect(result.records[0]).toMatchObject({
      itemId: "currency:divine-orb",
      priceDivine: 1,
      priceExalted: 280,
      priceChaos: 20,
      lowConfidence: false,
    });
    expect(result.records[1]).toMatchObject({
      itemId: "unique:rare-relic",
      lowConfidence: true,
    });
  });

  it("parses JSON array into normalized records", () => {
    const json = JSON.stringify([
      {
        nameEn: "Chaos Orb",
        category: "currency",
        priceDivine: 0.05,
        priceExalted: 14,
        priceChaos: 1,
        listingCount: 500,
      },
    ]);

    const result = parseManualImportContent(
      json,
      "json",
      "Standard",
      "2026-12-20T00:00:00.000Z"
    );

    expect(result.source).toBe("manual_json");
    expect(result.records).toHaveLength(1);
    expect(result.records[0].itemId).toBe("currency:chaos-orb");
  });
});
