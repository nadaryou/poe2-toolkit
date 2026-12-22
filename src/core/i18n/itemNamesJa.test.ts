import { describe, it, expect } from "vitest";
import { lookupItemNameJa } from "./itemNamesJa";

describe("lookupItemNameJa", () => {
  it("translates exact currency and delirium names", () => {
    expect(lookupItemNameJa("Divine Orb")).toBe("神のオーブ");
    expect(lookupItemNameJa("Exalted Orb")).toBe("高貴なオーブ");
    expect(lookupItemNameJa("Distilled Isolation")).toBe("蒸留された孤立");
  });

  it("translates pattern-based essences, uncut gems, runes, soul cores, and omens", () => {
    expect(lookupItemNameJa("Greater Essence of Electricity")).toBe(
      "上級電気のエッセンス"
    );
    expect(lookupItemNameJa("Uncut Skill Gem (Level 20)")).toBe(
      "未加工のスキルジェム (Lv 20)"
    );
    expect(lookupItemNameJa("Greater Iron Rune")).toBe("上級鉄のルーン");
    expect(lookupItemNameJa("Soul Core of Azcapa")).toBe(
      "Azcapaのソウルコア"
    );
    expect(lookupItemNameJa("Omen of Whittling")).toBe("削り出しのオーメン");
  });

  it("returns null for unknown unique item names", () => {
    expect(lookupItemNameJa("Some Unmapped Special Relic")).toBeNull();
  });
});
