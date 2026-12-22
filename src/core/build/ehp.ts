import { collectAllMods, multiplyMoreMods, sumModValue } from "./dps";
import type {
  BuildProfileData,
  DamageType,
  EhpResult,
  PatchConstants,
  ResistanceType,
} from "./types";

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function round(value: number, digits = 2): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function computePhysicalDamageTaken(
  rawHit: number,
  armour: number,
  armourFactor: number,
  maxPhysDrRatio: number,
  shifts: Record<ResistanceType, number>,
  effectiveRes: Record<ResistanceType, number>,
  lessTakenMult: number
): number {
  if (rawHit <= 0) return 0;

  const totalShift =
    shifts.fire + shifts.cold + shifts.lightning + shifts.chaos;
  const remainPhys = Math.max(0, 1 - totalShift);

  const physHit = rawHit * remainPhys;
  const armourDr =
    physHit > 0 && armour > 0
      ? Math.min(maxPhysDrRatio, armour / (armour + armourFactor * physHit))
      : 0;

  const physPart = physHit * (1 - armourDr);
  const firePart = rawHit * shifts.fire * Math.max(0, 1 - effectiveRes.fire / 100);
  const coldPart = rawHit * shifts.cold * Math.max(0, 1 - effectiveRes.cold / 100);
  const lightningPart =
    rawHit * shifts.lightning * Math.max(0, 1 - effectiveRes.lightning / 100);
  const chaosPart =
    rawHit * shifts.chaos * Math.max(0, 1 - effectiveRes.chaos / 100);

  return (physPart + firePart + coldPart + lightningPart + chaosPart) * lessTakenMult;
}

function solvePhysicalMaxHit(
  pool: number,
  armour: number,
  armourFactor: number,
  maxPhysDrRatio: number,
  shifts: Record<ResistanceType, number>,
  effectiveRes: Record<ResistanceType, number>,
  lessTakenMult: number
): number {
  if (pool <= 0) return 0;

  let low = 0;
  let high = Math.max(pool, 1000);
  for (let i = 0; i < 20; i++) {
    const taken = computePhysicalDamageTaken(
      high,
      armour,
      armourFactor,
      maxPhysDrRatio,
      shifts,
      effectiveRes,
      lessTakenMult
    );
    if (taken >= pool) break;
    high *= 2;
  }

  for (let i = 0; i < 32; i++) {
    const mid = (low + high) / 2;
    const taken = computePhysicalDamageTaken(
      mid,
      armour,
      armourFactor,
      maxPhysDrRatio,
      shifts,
      effectiveRes,
      lessTakenMult
    );
    if (taken < pool) {
      low = mid;
    } else {
      high = mid;
    }
  }

  return (low + high) / 2;
}

