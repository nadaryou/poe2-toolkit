import { describe, it, expect } from "vitest";
import { parsePoe2ItemText } from "./itemParser";

describe("parsePoe2ItemText", () => {
  it("parses an English rare bow without double-counting local weapon mods", () => {
    const sample = `
Item Class: Bows
Rarity: Rare
Storm Bite
Dualstring Bow
--------
Physical Damage: 140-260 (augmented)
Lightning Damage: 15-190 (augmented)
Critical Hit Chance: 8.50% (augmented)
Attacks per Second: 1.42 (augmented)
--------
Requirements:
Level: 72
Dex: 168
--------
120% increased Physical Damage
Adds 15 to 190 Lightning Damage
14% increased Attack Speed
+2.10% to Critical Hit Chance
45% increased Elemental Damage with Attacks
+32% to Critical Damage Bonus
+240 to Accuracy Rating
`;

    const result = parsePoe2ItemText(sample);

    expect(result.suggestedSlot).toBe("weapon");
    expect(result.item.name).toBe("Storm Bite (Dualstring Bow)");
    expect(result.item.weaponDamage).toEqual({
      physical: { min: 140, max: 260 },
      lightning: { min: 15, max: 190 },
    });
    expect(result.item.weaponBaseSpeed).toBe(1.42);
    expect(result.item.weaponBaseCrit).toBe(8.5);
    expect(result.item.mods).toEqual([
      { stat: "inc_elemental_damage", value: 45 },
      { stat: "crit_bonus", value: 32 },
      { stat: "accuracy", value: 240 },
    ]);
    expect(result.ignoredLocalLines).toHaveLength(4);
    expect(result.unparsedLines).toHaveLength(0);
  });

  it("parses an English body armour with phys shift", () => {
    const sample = `
Item Class: Body Armours
Rarity: Rare
Viper Shell
Sleek Jacket
--------
Evasion Rating: 1240 (augmented)
Energy Shield: 260 (augmented)
--------
Item Level: 81
--------
85% increased Evasion and Energy Shield
+142 to maximum Life
+36% to Cold Resistance
+34% to Lightning Resistance
10% of Physical Damage from Hits taken as Fire Damage
`;

    const result = parsePoe2ItemText(sample);

    expect(result.suggestedSlot).toBe("body");
    expect(result.item.baseEvasion).toBe(1240);
    expect(result.item.baseEs).toBe(260);
    expect(result.item.mods).toEqual([
      { stat: "flat_life", value: 142 },
      { stat: "res_cold", value: 36 },
      { stat: "res_lightning", value: 34 },
      { stat: "phys_taken_as_fire", value: 10 },
    ]);
    expect(result.ignoredLocalLines).toContain(
      "85% increased Evasion and Energy Shield"
    );
  });

  it("parses a Japanese rare bow without double-counting local mods", () => {
    const sample = `
アイテムクラス: 弓
レアリティ: レア
嵐の牙
デュアルストリングボウ
--------
物理ダメージ: 185-340 (augmented)
雷ダメージ: 25-280 (augmented)
クリティカルヒット率: 9.20% (augmented)
秒間アタック回数: 1.48 (augmented)
--------
必要条件:
レベル: 78
器用さ: 170
--------
物理ダメージが135%増加する
25から280の雷ダメージを追加する
アタックスピードが16%増加する
クリティカルヒット率 +2.20%
アタックによる元素ダメージが55%増加する
クリティカルダメージボーナス +42%
命中力 +320
`;

    const result = parsePoe2ItemText(sample);

    expect(result.suggestedSlot).toBe("weapon");
    expect(result.item.name).toBe("嵐の牙 (デュアルストリングボウ)");
    expect(result.item.weaponDamage).toEqual({
      physical: { min: 185, max: 340 },
      lightning: { min: 25, max: 280 },
    });
    expect(result.item.weaponBaseSpeed).toBe(1.48);
    expect(result.item.weaponBaseCrit).toBe(9.2);
    expect(result.item.mods).toEqual([
      { stat: "inc_elemental_damage", value: 55 },
      { stat: "crit_bonus", value: 42 },
      { stat: "accuracy", value: 320 },
    ]);
    expect(result.ignoredLocalLines).toHaveLength(4);
    expect(result.unparsedLines).toHaveLength(0);
  });

  it("parses a Japanese body armour, ring, and shield accurately", () => {
    const bodySample = `
アイテムクラス: 鎧
レアリティ: レア
イージスの外套
スリークジャケット
--------
回避力: 1680 (augmented)
エナジーシールド: 380 (augmented)
--------
回避力およびエナジーシールドが95%増加する
最大ライフ +165
火耐性 +42%
冷気耐性 +38%
混沌耐性 +28%
ヒットによる物理ダメージの12%を火ダメージとして受ける
`;
    const body = parsePoe2ItemText(bodySample);
    expect(body.suggestedSlot).toBe("body");
    expect(body.item.baseEvasion).toBe(1680);
    expect(body.item.baseEs).toBe(380);
    expect(body.item.mods).toEqual([
      { stat: "flat_life", value: 165 },
      { stat: "res_fire", value: 42 },
      { stat: "res_cold", value: 38 },
      { stat: "res_chaos", value: 28 },
      { stat: "phys_taken_as_fire", value: 12 },
    ]);
    expect(body.ignoredLocalLines).toHaveLength(1);

    const ringSample = `
アイテムクラス: 指輪
レアリティ: レア
黄昏の指輪
プリズマティックリング
--------
全ての元素耐性 +14% (暗黙)
--------
アタックに10から65の雷ダメージを追加する
最大ライフ +82
火および冷気耐性 +18%
混沌耐性 +24%
キャストスピードが10%増加する
`;
    const ring = parsePoe2ItemText(ringSample);
    expect(ring.suggestedSlot).toBe("ring1");
    expect(ring.item.mods).toEqual([
      { stat: "res_all_elemental", value: 14 },
      { stat: "added_lightning", value: 10, maxValue: 65 },
      { stat: "flat_life", value: 82 },
      { stat: "res_fire", value: 18 },
      { stat: "res_cold", value: 18 },
      { stat: "res_chaos", value: 24 },
      { stat: "inc_speed", value: 10 },
    ]);

    const shieldSample = `
アイテムクラス: 盾
レアリティ: レア
鉄壁
タワーシールド
--------
ブロック率: 34% (augmented)
アーマー: 820 (augmented)
--------
ブロック率が25%増加する
最大ライフ +130
火耐性 +35%
`;
    const shield = parsePoe2ItemText(shieldSample);
    expect(shield.suggestedSlot).toBe("offhand");
    expect(shield.item.baseArmour).toBe(820);
    expect(shield.item.mods).toEqual([
      { stat: "block_chance", value: 34, label: "Shield Base Block" },
      { stat: "flat_life", value: 130 },
      { stat: "res_fire", value: 35 },
    ]);
    expect(shield.ignoredLocalLines).toHaveLength(1);
  });
});
