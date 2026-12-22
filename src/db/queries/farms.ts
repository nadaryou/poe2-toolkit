import { desc, eq } from "drizzle-orm";
import {
  aggregateStrategyPerformance,
  type CurrencyConversionRates,
  type ItemPriceInfo,
} from "../../core/farm/calculator";
import type { CurrencyAxis } from "../../core/price/analytics";
import { db } from "../client";
import {
  farmRunLogs,
  farmStrategies,
  items,
  leagues,
  priceSnapshots,
} from "../schema";
import type { LeagueOption } from "./prices";

export interface PerformanceSummary {
  logCount: number;
  totalRuns: number;
  totalMinutes: number;
  totalCost: number;
  totalRevenue: number;
  netProfit: number;
  profitPerRun: number | null;
  profitPerHour: number | null;
  roiPercent: number | null;
  lowSample: boolean;
  unpricedCount: number;
}

export interface FarmRankingItem {
  id: string;
  name: string;
  mechanic: string;
  leaguePhase: string;
  difficulty: string;
  estimatedMinutesPerRun: number | null;
  notes: string | null;
  updatedAt: string;
  performance: Record<CurrencyAxis, PerformanceSummary>;
}

export interface FarmRankingResponse {
  leagues: LeagueOption[];
  selectedLeague: LeagueOption | null;
  priceUpdatedAt: string | null;
  strategies: FarmRankingItem[];
}

export interface MarketPriceContext {
  priceMap: Map<string, ItemPriceInfo>;
  rates: CurrencyConversionRates;
  priceUpdatedAt: string | null;
}

export interface CreateFarmStrategyInput {
  name: string;
  mechanic?: string;
  leaguePhase?: string;
  difficulty?: string;
  estimatedMinutesPerRun?: number | null;
  notes?: string | null;
}

const VALID_MECHANICS = new Set([
  "breach",
  "ritual",
  "delirium",
  "expedition",
  "trial_of_chaos",
  "sekhemas",
  "boss",
  "mapping",
  "other",
]);

const VALID_PHASES = new Set(["early", "mid", "late", "any"]);
const VALID_DIFFICULTIES = new Set(["low", "mid", "high"]);

function slugify(value: string): string {
  const base = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return base || `farm-${Date.now()}`;
}

export function getLatestMarketContext(leagueId: string): MarketPriceContext {
  const rows = db
    .select({
      itemId: items.id,
      nameEn: items.nameEn,
      priceDivine: priceSnapshots.priceDivine,
      priceExalted: priceSnapshots.priceExalted,
      priceChaos: priceSnapshots.priceChaos,
      fetchedAt: priceSnapshots.fetchedAt,
    })
    .from(priceSnapshots)
    .innerJoin(items, eq(priceSnapshots.itemId, items.id))
    .where(eq(priceSnapshots.leagueId, leagueId))
    .orderBy(desc(priceSnapshots.fetchedAt), desc(priceSnapshots.id))
    .all();

  const priceMap = new Map<string, ItemPriceInfo>();
  let priceUpdatedAt: string | null = null;

  for (const row of rows) {
    if (!priceUpdatedAt) {
      priceUpdatedAt = row.fetchedAt;
    }
    if (!priceMap.has(row.itemId)) {
      priceMap.set(row.itemId, {
        nameEn: row.nameEn,
        priceDivine: row.priceDivine,
        priceExalted: row.priceExalted,
        priceChaos: row.priceChaos,
      });
    }
  }

  let exaltedPerDivine: number | null = null;
  let chaosPerDivine: number | null = null;

  const divine = priceMap.get("currency:divine-orb");
  if (divine) {
    if (divine.priceExalted && divine.priceExalted > 0) {
      exaltedPerDivine = divine.priceExalted;
    }
    if (divine.priceChaos && divine.priceChaos > 0) {
      chaosPerDivine = divine.priceChaos;
    }
  }

  if (exaltedPerDivine === null) {
    const exalted = priceMap.get("currency:exalted-orb");
    if (exalted?.priceDivine && exalted.priceDivine > 0) {
      exaltedPerDivine = 1 / exalted.priceDivine;
    }
  }

  if (chaosPerDivine === null) {
    const chaos = priceMap.get("currency:chaos-orb");
    if (chaos?.priceDivine && chaos.priceDivine > 0) {
      chaosPerDivine = 1 / chaos.priceDivine;
    }
  }

  if (exaltedPerDivine === null || chaosPerDivine === null) {
    for (const info of priceMap.values()) {
      if (info.priceDivine && info.priceDivine > 0) {
        if (exaltedPerDivine === null && info.priceExalted && info.priceExalted > 0) {
          exaltedPerDivine = info.priceExalted / info.priceDivine;
        }
        if (chaosPerDivine === null && info.priceChaos && info.priceChaos > 0) {
          chaosPerDivine = info.priceChaos / info.priceDivine;
        }
      }
      if (exaltedPerDivine !== null && chaosPerDivine !== null) break;
    }
  }

  return {
    priceMap,
    rates: { exaltedPerDivine, chaosPerDivine },
    priceUpdatedAt,
  };
}

