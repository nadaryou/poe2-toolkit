import type {
  BuildMod,
  DamageRange,
  DamageType,
  EquipmentItem,
  EquipmentSlot,
} from "./types";

export interface ParsedItemResult {
  suggestedSlot: EquipmentSlot | null;
  item: Omit<EquipmentItem, "slot">;
  ignoredLocalLines: string[];
  unparsedLines: string[];
}

const ITEM_CLASS_TO_SLOT: Array<{ pattern: RegExp; slot: EquipmentSlot }> = [
  {
    pattern:
      /\b(Bows?|Crossbows?|Wands?|Sceptres?|Staves?|Quarterstaves?|Maces?|Swords?|Axes?|Daggers?|Claws?|Spears?|Flails?)\b|(弓|クロスボウ|ワンド|セプター|スタッフ|クォータースタッフ|メイス|剣|斧|ダガー|鉤爪|槍|フレイル)/i,
    slot: "weapon",
  },
  {
    pattern:
      /\b(Quivers?|Shields?|Foci|Focus|Bucklers?)\b|(矢筒|盾|フォーカス|バックラー)/i,
    slot: "offhand",
  },
  { pattern: /\bHelmets?\b|兜/i, slot: "helmet" },
  { pattern: /\bBody Armours?\b|鎧/i, slot: "body" },
  { pattern: /\bGloves?\b|手袋/i, slot: "gloves" },
  { pattern: /\bBoots?\b|靴/i, slot: "boots" },
  { pattern: /\bAmulets?\b|アミュレット/i, slot: "amulet" },
  { pattern: /\bRings?\b|指輪/i, slot: "ring1" },
  { pattern: /\bBelts?\b|ベルト/i, slot: "belt" },
];

const METADATA_LINE_PATTERNS = [
  /^(?:Item Class|アイテムクラス)\s*[:：]/i,
  /^(?:Rarity|レアリティ)\s*[:：]/i,
  /^(?:Quality|クオリティ)\s*[:：]/i,
  /^(?:Requirements|必要条件)\s*[:：]?/i,
  /^(?:Level|レベル)\s*[:：]/i,
  /^(?:Str|Dex|Int|Strength|Dexterity|Intelligence|筋力|器用さ|知性)\s*[:：]/i,
  /^(?:Item Level|アイテムレベル)\s*[:：]/i,
  /^(?:Sockets|ソケット)\s*[:：]/i,
  /^(?:Weapon Range|武器範囲)\s*[:：]/i,
  /^(?:Reload Time|リロード時間)\s*[:：]/i,
  /^(?:Spirit|スピリット)\s*[:：]/i,
  /^(?:Corrupted|コラプト状態)$/i,
  /^(?:Mirrored|ミラー状態)$/i,
  /^(?:Unidentified|未鑑定)$/i,
  /^Place into/i,
  /^Right click/i,
  /^(?:Grants Skill|スキル付与)\s*[:：]/i,
];

function inferSlotFromClass(itemClass: string): EquipmentSlot | null {
  for (const entry of ITEM_CLASS_TO_SLOT) {
    if (entry.pattern.test(itemClass)) {
      return entry.slot;
    }
  }
  return null;
}

function cleanModLine(line: string): string {
  return line
    .replace(
      /\s*[(（](implicit|enchant|rune|fractured|crafted|augmented|desecrated|暗黙|エンチャント|ルーン|フラクチャー|クラフト|増強)[)）]\s*/gi,
      " "
    )
    .replace(/\s+/g, " ")
    .trim();
}

function parseDamageRangesFromHeader(value: string): DamageRange | null {
  const matches = Array.from(value.matchAll(/(\d+)\s*[-–〜~]\s*(\d+)/g));
  if (matches.length === 0) return null;

  let min = 0;
  let max = 0;
  for (const m of matches) {
    min += Number(m[1]);
    max += Number(m[2]);
  }
  return { min, max };
}

function normalizeElementKey(element: string): string {
  const lower = element.trim().toLowerCase();
  if (lower === "物理" || lower === "physical") return "physical";
  if (lower === "火" || lower === "fire") return "fire";
  if (lower === "冷気" || lower === "cold") return "cold";
  if (lower === "雷" || lower === "lightning") return "lightning";
  if (lower === "混沌" || lower === "chaos") return "chaos";
  if (lower === "元素" || lower === "elemental") return "elemental";
  return lower;
}

