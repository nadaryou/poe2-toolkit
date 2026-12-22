import {
  getPriceByAxis,
  type AxisPriceHolder,
  type CurrencyAxis,
} from "../price/analytics";
import type { FarmLineItem } from "../../db/schema";

export interface CurrencyConversionRates {
  exaltedPerDivine: number | null;
  chaosPerDivine: number | null;
}

export interface ItemPriceInfo extends AxisPriceHolder {
  nameEn: string;
}

export interface EvaluatedLineItem {
  key: string;
  itemId: string | null;
  label: string;
  qty: number;
  unitPrice: number | null;
  totalPrice: number;
  source: "market" | "manual" | "unpriced";
}

export interface FarmLogInput {
  id?: number;
  runCount: number;
  durationMinutes: number;
  costs: FarmLineItem[];
  drops: FarmLineItem[];
}

export interface EvaluatedRunLog {
  runCount: number;
  durationMinutes: number;
  totalCost: number;
  totalRevenue: number;
  netProfit: number;
  profitPerRun: number | null;
  profitPerHour: number | null;
  roiPercent: number | null;
  unpricedCount: number;
  costDetails: EvaluatedLineItem[];
  dropDetails: EvaluatedLineItem[];
}

export interface BreakdownItem {
  key: string;
  itemId: string | null;
  label: string;
  totalQty: number;
  totalValue: number;
  sharePercent: number;
}

export interface StrategyPerformance {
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
  costBreakdown: BreakdownItem[];
  dropBreakdown: BreakdownItem[];
}

const LOW_SAMPLE_RUN_THRESHOLD = 5;

function roundValue(value: number, digits = 4): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

export function convertCurrencyAmount(
  amount: number,
  from: CurrencyAxis,
  to: CurrencyAxis,
  rates: CurrencyConversionRates
): number | null {
  if (!Number.isFinite(amount) || amount < 0) return null;
  if (from === to) return roundValue(amount);

  let amountInDivine: number | null = null;
  if (from === "divine") {
    amountInDivine = amount;
  } else if (from === "exalted") {
    if (rates.exaltedPerDivine && rates.exaltedPerDivine > 0) {
      amountInDivine = amount / rates.exaltedPerDivine;
    }
  } else if (from === "chaos") {
    if (rates.chaosPerDivine && rates.chaosPerDivine > 0) {
      amountInDivine = amount / rates.chaosPerDivine;
    }
  }

  if (amountInDivine === null) return null;

  if (to === "divine") return roundValue(amountInDivine);
  if (to === "exalted") {
    return rates.exaltedPerDivine && rates.exaltedPerDivine > 0
      ? roundValue(amountInDivine * rates.exaltedPerDivine)
      : null;
  }
  return rates.chaosPerDivine && rates.chaosPerDivine > 0
    ? roundValue(amountInDivine * rates.chaosPerDivine)
    : null;
}

export function evaluateLineItem(
  line: FarmLineItem,
  axis: CurrencyAxis,
  priceMap: Map<string, ItemPriceInfo>,
  rates: CurrencyConversionRates
): EvaluatedLineItem {
  const qty = Number.isFinite(line.qty) && line.qty > 0 ? line.qty : 0;

  if (line.itemId) {
    const market = priceMap.get(line.itemId);
    const marketUnit = market ? getPriceByAxis(market, axis) : null;
    if (market && marketUnit !== null) {
      return {
        key: `item:${line.itemId}`,
        itemId: line.itemId,
        label: line.label?.trim() || market.nameEn,
        qty,
        unitPrice: marketUnit,
        totalPrice: roundValue(marketUnit * qty),
        source: "market",
      };
    }
  }

  if (
    typeof line.manualPrice === "number" &&
    Number.isFinite(line.manualPrice) &&
    line.manualPrice >= 0
  ) {
    const manualCurrency = line.manualCurrency ?? "exalted";
    const convertedUnit = convertCurrencyAmount(
      line.manualPrice,
      manualCurrency,
      axis,
      rates
    );
    const label = line.label?.trim() || line.itemId || "Manual Item";
    if (convertedUnit !== null) {
      return {
        key: line.itemId ? `item:${line.itemId}` : `manual:${label.toLowerCase()}`,
        itemId: line.itemId ?? null,
        label,
        qty,
        unitPrice: convertedUnit,
        totalPrice: roundValue(convertedUnit * qty),
        source: "manual",
      };
    }
  }

  const fallbackLabel = line.label?.trim() || line.itemId || "Unknown Item";
  return {
    key: line.itemId ? `item:${line.itemId}` : `unknown:${fallbackLabel.toLowerCase()}`,
    itemId: line.itemId ?? null,
    label: fallbackLabel,
    qty,
    unitPrice: null,
    totalPrice: 0,
    source: "unpriced",
  };
}