export function getFarmRankingData(
  requestedLeagueId?: string
): FarmRankingResponse {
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

  const allStrategies = db
    .select()
    .from(farmStrategies)
    .orderBy(farmStrategies.name)
    .all();

  if (!selectedLeague) {
    return {
      leagues: allLeagues,
      selectedLeague: null,
      priceUpdatedAt: null,
      strategies: [],
    };
  }

  const market = getLatestMarketContext(selectedLeague.id);
  const logs = db
    .select()
    .from(farmRunLogs)
    .where(eq(farmRunLogs.leagueId, selectedLeague.id))
    .all();

  const logsByStrategy = new Map<string, typeof logs>();
  for (const log of logs) {
    const bucket = logsByStrategy.get(log.strategyId);
    if (bucket) {
      bucket.push(log);
    } else {
      logsByStrategy.set(log.strategyId, [log]);
    }
  }

  const strategies: FarmRankingItem[] = allStrategies.map((strategy) => {
    const strategyLogs = logsByStrategy.get(strategy.id) ?? [];

    const summarize = (axis: CurrencyAxis): PerformanceSummary => {
      const perf = aggregateStrategyPerformance(
        strategyLogs,
        axis,
        market.priceMap,
        market.rates
      );
      return {
        logCount: perf.logCount,
        totalRuns: perf.totalRuns,
        totalMinutes: perf.totalMinutes,
        totalCost: perf.totalCost,
        totalRevenue: perf.totalRevenue,
        netProfit: perf.netProfit,
        profitPerRun: perf.profitPerRun,
        profitPerHour: perf.profitPerHour,
        roiPercent: perf.roiPercent,
        lowSample: perf.lowSample,
        unpricedCount: perf.unpricedCount,
      };
    };

    return {
      id: strategy.id,
      name: strategy.name,
      mechanic: strategy.mechanic,
      leaguePhase: strategy.leaguePhase,
      difficulty: strategy.difficulty,
      estimatedMinutesPerRun: strategy.estimatedMinutesPerRun,
      notes: strategy.notes,
      updatedAt: strategy.updatedAt,
      performance: {
        divine: summarize("divine"),
        exalted: summarize("exalted"),
        chaos: summarize("chaos"),
      },
    };
  });

  strategies.sort((a, b) => {
    const av = a.performance.divine.profitPerHour ?? Number.NEGATIVE_INFINITY;
    const bv = b.performance.divine.profitPerHour ?? Number.NEGATIVE_INFINITY;
    if (bv !== av) return bv - av;
    return a.name.localeCompare(b.name);
  });

  return {
    leagues: allLeagues,
    selectedLeague,
    priceUpdatedAt: market.priceUpdatedAt,
    strategies,
  };
}

export function createFarmStrategy(input: CreateFarmStrategyInput) {
  const name = input.name.trim();
  if (!name) {
    throw new Error("手法名（name）は必須です");
  }

  const mechanic = VALID_MECHANICS.has(input.mechanic ?? "")
    ? input.mechanic!
    : "other";
  const leaguePhase = VALID_PHASES.has(input.leaguePhase ?? "")
    ? input.leaguePhase!
    : "any";
  const difficulty = VALID_DIFFICULTIES.has(input.difficulty ?? "")
    ? input.difficulty!
    : "mid";

  const estimatedMinutesPerRun =
    typeof input.estimatedMinutesPerRun === "number" &&
    Number.isFinite(input.estimatedMinutesPerRun) &&
    input.estimatedMinutesPerRun > 0
      ? input.estimatedMinutesPerRun
      : null;

  let id = slugify(name);
  const existing = db
    .select({ id: farmStrategies.id })
    .from(farmStrategies)
    .where(eq(farmStrategies.id, id))
    .limit(1)
    .get();

  if (existing) {
    id = `${id}-${Math.random().toString(36).slice(2, 6)}`;
  }

  const now = new Date().toISOString();
  const created = {
    id,
    name,
    mechanic,
    leaguePhase,
    difficulty,
    estimatedMinutesPerRun,
    notes: input.notes?.trim() || null,
    createdAt: now,
    updatedAt: now,
  };

  db.insert(farmStrategies).values(created).run();
  return created;
}