function resStatByElement(
  element: string
): "res_fire" | "res_cold" | "res_lightning" | "res_chaos" {
  const key = normalizeElementKey(element);
  if (key === "fire") return "res_fire";
  if (key === "cold") return "res_cold";
  if (key === "lightning") return "res_lightning";
  return "res_chaos";
}

function maxResStatByElement(
  element: string
): "max_res_fire" | "max_res_cold" | "max_res_lightning" | "max_res_chaos" {
  const key = normalizeElementKey(element);
  if (key === "fire") return "max_res_fire";
  if (key === "cold") return "max_res_cold";
  if (key === "lightning") return "max_res_lightning";
  return "max_res_chaos";
}

function addedStatByElement(
  element: string
):
  | "added_phys"
  | "added_fire"
  | "added_cold"
  | "added_lightning"
  | "added_chaos" {
  const key = normalizeElementKey(element);
  if (key === "physical") return "added_phys";
  if (key === "fire") return "added_fire";
  if (key === "cold") return "added_cold";
  if (key === "lightning") return "added_lightning";
  return "added_chaos";
}

function incStatByElement(
  element: string
): "inc_phys" | "inc_fire" | "inc_cold" | "inc_lightning" | "inc_chaos" {
  const key = normalizeElementKey(element);
  if (key === "physical") return "inc_phys";
  if (key === "fire") return "inc_fire";
  if (key === "cold") return "inc_cold";
  if (key === "lightning") return "inc_lightning";
  return "inc_chaos";
}

function physTakenAsStat(
  element: string
):
  | "phys_taken_as_fire"
  | "phys_taken_as_cold"
  | "phys_taken_as_lightning"
  | "phys_taken_as_chaos" {
  const key = normalizeElementKey(element);
  if (key === "fire") return "phys_taken_as_fire";
  if (key === "cold") return "phys_taken_as_cold";
  if (key === "lightning") return "phys_taken_as_lightning";
  return "phys_taken_as_chaos";
}

function penStatByElement(
  element: string
): "pen_fire" | "pen_cold" | "pen_lightning" | "pen_chaos" | "pen_elemental" {
  const key = normalizeElementKey(element);
  if (key === "fire") return "pen_fire";
  if (key === "cold") return "pen_cold";
  if (key === "lightning") return "pen_lightning";
  if (key === "chaos") return "pen_chaos";
  return "pen_elemental";
}