export function evaluateRunLog(
  log: FarmLogInput,
  axis: CurrencyAxis,
  priceMap: Map<string, ItemPriceInfo>,
  rates: CurrencyConversionRates
): EvaluatedRunLog {
  const costDetails = log.costs.map((c) =>
    evaluateLineItem(c, axis, priceMap, rates)
  );
  const dropDetails = log.drops.map((d) =>
    evaluateLineItem(d, axis, priceMap, rates)
  );

  const totalCost = roundValue(
    costDetails.reduce((sum, item) => sum + item.totalPrice, 0)
  );
  const totalRevenue = roundValue(
    dropDetails.reduce((sum, item) => sum + item.totalPrice, 0)
  );
  const netProfit = roundValue(totalRevenue - totalCost);

  const profitPerRun =
    log.runCount > 0 ? roundValue(netProfit / log.runCount) : null;
  const profitPerHour =
    log.durationMinutes > 0
      ? roundValue(netProfit / (log.durationMinutes / 60))
      : null;
  const roiPercent =
    totalCost > 0 ? roundValue((netProfit / totalCost) * 100, 2) : null;

  const unpricedCount =
    costDetails.filter((i) => i.source === "unpriced").length +
    dropDetails.filter((i) => i.source === "unpriced").length;

  return {
    runCount: log.runCount,
    durationMinutes: log.durationMinutes,
    totalCost,
    totalRevenue,
    netProfit,
    profitPerRun,
    profitPerHour,
    roiPercent,
    unpricedCount,
    costDetails,
    dropDetails,
  };
}

function buildBreakdown(
  details: EvaluatedLineItem[],
  grandTotal: number
): BreakdownItem[] {
  const map = new Map<
    string,
    { itemId: string | null; label: string; totalQty: number; totalValue: number }
  >();

  for (const item of details) {
    const existing = map.get(item.key);
    if (existing) {
      existing.totalQty = roundValue(existing.totalQty + item.qty);
      existing.totalValue = roundValue(existing.totalValue + item.totalPrice);
    } else {
      map.set(item.key, {
        itemId: item.itemId,
        label: item.label,
        totalQty: item.qty,
        totalValue: item.totalPrice,
      });
    }
  }

  return Array.from(map.entries())
    .map(([key, v]) => ({
      key,
      itemId: v.itemId,
      label: v.label,
      totalQty: v.totalQty,
      totalValue: v.totalValue,
      sharePercent:
        grandTotal > 0 ? roundValue((v.totalValue / grandTotal) * 100, 1) : 0,
    }))
    .sort((a, b) => b.totalValue - a.totalValue);
}

export function aggregateStrategyPerformance(
  logs: FarmLogInput[],
  axis: CurrencyAxis,
  priceMap: Map<string, ItemPriceInfo>,
  rates: CurrencyConversionRates
): StrategyPerformance {
  if (logs.length === 0) {
    return {
      logCount: 0,
      totalRuns: 0,
      totalMinutes: 0,
      totalCost: 0,
      totalRevenue: 0,
      netProfit: 0,
      profitPerRun: null,
      profitPerHour: null,
      roiPercent: null,
      lowSample: true,
      unpricedCount: 0,
      costBreakdown: [],
      dropBreakdown: [],
    };
  }

  const evaluated = logs.map((l) => evaluateRunLog(l, axis, priceMap, rates));
  const totalRuns = evaluated.reduce((sum, l) => sum + l.runCount, 0);
  const totalMinutes = roundValue(
    evaluated.reduce((sum, l) => sum + l.durationMinutes, 0),
    2
  );
  const totalCost = roundValue(
    evaluated.reduce((sum, l) => sum + l.totalCost, 0)
  );
  const totalRevenue = roundValue(
    evaluated.reduce((sum, l) => sum + l.totalRevenue, 0)
  );
  const netProfit = roundValue(totalRevenue - totalCost);
  const unpricedCount = evaluated.reduce((sum, l) => sum + l.unpricedCount, 0);

  const allCosts = evaluated.flatMap((l) => l.costDetails);
  const allDrops = evaluated.flatMap((l) => l.dropDetails);

  return {
    logCount: logs.length,
    totalRuns,
    totalMinutes,
    totalCost,
    totalRevenue,
    netProfit,
    profitPerRun: totalRuns > 0 ? roundValue(netProfit / totalRuns) : null,
    profitPerHour:
      totalMinutes > 0 ? roundValue(netProfit / (totalMinutes / 60)) : null,
    roiPercent:
      totalCost > 0 ? roundValue((netProfit / totalCost) * 100, 2) : null,
    lowSample: totalRuns < LOW_SAMPLE_RUN_THRESHOLD,
    unpricedCount,
    costBreakdown: buildBreakdown(allCosts, totalCost),
    dropBreakdown: buildBreakdown(allDrops, totalRevenue),
  };
}
