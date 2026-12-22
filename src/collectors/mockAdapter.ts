import { convertFromPrimaryCurrency } from "../core/price/currency";
import type { CollectorResult, PriceSourceAdapter } from "./types";

export class MockPriceAdapter implements PriceSourceAdapter {
  readonly sourceId = "mock";

  async fetchPrices(leagueName: string): Promise<CollectorResult> {
    const fetchedAt = new Date().toISOString();
    const rates = { exalted: 280, chaos: 20 };

    const samples = [
      { id: "divine-orb", name: "Divine Orb", primaryValue: 1, volume: 12000 },
      { id: "exalted-orb", name: "Exalted Orb", primaryValue: 1 / 280, volume: 16500 },
      { id: "chaos-orb", name: "Chaos Orb", primaryValue: 1 / 20, volume: 8200 },
      { id: "orb-of-alchemy", name: "Orb of Alchemy", primaryValue: 0.0056, volume: 450 },
      { id: "mirror-of-kalandra", name: "Mirror of Kalandra", primaryValue: 920, volume: 4 },
    ];

    return {
      source: this.sourceId,
      league: {
        id: leagueName.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-"),
        name: leagueName,
        realm: "poe2",
        isActive: true,
      },
      fetchedAt,
      records: samples.map((s) => {
        const prices = convertFromPrimaryCurrency("divine", s.primaryValue, rates);
        return {
          itemId: `currency:${s.id}`,
          externalId: `mock:${s.id}`,
          nameEn: s.name,
          category: "currency",
          baseType: null,
          iconUrl: null,
          priceDivine: prices.priceDivine,
          priceExalted: prices.priceExalted,
          priceChaos: prices.priceChaos,
          listingCount: s.volume,
          lowConfidence: s.volume < 10,
          metadata: { mock: true },
        };
      }),
    };
  }
}
