import {
  DEFAULT_PATCH_CONSTANTS,
  type BuildProfileData,
} from "../src/core/build/types";
import { db, sqlite } from "../src/db/client";
import { buildProfiles, gamePatches } from "../src/db/schema";

try {
  process.loadEnvFile?.(".env");
} catch {
  // .env is optional
}

const PATCH_VERSION = "0.2.0";

const PRESET_BUILDS: BuildProfileData[] = [
  {
    id: "la-deadeye-crit",
    name: "Lightning Arrow Deadeye (Crit / Evasion)",
    className: "Deadeye",
    patchVersion: PATCH_VERSION,
    mainSkill: {
      name: "Lightning Arrow",
      kind: "attack",
      damageEffectiveness: 140,
      baseSpeed: 1.35,
      baseCritChance: 7.5,
      baseDamage: {
        physical: { min: 0, max: 0 },
        fire: { min: 0, max: 0 },
        cold: { min: 0, max: 0 },
        lightning: { min: 0, max: 0 },
        chaos: { min: 0, max: 0 },
      },
      conversions: [{ from: "physical", to: "lightning", percent: 40 }],
      supports: [
        {
          name: "Martial Tempo",
          enabled: true,
          mods: [{ stat: "more_speed", value: 25 }],
        },
        {
          name: "Primal Armament",
          enabled: true,
          mods: [{ stat: "more_elemental_damage", value: 25 }],
        },
        {
          name: "Lightning Infusion",
          enabled: true,
          mods: [{ stat: "more_lightning", value: 25 }],
        },
      ],
    },
    equipment: [
      {
        slot: "weapon",
        name: "Dualstring Bow (Mid-tier Rare)",
        enabled: true,
        weaponDamage: {
          physical: { min: 135, max: 255 },
          lightning: { min: 18, max: 210 },
        },
        weaponBaseSpeed: 1.35,
        weaponBaseCrit: 8.2,
        mods: [
          { stat: "inc_elemental_damage", value: 45 },
          { stat: "crit_bonus", value: 35 },
        ],
      },
      {
        slot: "offhand",
        name: "Primed Quiver",
        enabled: true,
        mods: [
          { stat: "added_lightning", value: 12, maxValue: 85 },
          { stat: "inc_attack_damage", value: 38 },
          { stat: "inc_speed", value: 12 },
          { stat: "inc_crit_chance", value: 30 },
        ],
      },
      {
        slot: "body",
        name: "Sleek Jacket (Evasion / ES)",
        enabled: true,
        baseEvasion: 1150,
        baseEs: 240,
        mods: [
          { stat: "flat_life", value: 135 },
          { stat: "res_fire", value: 38 },
          { stat: "res_cold", value: 32 },
        ],
      },
      {
        slot: "helmet",
        name: "Evader's Hood",
        enabled: true,
        baseEvasion: 420,
        baseEs: 140,
        mods: [
          { stat: "flat_life", value: 95 },
          { stat: "res_lightning", value: 35 },
          { stat: "accuracy", value: 320 },
        ],
      },
      {
        slot: "gloves",
        name: "Spined Bracers",
        enabled: true,
        baseEvasion: 280,
        mods: [
          { stat: "added_lightning", value: 8, maxValue: 54 },
          { stat: "inc_speed", value: 12 },
          { stat: "flat_life", value: 85 },
          { stat: "res_fire", value: 30 },
        ],
      },
      {
        slot: "boots",
        name: "Lizardscale Boots",
        enabled: true,
        baseEvasion: 310,
        mods: [
          { stat: "flat_life", value: 90 },
          { stat: "res_cold", value: 34 },
          { stat: "res_lightning", value: 28 },
        ],
      },
      {
        slot: "amulet",
        name: "Solar Amulet",
        enabled: true,
        mods: [
          { stat: "flat_life", value: 80 },
          { stat: "inc_crit_chance", value: 35 },
          { stat: "crit_bonus", value: 35 },
          { stat: "res_all_elemental", value: 14 },
        ],
      },
      {
        slot: "ring1",
        name: "Breach Ring (Lightning)",
        enabled: true,
        mods: [
          { stat: "added_lightning", value: 10, maxValue: 68 },
          { stat: "flat_life", value: 75 },
          { stat: "res_chaos", value: 22 },
        ],
      },
      {
        slot: "ring2",
        name: "Prismatic Ring",
        enabled: true,
        mods: [
          { stat: "added_cold", value: 14, maxValue: 32 },
          { stat: "flat_life", value: 70 },
          { stat: "res_all_elemental", value: 18 },
        ],
      },
      {
        slot: "belt",
        name: "Fine Belt",
        enabled: true,
        mods: [
          { stat: "flat_life", value: 110 },
          { stat: "res_fire", value: 28 },
          { stat: "res_chaos", value: 18 },
        ],
      },
    ],
    passiveMods: [
      { stat: "inc_attack_damage", value: 185 },
      { stat: "inc_elemental_damage", value: 110 },
      { stat: "inc_speed", value: 38 },
      { stat: "inc_crit_chance", value: 140 },
      { stat: "crit_bonus", value: 85 },
      { stat: "pen_lightning", value: 18 },
      { stat: "inc_evasion", value: 190 },
      { stat: "inc_es", value: 65 },
      { stat: "accuracy", value: 900 },
      { stat: "inc_accuracy", value: 45 },
      { stat: "less_damage_taken", value: 15, label: "Tailwind / Wind Ward" },
    ],
    config: {
      characterLevel: 90,
      enemyLevel: 82,
      enemyResistances: { physical: 0, fire: 30, cold: 30, lightning: 30, chaos: 0 },
      enemyHitDamage: 2500,
      enemyAccuracy: 600,
      shockPercent: 20,
      exposure: { lightning: 15 },
      baseLife: 1380,
      baseMana: 620,
      baseAccuracy: 750,
      momPercent: 0,
      chaosInoculation: false,
      eldritchBattery: false,
    },
    notes: "マップ周回性能重視のEvasion+ESハイブリッド弓ビルド。一撃耐え（Physical Max Hit）とChaos耐性が強化ポイントになりやすい。",
  },
  {
    id: "spark-stormweaver-mom",
    name: "Spark Stormweaver (ES + MoM)",
    className: "Stormweaver",
    patchVersion: PATCH_VERSION,
    mainSkill: {
      name: "Spark",
      kind: "spell",
      damageEffectiveness: 100,
      baseSpeed: 1.54,
      baseCritChance: 9,
      baseDamage: {
        physical: { min: 0, max: 0 },
        fire: { min: 0, max: 0 },
        cold: { min: 0, max: 0 },
        lightning: { min: 145, max: 1450 },
        chaos: { min: 0, max: 0 },
      },
      conversions: [],
      supports: [
        {
          name: "Arcane Tempo",
          enabled: true,
          mods: [{ stat: "more_speed", value: 25 }],
        },
        {
          name: "Considered Casting",
          enabled: true,
          mods: [
            { stat: "more_damage", value: 40 },
            { stat: "more_speed", value: -15 },
          ],
        },
        {
          name: "Lightning Penetration",
          enabled: true,
          mods: [{ stat: "pen_lightning", value: 25 }],
        },
      ],
    },
    equipment: [
      {
        slot: "weapon",
        name: "Siphoning Wand (+4 Lightning)",
        enabled: true,
        mods: [
          { stat: "inc_spell_damage", value: 95 },
          { stat: "inc_lightning", value: 65 },
          { stat: "inc_speed", value: 22 },
          { stat: "flat_mana", value: 160 },
        ],
      },
      {
        slot: "offhand",
        name: "Crystal Focus",
        enabled: true,
        baseEs: 260,
        mods: [
          { stat: "inc_spell_damage", value: 75 },
          { stat: "inc_speed", value: 16 },
          { stat: "res_fire", value: 34 },
        ],
      },
      {
        slot: "body",
        name: "Vile Robe (High ES)",
        enabled: true,
        baseEs: 680,
        mods: [
          { stat: "flat_mana", value: 150 },
          { stat: "res_cold", value: 38 },
          { stat: "res_lightning", value: 35 },
        ],
      },
      {
        slot: "helmet",
        name: "Kamasan Tiara",
        enabled: true,
        baseEs: 310,
        mods: [
          { stat: "flat_mana", value: 140 },
          { stat: "res_fire", value: 36 },
        ],
      },
      {
        slot: "gloves",
        name: "Sombre Gloves",
        enabled: true,
        baseEs: 190,
        mods: [
          { stat: "inc_speed", value: 12 },
          { stat: "flat_mana", value: 110 },
          { stat: "res_cold", value: 32 },
        ],
      },
      {
        slot: "boots",
        name: "Wrapped Sandals",
        enabled: true,
        baseEs: 210,
        mods: [
          { stat: "flat_mana", value: 120 },
          { stat: "res_lightning", value: 34 },
        ],
      },
      {
        slot: "amulet",
        name: "Lapis Amulet",
        enabled: true,
        mods: [
          { stat: "flat_mana", value: 180 },
          { stat: "inc_mana", value: 28 },
          { stat: "res_all_elemental", value: 15 },
        ],
      },
      {
        slot: "ring1",
        name: "Sapphire Ring (Mana)",
        enabled: true,
        mods: [
          { stat: "flat_mana", value: 170 },
          { stat: "inc_speed", value: 10 },
          { stat: "res_cold", value: 25 },
        ],
      },
      {
        slot: "ring2",
        name: "Topaz Ring (Mana)",
        enabled: true,
        mods: [
          { stat: "flat_mana", value: 165 },
          { stat: "inc_lightning", value: 28 },
          { stat: "res_lightning", value: 25 },
        ],
      },
      {
        slot: "belt",
        name: "Linen Belt",
        enabled: true,
        mods: [
          { stat: "flat_mana", value: 145 },
          { stat: "res_fire", value: 30 },
        ],
      },
    ],
    passiveMods: [
      { stat: "inc_spell_damage", value: 165 },
      { stat: "inc_lightning", value: 130 },
      { stat: "inc_speed", value: 42 },
      { stat: "inc_crit_chance", value: 90 },
      { stat: "crit_bonus", value: 45 },
      { stat: "added_lightning", value: 85, maxValue: 620, label: "Archmage Flat Lightning" },
      { stat: "inc_es", value: 180 },
      { stat: "inc_mana", value: 95 },
    ],
    config: {
      characterLevel: 92,
      enemyLevel: 82,
      enemyResistances: { physical: 0, fire: 30, cold: 30, lightning: 30, chaos: 0 },
      enemyHitDamage: 2500,
      enemyAccuracy: 600,
      shockPercent: 40,
      exposure: { lightning: 25 },
      baseLife: 1200,
      baseMana: 1100,
      baseAccuracy: 500,
      momPercent: 100,
      chaosInoculation: true,
      eldritchBattery: false,
    },
    notes: "CI＋ES＋Mind over Matter型のArchmageキャスター構成。マナ上限とCast Speed・Critのバランス比較用。",
  },
  {
    id: "slam-titan-armour",
    name: "Earthshatter Slam Titan (Life / Armour / Block)",
    className: "Titan",
    patchVersion: PATCH_VERSION,
    mainSkill: {
      name: "Earthshatter",
      kind: "attack",
      damageEffectiveness: 260,
      baseSpeed: 0.95,
      baseCritChance: 5,
      baseDamage: {
        physical: { min: 0, max: 0 },
        fire: { min: 0, max: 0 },
        cold: { min: 0, max: 0 },
        lightning: { min: 0, max: 0 },
        chaos: { min: 0, max: 0 },
      },
      conversions: [],
      supports: [
        {
          name: "Brutality",
          enabled: true,
          mods: [{ stat: "more_phys", value: 35 }],
        },
        {
          name: "Heft",
          enabled: true,
          mods: [{ stat: "more_phys", value: 20 }],
        },
        {
          name: "Fist of War",
          enabled: true,
          mods: [{ stat: "more_damage", value: 30 }],
        },
      ],
    },
    equipment: [
      {
        slot: "weapon",
        name: "Cultist Greathammer (Giant's Blood)",
        enabled: true,
        weaponDamage: {
          physical: { min: 320, max: 510 },
        },
        weaponBaseSpeed: 1.05,
        weaponBaseCrit: 5.5,
        mods: [
          { stat: "inc_phys", value: 55 },
          { stat: "inc_speed", value: 14 },
        ],
      },
      {
        slot: "offhand",
        name: "Tower Shield",
        enabled: true,
        baseArmour: 780,
        mods: [
          { stat: "block_chance", value: 34 },
          { stat: "flat_life", value: 140 },
          { stat: "res_fire", value: 35 },
        ],
      },
      {
        slot: "body",
        name: "Full Plate",
        enabled: true,
        baseArmour: 1450,
        mods: [
          { stat: "flat_life", value: 175 },
          { stat: "phys_taken_as_fire", value: 10 },
          { stat: "res_cold", value: 38 },
        ],
      },
      {
        slot: "helmet",
        name: "Greathelm",
        enabled: true,
        baseArmour: 520,
        mods: [
          { stat: "flat_life", value: 130 },
          { stat: "res_lightning", value: 36 },
          { stat: "res_chaos", value: 24 },
        ],
      },
      {
        slot: "gloves",
        name: "Titan Mitts",
        enabled: true,
        baseArmour: 360,
        mods: [
          { stat: "added_phys", value: 18, maxValue: 32 },
          { stat: "flat_life", value: 110 },
          { stat: "inc_speed", value: 10 },
          { stat: "res_fire", value: 28 },
        ],
      },
      {
        slot: "boots",
        name: "Iron Greaves",
        enabled: true,
        baseArmour: 390,
        mods: [
          { stat: "flat_life", value: 120 },
          { stat: "res_cold", value: 32 },
          { stat: "res_lightning", value: 30 },
        ],
      },
      {
        slot: "amulet",
        name: "Amber Amulet",
        enabled: true,
        mods: [
          { stat: "flat_life", value: 125 },
          { stat: "inc_armour", value: 30 },
          { stat: "res_all_elemental", value: 15 },
        ],
      },
      {
        slot: "ring1",
        name: "Iron Ring",
        enabled: true,
        mods: [
          { stat: "added_phys", value: 14, maxValue: 26 },
          { stat: "flat_life", value: 105 },
          { stat: "res_chaos", value: 26 },
        ],
      },
      {
        slot: "ring2",
        name: "Ruby Ring",
        enabled: true,
        mods: [
          { stat: "flat_life", value: 100 },
          { stat: "accuracy", value: 420 },
          { stat: "res_fire", value: 32 },
        ],
      },
      {
        slot: "belt",
        name: "Heavy Belt",
        enabled: true,
        mods: [
          { stat: "flat_life", value: 155 },
          { stat: "flat_armour", value: 260 },
          { stat: "res_chaos", value: 20 },
        ],
      },
    ],
    passiveMods: [
      { stat: "inc_phys", value: 240 },
      { stat: "inc_attack_damage", value: 140 },
      { stat: "inc_speed", value: 25 },
      { stat: "inc_life", value: 25, label: "Titan Hulking Form / Life" },
      { stat: "inc_armour", value: 260 },
      { stat: "block_chance", value: 26 },
      { stat: "max_res_fire", value: 4 },
      { stat: "max_res_all_elemental", value: 3 },
      { stat: "accuracy", value: 1200 },
      { stat: "inc_accuracy", value: 50 },
    ],
    config: {
      characterLevel: 90,
      enemyLevel: 82,
      enemyResistances: { physical: 0, fire: 30, cold: 30, lightning: 30, chaos: 0 },
      enemyHitDamage: 3000,
      enemyAccuracy: 600,
      shockPercent: 0,
      exposure: {},
      baseLife: 2150,
      baseMana: 420,
      baseAccuracy: 650,
      momPercent: 0,
      chaosInoculation: false,
      eldritchBattery: false,
    },
    notes: "高Life＋Armour＋最大耐性＋Blockで一撃耐えに特化した近接物理構成。強物理ヒット時のArmour挙動やBlock比較用。",
  },
];

