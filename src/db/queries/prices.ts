import { and, desc, eq, gte } from "drizzle-orm";
import { calculatePercentChange } from "../../core/price/analytics";
import { db } from "../client";
import { items, leagues, priceSnapshots } from "../schema";

export interface LeagueOption {
  id: string;
  name: string;
  isActive: boolean;
}

export interface PriceListItem {
  itemId: string;
  nameEn: string;
  nameJa: string | null;
  category: string;
  iconUrl: string | null;
  priceDivine: number | null;
  priceExalted: number | null;
  priceChaos: number | null;
  change24hDivine: number | null;
  change24hExalted: number | null;
  change24hChaos: number | null;
  trend7d: number | null;
  listingCount: number | null;
  lowConfidence: boolean;
  fetchedAt: string;
}

export interface PriceListResponse {
  leagues: LeagueOption[];
  selectedLeague: LeagueOption | null;
  lastUpdatedAt: string | null;
  items: PriceListItem[];
}

const HOURS_MS = 60 * 60 * 1000;

function extractTrend7d(metadata: Record<string, unknown> | null): number | null {
  if (!metadata) return null;
  const val = metadata.sparklineChange;
  return typeof val === "number" && Number.isFinite(val) ? val : null;
}

export function getPriceListData(requestedLeagueId?: string): PriceListResponse {
  const allLeagues = db
    .select({
      id: leagues.id,
      name: leagues.name,
      isActive: leagues.isActive,
    })
    .from(leagues)
    .orderBy(desc(leagues.isActive), leagues.name)
    .all();

  if (allLeagues.length === 0) {
    return {
      leagues: [],
      selectedLeague: null,
      lastUpdatedAt: null,
      items: [],
    };
  }

  const selectedLeague =
    allLeagues.find((l) => l.id === requestedLeagueId) ?? allLeagues[0];

  const latestRecord = db
    .select({ fetchedAt: priceSnapshots.fetchedAt })
    .from(priceSnapshots)
    .where(eq(priceSnapshots.leagueId, selectedLeague.id))
    .orderBy(desc(priceSnapshots.fetchedAt))
    .limit(1)
    .get();

  if (!latestRecord) {
    return {
      leagues: allLeagues,
      selectedLeague,
      lastUpdatedAt: null,
      items: [],
    };
  }

  const latestMs = Date.parse(latestRecord.fetchedAt);
  const cutoffIso = new Date(latestMs - 36 * HOURS_MS).toISOString();

  const rows = db
    .select({
      snapshot: priceSnapshots,
      item: items,
    })
    .from(priceSnapshots)
    .innerJoin(items, eq(priceSnapshots.itemId, items.id))
    .where(
      and(
        eq(priceSnapshots.leagueId, selectedLeague.id),
        gte(priceSnapshots.fetchedAt, cutoffIso)
      )
    )
    .orderBy(desc(priceSnapshots.fetchedAt), desc(priceSnapshots.id))
    .all();

  const grouped = new Map<
    string,
    {
      latest: (typeof rows)[number];
      compare24h: (typeof rows)[number] | null;
      compareDiffMs: number;
    }
  >();

  for (const row of rows) {
    const existing = grouped.get(row.item.id);
    if (!existing) {
      grouped.set(row.item.id, {
        latest: row,
        compare24h: null,
        compareDiffMs: Number.POSITIVE_INFINITY,
      });
      continue;
    }

    const latestRowMs = Date.parse(existing.latest.snapshot.fetchedAt);
    const candidateMs = Date.parse(row.snapshot.fetchedAt);
    const ageMs = latestRowMs - candidateMs;

    if (ageMs >= 12 * HOURS_MS && ageMs <= 36 * HOURS_MS) {
      const diffFrom24h = Math.abs(ageMs - 24 * HOURS_MS);
      if (diffFrom24h < existing.compareDiffMs) {
        existing.compare24h = row;
        existing.compareDiffMs = diffFrom24h;
      }
    }
  }

  const list: PriceListItem[] = Array.from(grouped.values()).map(
    ({ latest, compare24h }) => ({
      itemId: latest.item.id,
      nameEn: latest.item.nameEn,
      nameJa: latest.item.nameJa,
      category: latest.item.category,
      iconUrl: latest.item.iconUrl,
      priceDivine: latest.snapshot.priceDivine,
      priceExalted: latest.snapshot.priceExalted,
      priceChaos: latest.snapshot.priceChaos,
      change24hDivine: calculatePercentChange(
        latest.snapshot.priceDivine,
        compare24h?.snapshot.priceDivine ?? null
      ),
      change24hExalted: calculatePercentChange(
        latest.snapshot.priceExalted,
        compare24h?.snapshot.priceExalted ?? null
      ),
      change24hChaos: calculatePercentChange(
        latest.snapshot.priceChaos,
        compare24h?.snapshot.priceChaos ?? null
      ),
      trend7d: extractTrend7d(latest.item.metadata),
      listingCount: latest.snapshot.listingCount,
      lowConfidence: latest.snapshot.lowConfidence,
      fetchedAt: latest.snapshot.fetchedAt,
    })
  );

  list.sort((a, b) => {
    const av = a.priceDivine ?? -1;
    const bv = b.priceDivine ?? -1;
    if (bv !== av) return bv - av;
    return a.nameEn.localeCompare(b.nameEn);
  });

  return {
    leagues: allLeagues,
    selectedLeague,
    lastUpdatedAt: latestRecord.fetchedAt,
    items: list,
  };
}
