import {
  DAMAGE_TYPES,
  type BuildMod,
  type BuildModStat,
  type BuildProfileData,
  type DamageConversion,
  type DamageRange,
  type DamageType,
  type DpsResult,
  type PatchConstants,
} from "./types";

const ELEMENTAL_TYPES = new Set<DamageType>(["fire", "cold", "lightning"]);

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function round(value: number, digits = 2): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function averageRange(range?: DamageRange): number {
  if (!range) return 0;
  const min = Number.isFinite(range.min) ? Math.max(0, range.min) : 0;
  const max = Number.isFinite(range.max) ? Math.max(min, range.max) : min;
  return (min + max) / 2;
}

export function collectAllMods(build: BuildProfileData): BuildMod[] {
  const mods: BuildMod[] = [];
  for (const support of build.mainSkill.supports) {
    if (support.enabled) {
      mods.push(...support.mods);
    }
  }
  for (const item of build.equipment) {
    if (item.enabled) {
      mods.push(...item.mods);
    }
  }
  mods.push(...build.passiveMods);
  return mods;
}

export function sumModValue(mods: BuildMod[], stat: BuildModStat): number {
  let total = 0;
  for (const mod of mods) {
    if (mod.stat !== stat) continue;
    const avg =
      typeof mod.maxValue === "number" && Number.isFinite(mod.maxValue)
        ? (mod.value + mod.maxValue) / 2
        : mod.value;
    if (Number.isFinite(avg)) {
      total += avg;
    }
  }
  return total;
}

export function multiplyMoreMods(mods: BuildMod[], stat: BuildModStat): number {
  let mult = 1;
  for (const mod of mods) {
    if (mod.stat !== stat) continue;
    if (!Number.isFinite(mod.value)) continue;
    mult *= Math.max(0, 1 + mod.value / 100);
  }
  return mult;
}

export function applyPoe2Conversions(
  baseByType: Record<DamageType, number>,
  conversions: DamageConversion[]
): Record<DamageType, number> {
  const result: Record<DamageType, number> = {
    physical: baseByType.physical,
    fire: baseByType.fire,
    cold: baseByType.cold,
    lightning: baseByType.lightning,
    chaos: baseByType.chaos,
  };

  for (const fromType of DAMAGE_TYPES) {
    const outgoing = conversions.filter(
      (c) => c.from === fromType && c.to !== fromType && c.percent > 0
    );
    if (outgoing.length === 0) continue;

    const available = result[fromType];
    if (available <= 0) continue;

    const totalPercent = outgoing.reduce((sum, c) => sum + c.percent, 0);
    const scale = totalPercent > 100 ? 100 / totalPercent : 1;

    let convertedOut = 0;
    for (const conv of outgoing) {
      const ratio = (conv.percent * scale) / 100;
      const amount = available * ratio;
      result[conv.to] += amount;
      convertedOut += amount;
    }
    result[fromType] = Math.max(0, available - convertedOut);
  }

  return result;
}

