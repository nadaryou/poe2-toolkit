import { and, asc, desc, eq, gte } from "drizzle-orm";
import { db } from "../client";
import { items, leagues, priceSnapshots } from "../schema";
import type { LeagueOption } from "./prices";

export type PriceRange = "24h" | "7d" | "30d";

export interface ItemDetailInfo {
  id: string;
  nameEn: string;
  nameJa: string | null;
  category: string;
  baseType: string | null;
  iconUrl: string | null;
  trend7d: number | null;
}

export interface SnapshotPoint {
  id: number;
  source: string;
  priceDivine: number | null;
  priceExalted: number | null;
  priceChaos: number | null;
  listingCount: number | null;
  lowConfidence: boolean;
  fetchedAt: string;
}

export interface ItemDetailResponse {
  item: ItemDetailInfo;
  leagues: LeagueOption[];
  selectedLeague: LeagueOption | null;
  range: PriceRange;
  latest: SnapshotPoint | null;
  history: SnapshotPoint[];
}

const RANGE_HOURS: Record<PriceRange, number> = {
  "24h": 24,
  "7d": 24 * 7,
  "30d": 24 * 30,
};

export function normalizePriceRange(value: string | null | undefined): PriceRange {
  if (value === "24h" || value === "7d" || value === "30d") {
    return value;
  }
  return "7d";
}

function extractTrend7d(metadata: Record<string, unknown> | null): number | null {
  if (!metadata) return null;
  const val = metadata.sparklineChange;
  return typeof val === "number" && Number.isFinite(val) ? val : null;
}

export function getItemDetailData(
  itemId: string,
  requestedLeagueId?: string,
  requestedRange?: string
): ItemDetailResponse | null {
  const itemRow = db
    .select()
    .from(items)
    .where(eq(items.id, itemId))
    .limit(1)
    .get();

  if (!itemRow) {
    return null;
  }

  const allLeagues = db
    .select({
      id: leagues.id,
      name: leagues.name,
      isActive: leagues.isActive,
    })
    .from(leagues)
    .orderBy(desc(leagues.isActive), leagues.name)
    .all();

  const selectedLeague =
    allLeagues.find((l) => l.id === requestedLeagueId) ?? allLeagues[0] ?? null;

  const range = normalizePriceRange(requestedRange);

  const item: ItemDetailInfo = {
    id: itemRow.id,
    nameEn: itemRow.nameEn,
    nameJa: itemRow.nameJa,
    category: itemRow.category,
    baseType: itemRow.baseType,
    iconUrl: itemRow.iconUrl,
    trend7d: extractTrend7d(itemRow.metadata),
  };

  if (!selectedLeague) {
    return {
      item,
      leagues: allLeagues,
      selectedLeague: null,
      range,
      latest: null,
      history: [],
    };
  }

  const latestRow = db
    .select({
      id: priceSnapshots.id,
      source: priceSnapshots.source,
      priceDivine: priceSnapshots.priceDivine,
      priceExalted: priceSnapshots.priceExalted,
      priceChaos: priceSnapshots.priceChaos,
      listingCount: priceSnapshots.listingCount,
      lowConfidence: priceSnapshots.lowConfidence,
      fetchedAt: priceSnapshots.fetchedAt,
    })
    .from(priceSnapshots)
    .where(
      and(
        eq(priceSnapshots.leagueId, selectedLeague.id),
        eq(priceSnapshots.itemId, itemId)
      )
    )
    .orderBy(desc(priceSnapshots.fetchedAt), desc(priceSnapshots.id))
    .limit(1)
    .get();

  if (!latestRow) {
    return {
      item,
      leagues: allLeagues,
      selectedLeague,
      range,
      latest: null,
      history: [],
    };
  }

  const baseMs = Date.parse(latestRow.fetchedAt);
  const cutoffIso = new Date(
    baseMs - RANGE_HOURS[range] * 60 * 60 * 1000
  ).toISOString();

  const history = db
    .select({
      id: priceSnapshots.id,
      source: priceSnapshots.source,
      priceDivine: priceSnapshots.priceDivine,
      priceExalted: priceSnapshots.priceExalted,
      priceChaos: priceSnapshots.priceChaos,
      listingCount: priceSnapshots.listingCount,
      lowConfidence: priceSnapshots.lowConfidence,
      fetchedAt: priceSnapshots.fetchedAt,
    })
    .from(priceSnapshots)
    .where(
      and(
        eq(priceSnapshots.leagueId, selectedLeague.id),
        eq(priceSnapshots.itemId, itemId),
        gte(priceSnapshots.fetchedAt, cutoffIso)
      )
    )
    .orderBy(asc(priceSnapshots.fetchedAt), asc(priceSnapshots.id))
    .all();

  return {
    item,
    leagues: allLeagues,
    selectedLeague,
    range,
    latest: latestRow,
    history,
  };
}
