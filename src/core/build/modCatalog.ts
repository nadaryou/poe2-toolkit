import type { Locale } from "../i18n/types";
import type { BuildModStat, EquipmentSlot } from "./types";

export type ModGroupKey =
  | "Offense: Flat"
  | "Offense: Scaling"
  | "Offense: Crit/Speed/Pen"
  | "Defense: Pool/Avoid"
  | "Defense: Resist/Mitigation";

export interface ModStatOption {
  stat: BuildModStat;
  label: string;
  labelJa: string;
  group: ModGroupKey;
  supportsRange?: boolean;
}

const MOD_GROUP_LABELS_JA: Record<ModGroupKey, string> = {
  "Offense: Flat": "火力：フラット追加ダメージ",
  "Offense: Scaling": "火力：増加 (Increased) / 上昇 (More)",
  "Offense: Crit/Speed/Pen": "火力：速度・クリティカル・命中・貫通",
  "Defense: Pool/Avoid": "防御：ライフ・ES・マナ・アーマー・回避・ブロック",
  "Defense: Resist/Mitigation": "防御：耐性・物理変換・軽減・MoM",
};

export const MOD_STAT_OPTIONS: ModStatOption[] = [
  { stat: "added_phys", label: "Flat Physical Damage", labelJa: "物理ダメージ追加 (Flat)", group: "Offense: Flat", supportsRange: true },
  { stat: "added_fire", label: "Flat Fire Damage", labelJa: "火ダメージ追加 (Flat)", group: "Offense: Flat", supportsRange: true },
  { stat: "added_cold", label: "Flat Cold Damage", labelJa: "冷気ダメージ追加 (Flat)", group: "Offense: Flat", supportsRange: true },
  { stat: "added_lightning", label: "Flat Lightning Damage", labelJa: "雷ダメージ追加 (Flat)", group: "Offense: Flat", supportsRange: true },
  { stat: "added_chaos", label: "Flat Chaos Damage", labelJa: "混沌ダメージ追加 (Flat)", group: "Offense: Flat", supportsRange: true },

  { stat: "inc_damage", label: "% Increased Damage (All)", labelJa: "全ダメージ増加 (% Inc)", group: "Offense: Scaling" },
  { stat: "inc_attack_damage", label: "% Increased Attack Damage", labelJa: "アタックダメージ増加 (% Inc)", group: "Offense: Scaling" },
  { stat: "inc_spell_damage", label: "% Increased Spell Damage", labelJa: "スペルダメージ増加 (% Inc)", group: "Offense: Scaling" },
  { stat: "inc_elemental_damage", label: "% Increased Elemental Damage", labelJa: "元素ダメージ増加 (% Inc)", group: "Offense: Scaling" },
  { stat: "inc_phys", label: "% Increased Physical Damage", labelJa: "物理ダメージ増加 (% Inc)", group: "Offense: Scaling" },
  { stat: "inc_fire", label: "% Increased Fire Damage", labelJa: "火ダメージ増加 (% Inc)", group: "Offense: Scaling" },
  { stat: "inc_cold", label: "% Increased Cold Damage", labelJa: "冷気ダメージ増加 (% Inc)", group: "Offense: Scaling" },
  { stat: "inc_lightning", label: "% Increased Lightning Damage", labelJa: "雷ダメージ増加 (% Inc)", group: "Offense: Scaling" },
  { stat: "inc_chaos", label: "% Increased Chaos Damage", labelJa: "混沌ダメージ増加 (% Inc)", group: "Offense: Scaling" },
  { stat: "more_damage", label: "% More Damage (All)", labelJa: "全ダメージ上昇 (% More)", group: "Offense: Scaling" },
  { stat: "more_elemental_damage", label: "% More Elemental Damage", labelJa: "元素ダメージ上昇 (% More)", group: "Offense: Scaling" },
  { stat: "more_phys", label: "% More Physical Damage", labelJa: "物理ダメージ上昇 (% More)", group: "Offense: Scaling" },
  { stat: "more_fire", label: "% More Fire Damage", labelJa: "火ダメージ上昇 (% More)", group: "Offense: Scaling" },
  { stat: "more_cold", label: "% More Cold Damage", labelJa: "冷気ダメージ上昇 (% More)", group: "Offense: Scaling" },
  { stat: "more_lightning", label: "% More Lightning Damage", labelJa: "雷ダメージ上昇 (% More)", group: "Offense: Scaling" },
  { stat: "more_chaos", label: "% More Chaos Damage", labelJa: "混沌ダメージ上昇 (% More)", group: "Offense: Scaling" },

  { stat: "inc_speed", label: "% Increased Attack/Cast Speed", labelJa: "アタック/キャストスピード増加 (% Inc)", group: "Offense: Crit/Speed/Pen" },
  { stat: "more_speed", label: "% More Attack/Cast Speed", labelJa: "アタック/キャストスピード上昇 (% More)", group: "Offense: Crit/Speed/Pen" },
  { stat: "flat_crit_chance", label: "+% Base Crit Chance", labelJa: "基礎クリティカル率 (+%)", group: "Offense: Crit/Speed/Pen" },
  { stat: "inc_crit_chance", label: "% Increased Crit Chance", labelJa: "クリティカル率増加 (% Inc)", group: "Offense: Crit/Speed/Pen" },
  { stat: "crit_bonus", label: "+% Critical Damage Bonus", labelJa: "クリティカルダメージボーナス (+%)", group: "Offense: Crit/Speed/Pen" },
  { stat: "accuracy", label: "+ Accuracy Rating", labelJa: "命中力 (+)", group: "Offense: Crit/Speed/Pen" },
  { stat: "inc_accuracy", label: "% Increased Accuracy", labelJa: "命中力増加 (% Inc)", group: "Offense: Crit/Speed/Pen" },
  { stat: "pen_elemental", label: "% Elemental Penetration", labelJa: "元素耐性貫通 (%)", group: "Offense: Crit/Speed/Pen" },
  { stat: "pen_fire", label: "% Fire Penetration", labelJa: "火耐性貫通 (%)", group: "Offense: Crit/Speed/Pen" },
  { stat: "pen_cold", label: "% Cold Penetration", labelJa: "冷気耐性貫通 (%)", group: "Offense: Crit/Speed/Pen" },
  { stat: "pen_lightning", label: "% Lightning Penetration", labelJa: "雷耐性貫通 (%)", group: "Offense: Crit/Speed/Pen" },
  { stat: "pen_chaos", label: "% Chaos Penetration", labelJa: "混沌耐性貫通 (%)", group: "Offense: Crit/Speed/Pen" },

  { stat: "flat_life", label: "+ Maximum Life", labelJa: "最大ライフ (+)", group: "Defense: Pool/Avoid" },
  { stat: "inc_life", label: "% Increased Maximum Life", labelJa: "最大ライフ増加 (% Inc)", group: "Defense: Pool/Avoid" },
  { stat: "more_life", label: "% More Maximum Life", labelJa: "最大ライフ上昇 (% More)", group: "Defense: Pool/Avoid" },
  { stat: "flat_es", label: "+ Maximum Energy Shield", labelJa: "最大エナジーシールド (+)", group: "Defense: Pool/Avoid" },
  { stat: "inc_es", label: "% Increased Energy Shield", labelJa: "エナジーシールド増加 (% Inc)", group: "Defense: Pool/Avoid" },
  { stat: "more_es", label: "% More Energy Shield", labelJa: "エナジーシールド上昇 (% More)", group: "Defense: Pool/Avoid" },
  { stat: "flat_mana", label: "+ Maximum Mana", labelJa: "最大マナ (+)", group: "Defense: Pool/Avoid" },
  { stat: "inc_mana", label: "% Increased Maximum Mana", labelJa: "最大マナ増加 (% Inc)", group: "Defense: Pool/Avoid" },
  { stat: "flat_armour", label: "+ Armour", labelJa: "アーマー (+)", group: "Defense: Pool/Avoid" },
  { stat: "inc_armour", label: "% Increased Armour", labelJa: "アーマー増加 (% Inc)", group: "Defense: Pool/Avoid" },
  { stat: "more_armour", label: "% More Armour", labelJa: "アーマー上昇 (% More)", group: "Defense: Pool/Avoid" },
  { stat: "flat_evasion", label: "+ Evasion Rating", labelJa: "回避力 (+)", group: "Defense: Pool/Avoid" },
  { stat: "inc_evasion", label: "% Increased Evasion", labelJa: "回避力増加 (% Inc)", group: "Defense: Pool/Avoid" },
  { stat: "more_evasion", label: "% More Evasion", labelJa: "回避力上昇 (% More)", group: "Defense: Pool/Avoid" },
  { stat: "block_chance", label: "+% Block Chance", labelJa: "ブロック率 (+%)", group: "Defense: Pool/Avoid" },

  { stat: "res_all_elemental", label: "+% All Elemental Resistances", labelJa: "全元素耐性 (+%)", group: "Defense: Resist/Mitigation" },
  { stat: "res_fire", label: "+% Fire Resistance", labelJa: "火耐性 (+%)", group: "Defense: Resist/Mitigation" },
  { stat: "res_cold", label: "+% Cold Resistance", labelJa: "冷気耐性 (+%)", group: "Defense: Resist/Mitigation" },
  { stat: "res_lightning", label: "+% Lightning Resistance", labelJa: "雷耐性 (+%)", group: "Defense: Resist/Mitigation" },
  { stat: "res_chaos", label: "+% Chaos Resistance", labelJa: "混沌耐性 (+%)", group: "Defense: Resist/Mitigation" },
  { stat: "max_res_all_elemental", label: "+% Max All Elemental Res", labelJa: "最大全元素耐性 (+%)", group: "Defense: Resist/Mitigation" },
  { stat: "max_res_fire", label: "+% Max Fire Res", labelJa: "最大火耐性 (+%)", group: "Defense: Resist/Mitigation" },
  { stat: "max_res_cold", label: "+% Max Cold Res", labelJa: "最大冷気耐性 (+%)", group: "Defense: Resist/Mitigation" },
  { stat: "max_res_lightning", label: "+% Max Lightning Res", labelJa: "最大雷耐性 (+%)", group: "Defense: Resist/Mitigation" },
  { stat: "max_res_chaos", label: "+% Max Chaos Res", labelJa: "最大混沌耐性 (+%)", group: "Defense: Resist/Mitigation" },
  { stat: "phys_taken_as_fire", label: "% Phys Taken as Fire", labelJa: "被物理ダメージを火で受ける (%)", group: "Defense: Resist/Mitigation" },
  { stat: "phys_taken_as_cold", label: "% Phys Taken as Cold", labelJa: "被物理ダメージを冷気で受ける (%)", group: "Defense: Resist/Mitigation" },
  { stat: "phys_taken_as_lightning", label: "% Phys Taken as Lightning", labelJa: "被物理ダメージを雷で受ける (%)", group: "Defense: Resist/Mitigation" },
  { stat: "phys_taken_as_chaos", label: "% Phys Taken as Chaos", labelJa: "被物理ダメージを混沌で受ける (%)", group: "Defense: Resist/Mitigation" },
  { stat: "mom_percent", label: "+% Mind over Matter", labelJa: "マインドオーバーマター (+%)", group: "Defense: Resist/Mitigation" },
  { stat: "less_damage_taken", label: "% Less Damage Taken", labelJa: "受けるダメージ低下 (% Less)", group: "Defense: Resist/Mitigation" },
];

export const MOD_GROUPS: ModGroupKey[] = Array.from(
  new Set(MOD_STAT_OPTIONS.map((o) => o.group))
);

export const SLOT_LABELS: Record<EquipmentSlot, string> = {
  weapon: "Weapon",
  offhand: "Offhand / Quiver / Shield",
  helmet: "Helmet",
  body: "Body Armour",
  gloves: "Gloves",
  boots: "Boots",
  amulet: "Amulet",
  ring1: "Ring 1",
  ring2: "Ring 2",
  belt: "Belt",
};

export function getModGroupLabel(group: ModGroupKey, locale: Locale): string {
  return locale === "ja" ? MOD_GROUP_LABELS_JA[group] : group;
}

export function getModStatLabel(stat: BuildModStat, locale: Locale): string {
  const opt = MOD_STAT_OPTIONS.find((o) => o.stat === stat);
  if (!opt) return stat;
  return locale === "ja" ? opt.labelJa : opt.label;
}

export function isRangeStat(stat: BuildModStat): boolean {
  return MOD_STAT_OPTIONS.find((o) => o.stat === stat)?.supportsRange ?? false;
}
