import { describe, it, expect } from "vitest";
import {
  calculateFullBuild,
  DEFAULT_PATCH_CONSTANTS,
  type BuildProfileData,
} from "./index";

function makeBaseBuild(): BuildProfileData {
  return {
    id: "test-build",
    name: "Test Build",
    className: "Deadeye",
    patchVersion: "0.2.0",
    mainSkill: {
      name: "Test Shot",
      kind: "attack",
      damageEffectiveness: 100,
      baseSpeed: 1.5,
      baseCritChance: 10,
      baseDamage: {
        physical: { min: 100, max: 100 },
        fire: { min: 0, max: 0 },
        cold: { min: 0, max: 0 },
        lightning: { min: 0, max: 0 },
        chaos: { min: 0, max: 0 },
      },
      conversions: [{ from: "physical", to: "lightning", percent: 50 }],
      supports: [],
    },
    equipment: [],
    passiveMods: [
      { stat: "inc_phys", value: 100 },
      { stat: "inc_lightning", value: 50 },
      { stat: "res_fire", value: 75 },
      { stat: "res_cold", value: 75 },
      { stat: "res_lightning", value: 75 },
      { stat: "res_chaos", value: 20 },
      { stat: "accuracy", value: 3000 },
    ],
    config: {
      characterLevel: 85,
      enemyLevel: 80,
      enemyResistances: { physical: 0, fire: 0, cold: 0, lightning: 0, chaos: 0 },
      enemyHitDamage: 2000,
      enemyAccuracy: 600,
      shockPercent: 0,
      exposure: {},
      baseLife: 2000,
      baseMana: 500,
      baseAccuracy: 500,
      momPercent: 0,
      chaosInoculation: false,
      eldritchBattery: false,
    },
    notes: null,
  };
}

describe("PoE2 build calculation engine", () => {
  it("applies PoE2 conversion rule without double-dipping pre-conversion increased damage", () => {
    const build = makeBaseBuild();
    build.mainSkill.baseCritChance = 0;
    const result = calculateFullBuild(build, DEFAULT_PATCH_CONSTANTS);

    expect(result.dps.damageByType.physical).toBe(100);
    expect(result.dps.damageByType.lightning).toBe(75);
    expect(result.dps.averageHit).toBe(175);
    expect(result.dps.totalDps).toBeCloseTo(262.5, 2);
  });

  it("caps penetration at 0% enemy res while allowing exposure below 0%", () => {
    const build = makeBaseBuild();
    build.mainSkill.baseCritChance = 0;
    build.mainSkill.conversions = [
      { from: "physical", to: "lightning", percent: 100 },
    ];
    build.passiveMods = [
      { stat: "accuracy", value: 4000 },
      { stat: "pen_lightning", value: 30 },
    ];
    build.config.enemyResistances.lightning = 10;

    const penOnly = calculateFullBuild(build, DEFAULT_PATCH_CONSTANTS);
    expect(penOnly.dps.damageByType.lightning).toBe(100);

    build.config.exposure.lightning = 20;
    const withExposure = calculateFullBuild(build, DEFAULT_PATCH_CONSTANTS);
    expect(withExposure.dps.damageByType.lightning).toBe(110);
  });

  it("keeps Max Hit independent of Evasion and Block while increasing EHP", () => {
    const build = makeBaseBuild();
    const base = calculateFullBuild(build, DEFAULT_PATCH_CONSTANTS);

    build.passiveMods.push(
      { stat: "flat_evasion", value: 12000 },
      { stat: "block_chance", value: 30 }
    );
    const evasive = calculateFullBuild(build, DEFAULT_PATCH_CONSTANTS);

    expect(evasive.ehp.maxHit.fire).toBe(base.ehp.maxHit.fire);
    expect(evasive.ehp.maxHit.physical).toBe(base.ehp.maxHit.physical);
    expect(evasive.ehp.averageEhp).toBeGreaterThan(base.ehp.averageEhp * 2);
  });

  it("handles Chaos Inoculation and Mind over Matter correctly", () => {
    const build = makeBaseBuild();
    build.config.chaosInoculation = true;
    build.passiveMods.push({ stat: "flat_es", value: 4000 });
    const ci = calculateFullBuild(build, DEFAULT_PATCH_CONSTANTS);

    expect(ci.ehp.life).toBe(1);
    expect(ci.ehp.maxHit.chaos).toBeNull();
    expect(ci.ehp.resistances.chaos.effective).toBe(100);

    const momBuild = makeBaseBuild();
    momBuild.config.baseLife = 2000;
    momBuild.config.baseMana = 1500;
    momBuild.config.momPercent = 50;
    const mom = calculateFullBuild(momBuild, DEFAULT_PATCH_CONSTANTS);
    expect(mom.ehp.effectivePool).toBe(3500);
  });

  it("flags low resistances and ranks offense/defense upgrades", () => {
    const build = makeBaseBuild();
    build.passiveMods = [
      { stat: "res_fire", value: 40 },
      { stat: "res_cold", value: 75 },
      { stat: "res_lightning", value: 75 },
      { stat: "res_chaos", value: -20 },
      { stat: "accuracy", value: 3000 },
    ];
    const result = calculateFullBuild(build, DEFAULT_PATCH_CONSTANTS);

    expect(result.advisor.warnings.some((w) => w.id === "res-fire")).toBe(true);
    expect(
      result.advisor.warnings.some((w) => w.id === "res-chaos-negative")
    ).toBe(true);
    expect(result.advisor.offenseRanking.length).toBeGreaterThan(0);
    expect(result.advisor.defenseRanking.length).toBeGreaterThan(0);
  });
});