export function calculateDps(
  build: BuildProfileData,
  patch: PatchConstants
): DpsResult {
  const mods = collectAllMods(build);
  const { mainSkill, config } = build;
  const effectiveness = Math.max(0, mainSkill.damageEffectiveness) / 100;

  const activeWeapon = build.equipment.find(
    (e) => e.slot === "weapon" && e.enabled
  );

  const addedStatByType: Record<DamageType, BuildModStat> = {
    physical: "added_phys",
    fire: "added_fire",
    cold: "added_cold",
    lightning: "added_lightning",
    chaos: "added_chaos",
  };

  const preConversion: Record<DamageType, number> = {
    physical: 0,
    fire: 0,
    cold: 0,
    lightning: 0,
    chaos: 0,
  };

  for (const type of DAMAGE_TYPES) {
    const skillBase = averageRange(mainSkill.baseDamage[type]);
    const added = sumModValue(mods, addedStatByType[type]);

    if (mainSkill.kind === "attack") {
      const weaponBase = averageRange(activeWeapon?.weaponDamage?.[type]);
      preConversion[type] = (weaponBase + skillBase + added) * effectiveness;
    } else {
      preConversion[type] = skillBase + added * effectiveness;
    }
  }

  const converted = applyPoe2Conversions(preConversion, mainSkill.conversions);

  const incGeneric =
    sumModValue(mods, "inc_damage") +
    sumModValue(
      mods,
      mainSkill.kind === "attack" ? "inc_attack_damage" : "inc_spell_damage"
    );
  const incElem = sumModValue(mods, "inc_elemental_damage");

  const moreGeneric = multiplyMoreMods(mods, "more_damage");
  const moreElem = multiplyMoreMods(mods, "more_elemental_damage");

  const incTypeStat: Record<DamageType, BuildModStat> = {
    physical: "inc_phys",
    fire: "inc_fire",
    cold: "inc_cold",
    lightning: "inc_lightning",
    chaos: "inc_chaos",
  };

  const moreTypeStat: Record<DamageType, BuildModStat> = {
    physical: "more_phys",
    fire: "more_fire",
    cold: "more_cold",
    lightning: "more_lightning",
    chaos: "more_chaos",
  };

  const penElem = sumModValue(mods, "pen_elemental");
  const shockMult = 1 + Math.max(0, config.shockPercent) / 100;

  const hitByType: Record<DamageType, number> = {
    physical: 0,
    fire: 0,
    cold: 0,
    lightning: 0,
    chaos: 0,
  };

  for (const type of DAMAGE_TYPES) {
    const base = converted[type];
    if (base <= 0) continue;

    const isElem = ELEMENTAL_TYPES.has(type);
    const totalInc =
      incGeneric + (isElem ? incElem : 0) + sumModValue(mods, incTypeStat[type]);
    const totalMore =
      moreGeneric *
      (isElem ? moreElem : 1) *
      multiplyMoreMods(mods, moreTypeStat[type]);

    const scaled = base * Math.max(0, 1 + totalInc / 100) * totalMore;

    let effectiveRes = config.enemyResistances[type] ?? 0;
    if (type !== "physical") {
      const exposure = config.exposure[type] ?? 0;
      const penStat: BuildModStat =
        type === "fire"
          ? "pen_fire"
          : type === "cold"
            ? "pen_cold"
            : type === "lightning"
              ? "pen_lightning"
              : "pen_chaos";
      const pen = sumModValue(mods, penStat) + (isElem ? penElem : 0);

      const resAfterExposure = effectiveRes - exposure;
      effectiveRes =
        resAfterExposure > 0
          ? Math.max(0, resAfterExposure - pen)
          : resAfterExposure;
    }

    const resMult = Math.max(0, 1 - effectiveRes / 100);
    hitByType[type] = scaled * resMult * shockMult;
  }

  const baseCrit =
    mainSkill.kind === "attack" &&
    activeWeapon?.weaponBaseCrit !== undefined &&
    activeWeapon.weaponBaseCrit > 0
      ? activeWeapon.weaponBaseCrit
      : mainSkill.baseCritChance;

  const critChance = clamp(
    (baseCrit + sumModValue(mods, "flat_crit_chance")) *
      Math.max(0, 1 + sumModValue(mods, "inc_crit_chance") / 100),
    0,
    100
  );

  const critBonus = Math.max(
    0,
    patch.baseCritBonusPercent + sumModValue(mods, "crit_bonus")
  );
  const critMultiplier = 1 + critBonus / 100;
  const avgCritFactor = 1 + (critChance / 100) * (critBonus / 100);

  let hitChance = 100;
  if (mainSkill.kind === "attack") {
    const totalAccuracy = Math.max(
      1,
      (config.baseAccuracy + sumModValue(mods, "accuracy")) *
        Math.max(0, 1 + sumModValue(mods, "inc_accuracy") / 100)
    );
    const enemyEvasion = Math.max(100, config.enemyLevel * 20);
    const rawHitRatio =
      (1.25 * totalAccuracy) /
      (totalAccuracy + Math.pow(enemyEvasion / 5, 0.9));
    hitChance = clamp(
      rawHitRatio * 100,
      patch.minHitChance,
      patch.maxHitChance
    );
  }

  const baseSpeed =
    mainSkill.kind === "attack" &&
    activeWeapon?.weaponBaseSpeed !== undefined &&
    activeWeapon.weaponBaseSpeed > 0
      ? activeWeapon.weaponBaseSpeed
      : mainSkill.baseSpeed;

  const effectiveSpeed = Math.max(
    0.1,
    baseSpeed *
      Math.max(0.1, 1 + sumModValue(mods, "inc_speed") / 100) *
      multiplyMoreMods(mods, "more_speed")
  );

  const damageByType: Record<DamageType, number> = {
    physical: 0,
    fire: 0,
    cold: 0,
    lightning: 0,
    chaos: 0,
  };
  const dpsByType: Record<DamageType, number> = {
    physical: 0,
    fire: 0,
    cold: 0,
    lightning: 0,
    chaos: 0,
  };

  let averageHit = 0;
  let dominantDamageType: DamageType = "physical";
  let highestHit = -1;

  for (const type of DAMAGE_TYPES) {
    const expectedHit = hitByType[type] * avgCritFactor * (hitChance / 100);
    damageByType[type] = round(expectedHit, 2);
    dpsByType[type] = round(expectedHit * effectiveSpeed, 2);
    averageHit += expectedHit;
    if (expectedHit > highestHit) {
      highestHit = expectedHit;
      dominantDamageType = type;
    }
  }

  return {
    totalDps: round(averageHit * effectiveSpeed, 2),
    averageHit: round(averageHit, 2),
    effectiveSpeed: round(effectiveSpeed, 3),
    critChance: round(critChance, 2),
    critMultiplier: round(critMultiplier, 2),
    hitChance: round(hitChance, 2),
    damageByType,
    dpsByType,
    dominantDamageType,
  };
}
