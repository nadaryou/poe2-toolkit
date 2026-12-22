export interface CurrencyRates {
  divine?: number;
  exalted?: number;
  chaos?: number;
}

export interface ThreeAxisPrice {
  priceDivine: number | null;
  priceExalted: number | null;
  priceChaos: number | null;
}

export function roundPrice(value: number, digits = 6): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

export function convertFromPrimaryCurrency(
  primaryCurrency: string,
  primaryValue: number,
  rates: CurrencyRates
): ThreeAxisPrice {
  if (!Number.isFinite(primaryValue) || primaryValue < 0) {
    return { priceDivine: null, priceExalted: null, priceChaos: null };
  }

  const primary = primaryCurrency.toLowerCase();

  if (primary === "divine") {
    return {
      priceDivine: roundPrice(primaryValue),
      priceExalted:
        rates.exalted != null ? roundPrice(primaryValue * rates.exalted) : null,
      priceChaos:
        rates.chaos != null ? roundPrice(primaryValue * rates.chaos) : null,
    };
  }

  if (primary === "exalted") {
    return {
      priceDivine:
        rates.divine != null ? roundPrice(primaryValue * rates.divine) : null,
      priceExalted: roundPrice(primaryValue),
      priceChaos:
        rates.chaos != null ? roundPrice(primaryValue * rates.chaos) : null,
    };
  }

  if (primary === "chaos") {
    return {
      priceDivine:
        rates.divine != null ? roundPrice(primaryValue * rates.divine) : null,
      priceExalted:
        rates.exalted != null ? roundPrice(primaryValue * rates.exalted) : null,
      priceChaos: roundPrice(primaryValue),
    };
  }

  return { priceDivine: null, priceExalted: null, priceChaos: null };
}
