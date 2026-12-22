import type { DamageType, EquipmentSlot } from "../build/types";
import type { Locale } from "./types";

const CATEGORY_LABELS: Record<string, { ja: string; en: string }> = {
  all: { ja: "すべて", en: "All" },
  currency: { ja: "カレンシー", en: "Currency" },
  fragments: { ja: "フラグメント", en: "Fragments" },
  essences: { ja: "エッセンス", en: "Essences" },
  soulcores: { ja: "ソウルコア", en: "Soul Cores" },
  runes: { ja: "ルーン", en: "Runes" },
  ritual: { ja: "リチュアル / オーメン", en: "Ritual / Omens" },
  expedition: { ja: "エクスペディション", en: "Expedition" },
  delirium: { ja: "デリリウム", en: "Delirium" },
  breach: { ja: "ブリーチ", en: "Breach" },
  uncutgems: { ja: "未加工ジェム", en: "Uncut Gems" },
  abyss: { ja: "アビス", en: "Abyss" },
  idols: { ja: "アイドル", en: "Idols" },
  lineagesupportgems: { ja: "系統サポートジェム", en: "Lineage Supports" },
  verisium: { ja: "ヴェリシウム", en: "Verisium" },
  forgemarks: { ja: "フォージマーク", en: "Forgemarks" },
  vaal: { ja: "ヴァール", en: "Vaal" },
  unique: { ja: "ユニーク", en: "Unique" },
};

const DAMAGE_LABELS: Record<DamageType, { ja: string; en: string }> = {
  physical: { ja: "物理 (Physical)", en: "Physical" },
  fire: { ja: "火 (Fire)", en: "Fire" },
  cold: { ja: "冷気 (Cold)", en: "Cold" },
  lightning: { ja: "雷 (Lightning)", en: "Lightning" },
  chaos: { ja: "混沌 (Chaos)", en: "Chaos" },
};

const MECHANIC_LABELS: Record<string, { ja: string; en: string }> = {
  breach: { ja: "ブリーチ (Breach)", en: "Breach" },
  ritual: { ja: "リチュアル (Ritual)", en: "Ritual" },
  delirium: { ja: "デリリウム (Delirium)", en: "Delirium" },
  expedition: { ja: "エクスペディション", en: "Expedition" },
  trial_of_chaos: { ja: "混沌の試練 (Trial of Chaos)", en: "Trial of Chaos" },
  sekhemas: { ja: "セケマの試練 (Sekhemas)", en: "Trial of the Sekhemas" },
  boss: { ja: "ボス周回 (Boss)", en: "Boss" },
  mapping: { ja: "マップ周回 (Mapping)", en: "Mapping" },
  other: { ja: "その他 (Other)", en: "Other" },
};

const PHASE_LABELS: Record<string, { ja: string; en: string }> = {
  early: { ja: "序盤", en: "Early" },
  mid: { ja: "中盤", en: "Mid" },
  late: { ja: "終盤", en: "Late" },
  any: { ja: "全時期", en: "Any" },
};

const DIFFICULTY_LABELS: Record<string, { ja: string; en: string }> = {
  low: { ja: "低", en: "Low" },
  mid: { ja: "中", en: "Mid" },
  high: { ja: "高", en: "High" },
};

const SLOT_LABELS_I18N: Record<EquipmentSlot, { ja: string; en: string }> = {
  weapon: { ja: "武器 (Weapon)", en: "Weapon" },
  offhand: { ja: "オフハンド / 矢筒 / 盾", en: "Offhand / Quiver / Shield" },
  helmet: { ja: "兜 (Helmet)", en: "Helmet" },
  body: { ja: "鎧 (Body Armour)", en: "Body Armour" },
  gloves: { ja: "手袋 (Gloves)", en: "Gloves" },
  boots: { ja: "靴 (Boots)", en: "Boots" },
  amulet: { ja: "アミュレット (Amulet)", en: "Amulet" },
  ring1: { ja: "指輪 1 (Ring 1)", en: "Ring 1" },
  ring2: { ja: "指輪 2 (Ring 2)", en: "Ring 2" },
  belt: { ja: "ベルト (Belt)", en: "Belt" },
};

export function getCategoryLabel(category: string, locale: Locale): string {
  const key = category.toLowerCase();
  const entry = CATEGORY_LABELS[key];
  if (entry) return entry[locale];
  return category;
}

export function getDamageLabel(type: DamageType, locale: Locale): string {
  return DAMAGE_LABELS[type][locale];
}

export function getMechanicLabel(mechanic: string, locale: Locale): string {
  const entry = MECHANIC_LABELS[mechanic];
  return entry ? entry[locale] : mechanic;
}

export function getPhaseLabel(phase: string, locale: Locale): string {
  const entry = PHASE_LABELS[phase];
  return entry ? entry[locale] : phase;
}

export function getDifficultyLabel(difficulty: string, locale: Locale): string {
  const entry = DIFFICULTY_LABELS[difficulty];
  return entry ? entry[locale] : difficulty;
}

export function getSlotLabel(slot: EquipmentSlot, locale: Locale): string {
  return SLOT_LABELS_I18N[slot][locale];
}

export function formatDisplayItemName(
  item: { nameEn: string; nameJa?: string | null },
  locale: Locale
): { primary: string; secondary: string | null } {
  if (locale === "ja" && item.nameJa && item.nameJa !== item.nameEn) {
    return { primary: item.nameJa, secondary: item.nameEn };
  }
  return { primary: item.nameEn, secondary: null };
}

export function formatLocaleDateTime(
  iso: string | null,
  locale: Locale,
  short = false
): string {
  if (!iso) return locale === "ja" ? "未取得" : "Not fetched";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const tag = locale === "ja" ? "ja-JP" : "en-US";
  if (short) {
    return d.toLocaleString(tag, {
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  }
  return d.toLocaleString(tag);
}
