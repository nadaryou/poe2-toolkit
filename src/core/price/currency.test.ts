import { describe, it, expect } from "vitest";
import { convertFromPrimaryCurrency } from "./currency";

describe("convertFromPrimaryCurrency", () => {
  it("converts divine primary value to divine, exalted, and chaos", () => {
    const result = convertFromPrimaryCurrency("divine", 0.003574, {
      exalted: 279.8,
      chaos: 19.55,
    });

    expect(result.priceDivine).toBe(0.003574);
    expect(result.priceExalted).toBeCloseTo(1.0, 2);
    expect(result.priceChaos).toBeCloseTo(0.069872, 4);
  });

  it("handles 1 divine orb cleanly", () => {
    const result = convertFromPrimaryCurrency("divine", 1, {
      exalted: 279.8,
      chaos: 19.55,
    });

    expect(result).toEqual({
      priceDivine: 1,
      priceExalted: 279.8,
      priceChaos: 19.55,
    });
  });

  it("returns nulls for invalid primary value", () => {
    const result = convertFromPrimaryCurrency("divine", -1, {
      exalted: 279.8,
      chaos: 19.55,
    });

    expect(result).toEqual({
      priceDivine: null,
      priceExalted: null,
      priceChaos: null,
    });
  });
});
