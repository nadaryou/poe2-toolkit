export const DAMAGE_TYPES = [
  "physical",
  "fire",
  "cold",
  "lightning",
  "chaos",
] as const;

export type DamageType = (typeof DAMAGE_TYPES)[number];
export type ResistanceType = "fire" | "cold" | "lightning" | "chaos";

export const EQUIPMENT_SLOTS = [
  "weapon",
  "offhand",
  "helmet",
  "body",
  "gloves",
  "boots",
  "amulet",
  "ring1",
  "ring2",
  "belt",
] as const;

export type EquipmentSlot = (typeof EQUIPMENT_SLOTS)[number];

export type BuildModStat =
  | "added_phys"
  | "added_fire"
  | "added_cold"
  | "added_lightning"
  | "added_chaos"
  | "inc_damage"
  | "inc_attack_damage"
  | "inc_spell_damage"
  | "inc_elemental_damage"
  | "inc_phys"
  | "inc_fire"
  | "inc_cold"
  | "inc_lightning"
  | "inc_chaos"
  | "more_damage"
  | "more_elemental_damage"
  | "more_phys"
  | "more_fire"
  | "more_cold"
  | "more_lightning"
  | "more_chaos"
  | "inc_speed"
  | "more_speed"
  | "flat_crit_chance"
  | "inc_crit_chance"
  | "crit_bonus"
  | "accuracy"
  | "inc_accuracy"
  | "pen_fire"
  | "pen_cold"
  | "pen_lightning"
  | "pen_chaos"
  | "pen_elemental"
  | "flat_life"
  | "inc_life"
  | "more_life"
  | "flat_es"
  | "inc_es"
  | "more_es"
  | "flat_mana"
  | "inc_mana"
  | "flat_armour"
  | "inc_armour"
  | "more_armour"
  | "flat_evasion"
  | "inc_evasion"
  | "more_evasion"
  | "res_fire"
  | "res_cold"
  | "res_lightning"
  | "res_chaos"
  | "res_all_elemental"
  | "max_res_fire"
  | "max_res_cold"
  | "max_res_lightning"
  | "max_res_chaos"
  | "max_res_all_elemental"
  | "block_chance"
  | "phys_taken_as_fire"
  | "phys_taken_as_cold"
  | "phys_taken_as_lightning"
  | "phys_taken_as_chaos"
  | "mom_percent"
  | "less_damage_taken";

export interface BuildMod {
  stat: BuildModStat;
  value: number;
  maxValue?: number;
  label?: string;
}

export interface DamageRange {
  min: number;
  max: number;
}

export interface DamageConversion {
  from: DamageType;
  to: DamageType;
  percent: number;
}

export interface SupportGemConfig {
  name: string;
  enabled: boolean;
  mods: BuildMod[];
}

export interface MainSkillConfig {
  name: string;
  kind: "attack" | "spell";
  damageEffectiveness: number;
  baseSpeed: number;
  baseCritChance: number;
  baseDamage: Record<DamageType, DamageRange>;
  conversions: DamageConversion[];
  supports: SupportGemConfig[];
}

export interface EquipmentItem {
  slot: EquipmentSlot;
  name: string;
  enabled: boolean;
  baseLife?: number;
  baseEs?: number;
  baseArmour?: number;
  baseEvasion?: number;
  weaponDamage?: Partial<Record<DamageType, DamageRange>>;
  weaponBaseSpeed?: number;
  weaponBaseCrit?: number;
  mods: BuildMod[];
  rawText?: string;
}

export interface BuildConfig {
  characterLevel: number;
  enemyLevel: number;
  enemyResistances: Record<DamageType, number>;
  enemyHitDamage: number;
  enemyAccuracy: number;
  shockPercent: number;
  exposure: Partial<Record<ResistanceType, number>>;
  baseLife: number;
  baseMana: number;
  baseAccuracy: number;
  momPercent: number;
  chaosInoculation: boolean;
  eldritchBattery: boolean;
}

export interface PatchConstants {
  defaultMaxRes: number;
  hardMaxRes: number;
  armourFormulaFactor: number;
  maxPhysicalReduction: number;
  baseCritBonusPercent: number;
  maxBlockChance: number;
  maxEvadeChance: number;
  minHitChance: number;
  maxHitChance: number;
  defaultEnemyHit: number;
}

export interface BuildProfileData {
  id: string;
  name: string;
  className: string;
  patchVersion: string;
  mainSkill: MainSkillConfig;
  equipment: EquipmentItem[];
  passiveMods: BuildMod[];
  config: BuildConfig;
  notes: string | null;
}

export interface DpsResult {
  totalDps: number;
  averageHit: number;
  effectiveSpeed: number;
  critChance: number;
  critMultiplier: number;
  hitChance: number;
  damageByType: Record<DamageType, number>;
  dpsByType: Record<DamageType, number>;
  dominantDamageType: DamageType;
}

export interface EhpResult {
  life: number;
  energyShield: number;
  mana: number;
  effectivePool: number;
  armour: number;
  evasion: number;
  evadeChance: number;
  blockChance: number;
  momPercent: number;
  estimatedPhysReduction: number;
  resistances: Record<
    ResistanceType,
    { uncapped: number; cap: number; effective: number }
  >;
  maxHit: Record<DamageType, number | null>;
  ehp: Record<DamageType, number | null>;
  minMaxHit: number;
  averageEhp: number;
}

export interface DefenseWarning {
  id: string;
  severity: "critical" | "warning" | "info";
  title: string;
  detail: string;
}

export interface UpgradeRecommendation {
  id: string;
  category: "offense" | "defense";
  label: string;
  mod: BuildMod;
  dpsGainPercent: number;
  ehpGainPercent: number;
  minMaxHitGainPercent: number;
  physMaxHitGainPercent: number;
}

export interface BuildAdvisorResult {
  warnings: DefenseWarning[];
  offenseRanking: UpgradeRecommendation[];
  defenseRanking: UpgradeRecommendation[];
}

export interface FullBuildCalculation {
  dps: DpsResult;
  ehp: EhpResult;
  advisor: BuildAdvisorResult;
}

export const DEFAULT_PATCH_CONSTANTS: PatchConstants = {
  defaultMaxRes: 75,
  hardMaxRes: 90,
  armourFormulaFactor: 10,
  maxPhysicalReduction: 90,
  baseCritBonusPercent: 100,
  maxBlockChance: 75,
  maxEvadeChance: 95,
  minHitChance: 5,
  maxHitChance: 100,
  defaultEnemyHit: 2500,
};
