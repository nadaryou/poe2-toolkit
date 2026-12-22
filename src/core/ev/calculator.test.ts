import { describe, expect, it } from "vitest";
import { evaluateEvRecipes, type EvPriceInput } from "./calculator";
import type { EvRecipe } from "./recipes";

describe("EV and conversion calculator", () => {
  it("computes splinter and 3:1 conversion profits accurately", () => {
    const prices: EvPriceInput[] = [
      { itemId: "delirium:simulacrum-splinter", priceDivine: 0.03022, lowConfidence: false },
      { itemId: "delirium:simulacrum", priceDivine: 9.72, lowConfidence: false },
      { itemId: "delirium:concentrated-liquid-suffering", priceDivine: 2.0, lowConfidence: false },
      { itemId: "delirium:concentrated-liquid-isolation", priceDivine: 6.61, lowConfidence: false },
    ];
    const recipes: EvRecipe[] = [
      {
        id: "conv:simulacrum",
        name: "Simulacrum",
        kind: "conversion",
        enabled: true,
        estimated: false,
        inputs: [{ itemId: "delirium:simulacrum-splinter", qty: 300 }],
        outputs: [{ itemId: "delirium:simulacrum", expectedQty: 1 }],
      },
      {
        id: "conv:liq-isolation",
        name: "Isolation",
        kind: "conversion",
        enabled: true,
        estimated: false,
        inputs: [{ itemId: "delirium:concentrated-liquid-suffering", qty: 3 }],
        outputs: [{ itemId: "delirium:concentrated-liquid-isolation", expectedQty: 1 }],
      },
    ];

    const res = evaluateEvRecipes(prices, recipes);
    expect(res).toHaveLength(2);
    expect(res[0].id).toBe("conv:simulacrum");
    expect(res[0].costDivine).toBeCloseTo(9.066, 3);
    expect(res[0].profitDivine).toBeCloseTo(0.654, 3);
    expect(res[0].marginPercent).toBeCloseTo(7.21, 1);
    expect(res[1].id).toBe("conv:liq-isolation");
    expect(res[1].profitDivine).toBeCloseTo(0.61, 3);
  });

  it("tolerates missing optional boss drops and propagates lowConfidence", () => {
    const prices: EvPriceInput[] = [
      { itemId: "frag:a", priceDivine: 2, lowConfidence: false },
      { itemId: "frag:b", priceDivine: 3, lowConfidence: true },
      { itemId: "drop:hit", priceDivine: 20, lowConfidence: false },
    ];
    const recipes: EvRecipe[] = [
      {
        id: "boss:test",
        name: "Test Boss",
        kind: "boss",
        enabled: true,
        estimated: true,
        inputs: [
          { itemId: "frag:a", qty: 1 },
          { itemId: "frag:b", qty: 1 },
        ],
        outputs: [
          { itemId: "drop:hit", expectedQty: 0.3 },
          { itemId: "drop:missing", expectedQty: 0.5 },
        ],
      },
    ];

    const res = evaluateEvRecipes(prices, recipes);
    expect(res).toHaveLength(1);
    expect(res[0].costDivine).toBe(5);
    expect(res[0].expectedValueDivine).toBe(6);
    expect(res[0].profitDivine).toBe(1);
    expect(res[0].lowConfidence).toBe(true);
    expect(res[0].missingDrops).toEqual(["drop:missing"]);
  });
});