function main() {
  const now = new Date().toISOString();

  db.transaction((tx) => {
    tx.insert(gamePatches)
      .values({
        version: PATCH_VERSION,
        label: "PoE2 0.2.x (Default)",
        isDefault: true,
        constants: DEFAULT_PATCH_CONSTANTS,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: gamePatches.version,
        set: {
          label: "PoE2 0.2.x (Default)",
          isDefault: true,
          constants: DEFAULT_PATCH_CONSTANTS,
          updatedAt: now,
        },
      })
      .run();

    for (const build of PRESET_BUILDS) {
      tx.insert(buildProfiles)
        .values({
          id: build.id,
          name: build.name,
          className: build.className,
          patchVersion: build.patchVersion,
          mainSkill: build.mainSkill,
          equipment: build.equipment,
          passiveMods: build.passiveMods,
          config: build.config,
          notes: build.notes,
          createdAt: now,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: buildProfiles.id,
          set: {
            name: build.name,
            className: build.className,
            patchVersion: build.patchVersion,
            mainSkill: build.mainSkill,
            equipment: build.equipment,
            passiveMods: build.passiveMods,
            config: build.config,
            notes: build.notes,
            updatedAt: now,
          },
        })
        .run();
    }
  });

  console.log(
    `[seed-builds] patch=${PATCH_VERSION}, presets=${PRESET_BUILDS.length}`
  );
}

try {
  main();
} finally {
  sqlite.close();
}
