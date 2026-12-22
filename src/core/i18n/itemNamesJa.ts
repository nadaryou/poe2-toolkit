const EXACT_ITEM_NAMES_JA: Record<string, string> = {
  // Core Currencies
  "mirror of kalandra": "カランドラの鏡",
  "hinekora's lock": "ヒネコラのロック",
  "divine orb": "神のオーブ",
  "exalted orb": "高貴なオーブ",
  "chaos orb": "混沌のオーブ",
  "orb of annulment": "消去のオーブ",
  "orb of chance": "チャンスのオーブ",
  "orb of alchemy": "錬金術のオーブ",
  "regal orb": "王者のオーブ",
  "vaal orb": "ヴァールオーブ",
  "fracturing orb": "フラクチャーオーブ",
  "orb of augmentation": "増強のオーブ",
  "orb of transmutation": "変成のオーブ",
  "artificer's orb": "職人のオーブ",
  "artificer's shard": "職人の破片",
  "armourer's scrap": "防具職人のスクラップ",
  "blacksmith's whetstone": "鍛冶屋の砥石",
  "arcanist's etcher": "神秘学者のエッチャー",
  "glassblower's bauble": "ガラス職人の飾り玉",
  "gemcutter's prism": "ジェムカッターのプリズム",
  "lesser jeweller's orb": "下級宝飾職人のオーブ",
  "greater jeweller's orb": "上級宝飾職人のオーブ",
  "perfect jeweller's orb": "完全宝飾職人のオーブ",
  "scroll of wisdom": "叡智の巻物",
  "mirror shard": "鏡の破片",
  "chance shard": "チャンスの破片",
  "regal shard": "王者の破片",
  "transmutation shard": "変成の破片",
  "exotic coinage": "異国の硬貨",
  "sun artifact": "太陽のアーティファクト",
  "broken circle artifact": "壊れた円のアーティファクト",
  "black scythe artifact": "黒い鎌のアーティファクト",
  "order artifact": "騎士団のアーティファクト",

  // Fragments / End-game Keys
  "breachstone": "ブリーチストーン",
  "breach splinter": "ブリーチのスプリンター",
  "simulacrum": "シミュラクラム",
  "simulacrum splinter": "シミュラクラムのスプリンター",
  "an audience with the king": "王への謁見",
  "crises fragment": "危機のフラグメント",
  "faded crisis fragment": "色褪せた危機のフラグメント",
  "ancient crisis fragment": "古代の危機のフラグメント",
  "weathered crisis fragment": "風化した危機のフラグメント",
  "cowardly fate": "臆病な運命",
  "deadly fate": "致命的な運命",
  "victorious fate": "勝利の運命",
  "inscribed ultimatum": "刻印されたアルティメイタム",
  "djinn barya": "ジン・バリヤ",

  // Distilled Emotions (Delirium)
  "distilled ire": "蒸留された憤怒",
  "distilled guilt": "蒸留された罪悪感",
  "distilled greed": "蒸留された強欲",
  "distilled paranoia": "蒸留された妄想",
  "distilled envy": "蒸留された嫉妬",
  "distilled disgust": "蒸留された嫌悪",
  "distilled despair": "蒸留された絶望",
  "distilled fear": "蒸留された恐怖",
  "distilled suffering": "蒸留された苦悩",
  "distilled isolation": "蒸留された孤立",

  // Catalysts (Breach)
  "flesh catalyst": "肉体のカタリスト",
  "neural catalyst": "神経のカタリスト",
  "carapace catalyst": "甲殻のカタリスト",
  "uul-netol's catalyst": "ウールネトルのカタリスト",
  "xoph's catalyst": "ゾフのカタリスト",
  "tul's catalyst": "トゥルのカタリスト",
  "esh's catalyst": "エッシュのカタリスト",
  "chayula's catalyst": "チャユラのカタリスト",
  "reaver catalyst": "略奪者のカタリスト",
  "sibilant catalyst": "囁きのカタリスト",
  "skittering catalyst": "這い回るカタリスト",
  "adaptive catalyst": "適応のカタリスト",
};

const ESSENCE_SUBJECT_JA: Record<string, string> = {
  "the body": "肉体",
  "body": "肉体",
  "the mind": "精神",
  "mind": "精神",
  "enhancement": "強化",
  "torment": "苦悶",
  "flames": "炎",
  "ice": "氷",
  "electricity": "電気",
  "ruin": "破滅",
  "battle": "戦闘",
  "sorcery": "魔術",
  "haste": "迅速",
  "the infinite": "無限",
  "infinite": "無限",
  "seeking": "探求",
  "abrasion": "摩耗",
  "alacrity": "敏捷",
  "command": "指揮",
  "delirium": "デリリウム",
  "horror": "恐怖",
  "hysteria": "ヒステリア",
  "insanity": "狂気",
  "opulence": "富裕",
};

