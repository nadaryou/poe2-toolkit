import type { EvRecipe } from "./recipes";

export interface EvPriceInput {
  itemId: string;
  priceDivine: number | null;
  lowConfidence: boolean;
}

export interface EvCheckResult {
  id: string;
  name: string;
  kind: "conversion" | "boss";
  estimated: boolean;
  costDivine: number;
  expectedValueDivine: number;
  profitDivine: number;
  marginPercent: number | null;
  lowConfidence: boolean;
  missingDrops: string[];
  note?: string;
}

function round4(value: number): number {
  return Math.round(value * 10000) / 10000;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function evaluateEvRecipes(
  prices: EvPriceInput[],
  recipes: EvRecipe[]
): EvCheckResult[] {
  const priceMap = new Map<string, EvPriceInput>();
  for (const p of prices) {
    priceMap.set(p.itemId, p);
  }

  const results: EvCheckResult[] = [];

  for (const recipe of recipes) {
    if (!recipe.enabled || recipe.inputs.length === 0 || recipe.outputs.length === 0) {
      continue;
    }

    let costDivine = 0;
    let missingInput = false;
    let lowConfidence = false;

    for (const input of recipe.inputs) {
      const entry = priceMap.get(input.itemId);
      if (
        !entry ||
        entry.priceDivine === null ||
        !Number.isFinite(entry.priceDivine) ||
        entry.priceDivine <= 0
      ) {
        missingInput = true;
        break;
      }
      costDivine += entry.priceDivine * input.qty;
      if (entry.lowConfidence) lowConfidence = true;
    }

    if (missingInput || costDivine <= 0) continue;

    let grossEvDivine = 0;
    let resolvedOutputs = 0;
    const missingDrops: string[] = [];

    for (const output of recipe.outputs) {
      const entry = priceMap.get(output.itemId);
      if (
        !entry ||
        entry.priceDivine === null ||
        !Number.isFinite(entry.priceDivine) ||
        entry.priceDivine <= 0
      ) {
        missingDrops.push(output.itemId);
        continue;
      }
      grossEvDivine += entry.priceDivine * output.expectedQty;
      resolvedOutputs++;
      if (entry.lowConfidence) lowConfidence = true;
    }

    if (recipe.kind === "conversion" && missingDrops.length > 0) continue;
    if (resolvedOutputs === 0) continue;

    const feeFactor = 1 - Math.max(0, Math.min(99, recipe.feePercent ?? 0)) / 100;
    const expectedValueDivine = grossEvDivine * feeFactor;
    const profitDivine = expectedValueDivine - costDivine;
    const marginPercent = costDivine > 0 ? (profitDivine / costDivine) * 100 : null;

    results.push({
      id: recipe.id,
      name: recipe.name,
      kind: recipe.kind,
      estimated: recipe.estimated,
      costDivine: round4(costDivine),
      expectedValueDivine: round4(expectedValueDivine),
      profitDivine: round4(profitDivine),
      marginPercent: marginPercent !== null ? round2(marginPercent) : null,
      lowConfidence,
      missingDrops,
      note: recipe.note,
    });
  }

  return results.sort((a, b) => b.profitDivine - a.profitDivine);
}