export function parsePoe2ItemText(rawText: string): ParsedItemResult {
  const normalized = rawText.replace(/\r\n/g, "\n").trim();
  const sections = normalized
    .split(/\n-{4,}\n/)
    .map((sec) =>
      sec
        .split("\n")
        .map((l) => l.trim())
        .filter((l) => l.length > 0)
    )
    .filter((sec) => sec.length > 0);

  let suggestedSlot: EquipmentSlot | null = null;
  let itemName = "Imported Item";

  const weaponDamage: Partial<Record<DamageType, DamageRange>> = {};
  let weaponBaseSpeed: number | undefined;
  let weaponBaseCrit: number | undefined;
  let baseArmour: number | undefined;
  let baseEvasion: number | undefined;
  let baseEs: number | undefined;
  let headerBlockChance: number | undefined;

  const mods: BuildMod[] = [];
  const ignoredLocalLines: string[] = [];
  const unparsedLines: string[] = [];

  if (sections.length > 0) {
    const headerLines = sections[0];
    const nameLines: string[] = [];
    for (const line of headerLines) {
      const classMatch = line.match(/^(?:Item Class|アイテムクラス)\s*[:：]\s*(.+)$/i);
      if (classMatch) {
        suggestedSlot = inferSlotFromClass(classMatch[1]);
        continue;
      }
      if (/^(?:Rarity|レアリティ)\s*[:：]/i.test(line)) continue;
      nameLines.push(line);
    }
    if (nameLines.length >= 2) {
      itemName = `${nameLines[0]} (${nameLines[1]})`;
    } else if (nameLines.length === 1) {
      itemName = nameLines[0];
    }
  }

  const candidateModLines: string[] = [];

  for (let sIdx = 1; sIdx < sections.length; sIdx++) {
    const sec = sections[sIdx];
    for (const rawLine of sec) {
      if (METADATA_LINE_PATTERNS.some((p) => p.test(rawLine))) {
        continue;
      }

      const physMatch = rawLine.match(/^(?:Physical Damage|物理ダメージ)\s*[:：]\s*(.+)$/i);
      if (physMatch) {
        const range = parseDamageRangesFromHeader(physMatch[1]);
        if (range) weaponDamage.physical = range;
        continue;
      }

      const fireMatch = rawLine.match(/^(?:Fire Damage|火ダメージ)\s*[:：]\s*(.+)$/i);
      if (fireMatch) {
        const range = parseDamageRangesFromHeader(fireMatch[1]);
        if (range) weaponDamage.fire = range;
        continue;
      }

      const coldMatch = rawLine.match(/^(?:Cold Damage|冷気ダメージ)\s*[:：]\s*(.+)$/i);
      if (coldMatch) {
        const range = parseDamageRangesFromHeader(coldMatch[1]);
        if (range) weaponDamage.cold = range;
        continue;
      }

      const lightMatch = rawLine.match(/^(?:Lightning Damage|雷ダメージ)\s*[:：]\s*(.+)$/i);
      if (lightMatch) {
        const range = parseDamageRangesFromHeader(lightMatch[1]);
        if (range) weaponDamage.lightning = range;
        continue;
      }

      const chaosMatch = rawLine.match(/^(?:Chaos Damage|混沌ダメージ)\s*[:：]\s*(.+)$/i);
      if (chaosMatch) {
        const range = parseDamageRangesFromHeader(chaosMatch[1]);
        if (range) weaponDamage.chaos = range;
        continue;
      }

      const elemMatch = rawLine.match(/^(?:Elemental Damage|元素ダメージ)\s*[:：]\s*(.+)$/i);
      if (elemMatch) {
        const range = parseDamageRangesFromHeader(elemMatch[1]);
        if (
          range &&
          !weaponDamage.fire &&
          !weaponDamage.cold &&
          !weaponDamage.lightning
        ) {
          weaponDamage.lightning = range;
        }
        continue;
      }

      const apsMatch = rawLine.match(
        /^(?:Attacks per Second|秒間アタック回数)\s*[:：]\s*(\d+(?:\.\d+)?)/i
      );
      if (apsMatch) {
        weaponBaseSpeed = Number(apsMatch[1]);
        continue;
      }

      const critHeaderMatch = rawLine.match(
        /^(?:Critical (?:Hit|Strike) Chance|クリティカルヒット率)\s*[:：]\s*(\d+(?:\.\d+)?)%/i
      );
      if (critHeaderMatch) {
        weaponBaseCrit = Number(critHeaderMatch[1]);
        continue;
      }

      const armourHeaderMatch = rawLine.match(/^(?:Armour|アーマー)\s*[:：]\s*(\d+)/i);
      if (armourHeaderMatch) {
        baseArmour = Number(armourHeaderMatch[1]);
        continue;
      }

      const evasionHeaderMatch = rawLine.match(
        /^(?:Evasion Rating|回避力)\s*[:：]\s*(\d+)/i
      );
      if (evasionHeaderMatch) {
        baseEvasion = Number(evasionHeaderMatch[1]);
        continue;
      }

      const esHeaderMatch = rawLine.match(
        /^(?:Energy Shield|エナジーシールド)\s*[:：]\s*(\d+)/i
      );
      if (esHeaderMatch) {
        baseEs = Number(esHeaderMatch[1]);
        continue;
      }

      const blockHeaderMatch = rawLine.match(
        /^(?:Chance to Block|Block chance|ブロック率)\s*[:：]\s*(\d+(?:\.\d+)?)%/i
      );
      if (blockHeaderMatch) {
        headerBlockChance = Number(blockHeaderMatch[1]);
        continue;
      }

      candidateModLines.push(rawLine);
    }
  }

  const hasWeaponDamage = Object.keys(weaponDamage).length > 0;
  const isWeapon =
    suggestedSlot === "weapon" || hasWeaponDamage || weaponBaseSpeed !== undefined;
  const hasBaseDefense =
    baseArmour !== undefined ||
    baseEvasion !== undefined ||
    baseEs !== undefined;

  if (headerBlockChance !== undefined && headerBlockChance > 0) {
    mods.push({
      stat: "block_chance",
      value: headerBlockChance,
      label: "Shield Base Block",
    });
  }

  for (const rawLine of candidateModLines) {
    const line = cleanModLine(rawLine);
    if (!line) continue;

    let match: RegExpMatchArray | null;

    // Local % Armour / Evasion / ES (EN + JA)
    if (
      hasBaseDefense &&
      (/^\d+(?:\.\d+)?% increased (?:Armour|Evasion(?: Rating)?|Energy Shield)(?: and (?:Armour|Evasion(?: Rating)?|Energy Shield))*$/i.test(
        line
      ) ||
        /^(?:アーマー|回避力|エナジーシールド)(?:(?:および|と|、)(?:アーマー|回避力|エナジーシールド))*が\d+(?:\.\d+)?%増加する$/.test(
          line
        ))
    ) {
      ignoredLocalLines.push(line);
      continue;
    }

    // Flat Life
    if (
      (match =
        line.match(/^\+?(\d+(?:\.\d+)?) to maximum Life$/i) ??
        line.match(/^最大ライフ\s*\+?(\d+(?:\.\d+)?)$/))
    ) {
      mods.push({ stat: "flat_life", value: Number(match[1]) });
      continue;
    }

    // Increased Life
    if (
      (match =
        line.match(/^(\d+(?:\.\d+)?)% increased maximum Life$/i) ??
        line.match(/^最大ライフが(\d+(?:\.\d+)?)%増加する$/))
    ) {
      mods.push({ stat: "inc_life", value: Number(match[1]) });
      continue;
    }

    // Flat ES
    if (
      (match =
        line.match(/^\+?(\d+(?:\.\d+)?) to maximum Energy Shield$/i) ??
        line.match(/^最大エナジーシールド\s*\+?(\d+(?:\.\d+)?)$/))
    ) {
      if (baseEs !== undefined) {
        ignoredLocalLines.push(line);
      } else {
        mods.push({ stat: "flat_es", value: Number(match[1]) });
      }
      continue;
    }

    // Increased ES
    if (
      (match =
        line.match(
          /^(\d+(?:\.\d+)?)% increased (?:maximum )?Energy Shield$/i
        ) ??
        line.match(/^最大?エナジーシールドが(\d+(?:\.\d+)?)%増加する$/))
    ) {
      if (baseEs !== undefined) {
        ignoredLocalLines.push(line);
      } else {
        mods.push({ stat: "inc_es", value: Number(match[1]) });
      }
      continue;
    }

    // Flat Mana
    if (
      (match =
        line.match(/^\+?(\d+(?:\.\d+)?) to maximum Mana$/i) ??
        line.match(/^最大マナ\s*\+?(\d+(?:\.\d+)?)$/))
    ) {
      mods.push({ stat: "flat_mana", value: Number(match[1]) });
      continue;
    }

    // Increased Mana
    if (
      (match =
        line.match(/^(\d+(?:\.\d+)?)% increased maximum Mana$/i) ??
        line.match(/^最大マナが(\d+(?:\.\d+)?)%増加する$/))
    ) {
      mods.push({ stat: "inc_mana", value: Number(match[1]) });
      continue;
    }

    // Flat Armour
    if (
      (match =
        line.match(/^\+?(\d+(?:\.\d+)?) to Armour$/i) ??
        line.match(/^アーマー\s*\+?(\d+(?:\.\d+)?)$/))
    ) {
      if (baseArmour !== undefined) {
        ignoredLocalLines.push(line);
      } else {
        mods.push({ stat: "flat_armour", value: Number(match[1]) });
      }
      continue;
    }

    // Flat Evasion
    if (
      (match =
        line.match(/^\+?(\d+(?:\.\d+)?) to Evasion Rating$/i) ??
        line.match(/^回避力\s*\+?(\d+(?:\.\d+)?)$/))
    ) {
      if (baseEvasion !== undefined) {
        ignoredLocalLines.push(line);
      } else {
        mods.push({ stat: "flat_evasion", value: Number(match[1]) });
      }
      continue;
    }

    // All Elemental Resistances
    if (
      (match =
        line.match(/^\+?(\d+(?:\.\d+)?)% to all Elemental Resistances$/i) ??
        line.match(/^(?:全ての)?元素耐性\s*\+?(\d+(?:\.\d+)?)%$/))
    ) {
      mods.push({ stat: "res_all_elemental", value: Number(match[1]) });
      continue;
    }

    // Dual Resistances (EN + JA)
    if (
      (match = line.match(
        /^\+?(\d+(?:\.\d+)?)% to (Fire|Cold|Lightning) and (Fire|Cold|Lightning) Resistances$/i
      ))
    ) {
      const val = Number(match[1]);
      mods.push({ stat: resStatByElement(match[2]), value: val });
      mods.push({ stat: resStatByElement(match[3]), value: val });
      continue;
    }
    if (
      (match = line.match(
        /^(火|冷気|雷)(?:および|と)(火|冷気|雷)耐性\s*\+?(\d+(?:\.\d+)?)%$/
      ))
    ) {
      const val = Number(match[3]);
      mods.push({ stat: resStatByElement(match[1]), value: val });
      mods.push({ stat: resStatByElement(match[2]), value: val });
      continue;
    }

    // Single Resistance (EN + JA)
    if (
      (match = line.match(
        /^\+?(\d+(?:\.\d+)?)% to (Fire|Cold|Lightning|Chaos) Resistance$/i
      ))
    ) {
      mods.push({ stat: resStatByElement(match[2]), value: Number(match[1]) });
      continue;
    }
    if (
      (match = line.match(/^(火|冷気|雷|混沌)耐性\s*\+?(\d+(?:\.\d+)?)%$/))
    ) {
      mods.push({ stat: resStatByElement(match[1]), value: Number(match[2]) });
      continue;
    }

    // Max All Elemental Resistances
    if (
      (match =
        line.match(
          /^\+?(\d+(?:\.\d+)?)% to all maximum Elemental Resistances$/i
        ) ??
        line.match(/^(?:全ての)?最大元素耐性\s*\+?(\d+(?:\.\d+)?)%$/))
    ) {
      mods.push({ stat: "max_res_all_elemental", value: Number(match[1]) });
      continue;
    }

    // Max Single Resistance (EN + JA)
    if (
      (match = line.match(
        /^\+?(\d+(?:\.\d+)?)% to maximum (Fire|Cold|Lightning|Chaos) Resistance$/i
      ))
    ) {
      mods.push({
        stat: maxResStatByElement(match[2]),
        value: Number(match[1]),
      });
      continue;
    }
    if (
      (match = line.match(/^最大(火|冷気|雷|混沌)耐性\s*\+?(\d+(?:\.\d+)?)%$/))
    ) {
      mods.push({
        stat: maxResStatByElement(match[1]),
        value: Number(match[2]),
      });
      continue;
    }

    // Physical Taken as Element / Chaos (EN + JA)
    if (
      (match = line.match(
        /^(\d+(?:\.\d+)?)% of Physical Damage(?: from Hits)? taken as (Fire|Cold|Lightning|Chaos) Damage$/i
      ))
    ) {
      mods.push({ stat: physTakenAsStat(match[2]), value: Number(match[1]) });
      continue;
    }
    if (
      (match = line.match(
        /^(?:ヒットによる)?物理ダメージの(\d+(?:\.\d+)?)%を(火|冷気|雷|混沌)ダメージとして受ける$/
      ))
    ) {
      mods.push({ stat: physTakenAsStat(match[2]), value: Number(match[1]) });
      continue;
    }

    // Block Chance (EN + JA)
    if (
      (match =
        line.match(
          /^\+?(\d+(?:\.\d+)?)% (?:increased )?(?:Chance to Block|Block Chance)$/i
        ) ??
        line.match(/^ブロック率\s*\+?(\d+(?:\.\d+)?)%$/) ??
        line.match(/^ブロック率が(\d+(?:\.\d+)?)%増加する$/))
    ) {
      if (headerBlockChance !== undefined) {
        ignoredLocalLines.push(line);
      } else {
        mods.push({ stat: "block_chance", value: Number(match[1]) });
      }
      continue;
    }

    // Added Damage (EN + JA)
    if (
      (match = line.match(
        /^Adds (\d+) to (\d+) (Physical|Fire|Cold|Lightning|Chaos) Damage(?: to (Attacks|Spells))?$/i
      ))
    ) {
      const scope = match[4]?.toLowerCase();
      if (isWeapon && !scope) {
        ignoredLocalLines.push(line);
      } else {
        mods.push({
          stat: addedStatByElement(match[3]),
          value: Number(match[1]),
          maxValue: Number(match[2]),
        });
      }
      continue;
    }
    if (
      (match = line.match(
        /^(?:(アタック|スペル)に)?(\d+)から(\d+)の(物理|火|冷気|雷|混沌)ダメージを追加する$/
      ))
    ) {
      const scope = match[1];
      if (isWeapon && !scope) {
        ignoredLocalLines.push(line);
      } else {
        mods.push({
          stat: addedStatByElement(match[4]),
          value: Number(match[2]),
          maxValue: Number(match[3]),
        });
      }
      continue;
    }

    // Increased Elemental Damage (EN + JA)
    if (
      (match =
        line.match(
          /^\+?(\d+(?:\.\d+)?)% increased Elemental Damage(?: with (?:Attack Skills|Attacks))?$/i
        ) ??
        line.match(
          /^(?:アタック(?:スキル)?による)?元素ダメージが(\d+(?:\.\d+)?)%増加する$/
        ))
    ) {
      mods.push({ stat: "inc_elemental_damage", value: Number(match[1]) });
      continue;
    }

    // Increased Spell Damage (EN + JA)
    if (
      (match =
        line.match(/^\+?(\d+(?:\.\d+)?)% increased Spell Damage$/i) ??
        line.match(/^スペルダメージが(\d+(?:\.\d+)?)%増加する$/))
    ) {
      mods.push({ stat: "inc_spell_damage", value: Number(match[1]) });
      continue;
    }

    // Increased Attack Damage (EN + JA)
    if (
      (match =
        line.match(/^\+?(\d+(?:\.\d+)?)% increased Attack Damage$/i) ??
        line.match(/^アタックダメージが(\d+(?:\.\d+)?)%増加する$/))
    ) {
      mods.push({ stat: "inc_attack_damage", value: Number(match[1]) });
      continue;
    }

    // Increased Specific Element/Physical/Chaos Damage (EN + JA)
    if (
      (match = line.match(
        /^\+?(\d+(?:\.\d+)?)% increased (Physical|Fire|Cold|Lightning|Chaos) Damage$/i
      ))
    ) {
      if (
        match[2].toLowerCase() === "physical" &&
        weaponDamage.physical !== undefined
      ) {
        ignoredLocalLines.push(line);
      } else {
        mods.push({
          stat: incStatByElement(match[2]),
          value: Number(match[1]),
        });
      }
      continue;
    }
    if (
      (match = line.match(
        /^(物理|火|冷気|雷|混沌)ダメージが(\d+(?:\.\d+)?)%増加する$/
      ))
    ) {
      if (match[1] === "物理" && weaponDamage.physical !== undefined) {
        ignoredLocalLines.push(line);
      } else {
        mods.push({
          stat: incStatByElement(match[1]),
          value: Number(match[2]),
        });
      }
      continue;
    }

    // Increased Generic Damage (EN + JA)
    if (
      (match =
        line.match(
          /^\+?(\d+(?:\.\d+)?)% increased Damage(?: with (?:Bow Skills|Melee Skills|Projectile Skills|Hits))?$/i
        ) ??
        line.match(
          /^(?:(?:弓スキル|近接スキル|投射物スキル|ヒット)(?:による)?)?ダメージが(\d+(?:\.\d+)?)%増加する$/
        ))
    ) {
      mods.push({ stat: "inc_damage", value: Number(match[1]) });
      continue;
    }

    // Attack / Cast Speed (EN + JA)
    if (
      (match = line.match(
        /^\+?(\d+(?:\.\d+)?)% increased (Attack|Cast|Attack and Cast) Speed$/i
      ))
    ) {
      const kind = match[2].toLowerCase();
      if (weaponBaseSpeed !== undefined && kind === "attack") {
        ignoredLocalLines.push(line);
      } else {
        mods.push({ stat: "inc_speed", value: Number(match[1]) });
      }
      continue;
    }
    if (
      (match = line.match(
        /^(アタック|キャスト|アタックおよびキャスト)スピードが(\d+(?:\.\d+)?)%増加する$/
      ))
    ) {
      if (weaponBaseSpeed !== undefined && match[1] === "アタック") {
        ignoredLocalLines.push(line);
      } else {
        mods.push({ stat: "inc_speed", value: Number(match[2]) });
      }
      continue;
    }

    // Flat Crit Chance (EN + JA)
    if (
      (match =
        line.match(/^\+?(\d+(?:\.\d+)?)% to Critical (?:Hit|Strike) Chance$/i) ??
        line.match(/^クリティカルヒット率\s*\+?(\d+(?:\.\d+)?)%$/))
    ) {
      if (weaponBaseCrit !== undefined) {
        ignoredLocalLines.push(line);
      } else {
        mods.push({ stat: "flat_crit_chance", value: Number(match[1]) });
      }
      continue;
    }

    // Increased Crit Chance (EN + JA)
    if (
      (match =
        line.match(
          /^\+?(\d+(?:\.\d+)?)% increased Critical (?:Hit|Strike) Chance(?: for Spells)?$/i
        ) ??
        line.match(
          /^(?:スペルの)?クリティカルヒット率が(\d+(?:\.\d+)?)%増加する$/
        ))
    ) {
      const isSpellSpecific =
        /for Spells$/i.test(line) || /^スペルの/.test(line);
      if (weaponBaseCrit !== undefined && !isSpellSpecific) {
        ignoredLocalLines.push(line);
      } else {
        mods.push({ stat: "inc_crit_chance", value: Number(match[1]) });
      }
      continue;
    }

    // Critical Damage Bonus (EN + JA)
    if (
      (match =
        line.match(
          /^\+?(\d+(?:\.\d+)?)% to Critical (?:Damage Bonus|Strike Multiplier)$/i
        ) ??
        line.match(/^クリティカルダメージボーナス\s*\+?(\d+(?:\.\d+)?)%$/))
    ) {
      mods.push({ stat: "crit_bonus", value: Number(match[1]) });
      continue;
    }

    // Flat Accuracy (EN + JA)
    if (
      (match =
        line.match(/^\+?(\d+(?:\.\d+)?) to Accuracy Rating$/i) ??
        line.match(/^命中力\s*\+?(\d+(?:\.\d+)?)$/))
    ) {
      mods.push({ stat: "accuracy", value: Number(match[1]) });
      continue;
    }

    // Increased Accuracy (EN + JA)
    if (
      (match =
        line.match(/^\+?(\d+(?:\.\d+)?)% increased Accuracy Rating$/i) ??
        line.match(/^命中力が(\d+(?:\.\d+)?)%増加する$/))
    ) {
      mods.push({ stat: "inc_accuracy", value: Number(match[1]) });
      continue;
    }

    // Penetration (EN + JA)
    if (
      (match = line.match(
        /^Damage Penetrates (\d+(?:\.\d+)?)% (Fire|Cold|Lightning|Chaos|Elemental) Resistances?$/i
      ))
    ) {
      mods.push({
        stat: penStatByElement(match[2]),
        value: Number(match[1]),
      });
      continue;
    }
    if (
      (match = line.match(
        /^ダメージは(?:敵の)?(火|冷気|雷|混沌|元素)耐性を(\d+(?:\.\d+)?)%貫通する$/
      ))
    ) {
      mods.push({
        stat: penStatByElement(match[1]),
        value: Number(match[2]),
      });
      continue;
    }

    unparsedLines.push(line);
  }

  return {
    suggestedSlot,
    item: {
      name: itemName,
      enabled: true,
      ...(baseArmour !== undefined ? { baseArmour } : {}),
      ...(baseEvasion !== undefined ? { baseEvasion } : {}),
      ...(baseEs !== undefined ? { baseEs } : {}),
      ...(hasWeaponDamage ? { weaponDamage } : {}),
      ...(weaponBaseSpeed !== undefined ? { weaponBaseSpeed } : {}),
      ...(weaponBaseCrit !== undefined ? { weaponBaseCrit } : {}),
      mods,
      rawText: normalized,
    },
    ignoredLocalLines,
    unparsedLines,
  };
}
