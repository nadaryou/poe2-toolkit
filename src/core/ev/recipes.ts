export interface EvIngredient {
  itemId: string;
  qty: number;
}

export interface EvDropEntry {
  itemId: string;
  /** 1周あたりの期待ドロップ数（例: 0.25 = 25%で1個） */
  expectedQty: number;
}

export interface EvRecipe {
  id: string;
  name: string;
  kind: "conversion" | "boss";
  enabled: boolean;
  /** ドロップ率・変換比率が未確定の仮値なら true */
  estimated: boolean;
  inputs: EvIngredient[];
  outputs: EvDropEntry[];
  /** 取引摩擦等の差し引き率（%） */
  feePercent?: number;
  note?: string;
}

/**
 * ボスEV・変換差益の参照レシピ定義。
 * - conversion の個数（300個 / 3:1）は現行パッチ仕様と一致するか適宜確認してください。
 * - boss の expectedQty は初期の仮置き値です。実測・体感に合わせて調整してください。
 */
export const DEFAULT_EV_RECIPES: EvRecipe[] = [
  // --- Splinter → 入場券 ---
  {
    id: "conv:simulacrum",
    name: "Simulacrum (300個変換)",
    kind: "conversion",
    enabled: true,
    estimated: false,
    inputs: [{ itemId: "delirium:simulacrum-splinter", qty: 300 }],
    outputs: [{ itemId: "delirium:simulacrum", expectedQty: 1 }],
  },
  {
    id: "conv:breachstone",
    name: "Breachstone (300個変換)",
    kind: "conversion",
    enabled: true,
    estimated: false,
    inputs: [{ itemId: "breach:breach-splinter", qty: 300 }],
    outputs: [{ itemId: "breach:breachstone", expectedQty: 1 }],
  },

  // --- Delirium Liquid 3:1 上位変換 ---
  {
    id: "conv:liq-isolation",
    name: "Liquid Isolation (3:1)",
    kind: "conversion",
    enabled: true,
    estimated: false,
    inputs: [{ itemId: "delirium:concentrated-liquid-suffering", qty: 3 }],
    outputs: [{ itemId: "delirium:concentrated-liquid-isolation", expectedQty: 1 }],
  },
  {
    id: "conv:liq-suffering",
    name: "Liquid Suffering (3:1)",
    kind: "conversion",
    enabled: true,
    estimated: false,
    inputs: [{ itemId: "delirium:concentrated-liquid-fear", qty: 3 }],
    outputs: [{ itemId: "delirium:concentrated-liquid-suffering", expectedQty: 1 }],
  },
  {
    id: "conv:liq-fear",
    name: "Liquid Fear (3:1)",
    kind: "conversion",
    enabled: true,
    estimated: false,
    inputs: [{ itemId: "delirium:liquid-despair", qty: 3 }],
    outputs: [{ itemId: "delirium:concentrated-liquid-fear", expectedQty: 1 }],
  },
  {
    id: "conv:liq-despair",
    name: "Liquid Despair (3:1)",
    kind: "conversion",
    enabled: true,
    estimated: false,
    inputs: [{ itemId: "delirium:liquid-disgust", qty: 3 }],
    outputs: [{ itemId: "delirium:liquid-despair", expectedQty: 1 }],
  },
  {
    id: "conv:liq-disgust",
    name: "Liquid Disgust (3:1)",
    kind: "conversion",
    enabled: true,
    estimated: false,
    inputs: [{ itemId: "delirium:liquid-envy", qty: 3 }],
    outputs: [{ itemId: "delirium:liquid-disgust", expectedQty: 1 }],
  },
  {
    id: "conv:liq-envy",
    name: "Liquid Envy (3:1)",
    kind: "conversion",
    enabled: true,
    estimated: false,
    inputs: [{ itemId: "delirium:liquid-paranoia", qty: 3 }],
    outputs: [{ itemId: "delirium:liquid-envy", expectedQty: 1 }],
  },
  {
    id: "conv:liq-paranoia",
    name: "Liquid Paranoia (3:1)",
    kind: "conversion",
    enabled: true,
    estimated: false,
    inputs: [{ itemId: "delirium:diluted-liquid-greed", qty: 3 }],
    outputs: [{ itemId: "delirium:liquid-paranoia", expectedQty: 1 }],
  },
  {
    id: "conv:liq-greed",
    name: "Liquid Greed (3:1)",
    kind: "conversion",
    enabled: true,
    estimated: false,
    inputs: [{ itemId: "delirium:diluted-liquid-guilt", qty: 3 }],
    outputs: [{ itemId: "delirium:diluted-liquid-greed", expectedQty: 1 }],
  },
  {
    id: "conv:liq-guilt",
    name: "Liquid Guilt (3:1)",
    kind: "conversion",
    enabled: true,
    estimated: false,
    inputs: [{ itemId: "delirium:diluted-liquid-ire", qty: 3 }],
    outputs: [{ itemId: "delirium:diluted-liquid-guilt", expectedQty: 1 }],
  },

  // --- ボス周回 EV（初期テンプレート・expectedQty は仮置き） ---
  {
    id: "boss:arbiter-of-ash",
    name: "Arbiter of Ash",
    kind: "boss",
    enabled: true,
    estimated: true,
    inputs: [
      { itemId: "fragments:ancient-crisis-fragment", qty: 1 },
      { itemId: "fragments:faded-crisis-fragment", qty: 1 },
      { itemId: "fragments:weathered-crisis-fragment", qty: 1 },
    ],
    outputs: [
      { itemId: "unique-armours:morior-invictus-grand-regalia", expectedQty: 0.25 },
      { itemId: "unique-armours:sine-aequo-grand-manchettes", expectedQty: 0.25 },
      { itemId: "unique-armours:solus-ipse-runemastered-grand-visage", expectedQty: 0.15 },
      { itemId: "fragments:the-arbiters-reliquary-key", expectedQty: 0.02 },
    ],
    note: "仮ドロップ率ベース（src/core/ev/recipes.ts で調整）",
  },
  {
    id: "boss:xesht-breachstone",
    name: "Xesht (Breachstone)",
    kind: "boss",
    enabled: false,
    estimated: true,
    inputs: [{ itemId: "breach:breachstone", qty: 1 }],
    outputs: [
      { itemId: "unique-armours:hand-of-wisdom-and-action-runemastered-spiral-wraps", expectedQty: 0.05 },
      { itemId: "lineagesupportgems:xophs-pyre", expectedQty: 0.01 },
      { itemId: "lineagesupportgems:tuls-stillness", expectedQty: 0.01 },
      { itemId: "lineagesupportgems:eshs-radiance", expectedQty: 0.01 },
    ],
    note: "有効化前に現行パッチのドロップテーブルを確認してください",
  },
  {
    id: "boss:simulacrum-run",
    name: "Simulacrum 周回",
    kind: "boss",
    enabled: false,
    estimated: true,
    inputs: [{ itemId: "delirium:simulacrum", qty: 1 }],
    outputs: [
      { itemId: "fragments:ravens-reflection", expectedQty: 0.1 },
    ],
    note: "ドロップアイテムと expectedQty を補完して enabled: true にしてください",
  },
  {
    id: "boss:origin-core",
    name: "Origin Core ボス",
    kind: "boss",
    enabled: false,
    estimated: true,
    inputs: [{ itemId: "fragments:origin-core", qty: 1 }],
    outputs: [
      // DB の正確な itemId と仮ドロップ率を記入して enabled: true にしてください
    ],
  },
];
