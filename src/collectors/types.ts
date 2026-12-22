export interface CollectedLeague {
  id: string;
  name: string;
  realm: string;
  isActive: boolean;
}

export interface CollectedPriceRecord {
  itemId: string;
  externalId: string;
  nameEn: string;
  category: string;
  baseType: string | null;
  iconUrl: string | null;
  priceDivine: number | null;
  priceExalted: number | null;
  priceChaos: number | null;
  listingCount: number | null;
  lowConfidence: boolean;
  metadata: Record<string, unknown> | null;
}

export interface CollectorResult {
  source: string;
  league: CollectedLeague;
  fetchedAt: string;
  records: CollectedPriceRecord[];
}

export interface PriceSourceAdapter {
  readonly sourceId: string;
  fetchPrices(leagueName: string): Promise<CollectorResult>;
}
