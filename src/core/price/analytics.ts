export type CurrencyAxis = "divine" | "exalted" | "chaos";

export interface AxisPriceHolder {
  priceDivine: number | null;
  priceExalted: number | null;
  priceChaos: number | null;
}

export function getPriceByAxis(
  prices: AxisPriceHolder,
  axis: CurrencyAxis
): number | null {
  if (axis === "divine") return prices.priceDivine;
  if (axis === "exalted") return prices.priceExalted;
  return prices.priceChaos;
}

export function calculatePercentChange(
  current: number | null,
  previous: number | null
): number | null {
  if (
    current === null ||
    previous === null ||
    !Number.isFinite(current) ||
    !Number.isFinite(previous) ||
    previous <= 0
  ) {
    return null;
  }
  const change = ((current - previous) / previous) * 100;
  return Math.round(change * 100) / 100;
}

export function formatPrice(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return "—";
  if (value >= 100) {
    return value.toLocaleString("en-US", {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    });
  }
  if (value >= 1) {
    return value.toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }
  return value.toLocaleString("en-US", {
    minimumFractionDigits: 4,
    maximumFractionDigits: 4,
  });
}

export function formatPercent(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return "—";
  const sign = value > 0 ? "+" : "";
  return `${sign}${value.toFixed(2)}%`;
}
