import { and, desc, eq } from "drizzle-orm";
import {
  aggregateStrategyPerformance,
  evaluateRunLog,
  type EvaluatedRunLog,
  type StrategyPerformance,
} from "../../core/farm/calculator";
import type { CurrencyAxis } from "../../core/price/analytics";
import { db } from "../client";
import {
  farmRunLogs,
  farmStrategies,
  items,
  leagues,
  type FarmLineItem,
} from "../schema";
import { getLatestMarketContext } from "./farms";
import type { LeagueOption } from "./prices";

export interface MarketItemOption {
  id: string;
  nameEn: string;
  nameJa: string | null;
  category: string;
  priceDivine: number | null;
  priceExalted: number | null;
  priceChaos: number | null;
}

export interface EvaluatedLogRecord {
  id: number;
  leagueId: string;
  runCount: number;
  durationMinutes: number;
  memo: string | null;
  recordedAt: string;
  evaluated: Record<CurrencyAxis, EvaluatedRunLog>;
}

export interface FarmDetailResponse {
  strategy: {
    id: string;
    name: string;
    mechanic: string;
    leaguePhase: string;
    difficulty: string;
    estimatedMinutesPerRun: number | null;
    notes: string | null;
    createdAt: string;
    updatedAt: string;
  };
  leagues: LeagueOption[];
  selectedLeague: LeagueOption | null;
  priceUpdatedAt: string | null;
  performance: Record<CurrencyAxis, StrategyPerformance>;
  logs: EvaluatedLogRecord[];
  marketItems: MarketItemOption[];
}

export interface CreateFarmRunLogInput {
  leagueId: string;
  runCount: number;
  durationMinutes: number;
  costs: FarmLineItem[];
  drops: FarmLineItem[];
  memo?: string | null;
}

const PINNED_ITEM_IDS = [
  "currency:divine-orb",
  "currency:exalted-orb",
  "currency:chaos-orb",
];

const VALID_CURRENCIES = new Set(["divine", "exalted", "chaos"]);

export function sanitizeLineItems(raw: unknown): FarmLineItem[] {
  if (!Array.isArray(raw)) return [];

  const cleaned: FarmLineItem[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== "object") continue;
    const obj = entry as Record<string, unknown>;
    const qty = Number(obj.qty);
    if (!Number.isFinite(qty) || qty <= 0) continue;

    const itemId =
      typeof obj.itemId === "string" && obj.itemId.trim().length > 0
        ? obj.itemId.trim()
        : undefined;
    const label =
      typeof obj.label === "string" && obj.label.trim().length > 0
        ? obj.label.trim()
        : undefined;

    if (!itemId && !label) continue;

    if (itemId) {
      cleaned.push({ itemId, label, qty });
    } else {
      const manualPrice = Number(obj.manualPrice);
      const manualCurrency =
        typeof obj.manualCurrency === "string" &&
        VALID_CURRENCIES.has(obj.manualCurrency)
          ? (obj.manualCurrency as CurrencyAxis)
          : "exalted";

      cleaned.push({
        label,
        qty,
        manualPrice:
          Number.isFinite(manualPrice) && manualPrice >= 0 ? manualPrice : null,
        manualCurrency,
      });
    }
  }

  return cleaned;
}

