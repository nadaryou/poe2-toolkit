import { describe, it, expect } from "vitest";
import {
  calculatePercentChange,
  formatPercent,
  formatPrice,
  getPriceByAxis,
} from "./analytics";

describe("price analytics", () => {
  it("selects price by currency axis", () => {
    const prices = { priceDivine: 1, priceExalted: 279.8, priceChaos: 19.55 };
    expect(getPriceByAxis(prices, "divine")).toBe(1);
    expect(getPriceByAxis(prices, "exalted")).toBe(279.8);
    expect(getPriceByAxis(prices, "chaos")).toBe(19.55);
  });

  it("calculates percentage change safely", () => {
    expect(calculatePercentChange(120, 100)).toBe(20);
    expect(calculatePercentChange(90, 100)).toBe(-10);
    expect(calculatePercentChange(100, 0)).toBeNull();
    expect(calculatePercentChange(null, 100)).toBeNull();
  });

  it("formats prices and percentages", () => {
    expect(formatPrice(1294)).toBe("1,294.0");
    expect(formatPrice(1.75)).toBe("1.75");
    expect(formatPrice(0.003574)).toBe("0.0036");
    expect(formatPrice(null)).toBe("—");
    expect(formatPercent(12.345)).toBe("+12.35%");
    expect(formatPercent(-5.2)).toBe("-5.20%");
    expect(formatPercent(null)).toBe("—");
  });
});