const RUNE_PREFIX_JA: Record<string, string> = {
  "iron": "鉄",
  "desert": "砂漠",
  "glacial": "氷河",
  "storm": "嵐",
  "body": "肉体",
  "mind": "精神",
  "rebirth": "再生",
  "inspiration": "鼓舞",
  "stone": "石",
  "vision": "視覚",
  "soul": "魂",
  "adept": "熟練",
  "robust": "頑健",
  "resolve": "決意",
  "tempered": "鍛錬",
};

const OMEN_SUBJECT_JA: Record<string, string> = {
  "amelioration": "軽減",
  "corruption": "コラプト",
  "dextral alchemy": "右方錬金術",
  "sinistral alchemy": "左方錬金術",
  "dextral exaltation": "右方高貴",
  "sinistral exaltation": "左方高貴",
  "greater exaltation": "上級高貴",
  "dextral annulment": "右方消去",
  "sinistral annulment": "左方消去",
  "greater annulment": "上級消去",
  "dextral erasure": "右方抹消",
  "sinistral erasure": "左方抹消",
  "whittling": "削り出し",
  "refreshment": "回復",
  "resurgence": "復活",
  "blanching": "漂白",
};

export function lookupItemNameJa(nameEn: string): string | null {
  const trimmed = nameEn.trim();
  if (!trimmed) return null;

  const lower = trimmed.toLowerCase();
  const exact = EXACT_ITEM_NAMES_JA[lower];
  if (exact) return exact;

  // Uncut Gems: "Uncut Skill Gem (Level 20)"
  const uncutMatch = trimmed.match(
    /^Uncut (Skill|Support|Spirit) Gem(?:\s*\(Level (\d+)\))?$/i
  );
  if (uncutMatch) {
    const kindMap: Record<string, string> = {
      skill: "スキル",
      support: "サポート",
      spirit: "スピリット",
    };
    const kindJa = kindMap[uncutMatch[1].toLowerCase()] ?? uncutMatch[1];
    return uncutMatch[2]
      ? `未加工の${kindJa}ジェム (Lv ${uncutMatch[2]})`
      : `未加工の${kindJa}ジェム`;
  }

  // Essences: "Lesser / Greater / Perfect Essence of ..."
  const essenceMatch = trimmed.match(
    /^(?:(Lesser|Greater|Perfect)\s+)?Essence of (.+)$/i
  );
  if (essenceMatch) {
    const tierMap: Record<string, string> = {
      lesser: "下級",
      greater: "上級",
      perfect: "完全",
    };
    const tierJa = essenceMatch[1]
      ? tierMap[essenceMatch[1].toLowerCase()] ?? ""
      : "";
    const rawSubj = essenceMatch[2].trim();
    const subjJa = ESSENCE_SUBJECT_JA[rawSubj.toLowerCase()] ?? rawSubj;
    return `${tierJa}${subjJa}のエッセンス`;
  }

  // Runes: "(Lesser/Greater/...) X Rune"
  const runeMatch = trimmed.match(
    /^(?:(Lesser|Greater|Perfect)\s+)?([A-Za-z]+)\s+Rune$/i
  );
  if (runeMatch) {
    const tierMap: Record<string, string> = {
      lesser: "下級",
      greater: "上級",
      perfect: "完全",
    };
    const tierJa = runeMatch[1]
      ? tierMap[runeMatch[1].toLowerCase()] ?? ""
      : "";
    const prefixKey = runeMatch[2].toLowerCase();
    const prefixJa = RUNE_PREFIX_JA[prefixKey] ?? runeMatch[2];
    return `${tierJa}${prefixJa}のルーン`;
  }

  // Soul Cores: "Soul Core of X" or "X's Soul Core"
  const soulCoreOfMatch = trimmed.match(/^Soul Core of (.+)$/i);
  if (soulCoreOfMatch) {
    return `${soulCoreOfMatch[1].trim()}のソウルコア`;
  }
  const soulCoreSuffixMatch = trimmed.match(/^(.+?)\s+Soul Core$/i);
  if (soulCoreSuffixMatch) {
    return `${soulCoreSuffixMatch[1].trim()}のソウルコア`;
  }

  // Omens: "Omen of X"
  const omenMatch = trimmed.match(/^Omen of (.+)$/i);
  if (omenMatch) {
    const subj = omenMatch[1].trim();
    const subjJa = OMEN_SUBJECT_JA[subj.toLowerCase()] ?? subj;
    return `${subjJa}のオーメン`;
  }

  // Catalysts: "X Catalyst"
  const catalystMatch = trimmed.match(/^(.+?)\s+Catalyst$/i);
  if (catalystMatch) {
    return `${catalystMatch[1].trim()}のカタリスト`;
  }

  // Tablets: "X Precursor Tablet"
  const tabletMatch = trimmed.match(/^(?:(.+?)\s+)?Precursor Tablet$/i);
  if (tabletMatch) {
    return tabletMatch[1]
      ? `${tabletMatch[1].trim()}の先駆者の石板`
      : "先駆者の石板";
  }

  // Splinters: "X Splinter"
  const splinterMatch = trimmed.match(/^(.+?)\s+Splinter$/i);
  if (splinterMatch) {
    return `${splinterMatch[1].trim()}のスプリンター`;
  }

  return null;
}