export function calculateEhp(
  build: BuildProfileData,
  patch: PatchConstants
): EhpResult {
  const mods = collectAllMods(build);
  const { config } = build;

  let equipBaseLife = 0;
  let equipBaseEs = 0;
  let equipBaseArmour = 0;
  let equipBaseEvasion = 0;

  for (const item of build.equipment) {
    if (!item.enabled) continue;
    equipBaseLife += item.baseLife ?? 0;
    equipBaseEs += item.baseEs ?? 0;
    equipBaseArmour += item.baseArmour ?? 0;
    equipBaseEvasion += item.baseEvasion ?? 0;
  }

  const life = config.chaosInoculation
    ? 1
    : Math.max(
        1,
        (config.baseLife + equipBaseLife + sumModValue(mods, "flat_life")) *
          Math.max(0.1, 1 + sumModValue(mods, "inc_life") / 100) *
          multiplyMoreMods(mods, "more_life")
      );

  const rawEs = Math.max(
    0,
    (equipBaseEs + sumModValue(mods, "flat_es")) *
      Math.max(0, 1 + sumModValue(mods, "inc_es") / 100) *
      multiplyMoreMods(mods, "more_es")
  );

  const rawMana = Math.max(
    0,
    (config.baseMana + sumModValue(mods, "flat_mana")) *
      Math.max(0, 1 + sumModValue(mods, "inc_mana") / 100)
  );

  const energyShield = config.eldritchBattery ? 0 : rawEs;
  const mana = config.eldritchBattery ? rawMana + rawEs : rawMana;

  const momPercent = clamp(
    config.momPercent + sumModValue(mods, "mom_percent"),
    0,
    100
  );
  const momRatio = momPercent / 100;

  const lifeManaPool =
    momRatio >= 1
      ? life + mana
      : Math.min(life + mana, life / Math.max(0.0001, 1 - momRatio));

  const nonChaosPool = energyShield + lifeManaPool;
  const chaosPool = energyShield / 2 + lifeManaPool;

  const armour = Math.max(
    0,
    (equipBaseArmour + sumModValue(mods, "flat_armour")) *
      Math.max(0, 1 + sumModValue(mods, "inc_armour") / 100) *
      multiplyMoreMods(mods, "more_armour")
  );

  const evasion = Math.max(
    0,
    (equipBaseEvasion + sumModValue(mods, "flat_evasion")) *
      Math.max(0, 1 + sumModValue(mods, "inc_evasion") / 100) *
      multiplyMoreMods(mods, "more_evasion")
  );

  const allElemRes = sumModValue(mods, "res_all_elemental");
  const allMaxElemRes = sumModValue(mods, "max_res_all_elemental");

  const makeElemRes = (
    resStat: "res_fire" | "res_cold" | "res_lightning",
    maxStat: "max_res_fire" | "max_res_cold" | "max_res_lightning"
  ) => {
    const uncapped = sumModValue(mods, resStat) + allElemRes;
    const cap = clamp(
      patch.defaultMaxRes + sumModValue(mods, maxStat) + allMaxElemRes,
      0,
      patch.hardMaxRes
    );
    return {
      uncapped: round(uncapped, 1),
      cap: round(cap, 1),
      effective: round(Math.min(cap, uncapped), 1),
    };
  };

  const chaosResUncapped = sumModValue(mods, "res_chaos");
  const chaosResCap = config.chaosInoculation
    ? 100
    : clamp(
        patch.defaultMaxRes + sumModValue(mods, "max_res_chaos"),
        0,
        patch.hardMaxRes
      );

  const resistances: EhpResult["resistances"] = {
    fire: makeElemRes("res_fire", "max_res_fire"),
    cold: makeElemRes("res_cold", "max_res_cold"),
    lightning: makeElemRes("res_lightning", "max_res_lightning"),
    chaos: {
      uncapped: config.chaosInoculation ? 100 : round(chaosResUncapped, 1),
      cap: round(chaosResCap, 1),
      effective: config.chaosInoculation
        ? 100
        : round(Math.min(chaosResCap, chaosResUncapped), 1),
    },
  };

  const rawShifts: Record<ResistanceType, number> = {
    fire: Math.max(0, sumModValue(mods, "phys_taken_as_fire")),
    cold: Math.max(0, sumModValue(mods, "phys_taken_as_cold")),
    lightning: Math.max(0, sumModValue(mods, "phys_taken_as_lightning")),
    chaos: Math.max(0, sumModValue(mods, "phys_taken_as_chaos")),
  };
  const shiftSum =
    rawShifts.fire + rawShifts.cold + rawShifts.lightning + rawShifts.chaos;
  const shiftScale = shiftSum > 100 ? 1 / shiftSum : 1 / 100;
  const shifts: Record<ResistanceType, number> = {
    fire: rawShifts.fire * shiftScale,
    cold: rawShifts.cold * shiftScale,
    lightning: rawShifts.lightning * shiftScale,
    chaos: rawShifts.chaos * shiftScale,
  };

  let lessTakenMult = 1;
  for (const mod of mods) {
    if (mod.stat === "less_damage_taken" && Number.isFinite(mod.value)) {
      lessTakenMult *= clamp(1 - mod.value / 100, 0.1, 2);
    }
  }

  const effectiveResNums: Record<ResistanceType, number> = {
    fire: resistances.fire.effective,
    cold: resistances.cold.effective,
    lightning: resistances.lightning.effective,
    chaos: resistances.chaos.effective,
  };

  const maxPhysDrRatio = patch.maxPhysicalReduction / 100;
  const physMaxHit = solvePhysicalMaxHit(
    nonChaosPool,
    armour,
    patch.armourFormulaFactor,
    maxPhysDrRatio,
    shifts,
    effectiveResNums,
    lessTakenMult
  );

  const enemyHit = Math.max(100, config.enemyHitDamage || patch.defaultEnemyHit);
  const physTakenAtEnemyHit = computePhysicalDamageTaken(
    enemyHit,
    armour,
    patch.armourFormulaFactor,
    maxPhysDrRatio,
    shifts,
    effectiveResNums,
    lessTakenMult
  );
  const estimatedPhysReduction = clamp(
    (1 - physTakenAtEnemyHit / enemyHit) * 100,
    -100,
    patch.maxPhysicalReduction
  );

  const enemyAcc = Math.max(100, config.enemyAccuracy || 600);
  const rawEvade =
    evasion > 0
      ? 1 - (1.25 * enemyAcc) / (enemyAcc + Math.pow(evasion / 4, 0.9))
      : 0;
  const evadeChance = clamp(rawEvade * 100, 0, patch.maxEvadeChance);

  const blockChance = clamp(
    sumModValue(mods, "block_chance"),
    0,
    patch.maxBlockChance
  );

  const avoidanceMult =
    1 / Math.max(0.02, (1 - evadeChance / 100) * (1 - blockChance / 100));

  const calcNonPhysMaxHit = (
    pool: number,
    res: number
  ): number | null => {
    const takenMult = (1 - res / 100) * lessTakenMult;
    if (takenMult <= 0) return null;
    return pool / takenMult;
  };

  const fireMaxHit = calcNonPhysMaxHit(nonChaosPool, effectiveResNums.fire);
  const coldMaxHit = calcNonPhysMaxHit(nonChaosPool, effectiveResNums.cold);
  const lightningMaxHit = calcNonPhysMaxHit(
    nonChaosPool,
    effectiveResNums.lightning
  );
  const chaosMaxHit = config.chaosInoculation
    ? null
    : calcNonPhysMaxHit(chaosPool, effectiveResNums.chaos);

  const physTakenMultAtEnemyHit = physTakenAtEnemyHit / enemyHit;
  const physEhp =
    physTakenMultAtEnemyHit > 0
      ? (nonChaosPool / physTakenMultAtEnemyHit) * avoidanceMult
      : null;

  const maxHit: Record<DamageType, number | null> = {
    physical: round(physMaxHit, 0),
    fire: fireMaxHit !== null ? round(fireMaxHit, 0) : null,
    cold: coldMaxHit !== null ? round(coldMaxHit, 0) : null,
    lightning: lightningMaxHit !== null ? round(lightningMaxHit, 0) : null,
    chaos: chaosMaxHit !== null ? round(chaosMaxHit, 0) : null,
  };

  const ehp: Record<DamageType, number | null> = {
    physical: physEhp !== null ? round(physEhp, 0) : null,
    fire: fireMaxHit !== null ? round(fireMaxHit * avoidanceMult, 0) : null,
    cold: coldMaxHit !== null ? round(coldMaxHit * avoidanceMult, 0) : null,
    lightning:
      lightningMaxHit !== null ? round(lightningMaxHit * avoidanceMult, 0) : null,
    chaos:
      chaosMaxHit !== null ? round(chaosMaxHit * avoidanceMult, 0) : null,
  };

  const finiteMaxHits = Object.values(maxHit).filter(
    (v): v is number => v !== null
  );
  const minMaxHit = finiteMaxHits.length > 0 ? Math.min(...finiteMaxHits) : 0;

  const coreEhps = [ehp.physical, ehp.fire, ehp.cold, ehp.lightning].filter(
    (v): v is number => v !== null
  );
  const averageEhp =
    coreEhps.length > 0
      ? round(coreEhps.reduce((s, v) => s + v, 0) / coreEhps.length, 0)
      : 0;

  return {
    life: round(life, 0),
    energyShield: round(energyShield, 0),
    mana: round(mana, 0),
    effectivePool: round(nonChaosPool, 0),
    armour: round(armour, 0),
    evasion: round(evasion, 0),
    evadeChance: round(evadeChance, 1),
    blockChance: round(blockChance, 1),
    momPercent: round(momPercent, 1),
    estimatedPhysReduction: round(estimatedPhysReduction, 1),
    resistances,
    maxHit,
    ehp,
    minMaxHit: round(minMaxHit, 0),
    averageEhp,
  };
}