export function getFarmDetailData(
  strategyId: string,
  requestedLeagueId?: string
): FarmDetailResponse | null {
  const strategy = db
    .select()
    .from(farmStrategies)
    .where(eq(farmStrategies.id, strategyId))
    .limit(1)
    .get();

  if (!strategy) {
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

  const allItems = db
    .select({
      id: items.id,
      nameEn: items.nameEn,
      nameJa: items.nameJa,
      category: items.category,
    })
    .from(items)
    .orderBy(items.nameEn)
    .all();

  const emptyMarket = {
    priceMap: new Map(),
    rates: { exaltedPerDivine: null, chaosPerDivine: null },
    priceUpdatedAt: null,
  };

  const market = selectedLeague
    ? getLatestMarketContext(selectedLeague.id)
    : emptyMarket;

  const marketItems: MarketItemOption[] = allItems
    .map((item) => {
      const price = market.priceMap.get(item.id);
      return {
        id: item.id,
        nameEn: item.nameEn,
        nameJa: item.nameJa,
        category: item.category,
        priceDivine: price?.priceDivine ?? null,
        priceExalted: price?.priceExalted ?? null,
        priceChaos: price?.priceChaos ?? null,
      };
    })
    .sort((a, b) => {
      const ai = PINNED_ITEM_IDS.indexOf(a.id);
      const bi = PINNED_ITEM_IDS.indexOf(b.id);
      if (ai !== -1 || bi !== -1) {
        if (ai === -1) return 1;
        if (bi === -1) return -1;
        return ai - bi;
      }
      return a.nameEn.localeCompare(b.nameEn);
    });

  const rawLogs = selectedLeague
    ? db
        .select()
        .from(farmRunLogs)
        .where(
          and(
            eq(farmRunLogs.strategyId, strategy.id),
            eq(farmRunLogs.leagueId, selectedLeague.id)
          )
        )
        .orderBy(desc(farmRunLogs.recordedAt), desc(farmRunLogs.id))
        .all()
    : [];

  const performance: Record<CurrencyAxis, StrategyPerformance> = {
    divine: aggregateStrategyPerformance(
      rawLogs,
      "divine",
      market.priceMap,
      market.rates
    ),
    exalted: aggregateStrategyPerformance(
      rawLogs,
      "exalted",
      market.priceMap,
      market.rates
    ),
    chaos: aggregateStrategyPerformance(
      rawLogs,
      "chaos",
      market.priceMap,
      market.rates
    ),
  };

  const logs: EvaluatedLogRecord[] = rawLogs.map((log) => ({
    id: log.id,
    leagueId: log.leagueId,
    runCount: log.runCount,
    durationMinutes: log.durationMinutes,
    memo: log.memo,
    recordedAt: log.recordedAt,
    evaluated: {
      divine: evaluateRunLog(log, "divine", market.priceMap, market.rates),
      exalted: evaluateRunLog(log, "exalted", market.priceMap, market.rates),
      chaos: evaluateRunLog(log, "chaos", market.priceMap, market.rates),
    },
  }));

  return {
    strategy,
    leagues: allLeagues,
    selectedLeague,
    priceUpdatedAt: market.priceUpdatedAt,
    performance,
    logs,
    marketItems,
  };
}

export function addFarmRunLog(
  strategyId: string,
  input: CreateFarmRunLogInput
) {
  const strategy = db
    .select({ id: farmStrategies.id })
    .from(farmStrategies)
    .where(eq(farmStrategies.id, strategyId))
    .limit(1)
    .get();

  if (!strategy) {
    throw new Error("指定されたファーム手法が見つかりません");
  }

  const league = db
    .select({ id: leagues.id })
    .from(leagues)
    .where(eq(leagues.id, input.leagueId))
    .limit(1)
    .get();

  if (!league) {
    throw new Error("指定されたリーグが見つかりません");
  }

  if (!Number.isInteger(input.runCount) || input.runCount < 1) {
    throw new Error("周回数は1以上の整数で指定してください");
  }

  if (!Number.isFinite(input.durationMinutes) || input.durationMinutes <= 0) {
    throw new Error("所要時間（分）は0より大きい数値で指定してください");
  }

  const now = new Date().toISOString();
  const inserted = db
    .insert(farmRunLogs)
    .values({
      leagueId: input.leagueId,
      strategyId,
      runCount: input.runCount,
      durationMinutes: input.durationMinutes,
      costs: input.costs,
      drops: input.drops,
      memo: input.memo?.trim() || null,
      recordedAt: now,
    })
    .returning()
    .get();

  db.update(farmStrategies)
    .set({ updatedAt: now })
    .where(eq(farmStrategies.id, strategyId))
    .run();

  return inserted;
}

export function deleteFarmRunLog(strategyId: string, logId: number): boolean {
  const result = db
    .delete(farmRunLogs)
    .where(
      and(eq(farmRunLogs.id, logId), eq(farmRunLogs.strategyId, strategyId))
    )
    .run();

  return result.changes > 0;
}

export function deleteFarmStrategy(strategyId: string): boolean {
  const result = db
    .delete(farmStrategies)
    .where(eq(farmStrategies.id, strategyId))
    .run();

  return result.changes > 0;
}
