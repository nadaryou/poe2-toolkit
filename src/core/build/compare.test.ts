import { describe, it, expect } from "vitest";
import {
  compareEquipmentSwap,
  DEFAULT_PATCH_CONSTANTS,
  type BuildProfileData,
} from "./index";

function makeSampleBuild(): BuildProfileData {
  return {
    id: "cmp-test",
    name: "Compare Test",
    className: "Deadeye",
    patchVersion: "0.2.0",
    mainSkill: {
      name: "Lightning Arrow",
      kind: "attack",
      damageEffectiveness: 100,
      baseSpeed: 1.2,
      baseCritChance: 8,
      baseDamage: {
        physical: { min: 0, max: 0 },
        fire: { min: 0, max: 0 },
        cold: { min: 0, max: 0 },
        lightning: { min: 0, max: 0 },
        chaos: { min: 0, max: 0 },
      },
      conversions: [],
      supports: [],
    },
    equipment: [
      {
        slot: "weapon",
        name: "Old Bow",
        enabled: true,
        weaponDamage: { physical: { min: 100, max: 100 } },
        weaponBaseSpeed: 1.2,
        weaponBaseCrit: 8,
        mods: [],
      },
      {
        slot: "body",
        name: "Old Armour",
        enabled: true,
        baseEvasion: 500,
        mods: [
          { stat: "flat_life", value: 100 },
          { stat: "res_fire", value: 40 },
        ],
      },
    ],
    passiveMods: [
      { stat: "accuracy", value: 3000 },
      { stat: "res_cold", value: 75 },
      { stat: "res_lightning", value: 75 },
    ],
    config: {
      characterLevel: 85,
      enemyLevel: 80,
      enemyResistances: { physical: 0, fire: 0, cold: 0, lightning: 0, chaos: 0 },
      enemyHitDamage: 2000,
      enemyAccuracy: 600,
      shockPercent: 0,
      exposure: {},
      baseLife: 1500,
      baseMana: 400,
      baseAccuracy: 500,
      momPercent: 0,
      chaosInoculation: false,
      eldritchBattery: false,
    },
    notes: null,
  };
}

describe("compareEquipmentSwap", () => {
  it("reports positive DPS delta when upgrading weapon", () => {
    const build = makeSampleBuild();
    const cmp = compareEquipmentSwap(
      build,
      "weapon",
      {
        name: "Upgraded Bow",
        enabled: true,
        weaponDamage: { physical: { min: 150, max: 150 } },
        weaponBaseSpeed: 1.2,
        weaponBaseCrit: 8,
        mods: [],
      },
      DEFAULT_PATCH_CONSTANTS
    );

    expect(cmp.beforeItemName).toBe("Old Bow");
    expect(cmp.afterItemName).toBe("Upgraded Bow");
    expect(cmp.totalDps.diffPercent).toBeCloseTo(50, 1);
    expect(cmp.averageEhp.diff).toBe(0);
  });

  it("reports EHP, Max Hit, and resistance deltas when swapping body armour", () => {
    const build = makeSampleBuild();
    const cmp = compareEquipmentSwap(
      build,
      "body",
      {
        name: "New Armour",
        enabled: true,
        baseEvasion: 1500,
        mods: [
          { stat: "flat_life", value: 180 },
          { stat: "res_fire", value: 75 },
          { stat: "res_chaos", value: 30 },
        ],
      },
      DEFAULT_PATCH_CONSTANTS
    );

    expect(cmp.resistances.fire.before).toBe(40);
    expect(cmp.resistances.fire.after).toBe(75);
    expect(cmp.resistances.fire.diff).toBe(35);
    expect(cmp.resistances.chaos.diff).toBe(30);
    expect(cmp.averageEhp.diff).toBeGreaterThan(0);
    expect(cmp.physMaxHit.diff).toBeGreaterThan(0);
  });

  it("supports comparing against an initially missing slot", () => {
    const build = makeSampleBuild();
    const cmp = compareEquipmentSwap(
      build,
      "ring1",
      {
        name: "New Ring",
        enabled: true,
        mods: [
          { stat: "added_lightning", value: 20, maxValue: 60 },
          { stat: "res_fire", value: 35 },
        ],
      },
      DEFAULT_PATCH_CONSTANTS
    );

    expect(cmp.beforeItemName).toBe("Empty ring1");
    expect(cmp.totalDps.diff).toBeGreaterThan(0);
    expect(cmp.resistances.fire.after).toBe(75);
  });
});
